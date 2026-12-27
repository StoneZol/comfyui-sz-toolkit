# SZ Toolkit architecture

## Current implementation

One ComfyUI package registers eleven node types across seven modules, including the SZ Models sidebar. A workflow can use any subset. Legacy IDs stay with the standalone packages. No aliases, automatic graph rewrites or access to the original library directories.

| Boundary | Responsibility |
| --- | --- |
| __init__.py | Aggregate module mappings, expose one WEB_DIRECTORY |
| modules/prompt, modules/loader, modules/saver | ComfyUI input/output contracts, execution, module-specific HTTP handlers |
| modules/lora | LoRA stack schema, model and CLIP loading, saved stack library |
| modules/anima | Anima block maps, header inspection, adapter execution |
| modules/tools | Size and value nodes with one shared preset database |
| modules/models, js/models | Native loader subclasses, local catalog, explicit metadata refresh, static PNG cache, shared sidebar and details |
| core/storage.py | Resolve persistent data under the configured ComfyUI user directory |
| js/ui.js | Register SZ nodes, initialize local opt-in, provide shared styles, image preview widget and help dialog |
| js/dialog.js | Shared dialog stack, headers, module badges, buttons, inputs, anchored placement and local node settings |
| js/prompt, js/loader, js/saver, js/lora, js/anima, js/tools | Node-specific interaction, layout and controls, including Nodes 2.0 DOM widgets |

New modules register unique SZ class IDs and use the SZ Toolkit category. Keep module HTTP handlers under `/sz_toolkit/<module>/`. Scope CSS to toolkit-owned elements. Keep app-specific UI inside the frontend. Image execution and storage stay in Python.

## Settings and persistence

- Global behaviour belongs in **Settings → SZ Toolkit** using IDs under `SZToolkit.<module>.`. Node dialogs expose local choices only. The LoRA save dialog reads the global disabled-row policy when it opens. Library filters and navigation state remain in SQLite.
- Node-local choices travel with each workflow. Receivers use `sz_receive_metadata` and Image Loader uses `sz_auto_metadata`. Both default to false.
- Prompt Manager stores presets, pairs, template records, previews and autocomplete buckets under `sz-toolkit/prompt/`. The schema and relative asset layout match Prompt Craft. Image Saver stores naming patterns under `sz-toolkit/saver/`. RAM uploads and iterate sessions remain transient.
- Prompt Manager retains both text outputs for generation. Image Saver preserves standard ComfyUI prompt and workflow fields unless removal is requested. Image Loader returns a DICT with the original field values, including JSON strings where stored as text. No custom envelope is required.

## Prompt metadata at save time

Prompt Manager returns its strings without changing connections or writing a global last-manager entry. Image Saver walks the upstream image branch, follows linked encoder text inputs and reads the corresponding output socket from the ComfyUI execution cache. When unavailable it can reconstruct static groups, external string literals, reroutes and StringConcatenate using the same join rules as Prompt Manager. Unresolved links stay intact.

Only the saved API prompt receives copied encoder nodes with resolved text. The execution graph and frontend workflow are never edited. Iterate and Save New reuse the resolved prompt snapshot. No metadata is encoded when stripping is enabled.

## Explicit connections and linked LoRAs

- js/core/connections.js resolves only SZ_LORA_STACK inputs in the current graph, including reroutes with cycle protection. Triggers reads all connected active loaders. Automatic writes use a single target, chosen by sz_lora_target when multiple loaders are active.
- js/core/dependencies.js coalesces changes in a microtask per graph. Nodes register read or apply callbacks in a WeakMap. Recompute owners from bound pairs, including paused ones, on graph restoration, connection changes, settings changes and pair transitions. Releasing one owner keeps all other requests intact.
- js/core/lora_links.js resolves paths and SHA-256 using the live SZ Models listing. Reconciliation first reconstructs the manual stack, then adds requested rows in graph and pair order. A disabled row carries its original entry and index in szLink. Manual active rows keep their weights. The first enabled request wins among automatic rows. When all owners pause, the row stays linked but disabled. A paused manual row resumes on enable or final detach.
- The presets.linked_loras JSON column defaults to an empty array. An omitted API field preserves existing links and an explicit empty array clears them. Templates and workflow groups carry linkedLoras. Loader entries carry szLink only in workflow state. Python generation reads the effective entries without loading models for the lazy wire.

## LoRA stack contract

SZ LoRA Loader owns the node ID and stack parser. Both legacy arrays and objects with an entries array preserve row numbering. The Anima adapter reads this contract and verifies the direct MODEL link and common base. All model-specific translation stays in the adapter. CLIP remains on the loader branch. Size and value libraries share sz-toolkit/tools/presets.sqlite. Saved LoRA stacks live in sz-toolkit/lora/lora_presets.sqlite.

## Image transfer

Generate in workflow A, then select that image in workflow B for detailing. **Apply metadata** sends settings once. **auto_metadata** enables transfer after an explicit upload. Each destination requires a metadata wire and **Receive metadata** enabled. Producer ownership blocks transfer. See [image settings](guide/images.md#transfer-settings-from-an-image).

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

## Anima integration with SZ Models

The SZ Models worker prepares routes and stores Anima header observations in the catalog per SHA-256 and inspector revision. Older rows are enriched on the next scan. The legacy JSON inventory is a read-only source of matching digests. Forced verification rehashes files.

Model Details shows Anima Adapter only for confirmed Anima files. The installed manifests determine available forward routes. Block counts alone cannot identify the family or release.

The connected model determines the target. For each enabled LoRA the adapter uses a row override, a current catalog observation or the loaded weights. Native layouts pass through. Reverse mapping requires explicit opt-in. Translation stays in memory. Active LoRA file signatures and manifest revisions invalidate generation caches independently of catalog edits.

## Planned SZ Producer and SZ Batch Saver

See the [current Production TODO](TODO.md) for node UI reuse, iteration-based review and the required in-dialog gallery. Its review flow supersedes the original take navigation below.

Status — first prototype shipped in the working tree. See README for the implemented subset. The following sections describe the target design. Keep SZ Image Saver and its single-frame Iterate workflow available independently. The new pair targets directed sequences, contact sheets and selective retakes. A user should be able to plan a series with existing chips, pairs and LoRAs without writing wildcard expressions or editing JSON. Random wildcard expansion is outside this milestone.

### Graph and shared workspace

- Connect Producer to Batch Saver with a dedicated `producer` wire (type SZ_PROJECT). Batch Saver also takes the generated IMAGE batch. The project identifies the series. Each queued run must also carry its own job and ordered slot mapping so that an old result cannot land in whichever scene is currently open.
- Keep both canvas nodes compact. Producer shows the project, scene and image counts, queue progress, current state, run/pause/stop and Open Producer. Batch Saver shows generated, awaiting review, approved, failed and retake counts and Open Batch Saver. Define progress per run so a retake of three slots has a denominator of three. Count distinct slots separately from historical takes.
- Both buttons open one full-screen SZ Toolkit dialog. Each selects its own tab. Reuse shared dialog chrome, typography, previews, chip controls, search and keyboard conventions. Keep the project name, tab switcher, settings and close in the header. Show the current scene, job, progress and transport controls in a persistent footer. Closing the workspace leaves queued work running.
- Scope navigation and events to the wired pair and project. Support several independent pairs in one graph. Show connection hints for missing or incompatible peers. Never silently control the first matching node in a graph.
- Keep scroll, zoom, filters, selection and unfinished edits per tab. Edit scene from a result opens that scene in Producer. View results from a scene jumps to its gallery. Returning restores the previous context, including multi-selection. Update counters on both nodes and tabs while jobs finish without rebuilding the editor or stealing focus.

### Producer — authoring and queue planning

- Left rail lists ordered scenes with names, preview, counts and status. Add, duplicate, rename, reorder by drag, remove and select scenes. Duplicates get new identities. Reordering leaves existing results attached to their original scenes.
- Centre shows project defaults and overrides for the selected scene. Use the user's Prompt Manager groups in their own order. Character, clothes, location, action, expression and camera are examples. No fixed taxonomy. A scene can inherit defaults, carry forward a previous scene value, disable a group or explicitly replace it. Distinguish an empty override from inheritance. Preview the resolved values before running.
- Right rail browses existing folders, templates, saved positive/negative pairs, LoRA covers, personal triggers and parameter presets. Reuse pair chip previous/next browsing, previews, Text/Tags editing, muted tags and linked LoRA weights. A user can also type a one-off prompt. Allow local stack changes and per-scene Parameter Manager states while respecting locks. Reuse linked-row ownership and duplicate handling. Show missing dependencies and conflicting weights before enqueue.
- Save and reload a reusable storyboard independently of the cast. For example, replace the global character pair for a 20-scene walk while preserving local camera and action choices. Keep previous takes tied to their original inputs. Editing the plan never silently changes history or invalidates approvals.
- Give each scene its own number of image slots. Preview the ordered job list and total image count, run all scenes, a selection or only requested retakes. Allow queue inspection, reordering and removal of pending work, pause/resume and stop. Distinguish tasks already submitted to ComfyUI from pending local tasks. Stop affects this project only. Report errors per job and retry unfinished slots without duplicating successful ones.
- Keep logical slots independent of physical GPU batches. Split large scenes to fit resources and group compatible work only when seed and output mapping are preserved. Optional later optimisations include grouping by loaded models and controlled A/B comparisons. A fixed prompt does not guarantee visual continuity. Leave references and conditioning to the workflow.

### Batch Saver — review, retakes and delivery

- Left rail lists scenes, counts and status filters. Centre shows a virtualised, resizable thumbnail grid grouped by scene in storyboard order. Support range/multi-selection, full-size inspection, comparison, previous/next takes and visible status markers. Right rail shows the selected take's actual seed, resolved prompts, model, CLIP, VAE, LoRAs and weights, sampler settings, dimensions and provenance when available. Identify unavailable metadata explicitly.
- Slot states cover pending, queued/running, generated awaiting review, approved, marked for retake and failed. Lock is an independent safeguard against replacement. Allow bulk approval, lock/unlock, mark/unmark retake, save selected, save approved and export a complete series in scene/slot order. Keep explicit export separate from working storage and reuse Saver naming and metadata where possible.
- A retake targets a stable slot. Keep the previous image visible until a replacement succeeds. Append the new take to history, select it for review and allow any earlier take to be restored or approved. Failure keeps prior takes accessible. Skip approved and locked slots, including on repeated runs. Require explicit reopening before replacing an approved choice.
- Offer a fresh seed by default, same seed with changed inputs, or a take-only prompt, LoRA or parameter override. Distinguish rerunning a previous snapshot from applying a revised scene. Neither operation overwrites siblings. Record the effective inputs for every take. Prefer a new seed for each retry unless explicitly pinned.
- Batch Saver sends selected slot IDs to the project controller. Producer consumes these requests on the next run. No reverse graph wire. Example acceptance case — 10 scenes of 8 slots yield 80 images. Approve 67, mark 13 across several scenes and run again. Exactly 13 new images arrive at their original positions. All 67 approvals and all 80 original takes remain intact.

### Persistence and open design decisions

- Proposed hierarchy — project → scene → slot → take. Use stable IDs independent of display order, with a run ID, job ID, scene revision, submission snapshot and per-batch index map. Reconcile results by identity, handle out-of-order completion, ignore duplicate delivery and quarantine stale or unmapped results. Never assign results using the active tab or a mutable global scene counter.
- Persist project plans, queue state, approvals, selected takes and history in user storage. Use disk-backed originals and cached thumbnails with bounded memory. Keep image bytes out of workflow JSON. Make storage usage and explicit cleanup visible. Preserve approved originals. After restart reconcile submitted work before offering resume. A missing file should be identifiable and recoverable without losing other scenes.
- Decide later how Producer targets Prompt Manager, LoRA Loader and Parameter Manager (explicit wires or visible node bindings), how the backend schedules jobs and how to handle changed image counts downstream. The Producer → Batch Saver wire and single shared dialog are agreed. Keep editor navigation independent of execution and avoid implicit edits to unrelated graph branches.
- Verify with two wired projects, a disconnected peer, different batch sizes per scene, an edited scene while a run is in flight, a failed retake, closing and reopening the dialog, workflow reload and server restart. Check that approvals, selected takes, per-scene ordering and exported metadata survive each round trip.
