"""Exercise the actual Comfy routes and stdio process on loopback with temporary libraries."""
import asyncio
import json
import os
from pathlib import Path
import sys
import tempfile
from unittest.mock import patch

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

import smoke


async def run():
    from sz_toolkit.modules.production import mcp_server as server
    from sz_toolkit.modules.models import catalog

    with catalog.connect() as db:
        sha="9"*64
        db.execute("INSERT OR REPLACE INTO assets(sha,notes) VALUES(?,?)",(sha,"coastal scenery"))
        db.execute("INSERT INTO files VALUES(?,?,?,?,?,?)",("loras","fog.pt","unused",1,1,sha))

    app=web.Application()
    app.add_routes([route for route in server.routes if route.path.startswith(server.ROUTE)])
    async with TestClient(TestServer(app)) as client:
        origin=str(client.make_url("/")).rstrip("/")
        headers={"Origin":origin,"Sec-Fetch-Site":"same-origin"}
        async def ui(action,**options):
            res=await client.post(server.ROUTE+"/control",headers=headers,
                json=dict(action=action,production="demo",workflowId=options.pop("workflowId","workflow-A"),producerId=options.pop("producerId","11"),**options))
            assert res.status==200,await res.text()
            return await res.json()
        context=dict(name="Example",story="Маяк",count=2,fields=[dict(key="p1",selected=False),
                     dict(key="p2",title="Location",side="positive",selected=True),
                     dict(key="light",title="照明",side="positive",selected=True)],targets=["5/2"],allowLoras=True)
        assert not (await ui("status"))["active"]
        assert (await client.post(server.ROUTE,json={})).status==401
        assert (await client.post(server.ROUTE+"/control",json={})).status==403
        shared=await ui("share",context=context,binding={})
        assert "token" not in str(shared)
        assert shared["same"] and shared["workflowId"]=="workflow-A"
        assert not (await ui("status",workflowId="workflow-B"))["same"]
        assert not (await ui("status",producerId="22"))["same"]
        for action in ("read","stop"):
            mismatch=await client.post(server.ROUTE+"/control",headers=headers,
                json=dict(action=action,production="demo",workflowId="workflow-B",producerId="11",session=shared["session"]))
            assert mismatch.status==409
        token=json.loads(server.connection_file().read_text())["token"]
        bad=await client.post(server.ROUTE,json={},headers={"Authorization":"Bearer "+token,"Origin":"https://example.com"})
        assert bad.status==403
        config=shared["config"]["mcpServers"]["sz-toolkit"]
        proc=await asyncio.create_subprocess_exec(config["command"],*config["args"],
            stdin=asyncio.subprocess.PIPE,stdout=asyncio.subprocess.PIPE)
        try:
            if os.environ.get("SZ_TEST_MCP_SDK"):
                sdk = await asyncio.create_subprocess_exec("node","--input-type=module","-e", """
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import assert from 'node:assert/strict';
const {config, origin, token}=JSON.parse(await new Promise(resolve=>{
    let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>resolve(s));
}));
for(const transport of [new StdioClientTransport(config),
    new StreamableHTTPClientTransport(new URL(origin+'/sz_toolkit/production/mcp'),
      {requestInit:{headers:{Authorization:'Bearer '+token}}})]){
    const client=new Client({name:'SZ-Test',version:'1'});
    try{
        await client.connect(transport);
        const tools=await client.listTools();
        assert.equal(tools.tools.length,9);
        const read=await client.callTool({name:'get_production',arguments:{}});
        assert.equal(JSON.parse(read.content[0].text).production.name,'Example');
        console.log('Official MCP SDK passed',transport.constructor.name);
    }finally{await client.close();}
}
""",stdin=asyncio.subprocess.PIPE,cwd=os.environ["SZ_TEST_MCP_SDK"])
                await asyncio.wait_for(sdk.communicate(json.dumps(dict(config=config,origin=origin,token=token)).encode()),30)
                assert sdk.returncode==0
            async def rpc(method,params,notify=False):
                msg=dict(jsonrpc="2.0",method=method,params=params)
                if not notify:msg["id"]=7
                proc.stdin.write((json.dumps(msg)+"\n").encode())
                await proc.stdin.drain()
                if notify:return
                response=json.loads(await asyncio.wait_for(proc.stdout.readline(),20))
                assert response["id"]==7 and token not in str(response),response
                return response
            async def tool(name,fail=False,**args):
                result=(await rpc("tools/call",dict(name=name,arguments=args)))["result"]
                assert result["isError"]==fail,result
                if not fail:return json.loads(result["content"][0]["text"])
            assert (await rpc("initialize",dict(protocolVersion="2025-06-18")))["result"]["protocolVersion"]=="2025-06-18"
            await rpc("notifications/initialized",{},True)
            tools=(await rpc("tools/list",{}))["result"]["tools"]
            assert len(tools)==10
            assert (await rpc("missing",{}))["error"]["code"]==-32601
            assert (await tool("search_models",query="coastal"))["matches"][0]["filename"]=="fog.pt"
            from sz_toolkit.modules.production import knowledge
            with patch.object(knowledge,"handle",return_value={"matches":[
                    {"file":"fog.pt","hash":sha,"score":0.95},{"file":"gone.pt","hash":sha,"score":0.99}]}):
                hits=await tool("search_models",query="seascape",semantic=True)
                assert hits["search"]=="hybrid" and hits["count"]==1
            with patch.object(knowledge,"handle",side_effect=ValueError()):
                assert (await tool("search_models",query="coastal",semantic=True))["search"]=="text"
            pair=(await tool("search_prompts",query="apple"))["matches"][0]
            assert (await tool("get_resource",id=pair["id"]))["positive"]=="apple"
            snapshot=await tool("get_production")
            assert snapshot["production"]["workflowId"]=="workflow-A" and snapshot["production"]["producerId"]=="11"
            assert (await ui("status"))["activity"]["tool"]=="get_production"
            rev=snapshot["draft"]["revision"]
            await tool("put_scene",True,revision=rev,shot=1,title="Title",values={"p1":"locked"})
            await tool("put_scene",True,revision=rev,shot=1,title="Title",values={"p2":"sky"},loras=["missing"])
            await tool("put_scene",True,revision=rev,shot=3,title="Title",values={"p2":"sky"})
            assert not (await ui("status"))["activity"]["ok"]
            await tool("delete_file",True)
            first=await tool("put_scene",revision=rev,shot=1,title="Pier",values={"p2":"sea"},loras=["fog.pt"])
            await tool("remove_scene",True,revision=rev,shot=1)
            second=await tool("put_scene",revision=first["revision"],shot=2,title="Pier",values={"p2":"mist"})
            third=await tool("put_scene",revision=second["revision"],shot=2,title="Dock",values={"p2":"sun"})
            assert (await tool("get_storyboard",shot=2))["scene"]["title"]=="Dock"
            fourth=await tool("remove_scene",revision=third["revision"],shot=2)
            fifth=await tool("set_memory",revision=fourth["revision"],events=[dict(shot=1,subject="Sky",category="weather",show="mist",avoid="rain")])
            await tool("set_plan",True,revision=fifth["revision"],shots=18,frames_per_scene=0)
            plan=await tool("set_plan",revision=fifth["revision"],shots=18,frames_per_scene=3)
            assert plan["requested"]==18 and plan["frames_per_scene"]==3
            await tool("put_scene",True,revision=plan["revision"],shot=2,title="Locked",values={"p2":"sky"},inherit=["p1"])
            for i in range(2,19):
                plan=await tool("put_scene",revision=plan["revision"],shot=i,title=str(i),values={"p2":"sky"},loras=["fog.pt"] if i<=12 else [])
            await tool("set_plan",True,revision=plan["revision"],shots=12,frames_per_scene=3)
            await tool("set_resolution",revision=plan["revision"],target="5/2",width=1024,height=1536)
            result=await ui("read",session=shared["session"])
            assert result["size"]["height"]==1536 and result["memory"][0]["show"]=="mist"
            assert result["scenes"][0]["inherit"]==["light"] and result["scenes"][0]["values"]["light"]==""
            assert result["count"]==18 and result["scenes"][0]["loras"][0]["hash"]==sha
            assert result["frames_per_scene"]==3 and sum(bool(s["loras"]) for s in result["scenes"])==12
            assert not (await ui("stop",session=shared["session"]))["active"]
            assert not server.connection_file().exists()
            assert "error" in await rpc("ping",{})
        finally:
            proc.stdin.close()
            await proc.wait()


with tempfile.TemporaryDirectory() as root:
    smoke.check(root)
    asyncio.run(run())
print("Local MCP HTTP, stdio, catalog, staged edits, locks, isolation and disconnect passed")
