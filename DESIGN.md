# SZ Toolkit architecture

## Current implementation

One ComfyUI package registers eleven node types across seven modules, including the SZ Models sidebar. A workflow can use any subset. Legacy IDs stay with the standalone packages. No aliases, automatic graph rewrites or access to the original library directories.

| Boundary | Responsibility |
| --- | --- |
| __init__.py | Aggregate module mappings, expose one WEB_DIRECTORY |
| modules/prompt, modules/loader, modules/saver | ComfyUI input/output contracts, execution, module-specific HTTP handlers |
| modules/lora | LoRA stack schema, model and CLIP loading, saved stack library |
| modules/anima | Anima block maps, optional file inventory, adapter execution |
| modules/tools | Size and value nodes with one shared preset database |
| modules/models, js/models | Native loader subclasses, local catalog, explicit metadata refresh, static PNG cache, shared sidebar and details |
| core/storage.py | Resolve persistent data under the configured ComfyUI user directory |
| js/ui.js | Register SZ nodes, initialize local opt-in, provide shared styles, image preview widget and help dialog |
| js/dialog.js | Shared dialog stack, headers, module badges, buttons, inputs, anchored placement and local node settings |
| js/prompt, js/loader, js/saver, js/lora, js/anima, js/tools | Node-specific interaction, layout and controls, including Nodes 2.0 DOM widgets |

New modules register unique SZ class IDs and use the SZ Toolkit category. Keep module HTTP handlers under `/sz_toolkit/<module>/`. Scope CSS to toolkit-owned elements. Keep app-specific UI inside the frontend. Image execution and storage stay in Python.

## Settings and persistence

- Global behaviour belongs in **Settings → SZ Toolkit** using IDs under `SZToolkit.<module>.`. Node dialogs expose local choices only. The LoRA save dialog reads the global disabled-row policy when it opens. Library filters and navigation state remain in SQLite.
- Node-local choices travel with each workflow. Every SZ node has a boolean property `sz_receive_metadata`, initially false. It reserves a per-instance choice for future import. It has no execution effect in this release.
- Prompt Manager stores presets, pairs, template records, previews and autocomplete buckets under `sz-toolkit/prompt/`. The schema and relative asset layout match Prompt Craft. Image Saver stores naming patterns under `sz-toolkit/saver/`. RAM uploads and iterate sessions remain transient.
- Prompt Manager retains both text outputs for generation. Image Saver preserves standard ComfyUI prompt and workflow fields unless removal is requested. Image Loader returns a DICT with the original field values, including JSON strings where stored as text. No custom envelope is required.

## Prompt metadata at save time

Prompt Manager returns its strings without changing connections or writing a global last-manager entry. Image Saver walks the upstream image branch, follows linked encoder text inputs and reads the corresponding output socket from the ComfyUI execution cache. When unavailable it can reconstruct static groups, external string literals, reroutes and StringConcatenate using the same join rules as Prompt Manager. Unresolved links stay intact.

Only the saved API prompt receives copied encoder nodes with resolved text. The execution graph and frontend workflow are never edited. Iterate and Save New reuse the resolved prompt snapshot. No metadata is encoded when stripping is enabled.

## LoRA stack contract

SZ LoRA Loader owns the node ID and stack parser. Both legacy arrays and objects with an entries array preserve row numbering. The Anima adapter reads this contract and verifies the direct MODEL link and common base. All model-specific translation stays in the adapter. CLIP remains on the loader branch. The adapter stores its optional index under sz-toolkit/anima. Size and value libraries share sz-toolkit/tools/presets.sqlite. Saved LoRA stacks live in sz-toolkit/lora/lora_presets.sqlite.

## Planned image transfer

Generate in workflow A, then select that image in workflow B for detailing. Selecting an image alone must never change other nodes. A future **Apply image settings** action on SZ Image Loader will read the selected image on demand.

1. Parse standard metadata as data only. Never load or execute the source graph. Prefer values used at generation time.
2. Consider only registered SZ Toolkit instances with local opt-in enabled. Other custom nodes and native ComfyUI nodes are outside the import boundary.
3. Match compatible node state across workflows independently of graph IDs. Prompt Manager is one destination. Do not route positive and negative text separately. Keep detailer-specific choices, links and save paths intact.
4. Skip missing, incompatible or ambiguous state. Report applied and skipped items. Make the operation undoable as one edit. Selecting another image invalidates the previous source.

Acceptance test: use two images with different prompts and two Prompt Managers, only one opted in. The opted-in manager should follow each explicit import. The other manager, graph links and all third-party nodes should stay unchanged. Missing metadata must leave the graph untouched.

## Deferred global presets

A future SZ Preset Hub could capture named states across selected SZ nodes. Revisit after testing image transfer. This release adds no hub, preset bus or cross-node import button.

### Loader preset contract v1

The four SZ model loader instances expose `node.szPreset.capture()` and `await node.szPreset.apply(state)`. State contains version 1, SZ node id, model kind, relative filename, optional indexed hash and settings (CLIP type/device or diffusion weight_dtype). Native widget values remain the workflow and execution contract. Metadata, previews and credentials are excluded.

Apply requires explicit local sz_receive_metadata opt-in. Prefer the verified path and hash combination, allow a unique hash match after a rename, or require the original relative path if no hash was available. Skip missing, ambiguous or connected inputs. A future hub must group successful changes for undo. Nothing imports automatically.

## Proposed Anima integration with SZ Models

The Anima-only Model Details section currently reads file headers on demand and uses installed maps for forward compatibility. Other families show no section. The following sync integration remains a proposal. The existing adapter still owns its inventory and sync controls.

- Run a local inspection stage in the existing library worker for Smart Sync and offline import, before Civitai requests. Reuse the digest and read only safetensors headers for LoRAs, checkpoints and diffusion models. Avoid a second library walk, concurrent hashing and loading tensors onto the GPU.
- Keep catalog storage generic. Cache an inspector result per SHA-256, inspector ID and detector revision. The Anima module owns detection and mapping rules. Store the observed block layout and distinguish unknown, unsupported and failed inspections. A compatible count alone does not establish a model family. Do not infer a checkpoint release from it.
- Validate installed map manifests once and cache routes by source layout, target layout and manifest revision. Rebuild routes on map changes without rehashing files. Report inspection failures separately from network failures. Stop cooperatively with the parent job.
- At execution use the actual connected Anima model as target. Prefer a verified row override, then a current catalog result matching the file signature, then detection from loaded weights. Skip translation for equal layouts, retain explicit opt-in for lossy reverse mappings and reject unresolved sources. Remap only enabled LoRAs in memory. Do not write converted weights.
- Retire Sync Library and the JSON inventory after parity tests. Preserve explicit hash verification as a maintenance action in SZ Models. Avoid invalidating generation on unrelated catalog edits. Track relevant file signatures and map revisions instead of the database timestamp.
