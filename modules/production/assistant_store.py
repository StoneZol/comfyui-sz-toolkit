"""Local working drafts by production ID and immutable library snapshots."""
import asyncio
from contextlib import closing
from ipaddress import ip_address
import json
from pathlib import Path
import re
import sqlite3
from uuid import uuid4

from aiohttp import web
from server import PromptServer

from ...core.storage import data_dir


def snapshot(data):
    path = Path(data_dir("production")) / "assistant.sqlite"
    with closing(sqlite3.connect(path, timeout=10)) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS drafts(id TEXT PRIMARY KEY, payload TEXT NOT NULL)")
        working = data.get("working")
        if "working" in data:
            if not isinstance(working, str) or not re.fullmatch("[0-9a-f]{32}", working):
                raise ValueError("Invalid working draft ID")
            db.execute("CREATE TABLE IF NOT EXISTS working(id TEXT PRIMARY KEY, payload TEXT NOT NULL)")
        if "state" in data:
            state = data["state"]
            if not isinstance(state, dict) or not isinstance(state.get("scenes"), list):
                raise ValueError("Invalid assistant state")
            payload = json.dumps(state, ensure_ascii=False)
            if len(payload.encode()) > 8 * 1024 * 1024:
                raise ValueError("Assistant snapshot exceeds 8 MiB")
            if working:
                db.execute("INSERT OR REPLACE INTO working VALUES (?,?)", (working, payload))
                return {"id": working}
            key = uuid4().hex
            db.execute("INSERT INTO drafts VALUES (?,?)", (key, payload))
            return {"id": key}
        key = working or data.get("id")
        if not isinstance(key, str) or not re.fullmatch("[0-9a-f]{32}", key):
            raise ValueError("Invalid assistant snapshot ID")
        sql = "SELECT payload FROM working WHERE id=?" if working else "SELECT payload FROM drafts WHERE id=?"
        row = db.execute(sql, (key,)).fetchone()
        if not row:
            if working and data.get("optional") is True:
                return {"state": None}
            raise ValueError("Assistant snapshot not found on this computer.")
        return {"state": json.loads(row[0])}


@PromptServer.instance.routes.post("/sz_toolkit/production/assistant/state")
async def assistant_state(request):
    if (not ip_address(request.remote or "0.0.0.0").is_loopback or
            request.headers.get("Sec-Fetch-Site") == "cross-site" or request.content_type != "application/json"):
        raise web.HTTPForbidden()
    try:
        data = await request.json()
        if not isinstance(data, dict):
            raise ValueError("Expected an object")
        result = await asyncio.to_thread(snapshot, data)
        return web.json_response(result, headers={"Cache-Control": "no-store"})
    except ValueError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except (OSError, sqlite3.Error):
        return web.json_response({"error": "Cannot access local assistant database."}, status=500)
