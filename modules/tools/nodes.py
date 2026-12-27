"""Size pairs and connected parameter outputs."""

import json

from .db.builds import MAX_FIELDS, outputs
from .routing import SZRelay, SZSwitch, SZMerge, ANY as any_type
from ...core.lora_links import STACK, StackInputs
from ...core.metadata_input import METADATA


class SZSizePresets:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "width": ("INT", {"default": 512, "min": 64, "max": 8192, "step": 8}),
                "height": ("INT", {"default": 512, "min": 64, "max": 8192, "step": 8}),
            },
            "optional": {"metadata": METADATA},
        }

    RETURN_TYPES = ("INT", "INT")
    RETURN_NAMES = ("width", "height")
    FUNCTION = "get_size"
    CATEGORY = "SZ Toolkit/Tools"

    def get_size(self, width, height, metadata=None):
        return (width, height)


class SZValuePresets:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "optional": StackInputs({"producer": ("SZ_PROJECT",), "lora_stack": STACK, "metadata": METADATA}),
            "required": {
                "fields_json": ("STRING", {"default": '{"version":2,"fields":[]}', "multiline": True}),
            },
        }

    RETURN_TYPES = tuple(any_type for _ in range(MAX_FIELDS))
    RETURN_NAMES = tuple(f"v{i + 1}" for i in range(MAX_FIELDS))
    FUNCTION = "get_values"
    CATEGORY = "SZ Toolkit/Tools"

    @classmethod
    def IS_CHANGED(cls, fields_json, producer=None, **kwargs):
        return fields_json

    def get_values(self, fields_json, producer=None, **kwargs):
        try:
            payload = json.loads(fields_json)
        except (TypeError, json.JSONDecodeError):
            return outputs([])
        if not isinstance(payload, dict) or payload.get("version") != 2:
            raise ValueError("Expected SZ Parameter Manager fields version 2")
        return outputs(payload.get("fields"))


NODE_CLASS_MAPPINGS = {
    "SZRelay": SZRelay,
    "SZSwitch": SZSwitch,
    "SZMerge": SZMerge,
    "SZSizePresets": SZSizePresets,
    "SZValuePresets": SZValuePresets,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "SZRelay": "SZ Relay",
    "SZSwitch": "SZ Switch",
    "SZMerge": "SZ Merge",
    "SZSizePresets": "SZ Size Presets",
    "SZValuePresets": "SZ Parameter Manager",
}
