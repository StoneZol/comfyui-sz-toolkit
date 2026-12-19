"""Distinct SZ IDs with ComfyUI's native loader signatures and implementation."""
from nodes import CheckpointLoaderSimple, CLIPLoader, UNETLoader, VAELoader


class SZCheckpointLoader(CheckpointLoaderSimple):
    CATEGORY = "SZ Toolkit/Loaders"


class SZCLIPLoader(CLIPLoader):
    CATEGORY = "SZ Toolkit/Loaders"


class SZVAELoader(VAELoader):
    CATEGORY = "SZ Toolkit/Loaders"


class SZDiffusionModelLoader(UNETLoader):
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
