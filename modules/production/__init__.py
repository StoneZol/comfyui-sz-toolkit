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


def stage_snapshot(prompt, extra, unique_id):
    """Keep only this run's chosen terminal in the editable PNG graph."""
    others = {key for key, node in prompt.items() if key != str(unique_id)
              and node.get("class_type") == "SZBatchSaver"}
    if not others:
        return prompt, extra
    prompt = {k: v for k, v in prompt.items() if k not in others}
    workflow = (extra or {}).get("workflow")
    if not isinstance(workflow, dict):
        return prompt, extra
    links, dropped = [], set()
    for link in workflow.get("links", []):
        target = link[3] if isinstance(link, list) else link["target_id"]
        if str(target) in others:
            dropped.add(link[0] if isinstance(link, list) else link["id"])
        else:
            links.append(link)
    nodes = []
    for node in workflow.get("nodes", []):
        if str(node["id"]) in others:
            continue
        if dropped and node.get("outputs"):
            outputs = [{**o, "links": [k for k in o["links"] if k not in dropped]}
                       if o.get("links") else o for o in node["outputs"]]
            node = {**node, "outputs": outputs}
        nodes.append(node)
    return prompt, {**extra, "workflow": {**workflow, "nodes": nodes, "links": links}}


class StageInputs(dict):
    """Expose one spare in the UI. Extra wires stay lazy on ordinary Queue runs."""
    spec = ("IMAGE", {"lazy": True})
    dynamic = frozenset(f"images_{i}" for i in range(2, 129))

    def __init__(self):
        super().__init__(producer=("SZ_PROJECT", {"lazy": True}), images=self.spec)

    def __contains__(self, key):
        return super().__contains__(key) or key in self.dynamic

    def __missing__(self, key):
        if key in self:
            return self.spec
        raise KeyError(key)


class BatchSaver:
    CATEGORY = Producer.CATEGORY
    RETURN_TYPES = ()
    FUNCTION = "capture"
    OUTPUT_NODE = True
    DESCRIPTION = "Connect SZ Producer and one or more image stages. Choose stages in Producer and run there."

    @classmethod
    def INPUT_TYPES(cls):
        return {"optional": StageInputs(),
                "hidden": {"prompt": "PROMPT", "unique_id": "UNIQUE_ID", "extra_pnginfo": "EXTRA_PNGINFO",
                           "execution_list": "EXECUTION_LIST"}}

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return float("nan")

    def check_lazy_status(self, prompt, unique_id, producer=None, images=None, **kwargs):
        if not job_for(prompt, unique_id):
            return []
        return [key for key, value in (("producer", producer), ("images", images)) if value is None]

    def capture(self, prompt, unique_id, producer=None, images=None, extra_pnginfo=None, execution_list=None, **kwargs):
        job = job_for(prompt, unique_id)
        if not job:
            return ()
        if not isinstance(job, dict) or str(producer) != job.get("producer") or images is None:
            raise ValueError("Check the Producer and image connections on Batch Saver")
        if not all(re.fullmatch(r"[a-f0-9]{32}", str(job.get(k, ""))) for k in ("session", "scene", "slot")):
            raise ValueError("Invalid production identifiers")
        from nodes import SaveImage
        prefix = ".sz-production/{session}/{scene}/{slot}/".format(**job)
        prompt, extra_pnginfo = stage_snapshot(prompt, extra_pnginfo, unique_id)
        prompt, extra = shot_metadata(prompt, extra_pnginfo, unique_id, execution_list)
        standalone = files.standalone_prompt(prompt)
        stage = job.get("stage")
        saver = SaveImage()
        if not stage:
            return saver.save_images(images, prefix + uuid4().hex, standalone, extra)
        saved = []
        for index in range(len(images)):
            metadata = {**(extra or {}), "sz_stage": {**stage, "batch_index": index, "batch_size": len(images)}}
            result = saver.save_images(images[index:index+1], prefix + uuid4().hex, standalone, metadata)
            saved.extend({**file, "stage": stage} for file in result["ui"]["images"])
        return {"ui": {"images": saved}}


NODE_CLASS_MAPPINGS = {"SZProducer": Producer, "SZBatchSaver": BatchSaver}
NODE_DISPLAY_NAME_MAPPINGS = {"SZProducer": "SZ Producer", "SZBatchSaver": "SZ Batch Saver"}
