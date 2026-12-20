# SZ Toolkit — Production TODO

Follow-up to the [Producer and Batch Saver prototype](DESIGN.md#planned-sz-producer-and-sz-batch-saver). Implementation checklist. The iteration review flow below supersedes the earlier take-by-take review design.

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
