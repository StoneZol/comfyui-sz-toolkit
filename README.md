# SZ Toolkit

Install this directory under ComfyUI's custom_nodes, restart the server and reload the frontend. Search for **SZ Toolkit**. The original standalone extensions can stay installed. Old workflows continue to use their original nodes.

| Node | ID | Purpose |
| --- | --- | --- |
| SZ Prompt Manager | SZPromptManager | Compose text from groups, external inputs, pairs, presets and templates. Keep separate str_pos and str_neg outputs. |
| SZ Image Loader | SZImageLoader | Load into RAM or input storage. Output IMAGE, MASK and raw metadata as DICT. |
| SZ Image Saver | SZImageSaver | Save to output or preview in iterate mode and promote selected results to Assets. |
| SZ LoRA Loader | SZLoRALoader | Ordered LoRA stack, optional CLIP, Civitai Toolkit info and saved stacks. |
| SZ Anima Smart Adapter | SZAnimaSmartAdapter | Remap a connected SZ LoRA Loader stack to Anima in memory. |
| SZ Size Presets | SZSizePresets | Save, select and swap width and height. |
| SZ Value Presets | SZValuePresets | Store named sets of typed values. |

Open **Settings → SZ Toolkit** for global behaviour. The gears on Prompt Manager and LoRA Loader only affect that node. Receive metadata stores a choice for a future release. It does not apply image settings yet. If both image loaders are installed, enable each canvas paste/drop override in only one extension. Both SZ overrides default to off.

ComfyUI supplies torch and aiohttp. Install requirements.txt in its Python environment if necessary. The saver uses Pillow when pyvips is unavailable. For optional libvips support install `pyvips[binary]>=2.2.3`. Available encoders depend on the installed libraries.

## Saving Prompt Manager text

Connect Prompt Manager to the usual CLIP text encoders. SZ Image Saver automatically writes the resolved text into the encoder inputs in the file's ComfyUI `prompt` metadata. The separate `workflow` retains all original links. This works for direct connections and ComfyUI Concatenate Text. Literal text on other encoders stays intact. The old Embed prompts in CLIP setting is ignored.

Use the embedded workflow to reopen an editable graph. The file's API prompt contains the final strings for readers that inspect encoder text directly. Unsupported text transforms or ambiguous output lists keep their original links. Turning on metadata removal omits both fields.

## Copy a Prompt Craft library

1. Stop ComfyUI. Back up both libraries before replacing anything.
2. Open the old `comfyui-prompt-craft/db/` directory. Copy `presets.sqlite`, `previews/` and `autocomplete/` if present to `<ComfyUI user directory>/sz-toolkit/prompt/`. Create the destination if necessary. Copy matching SQLite WAL files if present after shutdown. Keep database files from the same snapshot together.
3. Restart and check the library in SZ Prompt Manager. Copying replaces the destination library. There is no automatic merge. Set global switches in ComfyUI settings.

To carry over saver patterns, copy `advanced-image-saver/naming.sqlite3` to `sz-toolkit/saver/naming.sqlite3` under the same user directory while ComfyUI is stopped.

See [architecture and roadmap](DESIGN.md) and [release notes](changelog/CHANGELOG.md). Original license notices are retained under modules/.

## Anima wiring

Find **SZ LoRA Loader** in SZ Toolkit, **SZ Anima Smart Adapter** under Anima and both preset nodes under Tools.

1. Branch the same MODEL output to the loader's model input and the adapter's base_model.
2. Connect SZ LoRA Loader's MODEL directly to lora_model. Use the adapter's MODEL output for sampling. Route optional CLIP through the loader as usual.
3. Connect report to Preview Any to inspect applied strengths and block counts.

The adapter requires the SZ loader. It reads the ordered stack through a raw link and applies the enabled MODEL weights once to the base branch. Disabled rows still count for source_overrides. For a known sparse source, use e.g. 2=28 to specify the source block count for row 2. Reverse remapping requires experimental_reverse and discards unmatched blocks.

The bundled [maps](modules/anima/mapping/) cover 28 to 40 and 40 to 52 blocks and compose automatically. They come from [ComfyUI-Anima-Remap](https://github.com/shin131002/ComfyUI-Anima-Remap) under its [license](modules/anima/mapping/LICENSE).

## Optional data transfer

Stop ComfyUI and back up existing files before copying. Use the same SQLite precautions as for Prompt Craft. Destinations below are relative to the ComfyUI user directory.

| Source | Destination |
| --- | --- |
| Old LoRA loader db/lora_presets.sqlite | sz-toolkit/lora/lora_presets.sqlite |
| Size Presets db/presets.sqlite (sizes and values) | sz-toolkit/tools/presets.sqlite |
| User directory anima-smart-adapter/index.json | sz-toolkit/anima/index.json |

The index is optional. Sync library skips unchanged size and modification time. Verify all SHA-256 checks all files. Sync is manual. No model files are rewritten.
