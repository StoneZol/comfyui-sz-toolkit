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
            graph["5"] = {"class_type": "SZValuePresets", "inputs": {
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
    from sz_toolkit.modules.production.files import operate
    base = dict(session="a"*32, scene="b"*32, slot="c"*32, filename=images[0]["filename"])
    opts = dict(folder="Final", pattern="shot_{counter:03d}", format="png", quality=90,
                compression=4, effort=4, lossless=False, metadata=True)
    job = dict(base, action="export", settings=opts, number=1, total=2)
    src = Path(root)/images[0]["subfolder"]/base["filename"]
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
print("Production executor, isolation, export, verified release and cleanup passed")
