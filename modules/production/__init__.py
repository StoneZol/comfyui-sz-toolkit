"""Isolated output for Producer submissions. A regular queue run is a no-op."""
import re
from uuid import uuid4

from ..saver.ais.prompt_metadata import shot_metadata
from . import files, local_llm, assistant_store, knowledge, mcp_server  # Register disk and local assistant routes.


class Producer:
    CATEGORY = "SZ Toolkit/Production"
    RETURN_TYPES = ("SZ_PROJECT",)
    RETURN_NAMES = ("producer",)
    FUNCTION = "project"
    DESCRIPTION = "Plan scenes and submit one job at a time to a connected Batch Saver."

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {}, "hidden": {"unique_id": "UNIQUE_ID"}}

    def project(self, unique_id):
        return (str(unique_id),)


def job_for(prompt, unique_id):
    return (prompt or {}).get(str(unique_id), {}).get("_meta", {}).get("sz_job")


class BatchSaver:
    CATEGORY = Producer.CATEGORY
    RETURN_TYPES = ()
    FUNCTION = "capture"
    OUTPUT_NODE = True
    DESCRIPTION = "Connect the final image and SZ Producer. Use Run in Producer for disk-backed PNG takes."

    @classmethod
    def INPUT_TYPES(cls):
        return {"optional": {"producer": ("SZ_PROJECT", {"lazy": True}), "images": ("IMAGE", {"lazy": True})},
                "hidden": {"prompt": "PROMPT", "unique_id": "UNIQUE_ID", "extra_pnginfo": "EXTRA_PNGINFO",
                           "execution_list": "EXECUTION_LIST"}}

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")

    def check_lazy_status(self, prompt, unique_id, producer=None, images=None, **kwargs):
        if not job_for(prompt, unique_id):
            return []
        return [key for key, value in (("producer", producer), ("images", images)) if value is None]

    def capture(self, prompt, unique_id, producer=None, images=None, extra_pnginfo=None, execution_list=None):
        job = job_for(prompt, unique_id)
        if not job:
            return ()
        if not isinstance(job, dict) or str(producer) != job.get("producer") or images is None:
            raise ValueError("Check the Producer and image connections on Batch Saver")
        if not all(re.fullmatch(r"[a-f0-9]{32}", str(job.get(k, ""))) for k in ("session", "scene", "slot")):
            raise ValueError("Invalid production identifiers")
        from nodes import SaveImage
        prefix = ".sz-production/{session}/{scene}/{slot}/".format(**job) + uuid4().hex
        prompt, extra = shot_metadata(prompt, extra_pnginfo, unique_id, execution_list)
        result = SaveImage().save_images(images, prefix, files.standalone_prompt(prompt), extra)
        return {"ui": result["ui"]}


NODE_CLASS_MAPPINGS = {"SZProducer": Producer, "SZBatchSaver": BatchSaver}
NODE_DISPLAY_NAME_MAPPINGS = {"SZProducer": "SZ Producer", "SZBatchSaver": "SZ Batch Saver"}
