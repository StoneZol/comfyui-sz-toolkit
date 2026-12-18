"""Find additional installed files of a Civitai version without changing Toolkit's DB."""
from collections import defaultdict
from contextlib import closing
from functools import lru_cache
import hashlib
import logging
from pathlib import Path
import sqlite3
from urllib.parse import quote

import folder_paths


@lru_cache(maxsize=256)
def _digest(path, size, mtime_ns):
    # Only hash local candidates for extra published files, once per file revision.
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    stat = path.stat()
    if (stat.st_size, stat.st_mtime_ns) != (size, mtime_ns):
        raise OSError("LoRA changed while hashing")
    return digest.hexdigest()


def _candidates(database):
    # A version has one indexed path but its cached response can list several files.
    with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True, timeout=1)) as db:
        return db.execute("""
            SELECT lower(v.hash), f.value ->> '$.name', lower(f.value ->> '$.hashes.SHA256')
            FROM versions AS v, json_each(v.api_response, '$.files') AS f
            WHERE v.model_type = 'loras' AND v.local_path IS NOT NULL
              AND json_valid(v.api_response) AND json_array_length(v.api_response, '$.files') > 1
              AND f.type = 'object'
              AND lower(f.value ->> '$.hashes.SHA256') != lower(v.hash)
        """).fetchall()


def _cover(path, relative):
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        image = path.with_suffix(ext)
        if not image.is_file():
            continue
        name = Path(relative).with_suffix(ext)
        for i, root in enumerate(folder_paths.get_folder_paths("loras")):
            if (Path(root) / name).resolve() == image.resolve():
                return f"/api/experiment/models/preview/loras/{i}/{quote(name.as_posix(), safe='')}"
    return None


def resolve_files(database):
    by_name = defaultdict(dict)
    for source, name, sha in _candidates(database):
        if source and isinstance(name, str) and sha and len(sha) == 64:
            by_name[name.casefold()][sha] = source
    if not by_name:
        return []
    found = []
    for relative in folder_paths.get_filename_list("loras"):
        candidates = by_name.get(Path(relative).name.casefold())
        if not candidates:
            continue
        try:
            # Paths come exclusively from Comfy, never from downloaded JSON.
            full = folder_paths.get_full_path("loras", relative)
            if not full:
                continue
            path = Path(full)
            stat = path.stat()
            digest = _digest(path, stat.st_size, stat.st_mtime_ns)
            if digest in candidates:
                found.append(dict(filename=relative, hash=digest, source=candidates[digest],
                                  local_cover_path=_cover(path, relative)))
        except OSError:
            continue
    return found


def extra_files():
    from ..prompt.routes import _find_toolkit_db

    root = Path(folder_paths.base_path) / "custom_nodes"
    db = root / "civitai-toolkit" / "data" / "civitai_helper.db"
    if not db.is_file():
        other = _find_toolkit_db()
        if not other:
            return []
        db = Path(other)
    try:
        return resolve_files(db.absolute())
    except (OSError, sqlite3.Error):
        logging.getLogger(__name__).warning("Could not read optional Toolkit file list", exc_info=True)
        return []
