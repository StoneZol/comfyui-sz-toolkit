"""Exercise the actual knowledge store with isolated catalogs and a fake local model."""
import asyncio
import json
import tempfile
from pathlib import Path
from unittest.mock import patch
import smoke


async def run(k):
    cfg = k.configure({"key": "dummy-token", "enabled": True, "translator":"gemma"})
    from sz_toolkit.modules.production.local_llm import chat_payload
    assert cfg["budgets"]["writer"] == {"context":0, "output":24000}
    limits = {"writer":{"context":4096,"output":24000}, "director":{"output":712},
              "catalog":{"output":912}, "reviewer":{"output":500}, "interpreter":{"output":800}}
    updated = k.configure({"budgets":limits})
    assert k.settings()["budgets"] == updated["budgets"]
    assert k.space(cfg) == k.space(updated)
    cfg = updated
    data = {"model":"test","messages":[{"role":"user","content":"example"}]}
    for stage in ("director","reviewer","interpreter"):
        payload = chat_payload(dict(data,stage=stage),cfg["budgets"])
        assert payload["max_tokens"] == limits[stage]["output"] and "stage" not in payload
    limit = chat_payload(data,cfg["budgets"])["max_tokens"]
    assert 0 < chat_payload(dict(data,tools=[{"name":"example"}]),cfg["budgets"])["max_tokens"] < limit < 4096
    try:
        chat_payload(data, {"writer":{"context":10}})
        raise AssertionError("overflow accepted")
    except ValueError as exc:
        assert "context budget" in str(exc)
    for invalid in ({"output":0},{"context":-1},{"output":1.3},{"output":True}):
        try:
            k.configure({"budgets":{"writer":invalid}})
            raise AssertionError("bad budget saved")
        except ValueError:
            pass
    assert k.settings()["budgets"] == cfg["budgets"]
    state = await k.handle({})
    assert state["saved"] and "dummy-token" not in str(state)
    assert not k.configure({"base":"http://localhost:5566/v1"})["key"]
    k.configure({"base": cfg["base"]})
    list(k.records())
    guide = k.root()/"memory"/"lora-library.md"
    guide.write_text("Anima/Coast | nautical\n", encoding="utf8")
    assert k.folder_notes([{"filename":"Anima/Coast/light.safetensors"}])["anima/coast"]=="nautical"
    assert guide.read_text("utf8")=="Anima/Coast | nautical\n"
    roles = (await k.handle({"action":"prompts"}))["roles"]
    assert "writer" in roles
    saved = await k.handle({"action":"save_prompt","role":"writer","text":"Keep it short"})
    assert saved["roles"]["writer"]=="Keep it short"
    reset = await k.handle({"action":"save_prompt","role":"writer","reset":True})
    assert roles==reset["roles"]
    rows = [
        dict(id="lora:1",kind="lora",base="Anima",name="Alya",text="Алиса Михайловна"),
        dict(id="lora:2",kind="lora",base="Anima",name="Alice",text="Alice"),
        dict(id="lora:3",kind="lora",base="Other",name="Malice",text="Malice"),
        dict(id="pair:1",kind="pair",name="Ice",text="Snow")]
    calls=[]
    async def fake(cfg,route,data):
        if route=="/chat/completions":
            assert data["max_tokens"] == 912
            calls.append("translate")
            return {"choices":[{"message":{"content":"silver hair"}}]}
        assert route=="/embeddings"
        calls.extend(data["input"])
        return {"data":[dict(index=i,embedding=[1,0] if "silver" in s else [0,1])
                        for i,s in enumerate(data["input"])]}
    with patch.object(k,"records",lambda:rows), patch.object(k,"post",fake):
        await k.sync(cfg)
        assert calls.count("translate")==1 and "search_document: silver hair" in calls
        calls.clear()
        await k.sync(dict(cfg,translator="qwen"))
        assert not calls
        query=dict(action="search_resources",kind="lora",query="silver hair",base_model="Anima")
        result=await k.handle(query)
        assert [x["name"] for x in result["matches"]]==["Alya","Alice"]
        assert calls==["search_query: silver hair"]
        assert (await k.handle({"action":"get_resource","id":"lora:1"}))["resource"]["text"]=="Алиса Михайловна"
        calls.clear()
        rows[1]["text"]="Alice in Wonderland"
        await k.sync(cfg)
        assert calls==["search_document: Alice in Wonderland"]
        rows.pop()
        await k.sync(cfg,True)
        assert (await k.handle({}))["count"]==3 and "translate" not in calls
        # A bad translation cannot hold up the next record. Keep the active
        # index until a staging rebuild finishes, then resume only the missing row.
        rows[0]["text"]="Маяк"
        rows[1]["text"]="Океан"
        rows[2]["text"]="Снег"
        attempts=[]
        async def unstable(cfg,route,data):
            if route=="/chat/completions":
                value=data["messages"][1]["content"]
                attempts.append(value)
                if value=="Океан":
                    return {"choices":[{"finish_reason":"length","message":{"content":"partial"}}]}
                if value=="Маяк" and attempts.count(value)==1:
                    return {"choices":[{"finish_reason":"stop","message":{"content":None}}]}
                return {"choices":[{"finish_reason":"stop","message":{"content":"translated"}}]}
            assert len(data["input"])==1
            attempts.append("embed")
            return await fake(cfg,route,data)
        with patch.object(k,"post",unstable):
            status=await k.sync(cfg,True)
            assert "1 skipped" in status and "output limit" in status
            assert attempts==["Маяк","Маяк","embed","Океан","Океан","Снег","embed"]
            assert (await k.handle({"action":"get_resource","id":"lora:1"}))["resource"]["text"]=="Алиса Михайловна"
        calls.clear()
        await k.sync(cfg)
        assert calls==["translate","search_document: silver hair"]
        assert (await k.handle({"action":"get_resource","id":"lora:1"}))["resource"]["text"]=="Маяк"
        assert max(map(len,k.chunks("море "*400,480)))<=480
        # Retry with the full configured budget. A persistent timeout
        # leaves only the affected item pending, including during rebuilds.
        caps=[]
        async def slow(cfg,route,data):
            if route=="/chat/completions":
                assert data["reasoning_effort"]=="none"
                caps.append(data["max_tokens"])
                if len(caps)==1:
                    raise asyncio.TimeoutError()
                return {"choices":[{"message":{"content":"river"}}]}
            return await fake(cfg,route,data)
        with patch.object(k,"post",slow):
            assert await k.translate_part(dict(cfg,budgets={}),"Река")=="river"
            assert caps==[24000,24000]

        options=[]
        async def legacy(cfg,route,data):
            options.append(data.get("reasoning_effort"))
            if "reasoning_effort" in data:
                raise k.ReasoningOptionRejected()
            return await fake(cfg,route,data)
        with patch.object(k,"post",legacy):
            local=dict(cfg)
            assert await k.translate_part(local,"Волосы")=="silver hair"
            assert await k.translate_part(local,"Цвет")=="silver hair"
            assert options==["none",None,None]

        async def stalled(cfg,route,data):
            if route=="/chat/completions" or data["input"]==["search_document: Malice"]:
                raise asyncio.TimeoutError()
            return await fake(cfg,route,data)
        rows[1]["text"]="Туман"
        rows[2]["text"]="Malice"
        with patch.object(k,"post",stalled):
            status=await k.sync(cfg,True)
            assert "2 skipped" in status and "Translation timeout" in status
        calls.clear()
        await k.sync(cfg)
        assert calls==["translate","search_document: silver hair","search_document: Malice"]
        rows.append(dict(id="pair:new",name="Test",kind="pair",text="Clouds"))
        entered=asyncio.Event()
        async def hold(*args):
            entered.set()
            await asyncio.Event().wait()
        with patch.object(k,"embed",hold):
            assert (await k.handle({"action":"sync"}))["running"]
            await asyncio.wait_for(entered.wait(),5)
            assert not (await k.handle({"action":"stop"}))["running"]
        calls.clear()
        await k.sync(cfg)
        assert calls==["search_document: Clouds"]
        k.configure({"revision":"2"})
        assert (await k.handle({}))["count"]==0
        k.configure({"revision":"1","enabled":False})
        assert not (await k.handle(query))["matches"]


with tempfile.TemporaryDirectory() as root:
    smoke.check(root)
    from sz_toolkit.modules.production import knowledge
    assert Path(root).resolve() in knowledge.root().resolve().parents
    asyncio.run(run(knowledge))
print("Knowledge settings, translation, indexing, isolation and retrieval passed")
