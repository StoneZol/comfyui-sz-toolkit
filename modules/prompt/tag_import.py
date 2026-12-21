"""Import tag lists without extracting ZIP members to the filesystem."""
import asyncio
import csv
import io
import zipfile
from pathlib import PurePosixPath

from aiohttp import web
from .db import autocomplete as ac

UPLOAD = 32 * 1024**2
EXPANDED = 64 * 1024**2
MAX_TAGS = 500_000


def _files(name, data):
    if name.lower().endswith(".zip"):
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            entries = archive.infolist()
            if len(entries) > 1024:
                raise ValueError("Too many files in ZIP (maximum 1024)")
            left = EXPANDED
            for entry in entries:
                path = PurePosixPath(entry.filename)
                if entry.is_dir() or "__MACOSX" in path.parts or path.name.startswith("."):
                    continue
                if path.suffix.lower() not in (".csv", ".txt"):
                    continue
                if entry.file_size > left:
                    raise ValueError("Unpacked tag lists exceed 64 MiB")
                with archive.open(entry) as stream:
                    raw = stream.read(left + 1)
                left -= len(raw)
                if left < 0:
                    raise ValueError("Unpacked tag lists exceed 64 MiB")
                yield path.name, raw
    elif name.lower().endswith((".txt", ".csv")):
        yield name, data
    else:
        raise ValueError("Choose ZIP, TXT or CSV")


def import_tags(name, data, side):
    if side not in ("pos", "neg"):
        raise ValueError("Choose positive or negative")
    tags = set()
    buckets = set()
    files = 0
    for filename, raw in _files(name, data):
        files += 1
        text = raw.decode("utf-8-sig")
        if "\0" in text:
            raise ValueError("Expected UTF-8 text")
        is_csv = filename.lower().endswith(".csv")
        for i, row in enumerate(csv.reader(io.StringIO(text), strict=is_csv)):
            if not row:
                continue
            if is_csv and not i and row[0].strip().lower() in ("tag", "name", "tag_name"):
                continue
            for value in (row[:1] if is_csv else row):
                value = value.strip()
                if not value or len(value) < ac.MIN_SEGMENT_LEN:
                    continue
                if len(value) > 512:
                    raise ValueError("Tag exceeds 512 characters")
                tags.add(value)
                if len(tags) > MAX_TAGS:
                    raise ValueError("More than 500,000 unique tags")
    if not tags:
        raise ValueError("No tags found in TXT or CSV files")
    # Avoid creating thousands of single-letter databases from malformed input.
    for term in ac._terms(tags):
        buckets.add(ac.bucket_key(term))
        if len(buckets) > 512:
            raise ValueError("Too many distinct initial letters")
    return dict(ac.ingest_segments(side, tags), files=files, tags=len(tags))


async def upload(request):
    try:
        reader = await request.multipart()
        part = await reader.next()
        if part is None or not part.filename:
            raise ValueError("Missing file")
        data = bytearray()
        while chunk := await part.read_chunk(65536):
            data.extend(chunk)
            if len(data) > UPLOAD:
                raise ValueError("Upload exceeds 32 MiB")
        result = await asyncio.to_thread(import_tags, part.filename, data, request.query.get("side"))
        return web.json_response(result)
    except (ValueError, csv.Error, zipfile.BadZipFile, RuntimeError) as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except Exception:
        return web.json_response({"error": "Import failed. Check the file and dictionary storage."}, status=500)
