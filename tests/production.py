"""Exercise the local ComfyUI executor on a two-image CPU graph in temporary storage."""
import asyncio
from copy import deepcopy
import sys
import tempfile
from pathlib import Path
from types import SimpleNamespace
import smoke
from PIL import Image

with tempfile.TemporaryDirectory() as root:
    smoke.check(root)
    import execution
    import nodes
    nodes.NODE_CLASS_MAPPINGS.update(sys.modules["sz_toolkit"].NODE_CLASS_MAPPINGS)
    graph = {
        "1": {"class_type": "SZProducer", "inputs": {}},
        "2": {"class_type": "EmptyImage", "inputs": {"width": 16, "height": 16, "batch_size": 2, "color": 0}},
        "3": {"class_type": "SZBatchSaver", "inputs": {"project": ["1", 0], "images": ["2", 0]}},
        "4": {"class_type": "SaveImage", "inputs": {"filename_prefix": "unrelated", "images": ["2", 0]}},
    }
    server = SimpleNamespace(client_id=None, send_sync=lambda *a, **k: None)
    worker = execution.PromptExecutor(server, cache_args={"ram": 0, "ram_inactive": 0})
    for i in range(3):
        if i:
            graph["3"]["_meta"] = {"sz_job": dict(producer="1", session="a"*32, scene="b"*32, slot="c"*32)}
        result = asyncio.run(execution.validate_prompt(str(i), graph, ["3"]))
        assert result[0] and list(result[2]) == ["3"], result
        worker.execute(deepcopy(graph), str(i), {"extra_pnginfo": {"workflow": {"nodes": []}}}, ["3"])
        assert worker.success, worker.status_messages
        assert not list(Path(root).glob("unrelated*"))
        assert len(list((Path(root)/".sz-production").rglob("*.png"))) == i*2
        if i:
            images = worker.history_result["outputs"]["3"]["images"]
            assert len(images) == 2
            with Image.open(Path(root)/images[0]["subfolder"]/images[0]["filename"]) as img:
                assert "workflow" in img.info and "prompt" in img.info
print("Production executor, isolation, two batches and PNG metadata passed")
