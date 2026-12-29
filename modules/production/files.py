"""Per-image disk operations. Persistent scene covers live in toolkit user storage."""
import asyncio
import hashlib
import json
from pathlib import Path
import re
import threading
from io import BytesIO
import logging

from aiohttp import web
import folder_paths
import numpy as np
from PIL import Image
from server import PromptServer

from ...core.storage import data_dir
from ..saver.ais.encode import FORMATS, encode_uint8_hwc
from ..saver.ais.naming import apply_filename_pattern
from ..saver.ais.node import SZImageSaver
from ..saver.ais.prompt_metadata import shot_metadata

_lock = threading.Lock()
_work = ".sz-production"
_covers = ".sz-production-covers"
_metadata_revision = 3


def _root():
    return Path(folder_paths.get_output_directory()).resolve()


def _safe(root, *parts):
    current = root
    for part in parts:
        if not part or part in (".", "..") or (part != part.strip(" .") and part not in (_work, _covers)):
            raise ValueError("Invalid directory or filename")
        if re.search(r'[<>:"/\\|?*\x00-\x1f]', part) or part.split(".")[0].upper() in (
                "CON", "PRN", "AUX", "NUL", *(f"{x}{i}" for x in ("LPT", "COM") for i in range(10))):
            raise ValueError("Invalid path component")
        current /= part
        if current.is_symlink() or getattr(current, "is_junction", lambda: False)() or current.resolve() != current:
            raise ValueError("Linked paths are not supported")
    return current


def _source(body):
    ids = [body[k] for k in ("session", "scene", "slot")]
    name = body["filename"]
    if not all(re.fullmatch("[0-9a-f]{32}", key) for key in ids) or not re.fullmatch(r"[a-f0-9]{32}_\d{5,}_\.png", name):
        raise ValueError("Invalid working image")
    return _safe(_root(), _work, *ids, name)


def _destination(relative):
    parts = relative.replace("\\", "/").split("/")
    if parts[0].lower().startswith(".sz-production"):
        raise ValueError("Choose a destination outside working storage")
    return _safe(_root(), *parts)


def _folders(folder, create=None):
    if not isinstance(folder, str) or len(folder) > 2048:
        raise ValueError("Invalid output folder")
    root = _root()
    current = _destination(folder) if folder else root
    if not current.is_dir():
        raise FileNotFoundError()
    if create is not None:
        if not isinstance(create, str) or not create or len(create) > 255 or re.search(r"[/\\]", create):
            raise ValueError("Enter one folder name")
        current = _destination(f"{folder}/{create}" if folder else create)
        current.mkdir()
    children = []
    for child in current.iterdir():
        try:
            if child.name.startswith(".") or not child.is_dir():
                continue
            _safe(current, child.name)
        except (ValueError, OSError, RuntimeError):
            continue
        children.append(child.name)
    return {"folder": current.relative_to(root).as_posix() if current != root else "",
            "children": sorted(children, key=str.casefold)}


@PromptServer.instance.routes.post("/sz_toolkit/production/folders")
async def browse_folders(request):
    try:
        body = await request.json()
        if not isinstance(body, dict):
            raise ValueError("Invalid folder request")
        result = await asyncio.to_thread(_folders, body.get("folder", ""), body.get("create"))
        return web.json_response(result)
    except FileExistsError:
        message = "That name already exists. Choose another name."
    except FileNotFoundError:
        message = "Folder not found. Refresh or choose another folder."
    except (OSError, RuntimeError):
        message = "Cannot access this folder. Check the name and permissions."
    except ValueError as exc:
        message = str(exc)
    return web.json_response({"error": message}, status=400)


def _write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as stream:
        try:
            stream.write(data)
            stream.flush()
        except Exception:
            stream.close()
            path.unlink(missing_ok=True)
            raise
    with Image.open(path) as check:
        check.verify()


def _digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def standalone_prompt(prompt):
    """Mirror the standalone workflow in the actual PNG prompt, never in the queued job."""
    if not isinstance(prompt, dict):
        return prompt
    producers = {key for key, node in prompt.items() if node.get("class_type") == "SZProducer"}
    result = {}
    for key, node in prompt.items():
        if key in producers:
            continue
        inputs = node.get("inputs", {})
        if node.get("class_type") == "SZBatchSaver":
            image = inputs.get("images")
            if not isinstance(image, (list, tuple)) or len(image) != 2:
                continue
            if image[1] == 0 and prompt.get(str(image[0]), {}).get("class_type") == "SZImageSaver":
                continue
            defaults = {name: spec[1]["default"] for name, spec in SZImageSaver.INPUT_TYPES()["required"].items()
                        if len(spec) > 1 and "default" in spec[1]}
            result[key] = {"class_type": "SZImageSaver", "_meta": {"title": "SZ Image Saver"},
                           "inputs": {**defaults, "images": image}}
            continue
        ref = inputs.get("producer")
        if isinstance(ref, (list, tuple)) and len(ref) == 2 and str(ref[0]) in producers:
            node = {**node, "inputs": {k: v for k, v in inputs.items() if k != "producer"}}
        result[key] = node
    return result


def _restore_pair_links(prompt, workflow):
    """Repair older staged snapshots only where both halves agree on ownership."""
    if not isinstance(workflow, dict):
        return
    nodes = {str(n.get("id")): n for n in workflow.get("nodes", []) if isinstance(n, dict)}

    def matching(key, kind, field, stripped):
        node = nodes.get(key, {})
        api = prompt.get(key, {})
        if node.get("type") != kind or api.get("class_type") != kind:
            return None
        try:
            source = json.loads(api["inputs"][field])
            bare = json.loads(node["widgets_values"][0])
            rows = source if isinstance(source, list) else source["entries"]
            values = bare if isinstance(bare, list) else bare["entries"]
            if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
                return None
            if [{k: v for k, v in row.items() if k not in stripped} for row in rows] == values:
                return rows, values, bare
        except (IndexError, KeyError, TypeError, ValueError):
            pass
        return None

    loaders = {}
    changed = {}
    for key, node in nodes.items():
        if node.get("type") != "SZPromptManager":
            continue
        pairs = matching(key, "SZPromptManager", "blocks_data", {"linkedLoras", "triggerLinked"})
        if not pairs:
            continue
        refs = {str(v[0]) for name, v in prompt[key]["inputs"].items()
                if re.fullmatch(r"lora_stack(?:_\d+)?", name) and isinstance(v, list) and len(v) == 2 and v[1] == 2}
        for ref in refs:
            if ref not in loaders:
                loaders[ref] = matching(ref, "SZLoRALoader", "loras_data", {"szLink"})
            if not loaders[ref]:
                continue
            original, rows, payload = loaders[ref]
            for pair, saved in zip(*pairs[:2]):
                links = pair.get("linkedLoras")
                if not isinstance(links, list) or not links:
                    continue
                label = pair.get("loadedTitle") or pair.get("title") or "Triggers"
                for row, target in zip(original, rows):
                    meta = row.get("szLink")
                    if not isinstance(meta, dict) or not any(
                            str(owner).endswith(f" #{key} · {label}") for owner in meta.get("owners") or []):
                        continue
                    path = str(row.get("lora") or "").replace("\\", "/")
                    if not path or path != meta.get("path"):
                        continue
                    for link in links:
                        if isinstance(link, dict) and str(link.get("lora")).replace("\\", "/") == path:
                            saved.setdefault("linkedLoras", []).append(link)
                            if pair.get("triggerLinked"):
                                saved["triggerLinked"] = True
                            target["szLink"] = meta
                            changed[key], changed[ref] = pairs[2], payload
                            break
    for key, payload in changed.items():
        nodes[key]["widgets_values"][0] = json.dumps(payload, separators=(",", ":"))


def _export(src, body):
    opts = body["settings"]
    fmt = opts["format"]
    if fmt not in FORMATS:
        raise ValueError("Unsupported format")
    pattern = opts["pattern"].strip()
    if not pattern or len(pattern)>180 or re.search(r"\d{4,}", "".join(re.findall(r"{[^{}]*}", pattern))):
        raise ValueError("Check filename pattern and token widths")
    counter = int(body["number"])
    if not 1 <= counter <= 10000000:
        raise ValueError("Invalid sequence number")
    folder = opts["folder"].strip().replace("\\", "/")
    if folder:
        _destination(folder)
    with Image.open(src) as img:
        prompt = json.loads(img.info.get("prompt","null"))
        extra = {}
        for key, value in img.info.items():
            if key != "prompt" and isinstance(value, str):
                try:
                    extra[key] = json.loads(value)
                except ValueError:
                    pass
        # Older staged takes contain resolved API text but blank workflow widgets.
        if opts["metadata"] and isinstance(prompt, dict):
            for key, node in prompt.items():
                if node.get("class_type") == "SZBatchSaver" and node.get("_meta", {}).get("sz_job"):
                    _restore_pair_links(prompt, extra.get("workflow"))
                    prompt, extra = shot_metadata(prompt, extra, key)
                    prompt = standalone_prompt(prompt)
                    break
        prefix = apply_filename_pattern(pattern, prompt=prompt, width=img.width, height=img.height,
            counter=counter, batch_index=int(body.get("sequence", counter))-1, batch_size=int(body["total"]), image_format=fmt)
        if not re.search(r"{counter[:}]", pattern, re.I):
            prefix += f"_{counter:05d}"
        data = encode_uint8_hwc(np.asarray(img.convert("RGBA" if "A" in img.getbands() else "RGB")),
            fmt=fmt, quality=max(1,min(100,int(opts["quality"]))), lossless=bool(opts["lossless"]),
            png_compress_level=max(0,min(9,int(opts["compression"]))), effort=max(0,min(9,int(opts["effort"]))),
            remove_metadata=not opts["metadata"], prompt=prompt, extra_pnginfo=extra)
    for i in range(10000):
        suffix = "" if not i else f"_{i}"
        relative = (folder + "/" if folder else "") + f"{prefix}{suffix}.{fmt}"
        target = _destination(relative)
        try:
            _write(target, data)
        except FileExistsError:
            continue
        if _digest(target) != hashlib.sha256(data).hexdigest():
            raise ValueError("Export verification failed")
        return {"path": relative, "digest": hashlib.sha256(data).hexdigest(),
                "metadata_revision": _metadata_revision if opts["metadata"] else 0}
    raise ValueError("Choose another filename pattern")


def _cover_path(name):
    if not re.fullmatch(r"(?:[a-f0-9]{32}|[a-f0-9]{64})\.webp", name):
        raise ValueError("Invalid scene cover")
    return _safe(Path(data_dir("production")).resolve(), "previews", name)


def _save_cover(src, legacy_id=None):
    with Image.open(src) as image:
        image.thumbnail((600, 600), Image.Resampling.LANCZOS)
        buf = BytesIO()
        image.save(buf, format="WEBP", quality=85, method=5)
    return _store_cover(buf.getvalue(), legacy_id)


def _store_cover(raw, legacy_id=None):
    target = _cover_path((legacy_id or hashlib.sha256(raw).hexdigest()) + ".webp")
    if not target.exists():
        _write(target, raw)
    return target


def _uploaded_cover(raw):
    # Prompt Manager has already resized and encoded the preview. Validate it
    # without another lossy encode, and never accept a client-supplied path.
    with Image.open(BytesIO(raw), formats=["WEBP"]) as image:
        if max(image.size) > 512 or image.is_animated:
            raise ValueError("Expected a single preview up to 512 pixels")
        image.load()
    with _lock:
        path = _store_cover(raw)
    return {"filename": path.name, "type": "sz-cover"}


@PromptServer.instance.routes.post("/sz_toolkit/production/cover")
async def upload_cover(request):
    if request.content_type != "image/webp":
        return web.json_response({"error": "Expected a WebP preview"}, status=415)
    raw = bytearray()
    async for chunk in request.content.iter_chunked(65536):
        raw.extend(chunk)
        if len(raw) > 2 * 1024 * 1024:
            return web.json_response({"error": "Preview exceeds 2 MiB"}, status=413)
    try:
        return web.json_response(await asyncio.to_thread(_uploaded_cover, bytes(raw)))
    except (ValueError, OSError, Image.DecompressionBombError):
        return web.json_response({"error": "Cannot save preview. Check the image and storage."}, status=400)


def _migrate_covers():
    # Keep old UUIDs so unopened workflows and browser-local plans still resolve.
    old = _safe(_root(), _covers)
    if not old.is_dir():
        return
    for path in old.glob("*.png"):
        if not re.fullmatch(r"[a-f0-9]{32}\.png", path.name):
            continue
        try:
            if not _cover_path(path.stem + ".webp").exists():
                _save_cover(_safe(old, path.name), path.stem)
        except Exception:
            logging.exception("SZ Producer could not migrate %s", path.name)


@PromptServer.instance.routes.get("/sz_toolkit/production/cover/{name}")
async def scene_cover(request):
    try:
        path = _cover_path(request.match_info["name"])
        if not path.is_file():
            raise web.HTTPNotFound()
        return web.FileResponse(path)
    except ValueError:
        raise web.HTTPNotFound()


def operate(body):
    with _lock:
        src = _source(body)
        action = body["action"]
        if action == "export":
            receipt = body.get("receipt")
            revision = _metadata_revision if body["settings"]["metadata"] else 0
            if receipt and receipt.get("metadata_revision", 0) == revision:
                existing = _destination(receipt["path"])
                if existing.is_file() and _digest(existing) == receipt["digest"]:
                    return {"path": receipt["path"], "digest": receipt["digest"], "metadata_revision": revision}
            return _export(src, body)
        if action == "cover":
            target = _save_cover(src)
            return {"filename": target.name, "type": "sz-cover"}
        if action not in ("delete", "release"):
            raise ValueError("Unknown operation")
        if action == "release":
            receipt = body["receipt"]
            if _digest(_destination(receipt["path"])) != receipt["digest"]:
                raise ValueError("Export changed. Original retained.")
        thumb = src.with_suffix(".thumb.webp")
        if not thumb.is_symlink():
            thumb.unlink(missing_ok=True)
        src.unlink(missing_ok=True)
        for directory in list(src.parents)[:3]:
            try:
                directory.rmdir()
            except OSError:
                break
        return {"removed": True}


@PromptServer.instance.routes.post("/sz_toolkit/production/image")
async def image_operation(request):
    try:
        body = await request.json()
        result = await asyncio.to_thread(operate, body)
        return web.json_response(result)
    except Exception as exc:
        return web.json_response({"error": str(exc)}, status=400)

def _thumbnail(query):
    src = _source(query)
    dest = src.with_suffix(".thumb.webp")
    with _lock:
        if not src.is_file() or dest.is_symlink():
            raise ValueError("Invalid working image")
        if not dest.is_file():
            with Image.open(src) as image:
                image.thumbnail((512, 512))
                with dest.open("xb") as stream:
                    try:
                        image.save(stream, format="WEBP", quality=82)
                    except Exception:
                        stream.close()
                        dest.unlink(missing_ok=True)
                        raise
    return dest


# Decoding a full-size PNG for every visible card at once can exhaust RAM.
_thumbnail_slots = asyncio.Semaphore(2)


@PromptServer.instance.routes.get("/sz_toolkit/production/thumb")
async def thumbnail(request):
    try:
        async with _thumbnail_slots:
            path = await asyncio.to_thread(_thumbnail, dict(request.query))
        return web.FileResponse(path)
    except Exception:
        raise web.HTTPNotFound()


try:
    _migrate_covers()
except Exception:
    logging.exception("SZ Producer could not check old scene covers")
