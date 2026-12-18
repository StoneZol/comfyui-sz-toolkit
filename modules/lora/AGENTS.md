# SZLoRALoader

[Root checks](../../AGENTS.md) · [Frontend](../../js/AGENTS.md). Python paths are local. JS paths start at the repository root.

- nodes.py owns load_loras, stack_entries, _build_lora_tree and GET /sz_toolkit/lora/tree. routes.py handles presets, categories and preferences. db/db.py stores the library. js/lora/ullc/config.json is shared with Python.
- js/lora/lora_loader.js installs the node. In js/lora/ullc/ inspect lora_stack.js and lora_row.js for serialization and controls. For library changes follow presets_manager.js and presets_load.js or presets_save.js through presets_data.js and presets_api.js.
- Slow Add LoRA popup → lora_browser.js for rendering, lora_tree.js for cached tree and missing-file checks, civitai_toolkit_info.js and pysssss_info.js for integrations. Keep warm results visible during refresh. Avoid blocking first paint on optional metadata or losing good cached results after a failed request.

## Contract with Anima

loras_data accepts an array or an object containing entries. Preserve row positions including disabled rows, paths, enabled flags and separate model/CLIP strengths. MODEL is output 0 and CLIP is output 1. [Anima](../anima/AGENTS.md) imports stack_entries and CONFIG directly and reads the serialized stack. Keep remapping in that module.

Run node tests/lora-browser.mjs from root for cold/warm opens, stale data and failed refresh. Run smoke check_stack for Python changes. Include disabled rows and a missing optional CLIP in compatibility checks.

## Existing preset overwrite

presets_save.js reuses js/prompt/pc/save_name_picker.js with the LoRA module badge. Existing fetches listPresets on demand. Selection fills the name, folder and unedited notes. Only Overwrite sends updatePreset by ID with the current prepared stack and description. Changing name or folder resets the target and restores the ordinary savePreset flow. Run node tests/lora-save.mjs with Node 24 for nested search, same names across folders and target reset.

## Multi-file Civitai versions

The ? button opens [SZ Models](../models/AGENTS.md) details after indexing. Before initial indexing it uses the optional Toolkit local list. The i button uses Custom Scripts. Toolkit may index just one file per version. GET /sz_toolkit/lora/toolkit_files in routes.py runs toolkit_files.py on a worker thread. It reads cached versions in read-only SQLite, narrows extra file candidates by published basename and verifies SHA-256 with a bounded stat cache. civitai_toolkit_info.js joins by source hash, preserving each local path, hash and cover. Avoid force_refresh on Toolkit as it can trigger network requests and a library scan.

Run tests/test_toolkit_files.py using the ComfyUI Python interpreter, plus node tests/lora-browser.mjs. Existing list styles live in js/prompt/pc/popup.js and apply to both modules.
