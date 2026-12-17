"""Run with the ComfyUI interpreter and pass the ComfyUI root as argv[1]."""
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace

from aiohttp import web
import torch

sys.path.insert(0, sys.argv.pop(1))
import folder_paths


def check_autocomplete(ac):
    def matches(side, prefix, limit=20):
        return [r["text"] for r in ac.lookup(side, prefix, limit)["items"]]

    ac.ingest_segments("pos", ["blue", "blue eyes", "blue hair"])
    assert matches("negative", "blue h") == ["blue hair"]
    ac.ingest_segments("neg", ["BLUE eyes", "blue blur"])
    assert matches("str_neg", "BLU") == ["blue", "blue blur", "blue eyes", "blue hair"]
    assert matches("neg", "blue", 1) == ["blue"]
    assert matches("positive", "blue") == ["blue", "blue eyes", "blue hair"]
    assert matches("neg", "") == []
    assert not ac.delete_segment("neg", "blue hair")["ok"]
    assert ac.delete_segment("pos", "blue hair")["ok"]
    assert matches("neg", "blue h") == []


def check_stack(pack, nodes, root):
    from unittest.mock import patch
    from safetensors.torch import save_file

    assert nodes["SZSizePresets"]().get_size(640, 832) == (640, 832)
    assert nodes["SZValuePresets"]().get_values('[{"name":"n","type":"INT","value":7}]')[0] == 7
    assert pack.modules.tools.db.save_size_preset("test", 640, 832)["ok"]
    path = root / "example.safetensors"
    weights = {f"blocks.{i}.lora_up.weight": torch.ones(1) for i in range(28)}
    save_file(weights, str(path))
    entries = [
        {"lora": "missing", "enabled": False},
        {"lora": path.name, "strengthModel": 0.75, "strengthClip": 0.5},
    ]
    assert pack.modules.lora.db.save_preset("test", "example", entries=entries)["ok"]
    raw = json.dumps({"entries": entries})
    graph = {
        "2": {"class_type": "SZLoRALoader", "inputs": {"model": ["1", 0], "loras_data": raw}},
        "3": {"inputs": {"base_model": ["1", 0]}},
    }
    dyn = SimpleNamespace(get_node=graph.get)
    anima = pack.modules.anima
    index = anima.nodes.index_path()
    for expected in ("scanned", "skipped"):
        counts = anima.adapter.sync([path], index, lambda *_: None)
        assert counts[expected] == 1 and counts["unknown"] == counts["errors"] == 0
    maps = anima.adapter.mappings()
    for target in (28, 40, 52):
        mapped, lost, removed = anima.adapter.translate(weights, 28, target, maps)
        assert lost == removed == 0 and len(mapped) == 28
        assert anima.adapter.translate(mapped, target, 28, maps, True)[0].keys() == weights.keys()
    base = SimpleNamespace(patches={}, model=SimpleNamespace(
        model_config=SimpleNamespace(unet_config={"image_model": "anima"}),
        diffusion_model=SimpleNamespace(blocks=range(40)),
    ))
    patched = SimpleNamespace(patches={"example": [1]})
    with patch.object(folder_paths, "get_full_path", return_value=str(path)), \
         patch.object(folder_paths, "get_full_path_or_raise", return_value=str(path)), \
         patch("comfy.sd.load_lora_for_models", return_value=(patched, None)) as apply:
        nodes["SZLoRALoader"]().load_loras(base, raw, clip=object())
        assert apply.call_count == 1 and apply.call_args.args[3:] == (0.75, 0.5)
        apply.reset_mock()
        result = nodes["SZAnimaSmartAdapter"]().apply(base, ["2", 0], False, "", dyn, "3")
        assert apply.call_count == 1 and apply.call_args.args[3:] == (0.75, 0.0)
        assert apply.call_args.args[2].keys() == anima.adapter.translate(weights, 28, 40, maps)[0].keys()
        assert "28->40" in result["result"][1] and "#2" in result["result"][1]


def check(directory):
    folder_paths.get_user_directory = lambda: directory
    folder_paths.get_output_directory = lambda: directory
    folder_paths.get_input_directory = lambda: directory
    routes = web.RouteTableDef()
    sys.modules["server"] = SimpleNamespace(
        PromptServer=SimpleNamespace(instance=SimpleNamespace(routes=routes))
    )
    path = Path(__file__).resolve().parents[1] / "__init__.py"
    spec = importlib.util.spec_from_file_location("sz_toolkit", path)
    pack = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = pack
    spec.loader.exec_module(pack)
    assert all(r.path.startswith("/sz_toolkit/") for r in routes)
    assert len({(r.method, r.path) for r in routes}) == len(routes)
    assert {r.path.split("/")[2] for r in routes} == {"prompt", "loader", "saver", "lora", "anima", "tools"}
    nodes = pack.NODE_CLASS_MAPPINGS
    assert set(nodes) == {
        "SZImageSaver", "SZImageLoader", "SZPromptManager", "SZLoRALoader",
        "SZAnimaSmartAdapter", "SZSizePresets", "SZValuePresets",
    }
    for node in nodes.values():
        assert node.INPUT_TYPES() and node.CATEGORY.split("/")[0] == "SZ Toolkit"
    check_stack(pack, nodes, Path(directory))
    db = pack.modules.prompt.routes.db
    check_autocomplete(db.autocomplete)
    assert db.save_preset("test", "example", positive="apple")["ok"]
    assert db.list_presets("test")["presets"][0]["positive"] == "apple"
    assert pack.modules.saver.ais.api.list_patterns() == []
    extra = {"workflow": {"nodes": []}}
    prompt = {"1": {"class_type": "SZPromptManager", "inputs": {}}}
    blocks = [{"positive": "apple", "negative": "snow"}]
    assert nodes["SZPromptManager"]().craft(blocks, extra_pnginfo=extra) == ("apple", "snow")
    image = torch.zeros((1, 16, 16, 3))
    saver = nodes["SZImageSaver"]()
    for strip in (False, True):
        result = saver.save_images(
            image, filename_pattern="test", format="png", iterate_mode=False,
            remove_metadata=strip, prompt=prompt, extra_pnginfo=extra,
        )
        name = result["ui"]["images"][0]["filename"]
        loaded, mask, meta = nodes["SZImageLoader"]().load_image(False, "", "file:" + name)
        assert torch.equal(loaded, image)
        assert mask.shape[0] == 1
        expected = {} if strip else dict(extra, prompt=prompt)
        assert {k: json.loads(v) for k, v in meta.items()} == expected
    assert "ais_iterate" in saver.save_images(image, iterate_mode=True)["ui"]


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        check(temp)
    print("SZ Toolkit smoke test passed")
