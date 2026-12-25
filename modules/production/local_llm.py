"""Local-only OpenAI-compatible chat transport. No credentials in workflow data."""
import asyncio
import base64
from functools import lru_cache
from io import BytesIO
from pathlib import Path
from PIL import Image
from ipaddress import ip_address
import json
import re

import aiohttp
from aiohttp import web
from server import PromptServer


MAX_TOKENS = 24000
STAGES = ("interpreter", "director", "writer", "reviewer", "catalog")


def token_budgets(raw):
    if not isinstance(raw, dict) or set(raw) - set(STAGES):
        raise ValueError("Invalid assistant stages.")
    result = {}
    for stage in STAGES:
        limits = raw.get(stage, {})
        if not isinstance(limits, dict):
            raise ValueError(f"Invalid limits for {stage}.")
        context = limits.get("context", 0)
        output = limits.get("output", MAX_TOKENS)
        if type(context) is not int or context < 0 or type(output) is not int or output < 1:
            raise ValueError(f"{stage}: use whole numbers, context >= 0 and output >= 1.")
        result[stage] = dict(context=context, output=output)
    return result


def limit_reply(payload, stage, budgets):
    if stage not in STAGES:
        raise ValueError("Unknown assistant stage.")
    limits = token_budgets(budgets)[stage]
    output = limits["output"]
    if limits["context"]:
        # Approximate text budget only. LM Studio owns the tokenizer and image cost.
        messages = []
        for m in payload["messages"]:
            content = m.get("content")
            if isinstance(content, list):
                content = [part for part in content if part.get("type") == "text"]
            messages.append({**m, "content": content})
        text = json.dumps([messages, payload.get("tools")], ensure_ascii=False, separators=(",", ":"))
        estimate = 64 + 6 * len(messages) + (len(text.encode("utf8")) + 2) // 3
        output = min(output, limits["context"] - estimate)
        if output < 1:
            raise ValueError(f"{stage}: estimated input ({estimate} tokens) fills the context budget "
                             f"({limits['context']}). Shorten input or increase the stage budget.")
    payload["max_tokens"] = output
    return payload



def endpoint(value):
    match = re.fullmatch(r"http://(?:localhost|127\.0\.0\.1):(\d{1,5})/v1/?", str(value))
    if not match or not 1 <= int(match[1]) <= 65535:
        raise ValueError("Use http://127.0.0.1:1234/v1 or another local LM Studio port.")
    return f"http://127.0.0.1:{int(match[1])}/v1"


@lru_cache(maxsize=1)
def _qwen():
    from transformers import Qwen2Tokenizer
    import comfy.text_encoders
    root = Path(next(iter(comfy.text_encoders.__path__)))
    return Qwen2Tokenizer.from_pretrained(str(root / "qwen25_tokenizer"), local_files_only=True)


def token_counts(texts):
    if not isinstance(texts, list) or len(texts) > 64 or not all(isinstance(s, str) and len(s) <= 50000 for s in texts):
        raise ValueError("Invalid prompt batch")
    try:
        tokenizer = _qwen()
    except (ImportError, OSError, TypeError, ValueError) as exc:
        raise ValueError("Local Qwen tokenizer unavailable. Set the token budget to 0 to disable.") from exc
    return [len(tokenizer.encode(text, add_special_tokens=False)) for text in texts]


def png_reference(url):
    try:
        raw = base64.b64decode(url.split(",", 1)[1], validate=True)
        with Image.open(BytesIO(raw), formats=["WEBP"]) as img:
            if max(img.size) > 512:
                raise ValueError("Reference too large")
            buf = BytesIO()
            img.convert("RGB").save(buf, "PNG")
        return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    except (ValueError, OSError, Image.DecompressionBombError) as exc:
        raise ValueError("Cannot decode reference image") from exc


def chat_payload(data, budgets=None):
    model = data.get("model")
    messages = data.get("messages")
    if not isinstance(model, str) or not model.strip() or not isinstance(messages, list) or not messages:
        raise ValueError("Select a model and enter a story.")
    for m in messages:
        if not isinstance(m, dict) or m.get("role") not in ("system", "user", "assistant", "tool"):
            raise ValueError("Invalid chat message")
        content = m.get("content")
        if isinstance(content, list):
            for part in content:
                if not isinstance(part, dict):
                    raise ValueError("Invalid content")
                if part.get("type") == "text" and isinstance(part.get("text"), str):
                    continue
                image = part.get("image_url")
                if (part.get("type") != "image_url" or not isinstance(image, dict)
                        or not str(image.get("url")).startswith("data:image/webp;base64,")):
                    raise ValueError("Only inline WebP references are supported.")
                image["url"] = png_reference(image["url"])
        elif content is not None and not isinstance(content, str):
            raise ValueError("Invalid message content")
    temperature = data.get("temperature", 0.55)
    if type(temperature) not in (int, float) or not 0 <= temperature <= 2:
        raise ValueError("Temperature must be a number from 0 to 2.")
    payload = dict(model=model, messages=messages, temperature=temperature, stream=False)
    if data.get("tools"):
        payload.update(tools=data["tools"], tool_choice="auto")
    return limit_reply(payload, data.get("stage", "writer"), {} if budgets is None else budgets)


def local_request(request):
    return (ip_address(request.remote or "0.0.0.0").is_loopback and
            request.headers.get("Sec-Fetch-Site") != "cross-site" and request.content_type == "application/json")


@PromptServer.instance.routes.post("/sz_toolkit/production/assistant")
async def assistant(request):
    if not local_request(request):
        raise web.HTTPForbidden(text="Open ComfyUI on localhost.")
    try:
        data = await request.json()
        if not isinstance(data, dict):
            raise ValueError("Invalid request")
        if data.get("action") == "tokens":
            counts = await asyncio.to_thread(token_counts, data.get("texts"))
            return web.json_response({"counts": counts})
        from .knowledge import settings
        cfg = settings()
        if "base" in data:
            base = endpoint(data["base"])
            key = data.get("key") or ""
        else:
            base, key = cfg["base"], cfg["key"]
        if not isinstance(key, str) or not re.fullmatch(r"[!-~]{0,2048}", key):
            raise ValueError("Invalid API key format")
        headers = {"Authorization": "Bearer " + key} if key else {}
        listing = data.get("action") == "models"
        url = base + ("/models" if listing else "/chat/completions")
        body = None if listing else await asyncio.to_thread(chat_payload, data, cfg['budgets'])
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=15 if listing else 240)) as client:
            async with client.request("GET" if listing else "POST", url, headers=headers,
                                      json=body, allow_redirects=False) as response:
                if response.status in (401, 403):
                    raise ValueError("Check your LM Studio API token.")
                if response.status != 200:
                    raise ValueError(f"LM Studio HTTP {response.status}. Check the model, context size and server log.")
                result = await response.json(content_type=None)
        if listing:
            out = {"models": [m["id"] for m in result["data"] if isinstance(m.get("id"), str)]}
        else:
            msg = result["choices"][0]["message"]
            out = {"content": msg.get("content") or "", "tool_calls": msg.get("tool_calls") or [],
                   "output_limit": body["max_tokens"]}
            if result["choices"][0].get("finish_reason"):
                out["finish_reason"] = result["choices"][0]["finish_reason"]
            usage = result.get("usage") or {}
            if isinstance(usage, dict) and isinstance(usage.get("prompt_tokens"), int):
                out["prompt_tokens"] = usage["prompt_tokens"]
            if isinstance(usage, dict) and isinstance(usage.get("completion_tokens"), int):
                out["completion_tokens"] = usage["completion_tokens"]
        return web.json_response(out, headers={"Cache-Control": "no-store"})
    except json.JSONDecodeError:
        error = "Expected an OpenAI-compatible JSON response."
    except (aiohttp.ClientError, asyncio.TimeoutError):
        error = "LM Studio unavailable or timed out. Check the local server and port."
    except (AttributeError, KeyError, TypeError, IndexError):
        error = "Unexpected LM Studio response."
    except ValueError as exc:
        error = str(exc)
    return web.json_response({"error": error}, status=400)
