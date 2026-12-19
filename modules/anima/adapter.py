"""Anima header inspection and in-memory block mapping. No Comfy imports."""
from functools import lru_cache
import json
import re
from pathlib import Path
from collections import deque
from safetensors import safe_open

MAPS = Path(__file__).with_name("mapping")
BLOCK = re.compile(r"(?:^|[._])blocks[._](\d+)(?=[._])")


def block(key):
    if "llm_adapter" not in key:
        return BLOCK.search(key)


INSPECTOR_REVISION = 1
INSPECT_KINDS = ("loras", "checkpoints", "diffusion_models")


def map_revision():
    return tuple((path, *signature(path)) for path in sorted(MAPS.glob("expand_manifest_*.json")))


def mappings():
    return _load_maps(map_revision())


@lru_cache(maxsize=2)
def _load_maps(revision):
    graph = {}
    for path, _, _ in revision:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        a, b = data["old_block_count"], data["new_block_count"]
        excluded = set(data["insertion_positions"])
        keep = tuple(i for i in range(b) if i not in excluded)
        if not (0 < a < b and len(keep) == a and len(excluded) == b-a and len(data["insertion_positions"]) == b-a):
            raise ValueError(f"Bad block map: {path.name}")
        if graph.setdefault(a, {}).setdefault(b, keep) != keep:
            raise ValueError(f"Conflicting map: {path.name}")
        graph.setdefault(b, {})
    if not graph:
        raise ValueError("No Anima block maps installed")
    return graph


def route(graph, source, target):
    edges = tuple((a, b, ids) for a, links in graph.items() for b, ids in links.items())
    return _route(edges, source, target)


@lru_cache(maxsize=64)
def _route(edges, source, target):
    graph = {}
    for a, b, ids in edges:
        graph.setdefault(a, {})[b] = ids
    low, high = sorted((source, target))
    queue = deque([(low, tuple(range(low)))])
    seen = set()
    while queue:
        size, ids = queue.popleft()
        if size == high:
            return dict(enumerate(ids)) if source <= target else dict(zip(ids, range(low)))
        if size not in seen:
            seen.add(size)
            for nxt, table in graph.get(size, {}).items():
                if nxt <= high:
                    queue.append((nxt, tuple(table[i] for i in ids)))
    raise ValueError(f"No Anima map for {source} -> {target}")


def prepare_routes():
    graph = mappings()
    for source in graph:
        for target in graph:
            if source < target:
                try:
                    route(graph, source, target)
                except ValueError:
                    continue  # Disconnected layouts are not remap targets.


def indices(keys):
    return {int(m[1]) for k in keys if (m := block(k))}


def detect(keys, graph):
    ids = indices(keys)
    # A sparse adapter's last index alone is not reliable.
    return len(ids) if len(ids) in graph and ids == set(range(len(ids))) else None


def translate(sd, source, target, graph, reverse=False):
    if source == target:
        return sd, 0, 0
    if source > target and not reverse:
        raise ValueError(f"{source} -> {target} needs experimental_reverse (lossy)")
    table = route(graph, source, target)
    out = {}
    dropped = set()
    for key, tensor in sd.items():
        m = block(key)
        if m:
            i = int(m[1])
            if i >= source:
                raise ValueError(f"Block {i} outside declared {source} blocks")
            if i not in table:
                dropped.add(i)
                continue
            key = key[:m.start(1)] + str(table[i]) + key[m.end(1):]
        if key in out:
            raise ValueError(f"Duplicate target: {key}")
        out[key] = tensor
    if not indices(out):
        raise ValueError("No compatible diffusion blocks remain")
    return out, len(dropped), len(sd)-len(out)


def signature(path):
    stat = path.stat()
    return [stat.st_size, stat.st_mtime_ns]


_ANIMA = re.compile(r"(?:^|[^a-z0-9])anima(?=$|[^a-z]|v?\d)", re.I)


@lru_cache(maxsize=256)
def _inspect_header(path, sha, size, mtime):
    # The cache identity includes the indexed file generation. Never retain tensors or key lists.
    with safe_open(path, framework="numpy") as sf:
        meta = sf.metadata() or {}
        keys = set(sf.keys())
    return inspect_header(keys, meta)


def inspect_header(keys, meta):
    declared = any(_ANIMA.search(meta.get(field, "")) for field in
                   ("modelspec.architecture", "ss_base_model_version", "ss_model_architecture"))
    # Same pair of weights used by ComfyUI to distinguish Anima from Cosmos Predict2.
    suffix = "blocks.0.mlp.layer1.weight"
    native = any(k[:-len(suffix)] + "llm_adapter.blocks.0.cross_attn.q_proj.weight" in keys
                 for k in keys if k.endswith(suffix))
    ids = indices(keys)
    count = len(ids) if ids and ids == set(range(len(ids))) else None
    return {"revision": INSPECTOR_REVISION, "confirmed": declared or native, "blocks": count}


def current_profile(profile):
    return isinstance(profile, dict) and profile.get("revision") == INSPECTOR_REVISION


def compatibility(kind, path, sha, size, mtime, base, profile=None):
    """Report only confirmed Anima families. Block counts alone are insufficient."""
    if kind not in INSPECT_KINDS or path.suffix.lower() != ".safetensors":
        return None
    try:
        if signature(path) != [size, mtime]:
            return None
        if not current_profile(profile):
            profile = _inspect_header(path, sha, size, mtime)
        count = profile["blocks"]
        if not profile["confirmed"] and not _ANIMA.search(base or ""):
            return None
        if signature(path) != [size, mtime]:
            return None
    except Exception:
        # A missing or unreadable local header must not prevent opening the details dialog.
        return None
    info = {"architecture": "Anima", "blocks": count, "native": None, "targets": [], "sources": []}
    if not count:
        return info
    try:
        graph = mappings()
    except (OSError, ValueError, KeyError, TypeError):
        return info
    if count not in graph:
        return info
    info["native"] = count
    for other in sorted(graph):
        source, target = (count, other) if kind == "loras" else (other, count)
        if source >= target:
            continue
        try:
            route(graph, source, target)
        except ValueError:
            continue
        info["targets" if kind == "loras" else "sources"].append(other)
    return info
