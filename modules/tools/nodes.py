"""SZ Size Presets nodes — size pairs and named INT/FLOAT/BOOLEAN/STRING values."""

import json

from .db.builds import outputs
from .db.values import MAX_FIELDS, canonicalize_fields


class AnyType(str):
    """Wildcard socket type so frontend labels control connections."""

    def __ne__(self, _other):
        return False


any_type = AnyType("*")


class SZSizePresets:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "width": ("INT", {"default": 512, "min": 64, "max": 8192, "step": 8}),
                "height": ("INT", {"default": 512, "min": 64, "max": 8192, "step": 8}),
            },
        }

    RETURN_TYPES = ("INT", "INT")
    RETURN_NAMES = ("width", "height")
    FUNCTION = "get_size"
    CATEGORY = "SZ Toolkit/Tools"

    def get_size(self, width, height):
        return (width, height)


class SZValuePresets:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "fields_json": ("STRING", {"default": '{"version":2,"fields":[]}', "multiline": True}),
            },
        }

    RETURN_TYPES = tuple(any_type for _ in range(MAX_FIELDS))
    RETURN_NAMES = tuple(f"v{i + 1}" for i in range(MAX_FIELDS))
    FUNCTION = "get_values"
    CATEGORY = "SZ Toolkit/Tools"

    @classmethod
    def IS_CHANGED(cls, fields_json):
        return fields_json

    def get_values(self, fields_json):
        if isinstance(fields_json, str) and fields_json.lstrip().startswith("{"):
            payload = json.loads(fields_json)
            if payload.get("version") == 2:
                return outputs(payload.get("fields"))
        parsed, error, _key = canonicalize_fields(fields_json)
        values = []
        if error or not parsed:
            parsed = []
        for i in range(MAX_FIELDS):
            if i < len(parsed):
                values.append(parsed[i]["value"])
            else:
                values.append(0.0)
        return tuple(values)


NODE_CLASS_MAPPINGS = {
    "SZSizePresets": SZSizePresets,
    "SZValuePresets": SZValuePresets,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "SZSizePresets": "SZ Size Presets",
    "SZValuePresets": "SZ Parameter Manager",
}
