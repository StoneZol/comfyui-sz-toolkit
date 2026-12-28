"""In-memory state for iterate_mode scratch + promote-to-unique."""

from __future__ import annotations

from collections import OrderedDict
from dataclasses import dataclass, field
from threading import RLock

import numpy as np


@dataclass
class IterateSession:
    unique_id: str
    fmt: str
    filename_pattern: str
    quality: int
    lossless: bool
    png_compress_level: int
    effort: int
    remove_metadata: bool
    prompt: dict | None = None
    extra_pnginfo: dict | None = None
    width: int = 0
    height: int = 0
    preview_id: str | None = None
    # Browser-ready PNG for /sz_toolkit/saver/scratch
    last_bytes: bytes | None = field(default=None, repr=False)
    previous_preview_id: str | None = None
    previous_bytes: bytes | None = field(default=None, repr=False)
    # uint8 HWC pixels so promote can re-encode with different format/meta
    pixels: np.ndarray | None = field(default=None, repr=False)


_SESSIONS: dict[str, IterateSession] = {}
# Node numbers are local to a workflow. Only retain displaced Iterate frames,
# never a history of every generation. Bound the extra cache by count and bytes.
_INACTIVE: OrderedDict[tuple[str, str], IterateSession] = OrderedDict()
_LOCK = RLock()


def workflow_id(extra) -> str:
    workflow = extra.get("workflow") if isinstance(extra, dict) else None
    return str(workflow.get("id") or "") if isinstance(workflow, dict) else ""


def _size(session):
    return (session.pixels.nbytes if session.pixels is not None else 0) + len(session.last_bytes or b"")


def put_session(session: IterateSession) -> None:
    uid = str(session.unique_id)
    scope = workflow_id(session.extra_pnginfo)
    with _LOCK:
        old = _SESSIONS.get(uid)
        _INACTIVE.pop((uid, scope), None)
        if old and old.preview_id:
            previous_scope = workflow_id(old.extra_pnginfo)
            if previous_scope and previous_scope != scope:
                old.previous_preview_id = old.previous_bytes = None
                _INACTIVE[uid, previous_scope] = old
                while len(_INACTIVE) > 8 or sum(map(_size, _INACTIVE.values())) > 128 * 1024**2:
                    _INACTIVE.popitem(last=False)
        _SESSIONS[uid] = session


def get_session(unique_id: str, preview_id=None) -> IterateSession | None:
    uid = str(unique_id)
    with _LOCK:
        current = _SESSIONS.get(uid)
        if preview_id and (not current or current.preview_id != preview_id):
            for (key, _), other in _INACTIVE.items():
                if key == uid and other.preview_id == preview_id:
                    return other
        return current


def clear_session(unique_id: str) -> None:
    with _LOCK:
        _SESSIONS.pop(str(unique_id), None)
        for key in list(_INACTIVE):
            if key[0] == str(unique_id):
                del _INACTIVE[key]
