"""Resolve SZ text links in the file's API prompt without editing the workflow."""
from ...prompt.nodes import _parse_blocks, compose_side

_TEXT_FIELDS = ("text", "text_g", "text_l", "clip_l", "clip_g", "t5xxl")


def _link(value):
    return (isinstance(value, (tuple, list)) and len(value) == 2
            and isinstance(value[0], (str, int)) and isinstance(value[1], int))


def _ancestors(graph, saver_id):
    """Limit processing to the image branch feeding this saver."""
    if saver_id is None or str(saver_id) not in graph:
        return graph.keys()
    pending = [str(saver_id)]
    seen = set()
    while pending:
        key = pending.pop()
        if key in seen or key not in graph:
            continue
        seen.add(key)
        inputs = graph[key].get("inputs", {})
        pending.extend(str(v[0]) for v in inputs.values() if _link(v))
    return seen


def _cached_text(execution_list, key, slot):
    """Comfy stores one list per socket. Never guess which of several strings won."""
    cache = getattr(execution_list, "output_cache", None)
    lookup = getattr(cache, "get_local", None)
    if not callable(lookup):
        return None
    try:
        entry = lookup(key)
        if entry is None:
            return None
        values = entry.outputs[slot]
        if isinstance(values, (list, tuple)) and values and isinstance(values[0], str) and all(
            isinstance(v, str) and v == values[0] for v in values
        ):
            return values[0]
        return _AMBIGUOUS
    except (AttributeError, IndexError, KeyError, TypeError):
        return None


_AMBIGUOUS = object()


def encoder_prompt(prompt, saver_id=None, execution_list=None):
    if not isinstance(prompt, dict) or not prompt:
        return prompt

    # (resolved text, depends on an SZ manager). Leave unrelated links alone.
    unknown = (None, False)
    memo = {}

    def resolve(value, depth=0):
        if isinstance(value, str):
            return value, False
        if not _link(value) or depth > 64:
            return unknown
        key, slot = str(value[0]), value[1]
        ref = (key, slot)
        if ref in memo:
            return memo[ref]
        memo[ref] = unknown  # guard against cycles
        node = prompt.get(key, {})
        kind = node.get("class_type", "")
        args = node.get("inputs", {})

        def field(name, default=None):
            return resolve(args.get(name, default), depth + 1)

        if kind == "SZPromptManager" and slot in (0, 1):
            text = _cached_text(execution_list, key, slot)
            if text is _AMBIGUOUS:
                return unknown
            if text is not None:
                memo[ref] = (text, True)
            elif "blocks_data" in args:
                # A cached manager may not execute on a new seed.
                blocks = _parse_blocks(args["blocks_data"])
                if not blocks or not all(isinstance(block, dict) for block in blocks):
                    return unknown
                external, _ = field(("external_pos", "external_neg")[slot], "")
                text = compose_side(blocks, slot, external)
                if text is not None:
                    memo[ref] = (text, True)
        elif slot == 0 and kind == "StringConcatenate":
            a, b, delim = field("string_a"), field("string_b"), field("delimiter", "")
            if all(item[0] is not None for item in (a, b, delim)):
                memo[ref] = (delim[0].join((a[0], b[0])), a[1] or b[1] or delim[1])
        elif slot == 0 and kind in ("PrimitiveString", "PrimitiveStringMultiline"):
            memo[ref] = field("value")
        elif slot == 0 and kind == "Reroute" and len(args) == 1:
            memo[ref] = resolve(next(iter(args.values())), depth + 1)
        elif kind:
            # External string from a custom node, only when actually evaluated.
            text = _cached_text(execution_list, key, slot)
            if isinstance(text, str):
                memo[ref] = (text, False)
        return memo[ref]

    result = prompt.copy()
    for key in _ancestors(prompt, saver_id):
        node = prompt[key]
        if not node.get("class_type", "").startswith("CLIPTextEncode"):
            continue
        inputs = node.get("inputs", {})
        changes = {}
        for name in _TEXT_FIELDS:
            if _link(inputs.get(name)):
                text, managed = resolve(inputs[name])
                if managed:
                    changes[name] = text
        if changes:
            result[key] = {**node, "inputs": {**inputs, **changes}}
    return result
