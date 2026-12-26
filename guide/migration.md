# Move existing libraries

[Guide](README.md) · [Toolkit home](../README.md)

Copy libraries only if you already use the standalone nodes. For a fresh install, go straight to [Getting started](start.md).

## Copy a Prompt Craft library

1. Stop ComfyUI. Back up both libraries before replacing anything.
2. Open the old `comfyui-prompt-craft/db/` directory. Copy `presets.sqlite`, `previews/` and `autocomplete/` if present to `<ComfyUI user directory>/sz-toolkit/prompt/`. Create the destination if necessary. Copy matching SQLite WAL files if present after shutdown. Keep database files from the same snapshot together.
3. Restart and check the library in SZ Prompt Manager. Copying replaces the destination library. There is no automatic merge. Set global switches in ComfyUI settings.

To carry over saver patterns, copy `advanced-image-saver/naming.sqlite3` to `sz-toolkit/saver/naming.sqlite3` under the same user directory while ComfyUI is stopped.

## Optional data transfer

Stop ComfyUI and back up existing files before copying. Use the same SQLite precautions as for Prompt Craft. Destinations below are relative to the ComfyUI user directory.

| Source | Destination |
| --- | --- |
| Old LoRA loader db/lora_presets.sqlite | sz-toolkit/lora/lora_presets.sqlite |
| Size Presets db/presets.sqlite (sizes and values) | sz-toolkit/tools/presets.sqlite |
| User directory anima-smart-adapter/index.json | sz-toolkit/anima/index.json |

For Civitai Toolkit data, use **Import from Toolkit** in [SZ Models](models.md).

---

← [Local MCP server](mcp.md) · [Guide index](README.md)
