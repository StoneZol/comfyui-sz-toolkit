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
    assert matches("str_neg", "BLU") == ["blue", "blur", "blue blur", "blue eyes", "blue hair"]
    assert matches("neg", "blue", 1) == ["blue"]
    assert matches("positive", "blue") == ["blue", "blue eyes", "blue hair"]
    assert matches("neg", "") == []
    assert not ac.delete_segment("neg", "blue hair")["ok"]
    assert ac.delete_segment("pos", "blue hair")["ok"]
    assert matches("neg", "blue h") == []
    ac.ingest_segments("pos", ["white hair", "blue shorts", "(red coat:1.2)"])
    assert "hair" in ac.suggestions("pos", "blue ha")["words"]
    assert ac.suggestions("pos", "bl", 1)["items"][0]["text"] == "blue eyes"
    assert ac.suggestions("pos", "blue ha")["items"] == []
    assert "hair" in ac.suggestions("negative", "ha")["words"]
    assert "blur" not in ac.suggestions("pos", "bl")["words"]
    assert "coat" in matches("pos", "co")
    ac.add_segment("pos", "silver mist")
    assert matches("pos", "mist") == ["mist"]
    assert ac.delete_segment("pos", "silver mist")["ok"]
    assert ac.delete_segment("pos", "mist")["ok"]
    assert "mist" not in ac.suggestions("pos", "mi")["words"]
    # Simulate a pre-existing phrase without a standalone word.
    ac._flush_counts("pos", "f", {"fresh snow": 1})
    assert "snow" in ac.suggestions("pos", "blue sn")["words"]
    assert not matches("pos", "snow")
    assert ac.suggestions("pos", "blue ")["words"] == []
    ac._flush_counts("pos", "z", {"zinc>": 1, "zebra_(striped)": 1})
    assert ac.suggestions("pos", "zin")["words"] == ["zinc"]
    assert "striped" in ac.suggestions("pos", "stri")["words"]


    import io, zipfile
    from sz_toolkit.modules.prompt.tag_import import import_tags
    data = io.BytesIO()
    with zipfile.ZipFile(data,"w") as archive:
        archive.writestr("tags/list.csv","name,category,count,aliases\nviolet_braid,0,500,alias\n")
        archive.writestr("more.txt","gold_lace, summer_hat\nblue_lace")
    result = import_tags("tags.zip",data.getvalue(),"pos")
    assert result["tags"] == 4 and result["files"] == 2
    assert import_tags("tags.zip",data.getvalue(),"pos")["added"] == 0
    assert "braid" in ac.suggestions("pos","blue_br")["words"]
    assert "violet_braid" not in ac.suggestions("pos","vio")["words"]
    assert ac.suggestions("pos","violet br")["items"][0]["text"] == "violet_braid"
    assert not matches("pos","alias")
    assert not ac.suggestions("pos","violet_")["words"]
    assert import_tags("negative.txt",b"bad_fingers","neg")["added"] > 0
    assert "fingers" not in ac.suggestions("pos","fi")["words"]
    try:
        import_tags("bad.zip",b"bad","pos")
    except zipfile.BadZipFile:
        pass
    else:
        raise AssertionError("Invalid archive accepted")


def check_stack(pack, nodes, root):
    from unittest.mock import patch
    from safetensors.torch import save_file

    assert nodes["SZSizePresets"]().get_size(640, 832) == (640, 832)
    import sqlite3
    from contextlib import closing
    from sz_toolkit.modules.tools.db.db import _db_path
    with closing(sqlite3.connect(_db_path())) as conn:
        tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        assert {"categories", "size_presets", "parameter_builds"} <= tables
        assert not any(name.startswith("value_") for name in tables)
    assert pack.modules.tools.db.save_size_preset("test", 640, 832)["ok"]
    from sz_toolkit.modules.tools.db import builds
    controller = nodes["SZValuePresets"]()
    items = [("STRING", "a, b"), ("COMBO", "euler"), ("BOOLEAN", False), ("FLOAT", 0), ("INT", 25)]
    parameters = [dict(id=str(i), name="f"+str(i), type=t, value=v) for i,(t,v) in enumerate(items)]
    result = controller.get_values(json.dumps(dict(version=2, fields=parameters)))
    assert result[:5] == ("a, b", "euler", False, 0.0, 25) and result[2] is False and len(result)==128
    from nodes import KSampler
    from comfy_execution.validation import validate_node_input
    inputs = KSampler.INPUT_TYPES()["required"]
    assert result[1] in inputs["sampler_name"][0]
    for slot, name in [(1, "sampler_name"), (3, "cfg"), (4, "steps")]:
        assert validate_node_input(controller.RETURN_TYPES[slot], inputs[name][0])
    try:
        controller.get_values(json.dumps(parameters))
    except ValueError:
        pass
    else:
        raise AssertionError("Unversioned parameter list accepted")
    assert controller.get_values("invalid") == (0.0,)*128
    assert len(controller.RETURN_TYPES) == len(controller.RETURN_NAMES) == 128
    full = [dict(type="INT", value=i) for i in range(128)]
    assert controller.get_values(json.dumps(dict(version=2, fields=full))) == tuple(range(128))
    for invalid in [parameters[:1]*129, [{"type":"COMBO","value":["euler"]}], [{"type":"FLOAT","value":True}]]:
        try:
            controller.get_values(json.dumps(dict(version=2,fields=invalid)))
        except ValueError:
            pass
        else:
            raise AssertionError("Invalid parameter accepted")
    first = dict(name="Sampler", states=[dict(name="Default", fields=parameters)])
    first.update(builds.change(first))
    assert builds.listing() == [first]
    group = dict(name=first["name"], states=first["states"])
    group.update(builds.change(group, group=True))
    assert builds.listing(group=True) == [group]
    builds.change(group, delete=True, group=True)
    assert not builds.listing(group=True) and builds.listing() == [first]
    second = {**first, "states":[*first["states"], dict(name="Fast",fields=parameters[1:])]}
    second.update(builds.change(second))
    assert builds.listing() == [second]
    try:
        builds.change(first)
    except ValueError:
        pass
    else:
        raise AssertionError("Stale revision accepted")
    builds.change(second, delete=True)
    assert not builds.listing()
    assert pack.modules.tools.db.list_size_presets("test")["presets"][0]["width"]==640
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
    from sz_toolkit.modules.models import sync, catalog
    sync.status.update(hashed=0, reused=0, errors=0, covers=0, inspected=0)
    with patch.object(folder_paths, "get_full_path", return_value=str(path)), \
         patch.object(folder_paths, "get_filename_list", return_value=[path.name]):
        sync.scan("loras")
        sync.scan("loras")
        assert sync.status["hashed"] == sync.status["reused"] == sync.status["inspected"] == 1
        assert anima.nodes.cached_blocks(path) == 28
        assert not (catalog.root().parent / "anima/index.json").exists()
        sync.scan("loras", verify=True)
        assert sync.status["hashed"] == 2 and sync.status["inspected"] == 1
    maps = anima.adapter.mappings()
    assert anima.adapter.translate(weights, 28, 28, maps)[0] is weights
    try:
        anima.adapter.translate(weights, 40, 28, maps)
    except ValueError:
        pass
    else:
        raise AssertionError("Reverse translation without opt-in")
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
        from comfy_execution.graph import get_input_info
        loader = nodes["SZLoRALoader"]
        assert loader.RETURN_TYPES == ("MODEL", "CLIP", "SZ_LORA_STACK")
        out = loader().load_loras(base, raw, clip=object(), unique_id="2")
        assert out[2] == {"loader_id": "2", "entries": entries}
        manager = nodes["SZPromptManager"]
        for socket in ("lora_stack", "lora_stack_2", "lora_stack_15"):
            kind, category, opts = get_input_info(manager, socket)
            assert kind == "SZ_LORA_STACK" and category == "optional"
            assert opts["lazy"] and opts["rawLink"]
        assert manager().craft("[]", lora_stack=["2", 2], lora_stack_2=["5", 2]) == ("", "")
        assert apply.call_count == 1 and apply.call_args.args[3:] == (0.75, 0.5)
        apply.reset_mock()
        with patch.object(anima.nodes, "detect", side_effect=AssertionError("cache miss")):
            result = nodes["SZAnimaSmartAdapter"]().apply(base, ["2", 0], False, "", dyn, "3")
        assert apply.call_count == 1 and apply.call_args.args[3:] == (0.75, 0.0)
        assert apply.call_args.args[2].keys() == anima.adapter.translate(weights, 28, 40, maps)[0].keys()
        assert "28->40" in result["result"][1] and "#2" in result["result"][1]
        previous = nodes["SZLoRALoader"].IS_CHANGED(raw)
        save_file({f"blocks.{i}.lora_up.weight": torch.ones(1) for i in range(40)}, str(path))
        assert nodes["SZLoRALoader"].IS_CHANGED(raw) != previous
        assert anima.nodes.cached_blocks(path) is None
        fallback = nodes["SZAnimaSmartAdapter"]().apply(base, ["2", 0], False, "", dyn, "3")
        assert "40->40" in fallback["result"][1]


def check_encoder_metadata(pack, nodes, image):
    from copy import deepcopy
    from comfy_execution.graph import DynamicPrompt, ExecutionList
    from sz_toolkit.modules.saver.ais.prompt_metadata import encoder_prompt
    from sz_toolkit.modules.saver.ais.session import get_session
    from sz_toolkit.modules.prompt.nodes import EXTERNAL_GROUP_ID

    groups = [{"positive": "apple", "negative": "snow"},
              {"enabled": False, "positive": "unused"},
              {"id": EXTERNAL_GROUP_ID}]
    blocks = json.dumps({"groups": groups, "nodePrefs": {"embedClipMeta": True}})
    prompt = {
        "1": {"class_type": "SZPromptManager", "inputs": {
            "blocks_data": blocks, "external_pos": ["10", 0]}},
        "2": {"class_type": "CLIPTextEncode", "inputs": {"text": ["4", 0]}},
        "3": {"class_type": "CLIPTextEncode", "inputs": {"text": ["1", 1]}},
        "4": {"class_type": "StringConcatenate", "inputs": {
            "string_a": "portrait", "string_b": ["1", 0], "delimiter": ", "}},
        "5": {"class_type": "KSampler", "inputs": {"positive": ["6", 0], "negative": ["3", 0]}},
        "6": {"class_type": "ConditioningCombine", "inputs": {
            "conditioning_1": ["2", 0], "conditioning_2": ["7", 0]}},
        "7": {"class_type": "CLIPTextEncode", "inputs": {"text": "existing style"}},
        "8": {"class_type": "CLIPTextEncode", "inputs": {"text": ["1", 0]}},
        "9": {"class_type": "SZImageSaver", "inputs": {"images": ["11", 0]}},
        "10": {"class_type": "CustomString", "inputs": {}},
        "11": {"class_type": "VAEDecode", "inputs": {"samples": ["5", 0]}},
    }
    extra = {"workflow": {"nodes": [{"id": 1}], "links": [[1, 1, 0, 4, 1, "STRING"]]}}
    original = deepcopy((prompt, extra))
    manager = nodes["SZPromptManager"]()
    pair = manager.craft(blocks, external_pos="garden", extra_pnginfo=extra)
    assert pair == ("apple, garden", "snow")
    cache = {"1": SimpleNamespace(outputs=[[pair[0]], [pair[1]]])}
    execution = ExecutionList(DynamicPrompt(prompt), SimpleNamespace(get_local=cache.get))
    saver = nodes["SZImageSaver"]()
    expected = deepcopy(prompt)
    expected["2"]["inputs"]["text"] = "portrait, apple, garden"
    expected["3"]["inputs"]["text"] = "snow"
    from sz_toolkit.modules.saver.ais.prompt_metadata import shot_metadata
    shot = {"workflow": {"nodes": [
        {"id": i, "type": "CLIPTextEncode", "widgets_values": [""],
         "inputs": [{"name": "text", "link": i+10}]} for i in (2, 3, 8)
    ], "links": [[12, 4, 0, 2, 1, "STRING"]]}}
    api_graph, saved = shot_metadata(prompt, shot, "9", execution)
    assert api_graph == expected
    assert [n["widgets_values"][0] for n in saved["workflow"]["nodes"]] == ["portrait, apple, garden", "snow", ""]
    assert all(n["widgets_values"] == [""] for n in shot["workflow"]["nodes"])
    assert saved["workflow"]["links"] == shot["workflow"]["links"]
    assert saved["workflow"]["nodes"][0]["inputs"][0]["link"] == 12
    assert shot_metadata(api_graph, saved, "9") == (api_graph, saved)
    for iterate in (False, True):
        result = saver.save_images(image, filename_pattern="linked", prompt=prompt,
                                   extra_pnginfo=extra, execution_list=execution,
                                   unique_id="9", iterate_mode=iterate)
        assert get_session("9").prompt == expected
        if not iterate:
            name = result["ui"]["images"][0]["filename"]
            meta = nodes["SZImageLoader"]().load_image(False, "", "file:" + name)[2]
            assert json.loads(meta["prompt"]) == expected
            assert json.loads(meta["workflow"]) == extra["workflow"]
    from sz_toolkit.modules.saver.ais.encode import encode_uint8_hwc
    from PIL import Image
    from io import BytesIO
    session = get_session("9")
    for strip in (False, True):
        data = encode_uint8_hwc(session.pixels, fmt="png", remove_metadata=strip,
                                prompt=session.prompt, extra_pnginfo=session.extra_pnginfo)
        with Image.open(BytesIO(data)) as saved:
            if strip:
                assert "prompt" not in saved.info and "workflow" not in saved.info
            else:
                assert json.loads(saved.info["prompt"]) == expected
                assert json.loads(saved.info["workflow"]) == extra["workflow"]
    assert original == (prompt, extra)
    cache["1"].outputs[0] = ["first", "second"]
    assert encoder_prompt(prompt, "9", execution)["2"] == prompt["2"]
    cache.clear()
    assert encoder_prompt(prompt, "9", execution)["2"] == prompt["2"]
    prompt["10"] = {"class_type": "PrimitiveString", "inputs": {"value": "garden"}}
    assert encoder_prompt(prompt, "9")["2"] == expected["2"]
    prompt["12"] = {"class_type": "SZPromptManager", "inputs": {
        "blocks_data": json.dumps([{"positive": "lamp", "negative": "blur"}])}}
    prompt["13"] = {"class_type": "CLIPTextEncodeSDXL", "inputs": {
        "text_l": ["12", 1], "text_g": ["1", 0]}}
    assert encoder_prompt(prompt)["13"]["inputs"] == {"text_l": "blur", "text_g": "apple, garden"}
    assert encoder_prompt(encoder_prompt(prompt)) == encoder_prompt(prompt)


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
    assert {r.path.split("/")[2] for r in routes} == {"prompt", "loader", "saver", "lora", "tools", "models", "production"}
    assert {r.path for r in routes if r.path.startswith("/sz_toolkit/tools/values/")} == {
        "/sz_toolkit/tools/values/builds", "/sz_toolkit/tools/values/groups"
    }
    nodes = pack.NODE_CLASS_MAPPINGS
    assert set(nodes) == {
        "SZRelay", "SZSwitch", "SZMerge",
        "SZProducer", "SZBatchSaver", "SZImageSaver", "SZImageLoader", "SZPromptManager", "SZLoRALoader",
        "SZAnimaSmartAdapter", "SZSizePresets", "SZValuePresets",
        "SZCheckpointLoader", "SZCLIPLoader", "SZVAELoader", "SZDiffusionModelLoader",
    }
    for node in nodes.values():
        assert node.INPUT_TYPES() and node.CATEGORY.split("/")[0] == "SZ Toolkit"
    import nodes as native
    for name in ("SZSizePresets", "SZValuePresets", "SZPromptManager", "SZLoRALoader"):
        kind, flags = nodes[name].INPUT_TYPES()["optional"]["metadata"]
        assert kind == "DICT" and flags["rawLink"] and flags["lazy"]
    for name, base in [("SZCheckpointLoader", native.CheckpointLoaderSimple),
                       ("SZCLIPLoader", native.CLIPLoader), ("SZVAELoader", native.VAELoader),
                       ("SZDiffusionModelLoader", native.UNETLoader)]:
        loader = nodes[name]
        spec = loader.INPUT_TYPES()
        assert spec["optional"].pop("producer") == ("SZ_PROJECT",)
        assert spec["optional"].pop("metadata")[0] == "DICT"
        if not spec["optional"] and "optional" not in base.INPUT_TYPES():
            del spec["optional"]
        assert spec == base.INPUT_TYPES()
        assert loader.RETURN_TYPES == base.RETURN_TYPES
        from unittest.mock import patch
        with patch.object(base, base.FUNCTION) as load:
            getattr(loader(), loader.FUNCTION)(producer="project", metadata=["99", 2], name="example")
            load.assert_called_once_with(name="example")
    check_stack(pack, nodes, Path(directory))
    db = pack.modules.prompt.routes.db
    check_autocomplete(db.autocomplete)
    assert db.save_preset("test", "example", positive="apple")["ok"]
    original = db.list_presets("test")["presets"][0]
    assert original["positive"] == "apple" and original["linkedLoras"] == []
    links = [{"lora": "a/example.safetensors", "hash": "a"*64, "strengthModel": 0.75, "strengthClip": 0.0}]
    assert db.save_preset("test", "example", positive="apple", overwrite=True, linked_loras=links)["ok"]
    assert db.update_preset(original["id"], description="note")["ok"]
    assert db.list_presets("test", recursive=True)["presets"][0]["linkedLoras"] == links
    assert db.update_preset(original["id"], linked_loras=[])["ok"]
    assert db.list_presets()["presets"][0]["linkedLoras"] == []
    assert pack.modules.saver.ais.api.list_patterns() == []
    # Save to Assets adds a completed history entry, not a pending queue item.
    from threading import RLock
    from comfy_execution.jobs import get_all_jobs
    queue = SimpleNamespace(history={}, mutex=RLock())
    sys.modules["server"].PromptServer.instance.prompt_queue = queue
    preview = {"filename": "promoted.png", "subfolder": "", "type": "output"}
    result = pack.modules.saver.ais.api._inject_history_job("promoted", "42", preview)
    assert result["ok"]
    jobs, total = get_all_jobs([], [], queue.history)
    assert total == 1 and jobs[0]["id"] == "promoted"
    assert jobs[0]["status"] == "completed" and jobs[0]["outputs_count"] == 1
    assert jobs[0]["preview_output"]["filename"] == preview["filename"]
    extra = {"workflow": {"nodes": []}}
    prompt = {"1": {"class_type": "SZPromptManager", "inputs": {}}}
    blocks = [{"positive": "apple", "negative": "snow"}]
    assert nodes["SZPromptManager"]().craft(blocks, extra_pnginfo=extra) == ("apple", "snow")
    image = torch.zeros((1, 16, 16, 3))
    check_encoder_metadata(pack, nodes, image)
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
    # Two open tabs may both have Saver #35. Running B twice must not evict A.
    from sz_toolkit.modules.saver.ais.session import get_session, clear_session
    def cache(tab):
        result = saver.save_images(image, iterate_mode=True, unique_id="35",
                                   extra_pnginfo={"workflow": {"id": tab}})
        return result["ui"]["ais_iterate"][0]["preview_id"]
    first = cache("A")
    cache("B")
    second = cache("B")
    for tab, token in (("A", first), ("B", second)):
        saved = get_session("35", token)
        assert saved.preview_id == token and saved.last_bytes and saved.pixels is not None
        assert saved.extra_pnginfo["workflow"]["id"] == tab
    cache("A")
    assert get_session("35", first).preview_id != first
    assert get_session("35", second).preview_id == second
    clear_session("35")
    assert get_session("35", second) is None


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        check(temp)
    print("SZ Toolkit smoke test passed")
