"""Resolve encoder text in file metadata without editing the running graph."""
import json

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

    # Executor cache keys can contain local paths and float("nan"), which
    # invalidates the entire prompt chunk for strict JSON readers.
    result = {key: {k: v for k, v in node.items() if k != "is_changed"}
              if isinstance(node, dict) and "is_changed" in node else node
              for key, node in prompt.items()}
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
            result[key] = {**result[key], "inputs": {**inputs, **changes}}
    return result


def shot_metadata(prompt, extra, saver_id, execution_list=None):
    """Mirror executed CLIP text for readers that inspect only workflow widgets."""
    prompt = encoder_prompt(prompt, saver_id, execution_list)
    workflow = extra.get("workflow") if isinstance(extra, dict) else None
    if not prompt or not isinstance(workflow, dict) or not isinstance(workflow.get("nodes"), list):
        return prompt, extra
    branch = _ancestors(prompt, saver_id)
    nodes = workflow["nodes"].copy()
    for i, node in enumerate(nodes):
        if not isinstance(node, dict) or node.get("type") != "CLIPTextEncode":
            continue
        key = str(node.get("id"))
        if key not in branch or prompt[key].get("class_type") != "CLIPTextEncode":
            continue
        text = prompt[key].get("inputs", {}).get("text")
        if not isinstance(text, str):
            continue
        # Native CLIPTextEncode has one text widget, even if wired to a manager.
        # Preserve its socket and links so subsequent edits still flow through.
        values = node.get("widgets_values") or []
        if isinstance(values, list):
            nodes[i] = {**node, "widgets_values": [text, *values[1:]]}
    return prompt, {**extra, "workflow": {**workflow, "nodes": nodes}}


def shot_parameters(prompt, saver_id, width, height):
    """Plain PNG infotext for a single sampler with unambiguous encoder text."""
    branch = _ancestors(prompt, saver_id)
    samplers = [prompt[k]["inputs"] for k in branch
                if prompt[k].get("class_type") in ("KSampler", "KSamplerAdvanced")
                and isinstance(prompt[k].get("inputs"), dict)]
    if len(samplers) != 1:
        return None
    sampler = samplers[0]

    def text(side):
        source = sampler.get(side)
        if _link(source):
            encoder = prompt.get(str(source[0]), {})
            if encoder.get("class_type") == "CLIPTextEncode":
                return encoder.get("inputs", {}).get("text")

    positive, negative = text("positive"), text("negative")
    if not isinstance(positive, str) or not isinstance(negative, str):
        return None

    def scalar(value):
        if _link(value):
            node = prompt.get(str(value[0]), {})
            if node.get("class_type") != "SZValuePresets" or value[1] < 0:
                return None
            try:
                fields = json.loads(node["inputs"]["fields_json"])["fields"]
                value = fields[value[1]]["value"]
            except (TypeError, ValueError, KeyError, IndexError):
                return None
        return value if isinstance(value, (str, int, float)) else None

    parts = []
    for label, key in (("Steps", "steps"), ("Sampler", "sampler_name"),
                       ("Schedule type", "scheduler"), ("CFG scale", "cfg"),
                       ("Seed", "seed" if "seed" in sampler else "noise_seed")):
        value = scalar(sampler.get(key))
        if value is not None:
            parts.append(f"{label}: {value}")
    parts.append(f"Size: {width}x{height}")
    return f"{positive}\nNegative prompt: {negative}\n" + ", ".join(parts)
