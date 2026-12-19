"""Explicit deletion of one verified ComfyUI model, serialized with catalog jobs."""
import hashlib
import logging
from pathlib import Path
import secrets
import time

import folder_paths
from aiohttp import web

from . import catalog, covers, sync

_pending = None


def resolve(db, kind, name, sha):
    row = db.execute("SELECT path,size,mtime FROM files WHERE kind=? AND name=? AND sha=?",
                     (kind, name, sha)).fetchone()
    if not row or name not in folder_paths.get_filename_list(kind):
        raise web.HTTPConflict(text="File not indexed. Scan its folder again.")
    full = folder_paths.get_full_path(kind, name)
    if not full or Path(full).is_symlink() or not Path(full).is_file():
        raise web.HTTPConflict(text="Missing file or symbolic link.")
    path = Path(full).resolve(strict=True)
    if not any(path.is_relative_to(Path(root).resolve()) for root in folder_paths.get_folder_paths(kind)):
        raise web.HTTPForbidden(text="File outside registered model directories.")
    if str(path) != row["path"] or sync.signature(path) != (row["size"], row["mtime"]):
        raise web.HTTPConflict(text="File changed. Scan its folder again.")
    return path, row["size"], row["mtime"]


def forget(db, path, sha):
    db.execute("DELETE FROM files WHERE path=?", (str(path),))
    db.execute("DELETE FROM digests WHERE path=?", (str(path),))
    if db.execute("SELECT 1 FROM files WHERE sha=?", (sha,)).fetchone():
        return None
    asset = db.execute("SELECT cover,version FROM assets WHERE sha=?", (sha,)).fetchone()
    if not asset:
        return None
    db.execute("DELETE FROM assets WHERE sha=?", (sha,))
    version = asset["version"]
    if version and not db.execute("SELECT 1 FROM assets WHERE version=?", (version,)).fetchone():
        db.execute("""DELETE FROM models WHERE id=(SELECT model FROM versions WHERE id=?)
                      AND NOT EXISTS (SELECT 1 FROM versions WHERE model=models.id AND id!=?)""",
                   (version, version))
        db.execute("DELETE FROM versions WHERE id=?", (version,))
    return asset["cover"]


def remove(kind, name, sha, ticket):
    global _pending
    if not sync.lock.acquire(False):
        raise web.HTTPConflict(text="Model manager busy. Wait for the current job.")
    try:
        with catalog.connect() as db:
            path, size, mtime = resolve(db, kind, name, sha)
            identity = (kind, name, sha, path, size, mtime)
            if ticket is None:
                nonce = secrets.token_hex(24)
                _pending = (nonce, identity, time.monotonic() + 120)
                return {"path": str(path), "size": size, "ticket": nonce}
            if (not _pending or _pending[:2] != (ticket, identity) or time.monotonic() > _pending[2]):
                raise web.HTTPConflict(text="Confirmation expired. Reopen the delete dialog.")
            _pending = None
            digest = hashlib.sha256()
            with path.open("rb") as stream:
                for block in iter(lambda: stream.read(4 << 20), b""):
                    digest.update(block)
            if digest.hexdigest() != sha:
                raise web.HTTPConflict(text="File hash changed. Rehash locally first.")
            db.execute("BEGIN IMMEDIATE")
            if resolve(db, kind, name, sha) != (path, size, mtime):
                raise web.HTTPConflict(text="File changed during verification.")
            cover = forget(db, path, sha)
            path.unlink()
            db.commit()
            folder_paths.filename_list_cache.clear()
            covers.release_unused(db, cover)
            logging.getLogger("SZ.Models").info("[SZ Models] Deleted %s %r", kind, name)
            return {"ok": True}
    except OSError as exc:
        raise web.HTTPConflict(text="Cannot access or delete file. Check permissions and open handles.") from exc
    finally:
        sync.lock.release()
