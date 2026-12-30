# SZ Toolkit — Production TODO

Follow-up to the [Producer and Batch Saver prototype](DESIGN.md#planned-sz-producer-and-sz-batch-saver). Checked items describe implemented behavior. Open checks include missing features and verification still needed.

## Release 0.5.0

- [x] Add **Detectors** to SZ Models. Scan Ultralytics folders including nested `bbox` and `segm`, reuse SHA-256 Civitai cards, previews and library actions.
- [ ] Verify both detector folders and a known Civitai match in the live sidebar.
- [x] Drag from SZ Models onto compatible loaders only. Append LoRAs to the stack, replace checkpoint, diffusion, CLIP and VAE selections. Leave Prompt Manager untouched.
- [x] Support detector drops on UltralyticsDetectorProvider with the correct bbox/segm prefix.
- [x] Highlight compatible loaders during drag. Drop on empty canvas to create a preconfigured loader. Respect Producer ownership, preserve unrelated values and group changes for undo.
- [ ] Check live drops, node creation, undo and workflow reload on classic canvas and Nodes 2.0. Test multi-stage Batch Saver in a real detailer workflow.
- [ ] Verify on a clean installation, including missing optional node packs. Check repository for private data, update README and linked guides, prepare demo workflows and release metadata for the private agent branch.

## Deferred · Upscalers

- [ ] Evaluate OpenModelDB metadata availability before adding an upscaler category and UpscaleModelLoader drops.

## Recommended next steps

1. **P0 · Storyboard replacement and recovery** — finish the preview and test repeated Apply before expanding automation. Use local fixtures with no model requests.
2. **P1 · Assistant review before Apply** — show what changes per scene, including locks, LoRAs and resolution. Test with simulated model responses.
3. **P1 · Search quality** — after indexing, compare real matches with and without embeddings. Use the results to tune casting.
4. **P2 · Autonomous drafting** — build on the reviewed decisions and validated search. Pause on unresolved requirements and support targeted retries.

## P0 · Producer and Batch Saver

- [x] Offer Replace storyboard as the primary action and Append as an explicit choice for a new full draft. Show counts and park the previous production with its files on replacement.
- [x] Track linked shots with assistantShot and applied IDs. Apply pending changes to linked scenes in place, preserving takes, covers and unrelated overrides. Save the draft with the production and support restoring parked sessions.
- [ ] Preview the changes by position for a fresh script and by ID for linked shots. Identify additions, updates, scenes to park and manual edits at risk. Cancel must leave both sessions unchanged.
- [ ] In tests/assistant-ui.mjs, replace 5 scenes with 3, reopen and Apply twice, then repeat with 7. Check exact counts, stable IDs, no inherited results and no duplicate scenes. Verify Append separately.
- [ ] Restore both parked productions and compare files, approvals, covers and manual overrides. Regenerate one linked scene after reordering and verify its neighbours are unchanged.
- [x] Preserve the left scene list’s scroll position when clicking a scene in both Producer and Batch Saver. Track each view separately from the center panel.
- [x] Use Approve as the only keep flag. Remove per-image Delete marks, the Marked filter and deletion on the next Run. Keep Approve and undo approval available in both cards and gallery.
- [x] Add **Delete unapproved** for the selected batch. Show the exact scope and counts before confirmation, including the zero-approved case. Delete every unapproved working image and its thumbnail in scope, even when hidden by a filter. Keep the approved images in order. Never touch other batches, exports or independent previews.
- [x] Update Finalize and clear to export and verify approved results, then discard unapproved working images after confirmation. Remove the requirement to classify every reject. Block cleanup during active jobs and retain failed files for retry.
- [x] Add production-wide Delete all unapproved with confirmation, plus Mark all for rerun and Unmark all for completed enabled scenes. Run remains explicit. Cover cancellation, selected files and busy queues in tests/batch-cleanup.mjs.
- [x] Show approval counts, fold passes, browse a single pass and toggle approval with A in the gallery. Use Storyboard order for approved export.
- [ ] Check the header, gallery, scroll retention and keyboard shortcuts in ComfyUI with a long list. Use disposable results to verify cleanup and retry after partial export. Check exported copies and previews survive.

## Routing · Parameter Manager and SZ Switch

- [x] Support CFG and other scalar connections through SZ Switch and SZ Relay. Resolve downstream widget bounds, keep the separate `enabled` input BOOLEAN and test both branches, fan-out and workflow restore.

## Parameter Manager · Presets across node types

- [x] Load Turbo presets across KSampler and detailer nodes. Prefer exact bindings, then match compatible input names and types. Respect locks and bounds, preserve linked LoRAs and offer a target picker for ambiguous matches.
- [ ] Verify in ComfyUI with the real Turbo preset and detailer workflow, including Switch wiring, changing states and reopening the workflow.

## Implemented · Multiple output stages in SZ Batch Saver

Capture Original, Detailed and Extra from a single workflow run. Keep SZ Image Saver unchanged. Reuse the existing per-image approval and undo controls for every stage.

- [x] Add dynamic IMAGE inputs to SZ Batch Saver alongside the producer input. Show one spare socket, inherit names from connected nodes and allow renaming. Preserve stage identity across renames and workflow reloads. Show connected and enabled counts on the node.
- [x] List connected stages in Producer. Show which stages will be saved by default, allow changes in Shared Settings and support per-scene overrides with reset to inherited values.
- [x] Request enabled stages lazily. Skipping a save must still allow downstream processing. A branch blocked by SZ Switch must not suppress other results. Verify a disabled terminal detailer does not run when nothing else requests it.
- [x] Keep each scene’s passes as the top-level groups in Review. Within each pass, give each workflow execution its own subgroup in frame order. Show all its stage images together (Original, Detailed, Extra). A rerun creates a separate pass even when frame numbers repeat.
- [x] Keep every image from a native batch in its execution subgroup, with its stage, batch index and generation metadata in temporary storage. Match stage variants by batch index within that subgroup only.
- [x] Allow stage filtering without flattening the pass and execution groups. Keep per-image approval and undo. Preserve the existing pass-wide scope of Delete unapproved, including filtered images.
- [x] Support `{stage}` in export paths. Give matching stages the same frame number across folders, even when some stages are missing or unapproved. Prevent filename collisions when the pattern omits the stage.

## P1 · Assistant review before Apply

- [x] Remove the duplicate **Prompt Fields** checkbox list from the right sidebar. Keep activity and confirmed LoRAs there. Use the central review as the single editor for field permissions.
- [x] Start with connected Prompt Manager fields and formats. Suggest library presets, clear recognized variable fields and offer Use workflow to restore values.
- [x] Add named pairs, Text / Tags modes, preset loading, disabled pairs and independent Locked / Agent controls. Save fields, locks and extras in the draft snapshot.
- [ ] Test custom names, disabled pairs, fixed positive and negative values and loaded presets through Apply, Regenerate, Save and Restore. Check unrelated character, outfit and scene text cannot leak into a new draft.
- [x] Enable local LoRA search by default when a loader is wired. Remember explicit opt-out. Move Native tool calls to advanced connection settings with Auto, Native and JSON modes and a short explanation.
- [x] Use a central multi-select LoRA picker with catalog previews and Info. Support Ask me, Auto, Manual only, fixed selections across shots and per-shot edits. Save choices in the draft and only borrow weights from matching live loader rows.
- [x] Match explicit dimensions to wired Parameter Manager fields, preview the target and values, and recheck locks before applying.
- [ ] Show the final prompt fields, fixed and automatic LoRAs, and effective resolution together per shot. Explain missing, conflicting or locked size targets. Compare displayed values with the submitted workflow.
- [x] Support targeted Director edits with preview, single-shot regeneration and draft Undo / Redo.
- [ ] Add insertion and removal through Director chat. Persist compact revision history without copying images. Group each accepted edit into one undo step.

## P1 · Knowledge Base and language

- [x] Use catalog LoRAs and Prompt Manager pairs and templates as sources. Store derived vectors in `user/sz-toolkit/knowledge/embeddings.sqlite`. Score batches with NumPy. Keep source records separate.
- [x] Expose semantic search, encoder, translator, revision, count, size, progress, errors, Sync changes, Rebuild index and Stop. Keep text lookup available when semantic search fails.
- [x] Build an English brief for non-ASCII stories, reuse it for unchanged input in the active draft and fall back to the original on translation failure. Cache translated library text by source fingerprint.
- [x] Start with `text-embedding-nomic-embed-text-v1.5` in LM Studio. Apply `search_document: ` to English index entries and `search_query: ` to English queries exactly once. Keep these prefixes specific to the Nomic profile.
- [x] Index one changed record at a time. Compare fingerprints, remove missing entries on sync, resume interrupted work and stage full rebuilds over an existing index. LoRA IDs depend on paths. A rename removes the old record and adds a new one.
- [x] Separate indexes by endpoint, encoder, revision and preprocessing version. Chat model changes alone do not select a new index. Check vector width on write.
- [x] Expose search_resources and get_resource. Combine text and semantic LoRA results, reject stale file/hash matches against the catalog and allow manual selection.
- [ ] Verify a Russian story end to end with English planning, queries and image prompts, Russian notes and questions. Preserve original names, aliases, triggers, paths and locked text for exact lookup. Check unchanged sync makes zero translation calls.
- [ ] Compare text and hybrid search for Алиса Михайловна, Alisa Mikhailovna Kujou, Alice and Malice. Include aliases, description-only queries, ambiguous and incompatible entries. Record top five results, latency and memory. Verify fallback with the encoder unavailable.
- [ ] Pass the active base model into retrieval when known. Distinguish confirmed aliases from inferred matches, retain original spellings alongside transliteration and fetch compact details on demand.
- [ ] Verify Gemma → Qwen reuses the same index, one edit updates one record and deleting or renaming a file after catalog sync removes stale hits. Validate encoder dimensions and preprocessing before switching indexes.
- [ ] Consider opt-in incremental sync after Smart Sync and library edits. Preserve manual notes and aliases. Avoid sending credentials or unrelated private data to the embedding provider.

## P2 · Assistant orchestration

- [x] Run Director planning and Scene Writer sequentially with compact context, retries and working checkpoints. Combine resource instructions with writing. Offer a separate read-only Reviewer summary.
- [x] Start in manual mode. Decide for me can accept a layout, choose a single valid size, pick exact LoRAs, skip ambiguous matches and apply to a blank production. Keep Batch Saver approval, deletion and export separate.
- [ ] Distinguish required and optional resources. Prefer confirmed matches within scope. Log automatic choices separately from user confirmations. Pause on unresolved requirements, allow manual takeover and resume from a checkpoint.
- [ ] Test the same ambiguous search in both modes. Verify a routine draft completes autonomously and replacing existing work still requires approval.
- [ ] Separate Resource Manager decisions for casting, preset selection and suggested pairs. Keep tool permissions and parameter binding in code. Retry individual stages without repeating unrelated work.
- [x] Read manual folder hints from `user/sz-toolkit/knowledge/memory/lora-library.md`. Keep generated statistics separate from user notes.
- [ ] Infer folder conventions from relative paths, distinguish inferred and confirmed hints, refresh changed branches, flag stale paths and allow manual rebuild. Fall back to the full catalog. Keep casting decisions scoped to the production unless promoted.
- [ ] Extend Reviewer to report missing beats, continuity issues, locks, LoRA mismatches and size conflicts by shot. Offer a targeted retry for each issue.

## Connections and release checks

- [x] Move the model API base URL, optional token, connection test and advanced tool calling mode to Toolkit Settings → Connections. Manage the Civitai token in the same section. Allow replacing and clearing either token independently.
- [x] Store both tokens in plaintext in the ComfyUI server user directory under `sz-toolkit/`. Use a portable format readable by the server on Linux and Windows without a desktop keyring. Restrict the credentials file to the server account (0600 on Linux). Keep tokens out of logs, browser storage, workflows, snapshots and exports. Report configured status without sending stored tokens back to the browser.
- [x] Keep API model selection and temperature in Assistant. Edit role prompts through Settings and restore defaults.
- [ ] Verify server-side credentials after restart and in a fresh browser with model listing, drafting and Civitai sync. Test remote prompt editing and Linux file permissions.

## MCP · External storyboard agents

- [x] Opt-in local HTTP and stdio transports, expiring access, generated client config and isolated external drafts.
- [x] Shared field permissions, live catalog and prompt search, optional hybrid LoRA search, scene edits, memory, size targets and explicit import before Apply.
- [ ] Verify on the desktop with a local LM Studio agent, including reconnect, conflicting revisions and a 15-shot production.

## Later experiments

- [ ] Future experiment — Test whether scene-writing subagents can improve scene fidelity by adapting prompt wording and length to the active generation model and its text encoder. Compare results with the same scenes and seeds.
- [ ] Evaluate separate connection profiles and specialized Casting, Prompt Designer or Camera roles if testing shows a benefit.
- [ ] Later extend retrieval to diffusion models, saved productions, approved output metadata and scoped agent memory. Evaluate visual similarity in a separate image index.

## Prototype implementation history

These entries describe the current controls. Keep the checks above open until verified.


## Producer — use the existing node interfaces

- [x] Extract reusable controls from the original nodes where practical. Where a control depends on the canvas, reproduce its layout and interaction in the dialog. Bind edits to the selected shared or scene draft and preserve the original workflow.
- [x] Use SZ Models display names, covers and model details for LoRAs, checkpoints, diffusion models, CLIP and VAE. Keep file paths for lookup, tooltips and missing metadata fallback. Use the existing searchable model browser.
- [x] Restore the compact LoRA Loader row. Keep the toggle next to the cover and name, align Model and CLIP weights with their controls, and show linked rows and owners. Check wide windows and long names so controls stay together.
- [x] Reuse folder-based preset browsers with search, previews and category navigation for prompt pairs, templates, LoRA stacks and parameter presets. Save scenes inside their production. Replace flat preset dropdowns. Preserve Text / Tags, chip browsing and trigger behavior.
- [x] Match Parameter Manager controls, including paired dimensions, grouped fields, locks and seed modes. Keep Workflow / Shared / Scene indicators legible.

Start with js/production/editor.js, workspace.js, monitor.js and styles.js. Compare the same workflow in the original nodes and both Producer editing scopes.

## Batch Saver — review by iteration

- [x] Group each scene’s results by generation pass. Show all images from the first pass together in a selectable grid, including every image in a native batch. Show subsequent passes as separate, numbered groups with counts. Keep previous groups accessible.
- [x] Separate “Approve” on individual images from “Generate another batch” on the scene. Allow multiple keepers from the same frame and from different passes. A scene can have keepers and still need more images.
- [x] Queue only scenes marked for another batch. Show the planned generation count before starting. Append the new iteration without replacing earlier results, changing keepers or requiring users to page through Take 1 / N.
- [x] Persist stable iteration and image identities, selections and ordering. Continue the same pass on pause, retry or resume. Show existing flat take histories as an initial group when the original boundaries are unknown.

## Batch Saver — card actions and explicit cleanup

- [x] Put Approve directly on every preview card. Remove the sidebar Approve / Retake pair. Allow undo without opening the image. Keep the card and gallery states in sync. Request another batch separately at scene level.
- [x] Approval is the only keep flag.
- [x] Run preserves working images. Cleanup requires explicit confirmation.

## Batch Saver — batch export using SZ Image Saver

- [x] Add Save approved across scenes and iterations and Save selected for a subset. Show the image count and destination before saving. Support several approved images per frame.
- [x] Reuse the base SZ Image Saver path and filename patterns, format, quality, compression and metadata controls. Apply one settings profile to the whole export. Use each image’s own prompt and workflow metadata. Number approved files in Storyboard order without overwriting existing files.
- [x] Show progress, destination, saved count and per-file failures. Allow retrying failed writes. Keep review state and working originals intact after export.

## Producer and Batch Saver — finalize and clear the session

- [x] Add Finalize and clear separately from Reset queue and ordinary export. Show the selected destination, counts of approved and unapproved images, and the pending cleanup before confirmation. Block cleanup while a job is still running or its status is unknown.
- [x] Move approved results to the chosen directory using SZ Image Saver settings and ordered numbering. Verify each destination before removing its working original. Never overwrite an existing file. Preserve failed originals and the session index for retry without duplicate exports.
- [x] Remove unapproved working files after confirmation. Preserve saved presets, independent cover copies, exports and other sessions. Restrict cleanup to owned files under this session.
- [x] After successful finalization, clear the Producer plan, overrides, queue, errors, seed counters, Batch Saver review history and session cache. Remove empty session folders and open a clean production. Keep other sessions intact.

## Batch Saver — required in-dialog gallery

- [x] Open a large image viewer from any thumbnail inside the current dialog. Support previous / next, keyboard arrows, zoom, fit to window and marking keepers without leaving the viewer. Escape returns to the grid.
- [x] Preserve scene, iteration, filter, scroll position and selection on return. Load originals on demand and keep the thumbnail grid responsive for large runs.

Start with js/production/project.js, runner.js and workspace.js. Verify with two scenes and two passes. Keep two images from the first pass of scene A, request another batch only for A, then keep one more image in the gallery. All three remain approved after reopening the saved workflow. Scene B has no new jobs.
