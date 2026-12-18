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

for name, sub in [("sz","."),("sz.modules","modules"),("sz.modules.models","modules/models")]:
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
        if sys.platform=="win32":
            secret="test-key-never-use"
            info=await change({"token":secret})
            assert info["saved"] and secret not in str(info)
            assert secret.encode() not in token_store.path().read_bytes()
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
        "trainedWords":["shared"],"files":[{"hashes":{"SHA256":sha.upper()}} for sha in hashes],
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
    urls=[]
    async def fake(session,url,headers=None):
        urls.append(url)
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
        asyncio.run(sync.remote_file(None,hashes[1],True))
        assert len(urls)==4 and urls[-1].endswith("/by-hash/"+hashes[1])
    row=catalog.listing("loras",hashes[1])["models"][0]
    assert row["notes"]=="mine" and row["cover_origin"]=="manual" and row["trained_words"]==[]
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
            assert im.format=="PNG" and not im.is_animated
    (root/names[1]).write_bytes(b"replacement")
    assert hashes[1] not in sync.installed("loras","","")
    names.pop()
    sync.scan("loras")
    assert len(catalog.listing("loras")["models"])==1
print("Catalog, SHA identity, scope, static PNG and offline import checks passed")
