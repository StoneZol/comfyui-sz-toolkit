# SZLoRALoader

[Root checks](../../AGENTS.md) · [Frontend](../../js/AGENTS.md). Python paths are local. JS paths start at the repository root.

- nodes.py owns load_loras, stack_entries, _build_lora_tree and GET /sz_toolkit/lora/tree. routes.py handles presets, categories and preferences. db/db.py stores the library. js/lora/ullc/config.json is shared with Python.
- js/lora/lora_loader.js installs the node. In js/lora/ullc/ inspect lora_stack.js and lora_row.js for serialization and controls. For library changes follow presets_manager.js and presets_load.js or presets_save.js through presets_data.js and presets_api.js.
- Slow Add LoRA popup → lora_browser.js for rendering, lora_tree.js for cached tree and missing-file checks, civitai_toolkit_info.js and pysssss_info.js for integrations. Keep warm results visible during refresh. Avoid blocking first paint on optional metadata or losing good cached results after a failed request.

## Contract with Anima

loras_data accepts an array or an object containing entries. Preserve row positions including disabled rows, paths, enabled flags and separate model/CLIP strengths. MODEL is output 0 and CLIP is output 1. [Anima](../anima/AGENTS.md) imports stack_entries and CONFIG directly and reads the serialized stack. Keep remapping in that module.

Run node tests/lora-browser.mjs from root for cold/warm opens, stale data and failed refresh. Run smoke check_stack for Python changes. Include disabled rows and a missing optional CLIP in compatibility checks.
