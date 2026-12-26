"""Local MCP stdio transport for SZ Toolkit. Run as a script with Python 3.10+."""
import http.client
import json
from pathlib import Path
import sys


class BridgeError(ConnectionError):
    pass


def forward(config, message):
    conn = http.client.HTTPConnection(config["host"], config["port"], timeout=60)
    try:
        conn.request("POST", "/sz_toolkit/production/mcp", message, {
            "Content-Type": "application/json", "Accept": "application/json, text/event-stream",
            "Authorization": "Bearer " + config["token"]})
        res = conn.getresponse()
        if res.status == 202:
            return None
        if res.status == 401:
            raise BridgeError("MCP session expired or token rejected. Share again in Assistant > MCP.")
        if res.status != 200:
            raise BridgeError(f"MCP HTTP {res.status}. Check the ComfyUI instance and refresh Assistant > MCP.")
        return json.loads(res.read())
    finally:
        conn.close()


def main(path):
    for line in sys.stdin.buffer:
        if not line.strip():
            continue
        obj = None
        try:
            obj = json.loads(line)
            config = json.loads(path.read_text(encoding="utf-8"))
            if config["host"] not in ("127.0.0.1", "::1"):
                raise ValueError()
            reply = forward(config, line)
        except (ValueError, KeyError, TypeError, OSError, http.client.HTTPException) as exc:
            if isinstance(obj, dict) and "id" not in obj:
                continue
            reply = {"jsonrpc":"2.0", "id":obj.get("id") if isinstance(obj, dict) else None,
                     "error":{"code":-32000, "message":str(exc) if isinstance(exc, BridgeError) else
                              "Open Assistant > MCP in ComfyUI and share a production."}}
        if reply is not None:
            print(json.dumps(reply, ensure_ascii=True), flush=True)


if __name__ == "__main__":
    main(Path(sys.argv[1]))
