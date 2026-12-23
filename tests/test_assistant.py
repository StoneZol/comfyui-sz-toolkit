"""Exercise the local assistant transport with an isolated fake LM Studio server."""
import asyncio
import base64
from PIL import Image
from io import BytesIO
import sys
import types
from pathlib import Path
from importlib.util import module_from_spec, spec_from_file_location

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

routes = web.RouteTableDef()
sys.modules["server"] = types.SimpleNamespace(PromptServer=types.SimpleNamespace(instance=types.SimpleNamespace(routes=routes)))
spec = spec_from_file_location("test_transport", Path(__file__).parents[1]/"modules/production/local_llm.py")
transport = module_from_spec(spec)
spec.loader.exec_module(transport)


async def test():
    async def upstream(request):
        if request.headers.get("Authorization") != "Bearer dummy":
            return web.json_response({}, status=401)
        if request.method == "GET":
            return web.json_response({"data": [{"id": "test-model"}]})
        data = await request.json()
        assert data["temperature"] == body.get("temperature", 0.55)
        assert data["model"] == "test-model" and data["tools"] and not data["stream"]
        if isinstance(data["messages"][0]["content"], list):
            url = data["messages"][0]["content"][0]["image_url"]["url"]
            assert url.startswith("data:image/png;base64,")
            assert Image.open(BytesIO(base64.b64decode(url.split(",")[1]))).size == (64, 32)
        return web.json_response({"choices": [{"message": {"content": "ok"}}]})

    fake = web.Application()
    fake.router.add_get("/v1/models", upstream)
    fake.router.add_post("/v1/chat/completions", upstream)
    app = web.Application()
    app.add_routes(routes)
    async with TestServer(fake) as server, TestClient(TestServer(app)) as client:
        route = "/sz_toolkit/production/assistant"
        body = {"base": str(server.make_url("/v1")), "action": "models"}
        assert (await client.post(route, json=body)).status == 400
        body["key"] = "dummy"
        assert await (await client.post(route, json=body)).json() == {"models": ["test-model"]}
        body.update(action="chat", model="test-model", messages=[{"role":"user","content":"test"}], tools=[{}])
        assert (await (await client.post(route, json=body)).json())["content"] == "ok"
        for value in (0, 0.85, 2):
            body["temperature"] = value
            assert (await client.post(route, json=body)).status == 200
        for value in (-1, 2.1, True, "1", None):
            assert (await client.post(route, json=dict(body, temperature=value))).status == 400
        buf = BytesIO()
        Image.new("RGB", (64, 32)).save(buf, "WEBP")
        url = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()
        body["messages"][0]["content"] = [{"type":"image_url","image_url":{"url":url}}]
        assert (await client.post(route, json=body)).status == 200
        for url in ("http://example.org:1234/v1", "http://localhost:1234/v1/other"):
            assert (await client.post(route, json=dict(body,base=url))).status == 400
        body["messages"][0]["content"] = [{"type":"image_url","image_url":{"url":"https://example.org"}}]
        assert (await client.post(route, json=body)).status == 400
        assert (await client.post(route, json=body,headers={"Sec-Fetch-Site":"cross-site"})).status == 403


if __name__ == "__main__":
    asyncio.run(test())
    print("Local Assistant HTTP, authentication, chat and input validation passed")
