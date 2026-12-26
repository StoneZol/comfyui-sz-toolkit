"""Named parameter builds. States keep disconnected bindings until explicitly deleted."""
import json
import math
import sqlite3
from contextlib import closing

from .db import _connect, _lock
from ....core.lora_links import linked_loras

MAX_FIELDS = 128


def scalar(field):
    typ, value = field.get("type"), field.get("value")
    if typ == "INT" and type(value) is int:
        return value
    if typ == "FLOAT" and type(value) in (float, int) and math.isfinite(value):
        return float(value)
    if typ == "BOOLEAN" and isinstance(value, bool):
        return value
    if typ == "STRING" and isinstance(value, str):
        return value
    if typ == "COMBO" and (isinstance(value, (str, bool, int)) or
                           isinstance(value, float) and math.isfinite(value)):
        return value
    raise ValueError(f"Invalid parameter value for {typ}")


def outputs(fields):
    if not isinstance(fields, list) or len(fields) > MAX_FIELDS:
        raise ValueError("Invalid parameter count")
    result = []
    for field in fields:
        if not isinstance(field, dict) or field.get("invalid"):
            raise ValueError("Unavailable parameter option. Check SZ Parameter Manager.")
        result.append(scalar(field))
    return tuple(result + [0.0] * (MAX_FIELDS - len(result)))


def text(value, limit=120):
    if not isinstance(value, str) or not value.strip() or len(value) > limit:
        raise ValueError(f"Expected a name of 1–{limit} characters")
    return value.strip()


def validate(states):
    if not isinstance(states, list) or not 1 <= len(states) <= 128:
        raise ValueError("A preset needs 1–128 states")
    names = set()
    for state in states:
        if not isinstance(state, dict):
            raise ValueError("Invalid state")
        name = text(state.get("name")).casefold()
        if name in names:
            raise ValueError("Duplicate state name")
        names.add(name)
        if "linkedLoras" in state:
            state["linkedLoras"] = linked_loras(state["linkedLoras"])
        fields = state.get("fields")
        if not isinstance(fields, list) or not 1 <= len(fields) <= 512:
            raise ValueError("Invalid state fields")
        ids = set()
        for field in fields:
            if not isinstance(field, dict):
                raise ValueError("Invalid parameter")
            key = text(field.get("id"), 1024)
            if key in ids:
                raise ValueError("Duplicate binding")
            ids.add(key)
            text(field.get("name"), 256)
            scalar(field)
    data = json.dumps(states, ensure_ascii=False, allow_nan=False)
    if len(data.encode()) > 2_000_000:
        raise ValueError("Preset too large")
    return data


def listing(*, group=False):
    table = "parameter_group_builds" if group else "parameter_builds"
    with _lock, closing(_connect()) as db:
        return [dict(id=r["id"], name=r["name"], revision=r["revision"], states=json.loads(r["states"]))
                for r in db.execute(f"SELECT * FROM {table} ORDER BY name COLLATE NOCASE")]


def change(payload, delete=False, *, group=False):
    table = "parameter_group_builds" if group else "parameter_builds"
    key, revision = payload.get("id"), payload.get("revision")
    if delete or key is not None:
        if type(key) is not int or type(revision) is not int:
            raise ValueError("Missing preset revision")
    if not delete:
        name, states = text(payload.get("name")), validate(payload.get("states"))
    with _lock, closing(_connect()) as db, db:
        try:
            if delete:
                cursor = db.execute(f"DELETE FROM {table} WHERE id=? AND revision=?", (key, revision))
            elif key is None:
                cursor = db.execute(f"INSERT INTO {table}(name,states) VALUES(?,?)", (name, states))
                key, revision = cursor.lastrowid, 0
            else:
                cursor = db.execute(f"""UPDATE {table} SET name=?, states=?, revision=revision+1
                    WHERE id=? AND revision=?""", (name, states, key, revision))
        except sqlite3.IntegrityError as exc:
            raise ValueError("This preset name already exists") from exc
        if not cursor.rowcount:
            raise ValueError("Preset changed or removed. Reload it before saving.")
        return dict(id=key, revision=revision+1)
