"""Exercise the local ComfyUI executor on a two-image CPU graph in temporary storage."""
import asyncio
import io
import json
from copy import deepcopy
import sys
import tempfile
from pathlib import Path
from types import SimpleNamespace
import smoke
from PIL import Image

with tempfile.TemporaryDirectory() as root:
    smoke.check(root)
    from sz_toolkit.modules.production.assistant_store import snapshot
    state = {"story": "Маяк", "scenes": [{"title": "Pier"}]}
    first = snapshot({"state": state})
    second = snapshot({"state": {"scenes": []}})
    assert first != second and snapshot(first)["state"] == state
    assert snapshot(second)["state"] == {"scenes": []}
    rolling = {"working": first["id"]}
    assert snapshot({**rolling, "optional": True}) == {"state": None}
    snapshot({**rolling, "state": state})
    assert snapshot({"working": second["id"], "optional": True}) == {"state": None}
    assert snapshot(rolling)["state"] == state
    snapshot({**rolling, "state": {"scenes": []}})
    assert snapshot(rolling)["state"] == {"scenes": []}
    assert snapshot(first)["state"] == state
    from sz_toolkit.modules.production.local_llm import token_counts
    assert token_counts(["", "a lighthouse"])[0] == 0
    assert token_counts(["a lighthouse"])[0] > 0
    import execution
    import nodes
    nodes.NODE_CLASS_MAPPINGS.update(sys.modules["sz_toolkit"].NODE_CLASS_MAPPINGS)
    assert nodes.NODE_CLASS_MAPPINGS["SZProducer"].RETURN_NAMES == ("producer",)
    assert list(nodes.NODE_CLASS_MAPPINGS["SZBatchSaver"].INPUT_TYPES()["optional"]) == ["producer", "images"]
    graph = {
        "1": {"class_type": "SZProducer", "inputs": {}},
        "2": {"class_type": "EmptyImage", "inputs": {"width": 16, "height": 16, "batch_size": 2, "color": 0}},
        "3": {"class_type": "SZBatchSaver", "inputs": {"producer": ["1", 0], "images": ["2", 0]}},
        "4": {"class_type": "SaveImage", "inputs": {"filename_prefix": "unrelated", "images": ["2", 0]}},
    }
    server = SimpleNamespace(client_id=None, send_sync=lambda *a, **k: None)
    worker = execution.PromptExecutor(server, cache_args={"ram": 0, "ram_inactive": 0})
    for i in range(3):
        if i:
            graph["3"]["_meta"] = {"sz_job": dict(producer="1", session="a"*32, scene="b"*32, slot="c"*32)}
        if i == 2:
            from sz_toolkit.modules.loader.store import put
            # A metadata wire carries a raw link. Validation can see the ref,
            # but evaluating the parameter must never decode this placeholder.
            graph["6"] = {"class_type": "SZImageLoader", "inputs": {
                "keep_in_memory": True, "filename_pattern": "test", "image": "",
                "image_ref": "memory:" + put(b"not pixel data")}}
            graph["5"] = {"class_type": "SZValuePresets", "inputs": {
                "metadata": ["6", 2],
                "producer": ["1", 0], "fields_json": '{"version":2,"fields":[{"type":"INT","value":24}]}' }}
            graph["2"]["inputs"]["width"] = ["5", 0]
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
                assert img.width == (24 if i == 2 else 16)
                assert "workflow" in img.info and "prompt" in img.info
                staged = json.loads(img.info["prompt"])
                assert "1" not in staged and staged["3"]["class_type"] == "SZImageSaver"
                assert "is_changed" not in staged["3"] and "producer" not in staged["3"]["inputs"]
    from sz_toolkit.modules.production.files import operate
    base = dict(session="a"*32, scene="b"*32, slot="c"*32, filename=images[0]["filename"])
    opts = dict(folder="Final", pattern="shot_{counter:03d}", format="png", quality=90,
                compression=4, effort=4, lossless=False, metadata=True)
    job = dict(base, action="export", settings=opts, number=1, total=2)
    src = Path(root)/images[0]["subfolder"]/base["filename"]
    # Older Comfy takes can contain NaN in executor cache keys. JS readers
    # must be able to parse the entire API graph without lossy repairs.
    from sz_toolkit.modules.production.files import _export, standalone_prompt
    from sz_toolkit.modules.saver.ais.metadata import build_pnginfo, inject_png_text_chunks
    old_graph = deepcopy(graph)
    old_graph["3"]["is_changed"] = [float("nan")]
    old_graph["3"]["inputs"]["images"] = ["10", 0]
    old_graph.update({
        "10": {"class_type": "VAEDecode", "inputs": {"samples": ["11", 0]}},
        "11": {"class_type": "KSampler", "inputs": {
            "positive": ["12", 0], "negative": ["13", 0], "seed": 123,
            "steps": ["14", 1], "cfg": ["14", 0], "sampler_name": "euler"}},
        "12": {"class_type": "CLIPTextEncode", "inputs": {"text": "маяк"}},
        "13": {"class_type": "CLIPTextEncode", "inputs": {"text": "fog"}},
        "14": {"class_type": "SZValuePresets", "inputs": {
            "fields_json": '{"fields":[{"value":1},{"value":10}]}'}}})
    old_png = Path(root)/"old.png"
    pair = {"id": "person", "loadedTitle": "Portrait"}
    row = {"lora": "person.safetensors", "strengthModel": 0.7}
    binding = {"path": row["lora"], "owners": ["SZ Prompt Manager #36 · Portrait"]}
    old_graph["36"] = {"class_type": "SZPromptManager", "inputs": {
        "producer": ["1", 0], "lora_stack": ["37", 2],
        "blocks_data": json.dumps([{**pair, "linkedLoras": [row, {"lora": "unused"}]}])}}
    old_graph["37"] = {"class_type": "SZLoRALoader", "inputs": {
        "loras_data": json.dumps({"entries": [{**row, "szLink": binding}]})}}
    legacy_workflow = {"nodes": [
        {"id": 36, "type": "SZPromptManager", "widgets_values": [json.dumps([pair])]},
        {"id": 37, "type": "SZLoRALoader", "widgets_values": [json.dumps({"entries": [row]})]}]}
    Image.new("RGB", (24, 16)).save(old_png, pnginfo=build_pnginfo(old_graph, {"workflow": legacy_workflow}))
    for keep in (True, False):
        test = _export(old_png, dict(job, settings=dict(opts, folder="Check", metadata=keep)))
        with Image.open(Path(root)/test["path"]) as img:
            if keep:
                api = json.loads(img.info["prompt"])
                json.dumps(api, allow_nan=False)
                assert "is_changed" not in api["3"]
                assert set(img.info) == {"prompt", "workflow"}
                assert api["3"]["class_type"] == "SZImageSaver"
                assert api["3"]["inputs"]["images"] == ["10", 0]
                restored = json.loads(img.info["workflow"])["nodes"]
                assert json.loads(restored[0]["widgets_values"][0])[0]["linkedLoras"] == [row]
                assert json.loads(restored[1]["widgets_values"][0])["entries"][0]["szLink"] == binding
                assert "producer" not in api["36"]["inputs"]
                assert "1" not in api and "producer" not in api["14"]["inputs"]
                for side, expected in (("positive", "маяк"), ("negative", "fog")):
                    ref, slot = api["11"]["inputs"][side]
                    assert slot == 0 and api[ref]["inputs"]["text"] == expected
            else:
                assert not {"workflow", "parameters", "prompt"}.intersection(img.info)
    existing = deepcopy(old_graph)
    existing["35"] = {"class_type": "SZImageSaver", "inputs": {"images": ["10", 0]}}
    existing["3"]["inputs"]["images"] = ["35", 0]
    existing["14"]["inputs"]["producer"] = ["1", 0]
    standalone = standalone_prompt(existing)
    assert "3" not in standalone and "1" not in standalone and standalone["35"] == existing["35"]
    assert "producer" not in standalone["14"]["inputs"] and "producer" in existing["14"]["inputs"]
    assert standalone_prompt(standalone) == standalone
    expected = "маяк\nNegative prompt: fog"
    buf = io.BytesIO()
    Image.new("RGB", (2, 2)).save(buf, format="PNG")
    injected = inject_png_text_chunks(buf.getvalue(), {}, {"parameters": expected})
    with Image.open(io.BytesIO(injected)) as img:
        assert img.info["parameters"] == expected
    from sz_toolkit.modules.production.files import _folders
    assert ".sz-production" not in _folders("")["children"]
    assert _folders("", "Albums")["folder"] == "Albums"
    assert _folders("Albums", "Сцена 01")["folder"] == "Albums/Сцена 01"
    assert _folders("Albums")["children"] == ["Сцена 01"]
    for folder, name in [("../", None), (".sz-production", None), ("", "../escape"),
                         ("Albums", "a/b"), ("Albums", "a\\b"), ("Albums", "Сцена 01"),
                         ("", "CON"), ("", ".sz-production"), ("C:/outside", None)]:
        try:
            _folders(folder, name)
        except (ValueError, FileExistsError):
            continue
        raise AssertionError((folder, name))
    for folder in ("", "Albums/Сцена 01"):
        saved = operate(dict(job, settings=dict(opts, folder=folder)))
        assert (Path(root)/saved["path"]).parent == Path(root)/folder
    receipt = operate(job)
    target = Path(root)/receipt["path"]
    assert src.exists() and target.name == "shot_001.png"
    with Image.open(target) as img:
        assert "workflow" in img.info and "prompt" in img.info
    assert operate(dict(job, receipt=receipt)) == receipt
    legacy = {key: receipt[key] for key in ("path", "digest")}
    assert operate(dict(job, receipt=legacy))["path"] != receipt["path"]
    assert operate(job)["path"] != receipt["path"]
    target.unlink()
    assert operate(dict(job, receipt=receipt)) == receipt
    for folder in ("../escape", "C:/outside", ".sz-production", "/root", "test/../other"):
        try:
            operate(dict(job, settings=dict(opts, folder=folder)))
        except ValueError:
            continue
        raise AssertionError(folder)
    try:
        operate(dict(base, action="release", receipt=dict(receipt, digest="wrong")))
    except ValueError:
        pass
    assert src.exists()
    from sz_toolkit.modules.production.files import _thumbnail
    thumb = _thumbnail(base)
    assert thumb.is_file()
    cover = operate(dict(base, action="cover"))
    operate(dict(base, action="release", receipt=receipt))
    assert target.exists() and not src.exists() and not thumb.exists()
    assert cover["type"] == "sz-cover"
    directory = Path(root)/"sz-toolkit"/"production"/"previews"
    with Image.open(directory/cover["filename"]) as saved:
        assert saved.format == "WEBP" and max(saved.size) <= 600
    from sz_toolkit.modules.production.files import _migrate_covers, _cover_path
    from io import BytesIO
    from sz_toolkit.modules.production.files import _uploaded_cover
    def webp(size):
        buf = BytesIO()
        Image.new("RGBA", size, (4, 5, 6, 100)).save(buf, format="WEBP")
        return buf.getvalue()
    raw = webp((270, 512))
    custom = _uploaded_cover(raw)
    assert custom["type"] == "sz-cover" and _uploaded_cover(raw) == custom
    assert _cover_path(custom["filename"]).read_bytes() == raw
    for invalid in [b"invalid", webp((513, 400))]:
        try:
            _uploaded_cover(invalid)
        except (OSError, ValueError):
            pass
        else:
            raise AssertionError("Invalid preview accepted")
    old = Path(root)/".sz-production-covers"/("f"*32+".png")
    old.parent.mkdir()
    Image.new("RGB", (800, 400)).save(old)
    _migrate_covers()
    old.unlink()
    _migrate_covers()
    with Image.open(_cover_path(old.stem+".webp")) as saved:
        assert saved.format == "WEBP" and saved.size == (600, 300)
    try:
        _cover_path("../bad.webp")
    except ValueError:
        pass
    else:
        raise AssertionError("Invalid cover accepted")
    second = Path(root)/images[1]["subfolder"]/images[1]["filename"]
    other = dict(base, filename=second.name)
    jpg = operate(dict(job, filename=second.name, settings=dict(opts, format="jpg", metadata=False)))
    assert (Path(root)/jpg["path"]).is_file()
    operate(dict(other, action="delete"))
    assert not second.exists() and target.exists()

    # One Producer submission with independent terminal outputs. The Switch
    # blocks stage 8. Stage 9 is an unrequested terminal with no consumers.
    multi = deepcopy(graph)
    multi["7"] = {"class_type": "SZSwitch", "inputs": {"enabled": True, "in_1": ["2", 0]}}
    multi["9"] = {"class_type": "EmptyImage", "inputs": dict(width=32, height=32, batch_size=1, color=0)}
    ordinary = deepcopy(multi)
    ordinary["3"].pop("_meta")
    ordinary["3"]["inputs"]["images_2"] = ["9", 0]
    assert asyncio.run(execution.validate_prompt("ordinary", ordinary, ["3"]))[0]
    worker.execute(ordinary, "ordinary", {}, ["3"])
    assert worker.success and worker.caches.outputs.get_local("9") is None
    for key, source in [("3", ["2", 0]), ("8", ["7", 2]), ("10", ["7", 1])]:
        multi[key] = deepcopy(graph["3"])
        multi[key]["inputs"]["images"] = source
        multi[key]["_meta"]["sz_job"]["stage"] = dict(id=key, name="Stage "+key)
    targets = ["3", "8", "10"]
    valid = asyncio.run(execution.validate_prompt("multi", multi, targets))
    assert valid[0] and set(valid[2]) == set(targets), valid
    flow = {"nodes": [{"id": int(k), "type": "SZImageSaver"} for k in targets] +
            [{"id": 2, "outputs": [{"links": [3]}]},
             {"id": 7, "outputs": [{}, {"links": [10]}, {"links": [8]}]}],
            "links": [[3, 2, 0, 3, 0, "IMAGE"], [8, 7, 2, 8, 0, "IMAGE"], [10, 7, 1, 10, 0, "IMAGE"]]}
    worker.execute(multi, "multi", {"extra_pnginfo": {"workflow": flow}}, targets)
    assert worker.success, worker.status_messages
    outputs = worker.history_result["outputs"]
    assert not outputs.get("8", {}).get("images")
    assert worker.caches.outputs.get_local("9") is None
    for key in ["3", "10"]:
        assert len(outputs[key]["images"]) == 2
        for index, file in enumerate(outputs[key]["images"]):
            assert file["stage"]["id"] == key
            with Image.open(Path(root)/file["subfolder"]/file["filename"]) as img:
                assert json.loads(img.info["sz_stage"])["batch_index"] == index
                restored = json.loads(img.info["workflow"])
                assert [v for n in restored["nodes"] for o in n.get("outputs", [])
                        for v in o.get("links", [])] == [int(key)]
                assert len(restored["links"]) == 1
                assert set(json.loads(img.info["prompt"])).intersection(targets) == {key}
print("Production executor, isolation, export, verified release and cleanup passed")
