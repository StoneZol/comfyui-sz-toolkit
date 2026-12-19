# SZLoRALoader

[Root checks](../../AGENTS.md) · [Frontend](../../js/AGENTS.md). Python paths are local. JS paths start at the repository root.

- nodes.py owns load_loras, stack_entries, _build_lora_tree and GET /sz_toolkit/lora/tree. routes.py handles presets, categories and preferences. db/db.py stores the library. js/lora/ullc/config.json is shared with Python.
- js/lora/lora_loader.js installs the node. In js/lora/ullc/ inspect lora_stack.js and lora_row.js for serialization and controls. For library changes follow presets_manager.js and presets_load.js or presets_save.js through presets_data.js and presets_api.js.
- Slow Add LoRA popup → lora_browser.js for rendering, lora_tree.js for cached tree and missing-file checks, SZ Models for metadata. Keep warm results visible during refresh. Avoid blocking first paint on optional metadata or losing good cached results after a failed request.

## Linked LoRAs

lora_loader.js registers the stack with js/core/dependencies.js and publishes changes through js/core/connections.js. js/core/lora_links.js owns reconciliation and restoration. Keep szLink in workflow serialization but omit it from standalone LoRA stack presets. ullc/lora_row.js and styles.js show ownership. Weight priority is silent. Run node tests/linked-loras.mjs for release, restoration and weight priority.

## Contract with Anima

loras_data accepts an array or an object containing entries. Preserve row positions including disabled rows, paths, enabled flags and separate model/CLIP strengths. MODEL is output 0 and CLIP is output 1. Output 2 is LORA_STACK (SZ_LORA_STACK) with loader_id and entries. Keep old output indexes stable when restoring workflows. Prompt Manager uses the same serialized entries for interactive trigger selection. [Anima](../anima/AGENTS.md) imports stack_entries and CONFIG directly and reads the serialized stack. Keep remapping in that module. IS_CHANGED tracks enabled LoRA file signatures for replacements under the same name.

Run node tests/lora-browser.mjs from root for cold/warm opens, stale data and failed refresh. Run smoke check_stack for Python changes. Include disabled rows and a missing optional CLIP in compatibility checks.

## Existing preset overwrite

presets_save.js reuses js/prompt/pc/save_name_picker.js with the LoRA module badge. Existing fetches listPresets on demand. Selection fills the name, folder and unedited notes. Only Overwrite sends updatePreset by ID with the current prepared stack and description. Changing name or folder resets the target and restores the ordinary savePreset flow. Run node tests/lora-save.mjs with Node 24 for nested search, same names across folders and target reset.

## Multi-file Civitai versions

The ? button opens [SZ Models](../models/AGENTS.md) details and can index an individual file locally. Match by normalized relative path to avoid collisions between identical filenames. Read metadata exclusively from SZ Models.

Run node tests/lora-browser.mjs and node tests/models.mjs. Existing list styles live in js/prompt/pc/popup.js and apply to both modules.
- openLoraBrowser delegates to openModelBrowser. The four single-file SZ loaders supply their own file tree and metadata to this same popup. Keep their catalog separate from the LoRA cache. Test both tests/lora-browser.mjs and tests/model-loaders.mjs.
