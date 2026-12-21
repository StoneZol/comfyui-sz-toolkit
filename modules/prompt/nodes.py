"""SZ Prompt Manager — stack prompt groups and join positive / negative strings."""

import json
import re

DEFAULT_SEPARATOR = ", "
# Keep in sync with js/pc/external.js
EXTERNAL_GROUP_ID = "pc_external_7f3a9c2e-4b1d-4e8a-9f06-1a2b3c4d5e6f"


def _normalize_prompt(text: str) -> str:
    if not text:
        return ""
    s = str(text).strip()
    s = re.sub(r"[ \t\r\n]+", " ", s)
    s = re.sub(r"\s*,\s*", ", ", s)
    s = re.sub(r"(,\s*){2,}", ", ", s)
    s = s.strip(" ,")
    s = re.sub(r"\.{4,}", "...", s)
    s = re.sub(r"(?<!\.)\.\.(?!\.)", ".", s)
    s = re.sub(r"!{2,}", "!", s)
    s = re.sub(r"\?{2,}", "?", s)
    return s.strip()


def _join_fields(parts, separator: str) -> str:
    chunks = []
    for part in parts:
        cleaned = _normalize_prompt(part)
        if cleaned:
            chunks.append(cleaned)
    if not chunks:
        return ""
    return _normalize_prompt(separator.join(chunks))


def _parse_blocks(raw) -> list:
    if not raw:
        return []
    try:
        data = json.loads(raw) if isinstance(raw, str) else raw
    except Exception:
        return []
    if isinstance(data, list):
        return data
    if isinstance(data, dict) and isinstance(data.get("groups"), list):
        return data["groups"]
    return []


def compose_side(blocks, slot, external=""):
    """Use the same joining rules for execution and cached prompt metadata."""
    field = ("positive", "negative")[slot]
    parts = []
    for block in blocks:
        if block.get("enabled", True) is False:
            continue
        if str(block.get("id") or "") == EXTERNAL_GROUP_ID:
            if external is None:
                return None  # An upstream computation could not be reconstructed.
            parts.append(external)
        else:
            parts.append(block.get(field, "") or "")
    return _join_fields(parts, DEFAULT_SEPARATOR)


# Advertise one socket. LiteGraph adds numbered sockets as links are made.
_STACK = ("SZ_LORA_STACK", {"lazy": True, "rawLink": True})


class _PromptInputs(dict):
    def __contains__(self, key):
        return super().__contains__(key) or (
            isinstance(key, str) and key.startswith("lora_stack_") and key[11:].isdigit()
        )

    def __missing__(self, key):
        if key in self:
            return _STACK
        raise KeyError(key)


class SZPromptManager:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "optional": _PromptInputs({
                "external_pos": ("STRING", {"forceInput": True, "default": ""}),
                "external_neg": ("STRING", {"forceInput": True, "default": ""}),
                "lora_stack": _STACK,
                "producer": ("SZ_PROJECT",),
            }),
            "hidden": {
                "blocks_data": ("STRING", {"default": "[]"}),
            },
        }

    RETURN_TYPES = ("STRING", "STRING")
    RETURN_NAMES = ("str_pos", "str_neg")
    FUNCTION = "craft"
    CATEGORY = "SZ Toolkit"

    def craft(self, blocks_data, external_pos=None, external_neg=None, **kwargs):
        blocks = _parse_blocks(blocks_data)
        return (compose_side(blocks, 0, external_pos or ""),
                compose_side(blocks, 1, external_neg or ""))


NODE_CLASS_MAPPINGS = {
    "SZPromptManager": SZPromptManager,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "SZPromptManager": "SZ Prompt Manager",
}
