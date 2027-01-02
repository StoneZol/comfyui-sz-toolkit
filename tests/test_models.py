"""Run with ComfyUI Python and the ComfyUI root. No network or real library changes."""
import asyncio
import hashlib
import runpy
import unittest
from aiohttp import web
from io import BytesIO
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import types
from unittest.mock import patch

from PIL import Image

sys.path.insert(0,sys.argv[1])
import folder_paths

for name, sub in [("sz","."),("sz.modules","modules"),("sz.modules.models","modules/models"),("sz.modules.anima","modules/anima")]:
    obj=types.ModuleType(name)
    obj.__path__=[str(Path(__file__).resolve().parents[1] / sub)]
    sys.modules[name]=obj
from sz.modules.models import catalog, sync, covers


def picture(fmt="JPEG", animated=False, color="black"):
    out=BytesIO()
    args={"save_all":True,"append_images":[Image.new("RGB",(5,5),"red")]} if animated else {}
    Image.new("RGB",(5,5),color).save(out,format=fmt,**args)
    return out.getvalue()


with tempfile.TemporaryDirectory() as temp:
    root=Path(temp)
    folder_paths.get_user_directory=lambda:temp
    # Reopen an existing v1 database before indexing any files.
    with sqlite3.connect(catalog.root() / "catalog.sqlite") as db:
        db.executescript(catalog.SCHEMA + "PRAGMA user_version=1;")
        db.execute("INSERT INTO assets(sha,notes) VALUES(?,?)", ("d"*64,"original"))
    db.close()
    with catalog.connect() as db:
        assert tuple(db.execute("SELECT notes,user_groups FROM assets").fetchone()) == ("original","[]")
        db.execute("DELETE FROM assets WHERE sha=?", ("d"*64,))
    names=["one/a.pt","two/a.pt"]
    sys.modules["server"]=types.SimpleNamespace(PromptServer=types.SimpleNamespace(
        instance=types.SimpleNamespace(routes=web.RouteTableDef())))
    routes=runpy.run_module("sz.modules.models.__init__")
    directory=routes["model_directory"]
    from sz.modules.models import token_store
    async def credential_api():
        req=types.SimpleNamespace(remote="127.0.0.1",headers={},content_type="application/json")
        async def change(payload):
            async def body():
                return payload
            req.json=body
            return json.loads((await routes["set_token"](req)).text)
        if token_store.status()["supported"]:
            secret="test-key-never-use"
            info=await change({"token":secret})
            assert info["saved"] and secret not in str(info)
            assert token_store.path().read_text("ascii")==secret
            if sys.platform!="win32": assert token_store.path().stat().st_mode & 0o077 == 0
            assert token_store.get()==secret
            await change({"token":"second-key"})
            assert token_store.get()=="second-key"
            assert not (await change({"remove":True}))["saved"]
            assert token_store.get()=="fake-env-value"
        req.remote="192.0.2.1"
        try:
            await change({"token":"blocked"})
        except web.HTTPForbidden:
            pass
        else:
            raise AssertionError("Remote credential update accepted")
    with patch.dict("os.environ",{"CIVITAI_API_TOKEN":"fake-env-value"}):
        asyncio.run(credential_api())
    registry = {key:getattr(folder_paths,key) for key in ("get_folder_paths","get_filename_list","get_full_path")}
    folder_paths.get_folder_paths=lambda kind:[str(root)]
    folder_paths.get_filename_list=lambda kind:names
    folder_paths.get_full_path=lambda kind,name:str(root/name)
    hashes=[]
    for name in names:
        path=root/name
        path.parent.mkdir()
        path.write_bytes(name.encode())
        hashes.append(hashlib.sha256(path.read_bytes()).hexdigest())
    assert directory("loras")==root.resolve()
    assert directory("loras",folder="one")== (root/"one").resolve()
    assert directory("loras",filename="two/a.pt")== (root/"two").resolve()
    for args in [("loras",".."),("loras","",str(root/"two/a.pt")),("invalid","")]:
        try:
            directory(*args)
        except web.HTTPBadRequest:
            pass
        else:
            raise AssertionError("Invalid folder accepted")
    (root/"one/a.png").write_bytes(picture())
    (root/"two/a.png").write_bytes(b"fake video")
    version={"id":123,"modelId":2,"name":"v1","model":{"name":"Shared","tags":["tag"]},
        "trainedWords":["shared, blue eyes","alternate"],"description":"**Bold**\n\n| key | value |\n| --- | --- |\n| a | b |","files":[{"hashes":{"SHA256":sha.upper()}} for sha in hashes],
        "downloadUrl":"https://civitai.com/api/download/models/123",
        "images":[{"type":"video","url":"https://image.civitai.com/movie"},
                  {"type":"image","url":"https://localhost/a.png"},
                  {"url":"https://image.civitai.com/animation"},
                  {"url":"https://image.civitai.com/broken"},
                  {"url":"https://image.civitai.com/static"}]}
    db=sqlite3.connect(root/"old.db")
    db.execute("CREATE TABLE versions(hash,api_response)")
    db.execute("INSERT INTO versions VALUES(?,?)",(hashes[0],json.dumps(version)))
    db.commit()
    db.close()
    assert catalog.import_toolkit(root/"old.db")== (1,0)
    assert not catalog.listing("loras")["ready"]
    assert len(catalog.listing("loras",live=True)["models"])==2
    sync.status.update(hashed=0,reused=0,covers=0,errors=0,matched=0,no_cover=0)
    with unittest.TestCase().assertLogs("SZ.Models", level="INFO") as logs:
        assert sync.lock.acquire(False)
        sync.worker("scan","loras","","")
    assert any("[SZ Models] Scanning 2/2" in line for line in logs.output)
    assert any("Complete 2/2" in line and "hashed=2" in line for line in logs.output)
    rows=catalog.listing("loras")["models"]
    assert len(rows)==2 and all(r["version_id"]==123 for r in rows)
    assert rows[0]["cover_origin"]=="local" and not rows[1]["cover_origin"]
    assert sync.status["hashed"]==2
    sync.scan("loras",folder="one")
    assert sync.status["reused"]==1 and len(catalog.listing("loras")["models"])==2
    assert sync.installed("loras","one","")=={hashes[0]:names[0]}
    async def preview_redirects():
        origin="https://image.civitai.com/example.jpeg"
        target="https://blobs-b2.civitai.com/example.png?sig=private"
        class Response:
            def __init__(self,code,location=""):
                self.status=code
                self.content_type="image/png"
                self.content_length=4
                self.headers={"Location":location}
                self.content=self
            async def __aenter__(self): return self
            async def __aexit__(self,*args): pass
            async def iter_chunked(self,n): yield b"test"
        from unittest.mock import Mock
        session=Mock()
        session.get.side_effect=[Response(301,target),Response(200)]
        test=unittest.TestCase()
        with test.assertLogs("SZ.Models",level="INFO") as logs:
            assert await sync.download(session,origin)==b"test"
        assert "private" not in str(logs.output) and "HTTP 301" in str(logs.output)
        session.get.assert_called_with(target,headers=None,allow_redirects=False)
        for bad in ("http://image.civitai.com/x","https://blobs-b2.civitai.com.invalid/x",
                    "https://user@image.civitai.com/x","https://image.civitai.com:8000/x","//localhost/x"):
            session.get.side_effect=[Response(302,bad)]
            with test.assertRaises(ValueError):
                await sync.download(session,origin)
        session.get.side_effect=[Response(301,target)]
        with test.assertRaises(RuntimeError):
            await sync.download(session,"https://civitai.com/api/v1/models/2",{"Authorization":"Bearer fake"})
        session.get.side_effect=[Response(307,origin)]*4
        with test.assertRaises(ValueError):
            await sync.download(session,origin)
    asyncio.run(preview_redirects())
    urls=[]
    async def fake(session,url,headers=None):
        urls.append(url)
        if url == "https://civitai.com/api/v1/models/2":
            assert headers == {"Authorization": "Bearer test-only"}
            return json.dumps({"id":2,"description":"<p>Steps: 20 ~ 40</p>"}).encode()
        if "/by-hash/" not in url: assert not headers
        if "/by-hash/" in url:
            return json.dumps(version).encode()
        if url.endswith("/animation"):
            return picture("PNG",True)
        if url.endswith("/broken"):
            return b"not an image"
        return picture()
    with patch.object(sync,"download",fake), patch.object(token_store,"get",return_value="test-only"):
        asyncio.run(sync.remote_file(None,hashes[1],False))
        assert [x.split("/")[-1] for x in urls]==["animation","broken","static"]
        assert catalog.listing("loras")["models"][1]["cover_origin"]=="remote"
        covers.store(hashes[1],picture("PNG",color="green"),"manual")
        with catalog.connect() as conn:
            conn.execute("UPDATE assets SET notes='mine',custom_words='[]' WHERE sha=?",(hashes[1],))
        async def change_groups(groups, previous=None):
            async def payload():
                return dict(sha=hashes[1], groups=groups, previous=previous or [])
            return json.loads((await routes["save_user_groups"](types.SimpleNamespace(json=payload))).text)
        combos = ["green hair, golden eyes", "white apron"]
        assert asyncio.run(change_groups(combos + combos))["groups"] == combos
        with unittest.TestCase().assertRaises(web.HTTPConflict):
            asyncio.run(change_groups(["stale"]))
        asyncio.run(sync.remote_file(None,hashes[1],True))
        assert len(urls)==5 and urls[-2].endswith("/by-hash/"+hashes[1])
        assert urls[-1].endswith("/models/2")
        with catalog.connect() as conn:
            catalog.ingest(conn,version,hashes[1])  # sibling refresh must preserve the model text
    row=catalog.listing("loras",hashes[1])["models"][0]
    assert row["author_groups"]==["shared, blue eyes","alternate"]
    assert "author_groups" not in rows[0] and "descriptions" not in rows[0]
    assert "Steps: 20 ~ 40" in row["descriptions"]["model"]
    assert "<table>" in row["descriptions"]["version"] and "<strong>Bold</strong>" in row["descriptions"]["version"]
    assert row["notes"]=="mine" and row["cover_origin"]=="manual" and row["trained_words"]==[]
    async def edit_notes(**fields):
        async def payload():
            return dict(sha=hashes[1],notes="updated",**fields)
        await routes["edit"](types.SimpleNamespace(json=payload))
        return catalog.listing("loras",hashes[1])["models"][0]
    saved=asyncio.run(edit_notes())
    assert saved["notes"]=="updated" and saved["custom"] and saved["trained_words"]==[]
    restored=asyncio.run(edit_notes(words=None))
    assert restored["user_groups"] == combos
    assert catalog.listing("loras")["models"][1]["user_groups"] == combos
    assert asyncio.run(change_groups([], combos))["groups"] == []
    assert not catalog.listing("loras")["models"][1]["user_groups"]
    assert not restored["custom"] and restored["trained_words"]==row["author_groups"]
    assert (root/"two/a.png").read_bytes()==b"fake video"
    cache=catalog.root()/"covers"
    old=cache/Path(rows[0]["local_cover_path"]).name
    # Both hashes originally shared the JPEG. Replacing just one must keep it.
    assert old.is_file()
    new=cache/Path(row["local_cover_path"]).name
    assert old!=new and new.is_file()
    covers.store(hashes[0],picture("PNG",color="green"),"manual")
    assert not old.exists() and new.is_file()
    covers.store(hashes[0],picture("PNG",color="green"),"manual")
    assert not covers.store(hashes[0],picture(),"remote")
    assert list(cache.iterdir())==[new]
    assert (root/"one/a.png").read_bytes()==picture()
    for path in cache.glob("*"):
        with Image.open(path) as im:
            assert im.format=="WEBP" and not im.is_animated
    (root/names[1]).write_bytes(b"replacement")
    assert hashes[1] not in sync.installed("loras","","")
    names.pop()
    sync.scan("loras")
    assert len(catalog.listing("loras")["models"])==1
    import numpy as np
    from safetensors.numpy import save_file
    filename="sample.safetensors"
    names.append(filename)
    save_file({"w":np.zeros(1)},str(root/filename),metadata={"ss_tag_frequency":json.dumps({
        "first":{"green hair":3,"coat":2},"second":{"green hair":"4","hat":1}})})
    sync.scan("loras",filename=filename)
    sha=hashlib.sha256((root/filename).read_bytes()).hexdigest()
    req=types.SimpleNamespace(query=dict(kind="loras",filename=filename,sha=sha))
    tags=json.loads(asyncio.run(routes["training_tags"](req)).text)["tags"]
    assert tags==[["green hair",7],["coat",2],["hat",1]]
    assert not sync.training_tags("loras",hashes[0],names[0])
    assert not catalog.listing("loras",sha)["models"][0]["file_changed"]
    save_file({"w":np.ones(3)},str(root/filename),metadata={
        "ss_tag_frequency":json.dumps({"new":{"new tag":5}}),"modelspec.trigger_phrase":"retrained"})
    assert catalog.listing("loras",sha)["models"][0]["file_changed"]
    with unittest.TestCase().assertRaises(web.HTTPBadRequest):
        asyncio.run(routes["training_tags"](req))
    sync.scan("loras",filename=filename,verify=True)
    updated=hashlib.sha256((root/filename).read_bytes()).hexdigest()
    assert updated!=sha and not catalog.listing("loras",sha)["models"]
    fresh=catalog.listing("loras",updated)["models"][0]
    assert not fresh["file_changed"] and fresh["trained_words"]==["retrained"]
    req.query["sha"]=updated
    assert json.loads(asyncio.run(routes["training_tags"](req)).text)["tags"]==[["new tag",5]]
    (root/filename).write_bytes(b"changed")
    with unittest.TestCase().assertRaises(web.HTTPBadRequest):
        asyncio.run(routes["training_tags"](req))
    # Smart Sync indexes first, limits lookups to the subtree and skips complete entries.
    smart_name="smart/new.pt"
    (root/"smart").mkdir()
    names.append(smart_name)
    (root/smart_name).write_bytes(b"smart")
    smart_sha=hashlib.sha256(b"smart").hexdigest()
    def smart_job(folder="smart"):
        sync.status.update(hashed=0,reused=0,matched=0,missing=0,errors=0,covers=0,no_cover=0)
        assert sync.lock.acquire(False)
        sync.worker("smart","loras",folder,"")
        assert sync.status["phase"]=="Complete",sync.status
    async def lookup(session,url,headers=None):
        calls.append(url)
        if url.endswith("/"+smart_sha):
            return json.dumps(dict(id=991,modelId=992,images=[{"url":"https://image.civitai.com/static"}])).encode()
        if url.endswith("/static"):
            return picture("PNG")
        return None
    calls=[]
    with patch.object(sync,"download",lookup):
        smart_job()
        assert sync.status["hashed"]==1 and sync.status["matched"]==1 and sync.status["covers"]==1
        assert len(calls)==2 and calls[0].endswith(smart_sha)
        with patch.object(sync.aiohttp,"ClientSession",side_effect=AssertionError("unexpected network")):
            smart_job()
            assert sync.status["reused"]==1 and not sync.status["hashed"]
            smart_job("empty")
        (root/smart_name).write_bytes(b"changed smart")
        smart_job()
        assert sync.status["hashed"]==1 and sync.status["missing"]==1
        smart_job()
        assert len(calls)==3
    with patch.object(sync,"scan",side_effect=lambda *a,**kw:sync.cancel.set()), patch.object(sync,"online") as online:
        assert sync.lock.acquire(False)
        sync.worker("smart","loras","smart","")
        assert sync.status["phase"]=="Stopped"
        online.assert_not_called()
        sync.cancel.clear()
    # Exercise deletion only against temporary fixtures.
    async def delete_api():
        first=names[0]
        duplicate="another.pt"
        names.append(duplicate)
        (root/duplicate).write_bytes((root/first).read_bytes())
        sync.scan("loras",filename=duplicate)
        data=dict(kind="loras",filename=first,sha=hashes[0])
        async def payload():
            return data
        req=types.SimpleNamespace(remote="127.0.0.1",headers={},content_type="application/json",
                                  json=payload,path="/delete")
        async def call():
            return json.loads((await routes["delete_file"](req)).text)
        async def prepare():
            req.path="/delete_preview"
            preview=await call()
            assert preview["path"]==str((root/data["filename"]).resolve())
            data["ticket"]=preview["ticket"]
            req.path="/delete"
        test=unittest.TestCase()
        with test.assertRaises(web.HTTPBadRequest):
            await call()
        req.remote="192.0.2.1"
        with test.assertRaises(web.HTTPForbidden):
            await call()
        req.remote="127.0.0.1"
        await prepare()
        data["filename"]=duplicate
        with test.assertRaises(web.HTTPConflict):
            await call()
        data["filename"]=first
        assert (root/first).exists()
        with patch.object(Path,"unlink",side_effect=PermissionError()):
            with test.assertRaises(web.HTTPConflict):
                await call()
        assert len(catalog.listing("loras",hashes[0])["models"])==2
        await prepare()
        assert (await call())["ok"]
        assert not (root/first).exists() and (root/"one/a.png").exists()
        assert (root/duplicate).exists() and new.exists()
        assert len(catalog.listing("loras",hashes[0])["models"])==1
        data["filename"]=duplicate
        await prepare()
        assert (await call())["ok"]
        assert not catalog.listing("loras",hashes[0])["models"]
        with catalog.connect() as conn:
            assert not conn.execute("SELECT 1 FROM assets WHERE sha=?",(hashes[0],)).fetchone()
            assert not conn.execute("SELECT 1 FROM digests WHERE path=?",(str(root/duplicate),)).fetchone()
        assert new.exists()  # still used by the sibling hash
    asyncio.run(delete_api())

    # Global sidebar jobs ignore the current view and deduplicate hashes across kinds.
    library={"loras":["one/global.pt"],"checkpoints":["other.pt"],"vae":["one/global.pt"]}
    for filename in ("one/global.pt","other.pt"):
        (root/filename).write_bytes(b"identical model")
    calls.clear()
    def global_job(action):
        sync.status.update(hashed=0,reused=0,matched=0,missing=0,errors=0,covers=0,no_cover=0)
        assert sync.lock.acquire(False)
        sync.worker(action,"all","","")
        assert sync.status["phase"]=="Complete",sync.status
    with patch.object(folder_paths,"get_filename_list",lambda kind:library.get(kind,[])), \
         patch.object(sync,"download",lookup):
        global_job("smart")
        assert sync.status["hashed"]==2 and sync.status["reused"]==1
        assert len(calls)==1 and sync.status["missing"]==1
        for category in catalog.KINDS:
            listing=catalog.listing(category)
            assert listing["ready"] and [r["filename"] for r in listing["models"]]==library.get(category,[])
        legacy=root/"custom_nodes"/"renamed"/"data"/"civitai_helper.db"
        legacy.parent.mkdir(parents=True)
        legacy.write_bytes((root/"old.db").read_bytes())
        with patch.object(folder_paths,"base_path",str(root)), \
             patch.object(catalog,"import_toolkit",wraps=catalog.import_toolkit) as imported:
            global_job("import")
            imported.assert_called_once_with(legacy)
            assert sync.status["done"]==sync.status["total"]==3
            assert sync.status["reused"]==3 and len(calls)==1
        async def organizer_api():
            data = dict(kind="checkpoints", filename="other.pt", sha=hashlib.sha256(b"identical model").hexdigest())
            async def payload():
                return data
            req=types.SimpleNamespace(remote="127.0.0.1",headers={},content_type="application/json",json=payload)
            async def call(path):
                req.path=path
                return json.loads((await routes["move_file"](req)).text)
            async def groups():
                return json.loads((await routes["duplicates"](req)).text)["groups"]
            test=unittest.TestCase()
            result=await groups()
            # Two different paths, even though the same file is also registered as VAE.
            assert len(result)==1 and len(result[0]["files"])==2 and result[0]["hash"]==data["sha"]
            assert {m["filename"] for m in result[0]["files"]}=={"other.pt","one/global.pt"}
            (root/"empty").mkdir()
            (root/"other.png").write_bytes(b"sidecar")
            req.remote="192.0.2.1"
            with test.assertRaises(web.HTTPForbidden):
                await call("/move_folders")
            req.remote="127.0.0.1"
            assert "empty" in (await call("/move_folders"))["folders"]
            with test.assertRaises(web.HTTPBadRequest):
                await call("/move")
            for bad in ("..","one/../two","/absolute","C:/other","one\\two","one//two",".git"):
                data["folder"]=bad
                with test.assertRaises(web.HTTPBadRequest):
                    await call("/move")
            data.update(folder="empty",new_folder="../bad")
            with test.assertRaises(web.HTTPBadRequest):
                await call("/move")
            data.pop("new_folder")
            collision=root/"empty/other.pt"
            collision.write_bytes(b"do not replace")
            with test.assertRaises(web.HTTPConflict):
                await call("/move")
            assert collision.read_bytes()==b"do not replace" and (root/"other.pt").exists()
            data["folder"]="one"
            extra=root/"another-root"
            (extra/"one").mkdir(parents=True)
            (extra/"one/other.pt").write_bytes(b"other registered model")
            with patch.object(folder_paths,"get_folder_paths",lambda kind:[str(extra),str(root)]):
                with test.assertRaises(web.HTTPConflict):
                    await call("/move")
            with test.assertRaises(web.HTTPConflict), patch("sz.modules.models.organization.relocate",side_effect=PermissionError()):
                await call("/move")
            assert catalog.listing("checkpoints")["models"][0]["filename"]=="other.pt"
            with catalog.connect() as db:
                db.execute("UPDATE assets SET notes='keep',user_groups='[\"red\"]',cover='test.webp' WHERE sha=?", (data["sha"],))
            data["new_folder"]="Персонажи"
            target=Path("one/Персонажи/other.pt")
            assert (await call("/move"))["filename"]==str(target)
            library["checkpoints"]=[str(target)]
            assert (root/target).read_bytes()==b"identical model" and not (root/"other.pt").exists()
            assert (root/"other.png").read_bytes()==b"sidecar"
            item=catalog.listing("checkpoints")["models"][0]
            assert item["filename"]==str(target) and item["notes"]=="keep" and item["user_groups"]==["red"]
            assert item["local_cover_path"].endswith("test.webp") and item["hash"]==data["sha"]
            assert not any(key[0]==str((root/"other.pt").resolve()) for key in catalog.known_hashes())
            assert any(key[0]==str((root/target).resolve()) for key in catalog.known_hashes())
            assert len((await groups())[0]["files"])==2
            data.update(filename=str(target),folder="",new_folder="")
            assert (await call("/move"))["filename"]=="other.pt"
            library["checkpoints"]=["other.pt"]
            (root/"other.pt").write_bytes(b"changed")
            assert not await groups()
            with test.assertRaises(web.HTTPConflict):
                await call("/move")
        asyncio.run(organizer_api())
        async def offline_check():
            async def payload():
                return {"action":"scan","kind":"all"}
            with patch.object(sync,"start",return_value=True) as start:
                await routes["start"](types.SimpleNamespace(json=payload))
                start.assert_called_once_with("scan","all","","")
        asyncio.run(offline_check())
        global_job("scan")
        assert len(calls)==1
    # A model's name or a familiar block count alone must never expose Anima compatibility.
    def inspect_file(kind, name, keys, base=""):
        path=root/name
        names.append(name)
        save_file({k:np.ones(1) for k in keys},str(path),metadata={"ss_base_model_version":base})
        sync.scan(kind,filename=name)
        digest=hashlib.sha256(path.read_bytes()).hexdigest()
        assert all("compatibility" not in m for m in catalog.listing(kind)["models"])
        return catalog.listing(kind,digest)["models"][0].get("compatibility")
    blocks=[f"blocks.{i}.lora_up.weight" for i in range(28)]
    assert not inspect_file("loras","anima.safetensors",blocks,"AnimateDiff")
    assert not inspect_file("loras","other.safetensors",blocks,"SDXL")
    assert not inspect_file("vae","decoder.safetensors",blocks,"Anima")
    assert catalog.display_base(" Anima/lora ", "sdxl") == "Anima"
    assert catalog.display_base(" ", "ANIMA/LORA") == "Anima"
    assert catalog.display_base("SDXL", "anima") == "SDXL"
    assert catalog.display_base(None, "anima-preview/lora") == "anima-preview/lora"
    result=inspect_file("loras","character.safetensors",blocks,"anima")
    assert result["native"]==28 and result["targets"]==[40,52]
    character=root/"character.safetensors"
    digest=hashlib.sha256(character.read_bytes()).hexdigest()
    assert catalog.local_for_path(character)["base"] == "anima"
    assert catalog.listing("loras",digest)["models"][0]["base_model"] == "Anima"
    assert any(m["filename"] == character.name and m["base_model"] == "Anima"
               for m in catalog.listing("loras")["models"])
    with catalog.connect() as conn:
        conn.execute("UPDATE assets SET local=? WHERE sha=?", ('{"base":"Anima"}',digest))
    with patch.object(sync,"safe_open",wraps=sync.safe_open) as opened:
        sync.scan("loras",filename=character.name)
        sync.scan("loras",filename=character.name)
        assert opened.call_count==1 and catalog.local_for_path(character)["anima"]["blocks"]==28
    with patch("sz.modules.anima.adapter._inspect_header",side_effect=AssertionError("header reread")):
        assert catalog.listing("loras",digest)["models"][0]["compatibility"]["native"]==28
    assert inspect_file("loras","partial.safetensors",blocks[1:],"Anima")["native"] is None
    keys=[f"model.diffusion_model.blocks.{i}.mlp.layer1.weight" for i in range(40)]
    assert not inspect_file("diffusion_models","cosmos.safetensors",keys)
    keys.append("model.diffusion_model.llm_adapter.blocks.0.cross_attn.q_proj.weight")
    result=inspect_file("checkpoints","base.safetensors",keys)
    assert result["native"]==40 and result["sources"]==[28] and not result["targets"]
    assert "ultralytics" in catalog.KINDS
    detectors = root / "ultralytics"
    for sub in ("bbox/faces", "segm"):
        (detectors/sub).mkdir(parents=True)
        (detectors/sub/"test.pt").write_bytes(sub.encode())
    (detectors/"bbox"/"ignore.txt").write_text("sidecar")
    digest = hashlib.sha256(b"bbox/faces").hexdigest()
    async def detector_lookup(session,url,headers=None):
        if url.endswith("/by-hash/"+digest):
            return json.dumps(dict(id=1901,modelId=1902,model={"name":"Face detector"},
                images=[{"url":"https://image.civitai.com/static"}])).encode()
        if url.endswith("/static"):
            return picture("PNG")
        return None
    with patch.multiple(folder_paths,**registry), patch.dict(folder_paths.folder_names_and_paths,
            {"ultralytics":([str(detectors)],folder_paths.supported_pt_extensions)}), patch.object(sync,"download",detector_lookup):
        folder_paths.filename_list_cache.clear()
        sync.cancel.clear()
        assert sync.lock.acquire(False)
        sync.worker("smart","ultralytics","","")
        assert sync.status["phase"]=="Complete",sync.status
        cards={Path(m["filename"]).as_posix():m for m in catalog.listing("ultralytics")["models"]}
        assert set(cards)=={"bbox/faces/test.pt","segm/test.pt"},cards.keys()
        assert cards["bbox/faces/test.pt"]["civitai_model_name"]=="Face detector"
        assert cards["bbox/faces/test.pt"]["local_cover_path"]
        assert not cards["segm/test.pt"]["version_id"]
print("Catalog, SHA identity, scope, detectors, static WebP and offline import checks passed")
