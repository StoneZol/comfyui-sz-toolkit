"""Explicit background jobs. Local scan and Toolkit import never open a network connection."""
import asyncio
import hashlib
import json
import logging
import os
from pathlib import Path
import threading
import time
from urllib.parse import urljoin, urlsplit

import aiohttp
import folder_paths
from safetensors import safe_open

from . import catalog, covers, token_store

lock = threading.Lock()
cancel = threading.Event()
status = {"running": False}
log = logging.getLogger("SZ.Models")


def local_info(path, inspect=False):
    if path.suffix.lower() != ".safetensors":
        return {}
    try:
        with safe_open(path, framework="numpy") as sf:
            meta = sf.metadata() or {}
            keys = set(sf.keys()) if inspect else None
    except Exception as exc:
        if inspect:
            status["inspection_errors"] = status.get("inspection_errors", 0) + 1
            log.warning("[SZ Models] Cannot inspect %r (%s)", path.name, type(exc).__name__)
        return {}
    local = {"title": meta.get("modelspec.title") or meta.get("ss_output_name") or "",
            "base": meta.get("ss_base_model_version") or meta.get("modelspec.architecture") or "",
            "description": meta.get("modelspec.description") or "",
            "words": catalog.words(meta.get("modelspec.trigger_phrase"))}
    if inspect:
        from ..anima.adapter import inspect_header
        local["anima"] = inspect_header(keys, meta)
        status["inspected"] = status.get("inspected", 0) + 1
    return local


def training_tags(kind, sha, filename):
    """Read only the registered file header on demand. Never deserialize pickle weights."""
    with catalog.connect() as db:
        row = db.execute("SELECT path,size,mtime FROM files WHERE kind=? AND sha=? AND name=?",
                         (kind, sha, filename)).fetchone()
    if not row:
        raise ValueError("File not indexed. Scan its folder again.")
    full = folder_paths.get_full_path(kind, filename)
    if not full or str(Path(full).resolve()) != row["path"] or signature(Path(full)) != (row["size"], row["mtime"]):
        raise ValueError("File changed. Scan its folder again.")
    if Path(full).suffix.lower() != ".safetensors":
        return []
    try:
        with safe_open(full, framework="numpy") as sf:
            raw = (sf.metadata() or {}).get("ss_tag_frequency")
        if not raw:
            return []
        data = json.loads(raw)
    except Exception as exc:
        raise ValueError("Cannot read training tag metadata.") from exc
    if not isinstance(data, dict):
        return []
    counts = {}
    for key, value in data.items():
        group = value if isinstance(value, dict) else {key: value}
        for tag, count in group.items():
            tag = tag.strip()
            if isinstance(count, str) and count.isascii() and count.isdigit() and len(count) <= 12:
                count = int(count)
            if tag and type(count) is int and count > 0:
                counts[tag] = counts.get(tag, 0) + count
    return sorted(counts.items(), key=lambda pair: (-pair[1], pair[0].casefold()))


def signature(path):
    st = path.stat()
    return st.st_size, st.st_mtime_ns


def scan_file(kind, name, known, verify):
    full = folder_paths.get_full_path(kind, name)
    if not full:
        raise FileNotFoundError(name)
    path = Path(full)
    absolute = str(path.resolve())
    sig = signature(path)
    sha = None if verify else known.get((absolute,*sig)) or known.get((str(path),*sig))
    if not sha:
        h = hashlib.sha256()
        with path.open("rb") as stream:
            for chunk in iter(lambda: stream.read(4 << 20), b""):
                if cancel.is_set():
                    return
                h.update(chunk)
        sha = h.hexdigest()
        if signature(path) != sig:
            raise OSError("Changed during scan")
        status["hashed"] += 1
        known[(absolute,*sig)] = sha
    else:
        status["reused"] += 1
    from ..anima.adapter import INSPECT_KINDS, current_profile
    inspect = kind in INSPECT_KINDS and path.suffix.lower() == ".safetensors"
    with catalog.connect() as db:
        row = db.execute("SELECT local,origin,cover FROM assets WHERE sha=?", (sha,)).fetchone()
        previous = json.loads(row["local"]) if row else {}
        if not previous or (inspect and not current_profile(previous.get("anima"))):
            info = local_info(path, inspect)
            if signature(path) != sig:
                raise OSError("Changed during header inspection")
            local = json.dumps({**previous, **info})
            db.execute("""INSERT INTO assets(sha,local) VALUES(?,?)
                ON CONFLICT(sha) DO UPDATE SET local=excluded.local""", (sha, local))
        db.execute("INSERT OR REPLACE INTO digests VALUES(?,?,?,?)", (absolute,*sig,sha))
        db.execute("INSERT OR REPLACE INTO files VALUES(?,?,?,?,?,?)", (kind,name,absolute,*sig,sha))
    if not row or not row["cover"] or (row["origin"] != "manual" and
            not (catalog.root() / "covers" / row["cover"]).is_file()):
        if covers.local_cover(path,sha):
            status["covers"] += 1
        elif row and row["cover"]:
            # Allow the online pass to recover a missing cached PNG.
            with catalog.connect() as db:
                db.execute("UPDATE assets SET cover=NULL, origin=NULL WHERE sha=? AND cover=? AND origin!='manual'",
                           (sha, row["cover"]))


def scoped(name, folder, filename):
    if filename:
        return name == filename
    return not folder or name.replace("\\","/").startswith(folder + "/")


def report_progress(done):
    status["done"] = done
    total = status["total"]
    if done == total or done % max(1, (total + 9) // 10) == 0:
        log.info("[SZ Models] %s %d/%d", status["phase"], done, total)


def job_kinds(kind):
    return sorted(catalog.KINDS) if kind == "all" else (kind,)


def scan(kind, folder="", filename="", verify=False):
    batches = {}
    for category in job_kinds(kind):
        if cancel.is_set():
            return
        batches[category] = {name for name in folder_paths.get_filename_list(category)
                             if scoped(name, folder, filename)}
    from ..anima.adapter import INSPECT_KINDS, prepare_routes
    if any(batches.get(category) for category in INSPECT_KINDS):
        try:
            prepare_routes()
        except (OSError, ValueError, KeyError, TypeError) as exc:
            status["map_error"] = True
            log.warning("[SZ Models] Invalid Anima block maps (%s)", type(exc).__name__)
    known = catalog.known_hashes()
    # Reuse the pre-catalog adapter index only for unchanged, registered files.
    legacy = catalog.root().parent / "anima" / "index.json"
    if legacy.is_file() and not verify:
        try:
            for path, entry in json.loads(legacy.read_text(encoding="utf-8")).items():
                sig, sha = entry.get("stat"), entry.get("sha256")
                if isinstance(sig,list) and len(sig)==2 and catalog.SHA.fullmatch(sha or ""):
                    known.setdefault((path,*sig),sha)
        except (OSError,ValueError,TypeError,AttributeError):
            log.warning("Ignoring unreadable Anima cache")
    status.update(total=sum(map(len, batches.values())), done=0, phase="Scanning")
    for category, names in batches.items():
        if cancel.is_set():
            return
        status.update(phase=f"Scanning · {category}" if kind == "all" else "Scanning")
        scan_category(category, names, folder, filename, known, verify)


def scan_category(kind, names, folder, filename, known, verify):
    for name in sorted(names):
        if cancel.is_set():
            return
        status.update(current=name)
        try:
            scan_file(kind,name,known,verify)
        except Exception:
            log.exception("[SZ Models] Scan failed for %r", name)
            status["errors"] += 1
        report_progress(status["done"]+1)
    if cancel.is_set():
        return
    with catalog.connect() as db:
        old = db.execute("SELECT name FROM files WHERE kind=?", (kind,)).fetchall()
        db.executemany("DELETE FROM files WHERE kind=? AND name=?",
                       ((kind,r[0]) for r in old if scoped(r[0],folder,filename) and r[0] not in names))
        db.execute("INSERT OR IGNORE INTO scanned VALUES(?)", (kind,))


async def download(session, url, headers=None):
    media = headers is None and covers.media_url(url)
    for hop in range(4):
        async with session.get(url, headers=headers, allow_redirects=False) as response:
            if media:
                log.info("[SZ Models] Preview %r host=%s HTTP %d type=%s bytes=%s",
                         status.get("current", ""), urlsplit(url).hostname, response.status,
                         response.content_type, response.content_length)
                if response.status in (301, 302, 303, 307, 308):
                    location = response.headers.get("Location")
                    if not location or hop == 3:
                        raise ValueError("Invalid preview redirect")
                    url = urljoin(url, location)
                    if not covers.media_url(url):
                        raise ValueError("Blocked preview redirect")
                    continue
            if response.status == 404:
                return None
            if response.status != 200:
                raise RuntimeError(f"HTTP {response.status}")
            raw = bytearray()
            async for part in response.content.iter_chunked(65536):
                if len(raw) + len(part) > covers.LIMIT:
                    raise ValueError("Response too large")
                raw.extend(part)
            return bytes(raw)


async def refresh_description(session, version, headers):
    # The hash endpoint describes a version. Model-wide instructions are separate.
    model = version.get("model") or {}
    mid = int(version.get("modelId") or model.get("id") or 0)
    if mid <= 0 or version.get("model_description") or model.get("description"):
        return
    raw = await download(session, f"https://civitai.com/api/v1/models/{mid}", headers)
    if raw is None:
        return
    detail = json.loads(raw)
    if not isinstance(detail, dict) or detail.get("id") != mid:
        raise ValueError("Invalid model response")
    description = detail.get("description")
    if isinstance(description, str) and description.strip():
        with catalog.connect() as db:
            db.execute("UPDATE models SET description=? WHERE id=?", (description, mid))


async def remote_file(session, sha, refresh):
    with catalog.connect() as db:
        row = db.execute("SELECT version,checked FROM assets WHERE sha=?", (sha,)).fetchone()
    if refresh or (not row["version"] and time.time() - row["checked"] > 86400):
        token = token_store.get()
        headers = {"Authorization": "Bearer " + token} if token else {}
        raw = await download(session, "https://civitai.com/api/v1/model-versions/by-hash/" + sha, headers)
        with catalog.connect() as db:
            if raw is not None:
                version = json.loads(raw)
                if not catalog.ingest(db, version, sha):
                    raise ValueError("Invalid version response")
                status["matched"] += 1
            else:
                status["missing"] += 1
            db.execute("UPDATE assets SET checked=? WHERE sha=?", (int(time.time()),sha))
        await asyncio.sleep(.35)
        if refresh and raw is not None and not cancel.is_set():
            await refresh_description(session, version, headers)
    with catalog.connect() as db:
        row = db.execute("""SELECT cover,origin,images FROM assets JOIN versions ON version=versions.id
                           WHERE sha=?""", (sha,)).fetchone()
    if not row or (row["cover"] and (not refresh or row["origin"] != "remote")):
        return
    images = json.loads(row["images"])
    candidates = list(covers.candidates(images))
    log.info("[SZ Models] Preview %r candidates=%d/%d", status.get("current", ""), len(candidates), len(images))
    for url in candidates:
        if cancel.is_set():
            return
        try:
            data = await download(session,url)
            if data and covers.store(sha,data,"remote"):
                status["covers"] += 1
                return
        except (aiohttp.ClientError, asyncio.TimeoutError, ValueError, RuntimeError) as err:
            reason = str(err) if str(err) in ("Blocked preview redirect", "Invalid preview redirect",
                "Response too large", "Not a readable static image", "Choose a static image under 24 megapixels") else type(err).__name__
            log.warning("[SZ Models] Preview %r failed (%s)", status.get("current", ""), reason)
            if str(err) == "HTTP 429":
                raise
            continue
    status["no_cover"] += 1


def installed(kind, folder, filename, pending=False):
    # Never look up deleted, replaced or imported-only files online.
    names = set(folder_paths.get_filename_list(kind))
    with catalog.connect() as db:
        if pending:
            rows = db.execute("""SELECT f.* FROM files f JOIN assets a ON a.sha=f.sha
                LEFT JOIN versions v ON v.id=a.version WHERE f.kind=? AND
                ((a.version IS NULL AND a.checked<?) OR
                 (a.cover IS NULL AND v.images IS NOT NULL AND v.images!='[]'))""",
                (kind, time.time()-86400)).fetchall()
        else:
            rows = db.execute("SELECT * FROM files WHERE kind=?", (kind,)).fetchall()
    selected = {}
    for r in rows:
        if cancel.is_set():
            break
        name = r["name"]
        if name not in names or not scoped(name,folder,filename):
            continue
        full = folder_paths.get_full_path(kind,name)
        try:
            if (full and str(Path(full).resolve()) == r["path"] and
                    signature(Path(full)) == (r["size"],r["mtime"])):
                selected[r["sha"]] = name
        except OSError:
            continue
    return selected


async def online(kind, folder, filename, refresh, pending=False):
    selected = {}
    for category in job_kinds(kind):
        if cancel.is_set():
            return
        for sha, name in installed(category, folder, filename, pending=pending).items():
            selected.setdefault(sha, f"{category}/{name}" if kind == "all" else name)
    if cancel.is_set() or (pending and not selected):
        return
    if not selected:
        raise RuntimeError("No current indexed files in scope. Run Smart Sync first.")
    initial_errors = status["errors"]
    status.update(phase="Civitai", total=len(selected), done=0)
    async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=25)) as session:
        for i,(sha,name) in enumerate(selected.items()):
            if cancel.is_set():
                break
            status.update(current=name, done=i)
            try:
                await remote_file(session,sha,refresh)
            except RuntimeError as err:
                status["errors"] += 1
                reason = str(err) if str(err).startswith("HTTP ") and str(err)[5:].isdigit() else type(err).__name__
                log.warning("[SZ Models] Civitai %r failed (%s)", name, reason)
                if str(err) in ("HTTP 401","HTTP 403","HTTP 429"):
                    raise
            except (aiohttp.ClientError, asyncio.TimeoutError, ValueError, OSError) as err:
                log.warning("[SZ Models] Civitai %r failed (%s)", name, type(err).__name__)
                status["errors"] += 1
                if status["errors"] - initial_errors >= 5 and not status["matched"]:
                    raise RuntimeError("Civitai unavailable after repeated errors")
            report_progress(i+1)


def toolkit_database():
    """Only explicit offline import may look for the legacy database."""
    root = Path(folder_paths.base_path) / "custom_nodes"
    default = root / "civitai-toolkit/data/civitai_helper.db"
    if default.is_file():
        return default
    for directory, folders, files in os.walk(root):
        folders[:] = [f for f in folders if f not in {"node_modules", ".git", "__pycache__", "web", "js", "dist"}]
        if "civitai_helper.db" in files and Path(directory).name == "data":
            return Path(directory) / "civitai_helper.db"
    raise RuntimeError("Civitai Toolkit database not found. Use Smart Sync instead.")


def worker(action, kind, folder, filename):
    started = time.monotonic()
    try:
        log.info("[SZ Models] Starting %s on %s, scope=%r", action, kind, filename or folder or "*")
        if action == "import":
            db = toolkit_database()
            status.update(phase="Importing local metadata")
            count, errors = catalog.import_toolkit(db)
            status.update(imported=count, errors=errors)
        if action in ("smart", "scan", "verify", "import"):
            scan(kind, folder, filename, verify=action=="verify")
            if action == "smart" and not cancel.is_set():
                asyncio.run(online(kind, folder, filename, refresh=False, pending=True))
        else:
            asyncio.run(online(kind, folder, filename, action=="refresh"))
        status.update(phase="Stopped" if cancel.is_set() else "Complete")
    except Exception as exc:
        log.error("[SZ Models] %s failed (%s)", action, type(exc).__name__)
        status.update(phase="Failed", error=str(exc))
    finally:
        counts = " ".join(f"{key}={status.get(key, 0)}" for key in
                          ("imported", "hashed", "reused", "inspected", "inspection_errors", "matched", "missing", "covers", "no_cover", "errors"))
        log.info("[SZ Models] %s %s %d/%d in %.1fs | %s", action, status["phase"],
                 status["done"], status["total"], time.monotonic() - started, counts)
        status.update(current="", running=False)
        lock.release()


def start(action, kind, folder, filename):
    if not lock.acquire(False):
        return False
    cancel.clear()
    status.clear()
    status.update(running=True, phase="Starting", kind=kind, current="", total=0, done=0,
                  hashed=0, reused=0, inspected=0, inspection_errors=0, covers=0, matched=0, missing=0, errors=0, no_cover=0)
    threading.Thread(target=worker, args=(action,kind,folder,filename), daemon=True).start()
    return True
