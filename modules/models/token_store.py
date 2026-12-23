"""Civitai credential for the local server. Never serialize the secret into graph data."""
import ctypes as ct
import os
from pathlib import Path
import tempfile

from .catalog import root


class _Blob(ct.Structure):
    _fields_ = [("length", ct.c_uint32), ("data", ct.c_void_p)]


def _dpapi(raw, encrypt):
    if os.name != "nt":
        raise OSError("Windows DPAPI unavailable")
    crypt = ct.WinDLL("crypt32", use_last_error=True)
    kernel = ct.WinDLL("kernel32", use_last_error=True)
    kernel.LocalFree.argtypes = [ct.c_void_p]
    kernel.LocalFree.restype = ct.c_void_p
    func = crypt.CryptProtectData if encrypt else crypt.CryptUnprotectData
    func.argtypes = [ct.POINTER(_Blob), ct.c_void_p, ct.c_void_p, ct.c_void_p,
                     ct.c_void_p, ct.c_uint32, ct.POINTER(_Blob)]
    func.restype = ct.c_int
    buf = ct.create_string_buffer(raw)
    src, dst = _Blob(len(raw), ct.addressof(buf)), _Blob()
    # CRYPTPROTECT_UI_FORBIDDEN, current Windows account scope.
    if not func(ct.byref(src), None, None, None, None, 1, ct.byref(dst)):
        raise ct.WinError(ct.get_last_error())
    try:
        return ct.string_at(dst.data, dst.length)
    finally:
        kernel.LocalFree(dst.data)


def path():
    return root() / "civitai.token"


def legacy():
    return root() / "civitai.dpapi"


def remove():
    legacy().unlink(missing_ok=True)
    path().unlink(missing_ok=True)


def status():
    return {"saved": path().is_file() or legacy().is_file(), "legacy": not path().is_file() and legacy().is_file(), "environment": bool(os.getenv("CIVITAI_API_TOKEN")),
            "supported": True}


def get():
    try:
        if path().is_file():
            return path().read_text("ascii").strip()
        raw = legacy().read_bytes()
    except FileNotFoundError:
        return os.getenv("CIVITAI_API_TOKEN", "").strip()
    try:
        return _dpapi(raw, False).decode("ascii")
    except (OSError, UnicodeError) as exc:
        raise RuntimeError("Cannot unlock Civitai token. Save it again in SZ Toolkit settings.") from exc


def save(value):
    if not isinstance(value, str) or not 1 <= len(value) <= 1024 or any(
            not 33 <= ord(c) <= 126 for c in value):
        raise ValueError("Paste only the API token, without spaces")
    raw = value.encode("ascii")
    dest = path()
    with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as tmp:
        tmp.write(raw)
    try:
        os.replace(tmp.name, dest)
        legacy().unlink(missing_ok=True)
    finally:
        Path(tmp.name).unlink(missing_ok=True)
