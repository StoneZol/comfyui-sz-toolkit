"""Distinct SZ IDs with ComfyUI's native loader signatures and implementation."""
from nodes import CheckpointLoaderSimple, CLIPLoader, UNETLoader, VAELoader
from ...core.metadata_input import METADATA


class _Controlled:
    FUNCTION = "load_controlled"

    @classmethod
    def INPUT_TYPES(cls):
        spec = super().INPUT_TYPES()
        return {**spec, "optional": {**spec.get("optional", {}), "producer": ("SZ_PROJECT",), "metadata": METADATA}}

    def load_controlled(self, producer=None, metadata=None, **inputs):
        native = super()
        return getattr(native, native.FUNCTION)(**inputs)


class SZCheckpointLoader(_Controlled, CheckpointLoaderSimple):
    CATEGORY = "SZ Toolkit/Loaders"


class SZCLIPLoader(_Controlled, CLIPLoader):
    CATEGORY = "SZ Toolkit/Loaders"


class SZVAELoader(_Controlled, VAELoader):
    CATEGORY = "SZ Toolkit/Loaders"


class SZDiffusionModelLoader(_Controlled, UNETLoader):
    CATEGORY = "SZ Toolkit/Loaders"


NODE_CLASS_MAPPINGS = {cls.__name__: cls for cls in (
    SZCheckpointLoader, SZCLIPLoader, SZVAELoader, SZDiffusionModelLoader
)}
NODE_DISPLAY_NAME_MAPPINGS = {
    "SZCheckpointLoader": "SZ Checkpoint Loader",
    "SZCLIPLoader": "SZ CLIP Loader",
    "SZVAELoader": "SZ VAE Loader",
    "SZDiffusionModelLoader": "SZ Diffusion Model Loader",
}
