"""SZ Model Manager endpoints and model loader nodes."""
import asyncio
import json
import re
from ipaddress import ip_address
from pathlib import Path

import folder_paths
from aiohttp import web
from server import PromptServer

from . import catalog, sync, covers, token_store
from .loaders import NODE_CLASS_MAPPINGS, NODE_DISPLAY_NAME_MAPPINGS

routes = PromptServer.instance.routes
PREFIX = "/sz_toolkit/models"

# Impact Subpack and extra_model_paths may already own this registry entry.
folder_paths.folder_names_and_paths.setdefault(
    "ultralytics", ([str(Path(folder_paths.models_dir) / "ultralytics")], folder_paths.supported_pt_extensions.copy())
)


def check(condition, message):
    if not condition:
        raise web.HTTPBadRequest(text=message)


def model_directory(kind, folder="", filename=""):
    """Resolve only locations exposed by Comfy, including configured extra roots."""
    check(kind in catalog.KINDS, "Invalid type")
    check(isinstance(folder, str) and isinstance(filename, str) and not (folder and filename),
          "Choose a file or folder")
    if filename:
        check(filename in folder_paths.get_filename_list(kind), "Unknown model")
        full = folder_paths.get_full_path(kind, filename)
        check(full and Path(full).is_file(), "File no longer available")
        return Path(full).parent.resolve()
    if folder:
        parts = folder.split("/")
        check(all(p not in ("", ".", "..") and "\\" not in p and ":" not in p for p in parts),
              "Invalid folder")
        for name in folder_paths.get_filename_list(kind):
            if name.replace("\\", "/").startswith(folder + "/"):
                full = folder_paths.get_full_path(kind, name)
                if full and Path(full).is_file():
                    depth = len(name.replace("\\", "/").split("/")) - len(parts) - 1
                    return Path(full).parents[depth].resolve()
    else:
        for directory in folder_paths.get_folder_paths(kind):
            if Path(directory).is_dir():
                return Path(directory).resolve()
    raise web.HTTPNotFound(text="Folder no longer available")


@routes.get(PREFIX + "/duplicates")
async def duplicates(request):
    from . import organization
    result = await asyncio.to_thread(organization.duplicates)
    return web.json_response(result, headers={"Cache-Control": "no-store"})


@routes.post(PREFIX + "/delete_preview")
@routes.post(PREFIX + "/delete")
async def delete_file(request):
    from . import removal

    data, kind, name, sha = await local_file_request(request)
    ticket = None
    if request.path.endswith("/delete"):
        ticket = data.get("ticket")
        check(isinstance(ticket,str) and ticket, "Confirm deletion first.")
    result = await asyncio.to_thread(removal.remove, kind, name, sha, ticket)
    return web.json_response(result, headers={"Cache-Control":"no-store"})


async def local_file_request(request):
    try:
        local = ip_address(request.remote).is_loopback
    except (ValueError, TypeError):
        local = False
    if (not local or request.headers.get("Sec-Fetch-Site", "same-origin") != "same-origin"
            or "X-Forwarded-For" in request.headers or "Forwarded" in request.headers):
        raise web.HTTPForbidden(text="Manage files from the local ComfyUI interface only.")
    check(request.content_type == "application/json", "JSON required")
    data = await request.json()
    check(isinstance(data, dict), "Invalid request")
    kind, name, sha = (data.get(key) for key in ("kind","filename","sha"))
    check(isinstance(kind,str) and kind in catalog.KINDS and isinstance(name,str) and name
          and isinstance(sha,str) and catalog.SHA.fullmatch(sha), "Invalid model")
    return data, kind, name, sha


@routes.post(PREFIX + "/move_folders")
@routes.post(PREFIX + "/move")
async def move_file(request):
    from . import organization

    data, kind, name, sha = await local_file_request(request)
    move = request.path.endswith("/move")
    folder, new_folder = data.get("folder"), data.get("new_folder", "")
    check(isinstance(folder, str) or (not move and folder is None), "Choose a destination")
    check(isinstance(new_folder, str), "Invalid folder")
    result = await asyncio.to_thread(organization.organize, kind, name, sha, folder, new_folder, move)
    return web.json_response(result, headers={"Cache-Control": "no-store"})


@routes.post(PREFIX + "/open_folder")
async def open_folder(request):
    from ..loader.routes import _open_folder

    data = await request.json()
    check(isinstance(data, dict), "Invalid selection")
    path = await asyncio.to_thread(model_directory, data.get("kind"), data.get("folder", ""),
                                   data.get("filename", ""))
    try:
        await asyncio.to_thread(_open_folder, path)
    except OSError as exc:
        raise web.HTTPInternalServerError(text="Could not open folder") from exc
    return web.json_response({"ok": True})


@routes.get(PREFIX + "/token")
async def token_status(request):
    return web.json_response(token_store.status(), headers={"Cache-Control":"no-store"})


@routes.post(PREFIX + "/token")
async def set_token(request):
    try:
        local = ip_address(request.remote).is_loopback
    except ValueError:
        local = False
    if not local or request.headers.get("Sec-Fetch-Site") == "cross-site":
        raise web.HTTPForbidden(text="Manage this key from localhost on the ComfyUI server.")
    check(request.content_type == "application/json", "JSON required")
    try:
        data = await request.json()
        check(isinstance(data, dict), "Invalid request")
        if data.get("remove") is True:
            token_store.remove()
        else:
            token_store.save(data.get("token"))
    except ValueError:
        raise web.HTTPBadRequest(text="Paste the Civitai API token without spaces")
    except OSError:
        raise web.HTTPInternalServerError(text="Cannot update server token storage")
    return await token_status(request)


@routes.get(PREFIX + "/list")
async def listing(request):
    kind = request.query.get("kind", "loras")
    sha = request.query.get("sha")
    check(kind in catalog.KINDS and (sha is None or catalog.SHA.fullmatch(sha)), "Invalid model")
    result = await asyncio.to_thread(catalog.listing, kind, sha, request.query.get("live") == "1")
    return web.json_response(result, headers={"Cache-Control":"no-store"})


@routes.get(PREFIX + "/training_tags")
async def training_tags(request):
    kind, sha, name = (request.query.get(key, "") for key in ("kind", "sha", "filename"))
    check(kind in catalog.KINDS and catalog.SHA.fullmatch(sha) and name, "Invalid model")
    try:
        tags = await asyncio.to_thread(sync.training_tags, kind, sha, name)
    except ValueError as exc:
        raise web.HTTPBadRequest(text=str(exc)) from exc
    except OSError as exc:
        raise web.HTTPNotFound(text="File unavailable. Scan its folder again.") from exc
    return web.json_response({"tags": tags}, headers={"Cache-Control": "no-store"})


@routes.get(PREFIX + "/cover/{name}")
async def cover(request):
    name = request.match_info["name"]
    check(re.fullmatch(r"[a-f0-9]{64}\.(?:png|webp)", name), "Invalid cover")
    file = catalog.root() / "covers" / name
    if not file.is_file():
        raise web.HTTPNotFound()
    return web.FileResponse(file, headers={"Cache-Control":"private, max-age=31536000, immutable"})


@routes.post(PREFIX + "/user_groups")
async def save_user_groups(request):
    data = await request.json()
    check(isinstance(data, dict), "Invalid request")
    sha, groups = data.get("sha"), data.get("groups")
    check(isinstance(sha, str) and catalog.SHA.fullmatch(sha), "Invalid hash")
    check(isinstance(groups, list) and len(groups) <= 256 and all(
        isinstance(s, str) and 0 < len(s.strip()) <= 1200 and "\n" not in s and "\r" not in s
        for s in groups), "Use up to 256 groups of 1200 characters each")
    groups = list(dict.fromkeys(catalog.words(groups)))
    with catalog.connect() as db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("""SELECT user_groups FROM assets WHERE sha=? AND EXISTS
            (SELECT 1 FROM files WHERE kind='loras' AND sha=?)""", (sha, sha)).fetchone()
        check(row, "Unknown LoRA")
        if json.loads(row["user_groups"]) != data.get("previous"):
            raise web.HTTPConflict(text="Triggers changed elsewhere. Reopen the model before saving.")
        db.execute("UPDATE assets SET user_groups=? WHERE sha=?", (json.dumps(groups), sha))
    return web.json_response({"groups": groups})


@routes.post(PREFIX + "/edit")
async def edit(request):
    data = await request.json()
    sha, notes, words = data.get("sha"), data.get("notes"), data.get("words")
    check(isinstance(sha,str) and catalog.SHA.fullmatch(sha), "Invalid hash")
    check(isinstance(notes,str) and len(notes) <= 20000, "Invalid notes")
    check(words is None or (isinstance(words,list) and len(words)<=256 and
          all(isinstance(s,str) and len(s)<=1200 for s in words)), "Invalid triggers")
    with catalog.connect() as db:
        if "words" in data:
            changed = db.execute("UPDATE assets SET notes=?,custom_words=? WHERE sha=?",
                (notes, None if words is None else json.dumps(catalog.words(words)), sha))
        else:
            changed = db.execute("UPDATE assets SET notes=? WHERE sha=?", (notes, sha))
        check(changed.rowcount, "Unknown model")
    return web.json_response({"ok":True})


@routes.post(PREFIX + "/cover/{sha}")
async def upload(request):
    sha = request.match_info["sha"]
    check(catalog.SHA.fullmatch(sha), "Invalid hash")
    with catalog.connect() as db:
        check(db.execute("SELECT 1 FROM files WHERE sha=?", (sha,)).fetchone(), "Unknown model")
    data = bytearray()
    async for part in request.content.iter_chunked(65536):
        check(len(data)+len(part)<=covers.LIMIT, "Cover exceeds 16 MiB")
        data.extend(part)
    try:
        await asyncio.to_thread(covers.store,sha,bytes(data),"manual")
    except ValueError as exc:
        raise web.HTTPBadRequest(text=str(exc))
    return web.json_response({"ok":True})


@routes.get(PREFIX + "/status")
async def status(request):
    return web.json_response(sync.status.copy(), headers={"Cache-Control":"no-store"})


@routes.post(PREFIX + "/sync")
async def start(request):
    data = await request.json()
    action, kind = data.get("action"), data.get("kind")
    if action == "stop":
        sync.cancel.set()
    else:
        check(action in ("smart","import","scan","verify","online","refresh"), "Invalid job")
        folder, name = data.get("folder",""), data.get("filename","")
        check(isinstance(folder,str) and isinstance(name,str), "Invalid scope")
        if kind == "all":
            check(action in ("smart","import","verify","scan") and not folder and not name, "Invalid library job")
        else:
            check(kind in catalog.KINDS, "Invalid type")
        if not sync.start(action,kind,folder,name):
            raise web.HTTPConflict(text="A catalog job is already running")
    return web.json_response(sync.status.copy())
