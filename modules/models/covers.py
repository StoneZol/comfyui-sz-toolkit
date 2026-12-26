"""Static thumbnails only. No writes in ComfyUI model folders."""
import hashlib
from io import BytesIO
import os
import logging
import re
from pathlib import Path
import tempfile
from urllib.parse import urlsplit

from PIL import Image, ImageOps

from .catalog import connect, root

LIMIT = 16 * 1024 * 1024
EXTENSIONS = (".png", ".jpg", ".jpeg", ".webp", ".preview.png", ".preview.jpg", ".preview.webp")


def media_url(url):
    try:
        u = urlsplit(url)
        return (u.scheme == "https" and u.hostname in ("image.civitai.com", "image.civitai.red", "blobs-b2.civitai.com")
                and u.username is None and u.password is None and u.port in (None, 443))
    except ValueError:
        return False


def candidates(images):
    def rank(img):
        return 0 if img.get("nsfwLevel") == 1 or img.get("nsfw") == "None" else 1

    for img in sorted(images, key=rank):
        url = img.get("url") or ""
        if not media_url(url):
            continue
        u = urlsplit(url)
        if str(img.get("type") or "image").lower() != "image":
            continue
        if Path(u.path).suffix.lower() in (".gif", ".mp4", ".webm", ".mov", ".m4v"):
            continue
        yield url


def preview_webp(data):
    if len(data) > LIMIT:
        raise ValueError("Cover exceeds 16 MiB")
    try:
        with Image.open(BytesIO(data), formats=("PNG","JPEG","WEBP","GIF")) as im:
            if im.width * im.height > 24000000 or getattr(im, "is_animated", False):
                raise ValueError("Choose a static image under 24 megapixels")
            im.thumbnail((512, 640), Image.Resampling.LANCZOS)
            clean = ImageOps.exif_transpose(im).convert("RGBA" if "A" in im.getbands() else "RGB")
            clean.info.clear()
            out = BytesIO()
            clean.save(out, format="WEBP", quality=85, method=5)
            return out.getvalue()
    except (OSError, SyntaxError, Image.DecompressionBombError) as exc:
        raise ValueError("Not a readable static image") from exc


def store(sha, data, origin):
    raw = preview_webp(data)
    filename = hashlib.sha256(raw).hexdigest() + ".webp"
    directory = root() / "covers"
    directory.mkdir(exist_ok=True)
    target = directory / filename
    # Serialize writers before touching the shared content-addressed preview.
    with connect() as db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("SELECT cover,origin FROM assets WHERE sha=?", (sha,)).fetchone()
        if not row or (origin != "manual" and row["origin"] == "manual"):
            return False
        previous = row["cover"]
        if not target.exists():
            with tempfile.NamedTemporaryFile(dir=directory, delete=False) as tmp:
                tmp.write(raw)
            try:
                os.replace(tmp.name, target)
            finally:
                Path(tmp.name).unlink(missing_ok=True)
        db.execute("UPDATE assets SET cover=?,origin=? WHERE sha=?", (filename,origin,sha))
        db.commit()
        # A previous cover can still belong to another hash. Recheck under lock
        # after committing so a failed update can never discard the old preview.
        if previous != filename:
            release_unused(db, previous)
    return True


def release_unused(db, previous):
    if re.fullmatch(r"[a-f0-9]{64}\.(?:png|webp)", previous or ""):
        db.execute("BEGIN IMMEDIATE")
        if not db.execute("SELECT 1 FROM assets WHERE cover=? LIMIT 1", (previous,)).fetchone():
            try:
                (root() / "covers" / previous).unlink(missing_ok=True)
            except OSError:
                logging.getLogger(__name__).warning("Could not release preview %s", previous)


def local_cover(path, sha):
    for suffix in EXTENSIONS:
        image = path.with_suffix(suffix)
        try:
            if image.is_file() and image.stat().st_size <= LIMIT:
                return store(sha, image.read_bytes(), "local")
        except (OSError, ValueError):
            continue
    return False
