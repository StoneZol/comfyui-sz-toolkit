# SZ Toolkit — Production TODO

Follow-up to the [Producer and Batch Saver prototype](DESIGN.md#planned-sz-producer-and-sz-batch-saver). Implementation checklist. The iteration review flow below supersedes the earlier take-by-take review design.

## Implementation checkpoint

- Implemented local Connections, plaintext credentials, Knowledge Base sync, cached English translations, Nomic retrieval, manual folder hints and prompt files. Semantic search is optional. Verify actual model output and multilingual ranking with a configured LM Studio server before release.
- Producer supports custom prompt pairs, per-side locks, a wired resolution target, sequential planning and writing, text review, targeted Director edits, draft Undo/Redo, conservative automatic choices and a replace-or-append decision. Replacement parks the old session. The left list retains its own scroll position.
- Remaining work includes multiple connection profiles, automated folder inference, richer compatibility checks, persistent revision history, insertion and removal through chat, full end-to-end UI testing and the separate Batch Saver deletion redesign.

## Assistant roadmap — implementation order

1. **Connections** — centralize settings and credentials as described below. Keep chat model profiles independent from the embedding provider.
2. **Knowledge Base** — build the shared local index and hybrid search. Validate retrieval before wiring it to agents.
3. **Resource tools** — expose bounded search and detail lookup to the existing Assistant first.
4. **Subagents** — connect Director, Resource Manager, Scene Writer and Reviewer sequentially. Provide editable system prompt files through Settings → Edit system prompts, including remote server editing and Restore defaults.
5. **Director chat** — preview targeted edits to a scene or range. Group an accepted request into one undo step. Keep Undo, Redo and a compact history of configuration changes without copying image files.
6. **Autonomous direction** — enable Decide for me after manual review, preflight checks and recovery work reliably.

## Assistant language policy

- [ ] **Director / Interpreter** handles each incoming request first. Keep the original text and user language, translate the task into English once and send an English brief to all subagents. Use English for internal instructions, semantic queries and generated image prompts. Return questions, explanations and scene descriptions in the user's language.
- [ ] Preserve original character names, aliases, LoRA triggers, filenames, paths and locked prompt text verbatim. Keep original spellings available to exact search alongside English search terms.
- [ ] Translate non-English library descriptions into English at indexing time. Cache translations by source text fingerprint, retain originals and reuse cached translations across searches and index rebuilds. Refresh only changed descriptions.
- [x] Start with `text-embedding-nomic-embed-text-v1.5` in LM Studio. Apply `search_document: ` to English index entries and `search_query: ` to English queries exactly once. Keep these prefixes specific to the Nomic profile.
- [ ] Test a Russian request end to end. Verify English agent handoffs and embedding inputs, Russian scene descriptions, unchanged locked fields and triggers, and zero repeat translations on an unchanged library sync.

## Knowledge Base — shared local retrieval

- [ ] Use the existing catalog and Prompt Manager databases as sources of truth. Start with LoRAs, prompt pairs and templates. Keep IDs, paths, hashes, titles, versions, tags, trigger words, categories, descriptions and user notes available for lookup. Reuse existing character records.
- [ ] Add Settings → Knowledge Base with semantic search toggle, local embedding provider and model, resource counts, index size, progress, last error, Sync changes and Rebuild index. Keep exact and text search available when embeddings are disabled or unavailable.
- [ ] Store derived vectors in `user/sz-toolkit/knowledge/embeddings.sqlite`. Start with SQLite and batched NumPy similarity scoring. Measure memory, latency and ranking quality before adding a vector server. Keep source records and user memory independent of rebuilds.
- [ ] Share the index across all agents and chat models. Identify compatible embeddings by encoder ID, revision, dimensions, preprocessing and query/document encoding settings. Reuse compatible indexes. Build a separate index for incompatible encoders and switch only after validation. Never mix vectors from different spaces.
- [ ] Track stable resource IDs and content fingerprints. Batch new or changed records after catalog sync and library edits. Remove stale references, handle renames and resume interrupted work. Preserve manual notes and aliases. Keep credentials and unrelated private data out of indexed text.
- [ ] Filter by resource type and known model compatibility. Combine exact matches, transliteration, text search, semantic similarity, folder hints and confirmed aliases. Give a confirmed choice priority within its scope. Keep inferred matches distinct from user decisions.
- [ ] Implement `search_resources(query, type, base_model, limit=5)` and `get_resource(id)`. Return compact ranked candidates with stable IDs, match reasons and relevant triggers. Fetch details on demand. Keep vectors and full catalogs out of LLM prompts. Retain the full manual browser for corrections.
- [ ] Test Alisa Mikhailovna Kujou against Alice and Malice using Cyrillic, English, an alias and a description without a name. Include ambiguous and incompatible matches. Compare hybrid results with text-only search. Verify changing Gemma to Qwen causes zero re-embedding, editing one record updates only that record, and a missing encoder still permits lookup.
- [ ] Later extend retrieval to diffusion models, saved productions, approved output metadata and scoped agent memory. Evaluate visual similarity in a separate image index.


## Next iteration — Producer and Batch Saver

- [x] Preserve the left scene list’s scroll position when clicking a scene in both Producer and Batch Saver. Track each view separately from the center panel. Test a long list by clicking several cards near the bottom and switching tabs.
- [ ] Default to Replace storyboard when applying a newly generated script. Show the proposed updates, additions and removals first. Make Append an explicit choice. Reapplying the same script must be idempotent.
- [ ] Match linked shots by stable ID. For a fresh script, show positional replacements for review. Keep results, approvals, covers and manual overrides attached to their original shots. Preserve displaced work in a recoverable session, outside the new active timeline. Regenerating one shot must still update only that shot.
- [ ] Test replacing 5 scenes with 3, then 7, and applying twice after reopening. Verify the active counts are 3 and 7. Check that results from unrelated old shots never appear as outputs of new ones.
- [ ] Use Approve as the only keep flag. Remove per-image Delete marks, the Marked filter and deletion on the next Run. Keep Approve and undo approval available in both cards and gallery.
- [ ] Add **Delete unapproved** for the selected batch. Show the exact scope and counts before confirmation, including the zero-approved case. Delete every unapproved working image and its thumbnail in scope, even when hidden by a filter. Keep the approved images in order. Never touch other batches, exports or independent previews.
- [ ] Update Finalize and clear to export and verify approved results, then discard unapproved working images after confirmation. Remove the requirement to classify every reject. Block cleanup during active jobs and retain failed files for retry.

## Next iteration — Assistant

- [x] Remove the duplicate **Prompt Fields** checkbox list from the right sidebar. Keep activity and confirmed LoRAs there. Use the central review as the single editor for field permissions.
- [ ] Start with connected Prompt Manager field names and formats. Offer story-matched library presets. Leave unrelated previous character, clothing and scene values out of the new draft. Allow explicit import from the workflow and preserve user locks.
- [ ] Add custom pairs with names, Text / Tags modes, preset loading and independent positive and negative locks. Replace the separated checkbox and Lock label with one padlock button showing Locked or Agent. Support disabling a pair. Persist additions through Apply, Regenerate, Save and Restore.
- [x] Enable local LoRA search by default when a loader is wired. Remember explicit opt-out. Move Native tool calls to advanced connection settings with Auto, Native and JSON modes and a short explanation.
- [ ] Resolve explicit dimensions against wired Parameter Manager width and height pairs. Show the target node, requested and effective values, locked or missing fields and conflicts before Apply. Verify the submitted workflow uses the displayed size.

### Toolkit settings — connections and tokens

- [x] Move the model API base URL, optional token, connection test and advanced tool calling mode to Toolkit Settings → Connections. Manage the Civitai token in the same section. Allow replacing and clearing either token independently.
- [x] Store both tokens in plaintext in the ComfyUI server user directory under `sz-toolkit/`. Use a portable format readable by the server on Linux and Windows without a desktop keyring. Restrict the credentials file to the server account (0600 on Linux). Keep tokens out of logs, browser storage, workflows, snapshots and exports. Report configured status without sending stored tokens back to the browser.
- [ ] Keep the API-backed model selector, temperature and existing task-specific controls in Assistant. Fetch the model list and authenticate requests on the server using saved settings. Verify after a server restart and from a fresh browser that model listing, drafting and Civitai sync work without re-entering credentials.

### Subagents and orchestration

- [ ] Run specialized roles sequentially on one loaded model. A code orchestrator owns tool permissions, validation, compact context, checkpoints and retries. Allow review and rerunning a stage without rebuilding unrelated work.
- [ ] Add one **Decide for me** checkbox in Assistant for all subagents. Default to manual review. When enabled, let the orchestrator resolve routine approvals for the shot plan, prompt fields, presets, LoRAs, dimensions and draft revisions through storyboard application. Respect explicit instructions, locks and disabled fields. Allow pause and return to manual review at any step.
- [ ] In autonomous mode, prefer confirmed matches. Skip uncertain optional resources and flag them in the decision log. If a required choice cannot be resolved, save progress and pause with a specific question. Record what each agent chose and why, with an option to revise. Never label automatic decisions as user confirmations.
- [ ] Keep Batch Saver approvals, deletion, overwriting saved work and final export outside this toggle. Test the same ambiguous LoRA search in both modes and verify autonomous drafting can finish without routine prompts.
- [x] **Director** plans story beats, shot order and continuity.
- [ ] **Resource Manager** handles casting and prompt design. Match characters to LoRAs, search Prompt Manager presets and propose extra pairs. Route ambiguous choices through the orchestrator.
  - [ ] On first use, have the LoRA search subagent infer the user's folder conventions from relative paths in the indexed catalog. Identify likely model families, characters, series and styles without assuming a fixed hierarchy.
  - [ ] Keep a short, editable guide in `user/sz-toolkit/knowledge/memory/lora-library.md` across productions. Separate inferred patterns from user-confirmed conventions and aliases. Preserve manual notes. Keep individual casting choices scoped to their production unless explicitly promoted.
  - [ ] Reuse relevant notes to prioritize likely branches. Fall back to the full catalog and follow the active review mode when ambiguous. Treat folder names and notes as data only. After Sync, refresh only changed branches and flag stale paths. Provide a manual rebuild. Verify repeated searches skip analysis and renames preserve user notes.
- [x] **Scene Writer** drafts each shot, including framing and camera direction, using the approved plan, locked fields and continuity notes.
- [ ] **Reviewer** checks coverage, continuity, locked values, LoRA matches and requested dimensions. Report issues by shot and retry only the affected stage.
- [ ] Keep workflow binding and parameter application deterministic. Consider separate Casting, Prompt Designer and Camera roles if testing shows a benefit.

## Prototype implementation history

The checked items below record earlier work. The next iteration replaces deferred deletion and the old finalization rules.


## Producer — use the existing node interfaces

- [x] Extract reusable controls from the original nodes where practical. Where a control depends on the canvas, reproduce its layout and interaction in the dialog. Bind edits to the selected shared or scene draft and preserve the original workflow.
- [x] Use SZ Models display names, covers and model details for LoRAs, checkpoints, diffusion models, CLIP and VAE. Keep file paths for lookup, tooltips and missing metadata fallback. Use the existing searchable model browser.
- [x] Restore the compact LoRA Loader row. Keep the toggle next to the cover and name, align Model and CLIP weights with their controls, and show linked rows and owners. Check wide windows and long names so controls stay together.
- [x] Reuse folder-based preset browsers with search, previews and category navigation for prompt pairs, templates, LoRA stacks and parameter presets. Apply the same library pattern to scenes and productions. Replace flat preset dropdowns. Preserve Text / Tags, chip browsing and trigger behavior.
- [x] Match Parameter Manager controls, including paired dimensions, grouped fields, locks and seed modes. Keep Workflow / Shared / Scene indicators legible.

Start with js/production/editor.js, workspace.js, monitor.js and styles.js. Compare the same workflow in the original nodes and both Producer editing scopes.

## Batch Saver — review by iteration

- [x] Group each scene’s results by generation pass. Show all images from the first pass together in a selectable grid, including every image in a native batch. Show subsequent passes as separate, numbered groups with counts. Keep previous groups accessible.
- [x] Separate “Approve” on individual images from “Generate another batch” on the scene. Allow multiple keepers from the same frame and from different passes. A scene can have keepers and still need more images.
- [x] Queue only scenes marked for another batch. Show the planned generation count before starting. Append the new iteration without replacing earlier results, changing keepers or requiring users to page through Take 1 / N.
- [x] Persist stable iteration and image identities, selections and ordering. Continue the same pass on pause, retry or resume. Show existing flat take histories as an initial group when the original boundaries are unknown.

## Batch Saver — card actions and deferred deletion

- [x] Put Approve and Delete directly on every preview card. Remove the sidebar Approve / Retake pair. Show both actions without opening the image. Keep the card and gallery states in sync. Request another batch separately at scene level.
- [x] Delete marks that image for removal. Visibly flag it, exclude it from export and allow undo until the next explicit production start. Approval and deletion are mutually exclusive. Persist marks across closing the dialog and reloading the workflow.
- [x] At the next explicit Run, remove all marked working images and their thumbnails in this production before submitting new jobs. Never trigger cleanup on opening, pause/resume, automatic retry or export. Restrict deletion to owned working files. Preserve exported copies, unmarked images and saved covers. Report failures and retain failed marks for review.

## Batch Saver — batch export using SZ Image Saver

- [x] Add Save approved across scenes and iterations and Save selected for a subset. Show the image count and destination before saving. Support several approved images per frame. Exclude all images marked for deletion.
- [x] Reuse the base SZ Image Saver path and filename patterns, format, quality, compression and metadata controls. Apply one settings profile to the whole export. Use each image’s own prompt and workflow metadata. Number files consecutively in scene, frame, iteration and image order without overwriting existing files.
- [x] Show progress, destination, saved count and per-file failures. Allow retrying failed writes. Keep review state and working originals intact after export. Test by exporting two iterations, marking one original for deletion, undoing a second mark and starting a new run. Only the first working image should disappear. Both exported copies must survive.

## Producer and Batch Saver — finalize and clear the session

- [x] Add Finalize and clear separately from Reset queue and ordinary export. Show the selected destination, counts of approved, marked and undecided images, and the pending cleanup before confirmation. Block cleanup while a job is still running or its status is unknown.
- [x] Move approved results to the chosen directory using SZ Image Saver settings and ordered numbering. Verify each destination before removing its working original. Never overwrite an existing file. Preserve failed originals and the session index for retry without duplicate exports.
- [x] Delete marked working images and thumbnails. Require a decision on unmarked results before clearing. Preserve saved presets, independent cover copies, exports and other sessions. Restrict cleanup to owned files under this session.
- [x] After successful finalization, clear the Producer plan, overrides, queue, errors, seed counters, Batch Saver review history and session cache. Remove empty session folders and open a clean production. Test a partial export failure, retry and a second unrelated session.

## Batch Saver — required in-dialog gallery

- [x] Open a large image viewer from any thumbnail inside the current dialog. Support previous / next, keyboard arrows, zoom, fit to window and marking keepers without leaving the viewer. Escape returns to the grid.
- [x] Preserve scene, iteration, filter, scroll position and selection on return. Load originals on demand and keep the thumbnail grid responsive for large runs.

Start with js/production/project.js, runner.js and workspace.js. Verify with two scenes and two passes. Keep two images from the first pass of scene A, request another batch only for A, then keep one more image in the gallery. All three remain selected after reopening the saved workflow. Scene B has no new jobs.
