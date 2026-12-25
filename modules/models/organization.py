"""Local catalog organization. Never accept a client-supplied root or basename."""
import os
from pathlib import Path
import re
import sqlite3

import folder_paths
from aiohttp import web

from . import catalog, removal, sync


def duplicates():
    groups = {}
    seen = set()
    with catalog.connect() as db:
        rows = db.execute("""
            SELECT f.*, m.title, a.cover FROM files f
            JOIN assets a ON a.sha=f.sha
            LEFT JOIN versions v ON v.id=a.version LEFT JOIN models m ON m.id=v.model
            WHERE f.sha IN (SELECT sha FROM files GROUP BY sha HAVING COUNT(DISTINCT path)>1)
            ORDER BY f.size DESC, f.sha, f.kind, f.name COLLATE NOCASE""")
        for row in rows:
            kind, name = row["kind"], row["name"]
            full = folder_paths.get_full_path(kind, name)
            if not full:
                continue
            try:
                path = Path(full).resolve(strict=True)
                stat = path.stat()
            except (OSError, RuntimeError):
                continue
            if (str(path), stat.st_size, stat.st_mtime_ns) != (row["path"], row["size"], row["mtime"]):
                continue
            # One file exposed by two registries or hard links is not two copies.
            identity = (stat.st_dev, stat.st_ino) if stat.st_ino else path
            if identity in seen:
                continue
            seen.add(identity)
            sha = row["sha"]
            group = groups.setdefault(sha, dict(hash=sha, size=row["size"], title=row["title"],
                cover="/sz_toolkit/models/cover/"+row["cover"] if row["cover"] else "", files=[]))
            group["files"].append(dict(model_type=kind, filename=name, hash=sha))
    return {"groups": [item for item in groups.values() if len(item["files"]) > 1]}


def valid_part(part):
    return (part and part not in (".", "..") and part.casefold() != ".git"
            and part == part.rstrip(". ") and not re.search(r'[\\/:*?"<>|\x00-\x1f]', part)
            and not re.fullmatch(r"(?i)(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?", part))


def real_folder(path):
    return (not path.is_symlink() and not getattr(path, "is_junction", lambda: False)()
            and path.is_dir() and path.resolve(strict=True) == path)


def directory(root, folder):
    current = root
    for part in folder.split("/") if folder else ():
        if not valid_part(part):
            raise web.HTTPBadRequest(text="Invalid folder name.")
        current = current / part
        if not real_folder(current):
            raise web.HTTPConflict(text="Choose an existing folder without links.")
    return current


def relocate(source, dest):
    # Windows rename refuses existing destinations. POSIX rename can overwrite.
    if os.name == "nt":
        source.rename(dest)
    else:
        os.link(source, dest)
        try:
            source.unlink()
        except OSError:
            dest.unlink()
            raise


def organize(kind, name, sha, folder, new_folder, move):
    if not sync.lock.acquire(False):
        raise web.HTTPConflict(text="Model manager busy. Wait for the current job.")
    try:
        with catalog.connect() as db:
            source, size, mtime = removal.resolve(db, kind, name, sha)
            roots = [Path(p).resolve() for p in folder_paths.get_folder_paths(kind)]
            root = next((r for r in roots if source.is_relative_to(r) and source.relative_to(r) == Path(name)), None)
            if root is None:
                raise web.HTTPConflict(text="Cannot move through a linked folder.")
            current = source.parent.relative_to(root)
            if folder is None and not move:
                folder = current.as_posix() if current.parts else ""
            parent = directory(root, folder)
            if not move:
                children = sorted((p.name for p in parent.iterdir() if valid_part(p.name) and real_folder(p)),
                                  key=str.casefold)
                return dict(root=str(root), folder=folder, folders=children)
            if new_folder:
                if not valid_part(new_folder):
                    raise web.HTTPBadRequest(text="Enter a single folder name.")
                parent /= new_folder
            dest = parent / source.name
            relative = dest.relative_to(root)
            if dest == source:
                raise web.HTTPConflict(text="The model is already here.")
            if any(os.path.lexists(r / relative) for r in roots):
                raise web.HTTPConflict(text="This filename already exists in a registered folder. Nothing moved.")
            if db.execute("SELECT COUNT(*) FROM files WHERE path=?", (str(source),)).fetchone()[0] != 1:
                raise web.HTTPConflict(text="This file is shared by multiple catalog paths.")
            db.execute("BEGIN IMMEDIATE")
            if removal.resolve(db, kind, name, sha) != (source, size, mtime):
                raise web.HTTPConflict(text="File or directory changed. Refresh and retry.")
            db.execute("UPDATE files SET name=?,path=? WHERE kind=? AND name=? AND sha=?",
                       (str(relative), str(dest), kind, name, sha))
            db.execute("DELETE FROM digests WHERE path=?", (str(source),))
            db.execute("INSERT OR REPLACE INTO digests VALUES(?,?,?,?)", (str(dest), size, mtime, sha))
            directory(root, folder)
            if new_folder:
                parent.mkdir()
                if not real_folder(parent):
                    raise web.HTTPConflict(text="Destination changed. Choose the folder again.")
            relocate(source, dest)
            try:
                db.commit()
            except sqlite3.Error:
                relocate(dest, source)
                raise
            folder_paths.filename_list_cache.clear()
            return {"filename": str(relative)}
    except (OSError, sqlite3.Error, RuntimeError) as exc:
        raise web.HTTPConflict(text="Cannot access this location. Check permissions, name conflicts and open handles.") from exc
    finally:
        sync.lock.release()
