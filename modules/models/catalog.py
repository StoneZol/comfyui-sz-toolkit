"""SQLite catalog. Locations, content, and Civitai versions have different identities."""
import json
import re
import sqlite3
import time
from contextlib import contextmanager, closing
from pathlib import Path

from ...core.storage import data_dir

KINDS = ("loras", "checkpoints", "diffusion_models", "embeddings", "vae", "text_encoders", "hypernetworks", "ultralytics")
SHA = re.compile(r"[0-9a-f]{64}")
SCHEMA = """
CREATE TABLE IF NOT EXISTS models(id INTEGER PRIMARY KEY, title TEXT, tags TEXT, description TEXT);
CREATE TABLE IF NOT EXISTS versions(id INTEGER PRIMARY KEY, model INTEGER, name TEXT, base TEXT,
    words TEXT, description TEXT, images TEXT, stats TEXT, updated INTEGER);
CREATE TABLE IF NOT EXISTS assets(sha TEXT PRIMARY KEY, version INTEGER, local TEXT DEFAULT '{}',
    custom_words TEXT, notes TEXT DEFAULT '', cover TEXT, origin TEXT, checked INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS files(kind TEXT, name TEXT, path TEXT, size INTEGER, mtime INTEGER,
    sha TEXT, PRIMARY KEY(kind,name));
CREATE INDEX IF NOT EXISTS files_by_sha ON files(sha);
CREATE TABLE IF NOT EXISTS digests(path TEXT PRIMARY KEY, size INTEGER, mtime INTEGER, sha TEXT);
CREATE TABLE IF NOT EXISTS scanned(kind TEXT PRIMARY KEY);
"""


def root():
    return Path(data_dir("catalog"))


@contextmanager
def connect():
    with closing(sqlite3.connect(root() / "catalog.sqlite", timeout=10)) as db:
        db.row_factory = sqlite3.Row
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if version == 0:
            db.execute("PRAGMA journal_mode=WAL")
            db.executescript(SCHEMA)
        if version < 2:
            with db:
                db.execute("BEGIN IMMEDIATE")
                if db.execute("PRAGMA user_version").fetchone()[0] < 2:
                    db.execute("ALTER TABLE assets ADD COLUMN user_groups TEXT NOT NULL DEFAULT '[]'")
                    db.execute("PRAGMA user_version=2")
        with db:
            yield db


def local_for_path(path):
    """Reuse header data only while the registered path and file generation match."""
    stat = path.stat()
    with connect() as db:
        row = db.execute("""SELECT a.local FROM digests d JOIN assets a ON d.sha=a.sha
            WHERE d.path=? AND d.size=? AND d.mtime=?""",
            (str(path.resolve()), stat.st_size, stat.st_mtime_ns)).fetchone()
    return json.loads(row["local"]) if row else {}


def known_hashes():
    with connect() as db:
        return {(r["path"], r["size"], r["mtime"]): r["sha"] for r in db.execute("SELECT * FROM digests")}


def words(value):
    if isinstance(value, str):
        value = [value]
    return [s.strip() for s in value if isinstance(s, str) and s.strip()] if isinstance(value, list) else []


def ingest(db, data, primary, legacy=False):
    """Import one API record, including sibling hashes. Keep user overrides separate."""
    model = data.get("model") or {}
    mid, vid = int(data.get("modelId") or model.get("id") or 0), int(data.get("id") or 0)
    if not mid or not vid:
        return False
    verb = "IGNORE" if legacy else "REPLACE"
    # A missing field in a version response must not erase the parent description.
    db.execute(f"""INSERT OR {verb} INTO models VALUES(?,?,?,
        COALESCE(NULLIF(?, ''), (SELECT description FROM models WHERE id=?), ''))""", (
        mid, model.get("name") or "", json.dumps(words(model.get("tags"))),
        data.get("model_description") or model.get("description") or "", mid))
    images = [{k: img.get(k) for k in ("url", "type", "nsfwLevel", "nsfw")}
              for img in (data.get("images") or []) if isinstance(img, dict) and isinstance(img.get("url"), str)]
    db.execute(f"INSERT OR {verb} INTO versions VALUES(?,?,?,?,?,?,?,?,?)", (
        vid, mid, data.get("name") or "", data.get("baseModel") or "",
        json.dumps(words(data.get("trainedWords"))),
        data.get("version_description") or data.get("description") or "",
        json.dumps(images), json.dumps(data.get("stats") or {}), int(time.time())))
    hashes = {primary.lower()}
    for f in data.get("files") or []:
        if isinstance(f, dict) and isinstance(f.get("hashes"), dict):
            hashes.add(str(f["hashes"].get("SHA256", "")).lower())
    for sha in hashes:
        if SHA.fullmatch(sha):
            db.execute("""INSERT INTO assets(sha,version) VALUES(?,?)
                ON CONFLICT(sha) DO UPDATE SET version=excluded.version
                WHERE assets.version IS NULL OR ?""", (sha, vid, not legacy))
    return True


def import_toolkit(database):
    count = errors = 0
    with closing(sqlite3.connect(database.absolute().as_uri() + "?mode=ro", uri=True)) as src, connect() as db:
        for sha, payload in src.execute("SELECT hash,api_response FROM versions WHERE api_response IS NOT NULL"):
            try:
                data = json.loads(payload)
                if isinstance(data, dict) and ingest(db, data, sha, legacy=True):
                    count += 1
            except (TypeError, ValueError, AttributeError, sqlite3.DataError, sqlite3.InterfaceError):
                errors += 1
    return count, errors


def description_html(text):
    if not text:
        return ""
    try:
        from markdown_it import MarkdownIt
    except ImportError:
        from html import escape
        return "<pre>" + escape(text) + "</pre>"
    # The client rebuilds an allowlisted subtree. This output may contain raw Civitai HTML.
    return MarkdownIt("commonmark", {"breaks": True}).enable(["table", "strikethrough"]).render(text)


def display_base(remote, local):
    """Unify known catalog labels without rewriting metadata or guessing variants."""
    base = (remote or "").strip() or (local or "").strip()
    if base.casefold() in {"anima", "anima/lora"}:
        return "Anima"
    return base


def listing(kind, sha=None, live=False, descriptions=False):
    with connect() as db:
        ready = bool(db.execute("SELECT 1 FROM scanned WHERE kind=?", (kind,)).fetchone())
        query = """SELECT f.kind,f.name,f.sha,f.size,f.path,f.mtime,a.cover,a.origin,a.notes,a.custom_words,a.user_groups,a.local,
            v.id AS vid,v.model AS mid,v.name AS version,v.base,v.words,v.description AS info,v.stats,
            m.title,m.tags,m.description FROM files f JOIN assets a ON f.sha=a.sha
            LEFT JOIN versions v ON v.id=a.version LEFT JOIN models m ON m.id=v.model
            WHERE f.kind=?"""
        rows = db.execute(query + (" AND f.sha=?" if sha else "") + " ORDER BY f.name COLLATE NOCASE",
                          (kind,sha) if sha else (kind,))
        result = []
        for r in rows:
            local = json.loads(r["local"])
            override = r["custom_words"]
            trained = json.loads(override) if override is not None else (
                json.loads(r["words"] or "[]") or local.get("words", []))
            item = dict(filename=r["name"], model_type=kind, hash=r["sha"], size=r["size"],
                        model_id=r["mid"], version_id=r["vid"], version_name=r["version"] or "",
                        civitai_model_name=r["title"] or local.get("title",""),
                        trained_words=trained, user_groups=json.loads(r["user_groups"]), tags=json.loads(r["tags"] or "[]"),
                        base_model=display_base(r["base"], local.get("base")), custom=override is not None,
                        notes=r["notes"], cover_origin=r["origin"],
                        local_cover_path=("/sz_toolkit/models/cover/" + r["cover"]) if r["cover"] else "")
            if descriptions:
                item.update(model_description=r["description"] or local.get("description") or "",
                            version_description=r["info"] or "")
            if sha:
                item.update(author_groups=json.loads(r["words"] or "[]"),
                            model_description=r["description"] or local.get("description",""),
                            version_description=r["info"] or "", civitai_stats=json.loads(r["stats"] or "{}"))
                item["descriptions"] = {key: description_html(item[key + "_description"])
                                        for key in ("model", "version") if item[key + "_description"]}
                if kind in ("loras", "checkpoints", "diffusion_models"):
                    from ..anima.adapter import compatibility
                    import folder_paths
                    current = folder_paths.get_full_path(kind, r["name"])
                    try:
                        stat = Path(current).stat() if current else None
                        item["file_changed"] = (not stat or str(Path(current).resolve()) != r["path"]
                                                or (stat.st_size, stat.st_mtime_ns) != (r["size"], r["mtime"]))
                    except OSError:
                        item["file_changed"] = True
                    if not item["file_changed"]:
                        info = compatibility(kind, Path(current), sha, r["size"], r["mtime"], item["base_model"], local.get("anima"))
                        if info:
                            item["compatibility"] = info
            result.append(item)
    if live and not sha:
        # The sidebar is a view of ComfyUI's current registry, including new files.
        import folder_paths
        saved = {item["filename"]:item for item in result}
        result = [saved.get(name) or dict(filename=name, model_type=kind)
                  for name in folder_paths.get_filename_list(kind)]
    return {"ready": ready, "models": result}
