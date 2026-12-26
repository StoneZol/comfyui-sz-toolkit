# SZ Toolkit agent guide

Read the relevant row before editing. Paths in this file start at the repository root. For JS work also read [frontend conventions](js/AGENTS.md). Local guides cover both halves of each feature.

| Task or symptom | Guide | Python entry | Browser entry under js/ |
| --- | --- | --- | --- |
| Prompt pairs, templates, suggestions, text outputs | [Prompt](modules/prompt/AGENTS.md) | modules/prompt/nodes.py | prompt/prompt_craft.js |
| Upload, mask, original image metadata | [Loader](modules/loader/AGENTS.md) | modules/loader/nodes.py | loader/stream_image_loader.js |
| Saved prompt, encoding, Iterate, Save New, filenames | [Saver](modules/saver/AGENTS.md) | modules/saver/ais/node.py | saver/ais.js |
| LoRA picker, cache, stack and library | [LoRA](modules/lora/AGENTS.md) | modules/lora/nodes.py | lora/lora_loader.js |
| Remap, model detection, inventory sync | [Anima](modules/anima/AGENTS.md) | modules/anima/nodes.py | anima/adapter.js |
| Dimensions, dynamic outputs, field presets | [Tools](modules/tools/AGENTS.md) | modules/tools/nodes.py | tools/size_presets.js and tools/value_presets.js |
| SZ model loader nodes, sidebar, scans, covers, triggers, local library | [Models](modules/models/AGENTS.md) | modules/models/__init__.py | models/sidebar.js |
| Producer and Batch Saver preview | [Design](DESIGN.md#planned-sz-producer-and-sz-batch-saver) | modules/production/__init__.py | production/nodes.js |
| Shared paths and database ownership | [Core](core/AGENTS.md) | core/storage.py | — |

## Boundaries

- Root __init__.py imports eight modules, merges class and display mappings and exports ./js. Check each module's __init__.py for import-time route registration. New classes need unique SZ IDs, SZ Toolkit categories and matching frontend registration. Use /sz_toolkit/<module>/ for HTTP.
- Keep standalone sibling projects independent. Similar filenames come from the ports. Check class_type in the API prompt when old and new nodes coexist. Preserve serialized widget names, socket order and existing preset layouts.
- [DESIGN.md](DESIGN.md) covers architecture and future plans. Image transfer and the global preset hub are deferred. [README.md](README.md) covers installation and usage.
- For a cross-module change trace only the relevant edge. Prompt composition feeds Saver metadata. Loader reads file metadata. LoRA supplies the stack contract for Anima. Update affected guides when moving an entry point or changing a contract.

## Verification

Run from the toolkit root in PowerShell. Set $Comfy to the active ComfyUI checkout with its Python environment. This example matches the local installation.

~~~powershell
$Comfy = 'F:\AI\ComfiUI\instanses\0.46.3\ComfyUI'
$Python = Join-Path $Comfy '.venv\Scripts\python.exe'
& $Python -B tests/smoke.py $Comfy
& $Python -B modules/loader/tests/test_loader.py
node --test tests/mask/*.js
node tests/lora-browser.mjs
node tests/lora-save.mjs
node tests/models.mjs
node tests/model-loaders.mjs
node tests/production.mjs
& $Python -B tests/production.py $Comfy
& $Python -B tests/mcp_integration.py $Comfy
& $Python -B tests/test_models.py $Comfy
~~~

Smoke imports the pack with ComfyUI dependencies. Run loader tests separately because they replace modules in sys.modules. Use the Node test for picker changes. For manual scenarios give the user steps and expected results. The user handles visual checks. Keep the desktop, running ComfyUI and personal libraries untouched unless requested.
