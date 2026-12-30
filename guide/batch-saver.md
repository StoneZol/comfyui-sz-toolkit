# Batch Saver

[Guide](README.md) · [Toolkit home](../README.md)

**Preview.** Connect Batch Saver to [Producer](producer.md#wire-the-graph) and start the run from Producer. A pass groups the runs for one scene. Expand a run to see its stages and native batch positions.

## Save several stages in one run

Connect an IMAGE wire to **+ Image**. Each connection adds another spare input, up to 128 image sources. For example, connect the decoded image, the first detailer and the final pass to the same Batch Saver.

Open **Producer → Shared settings → Output stages**. Rename the stages and choose which ones to save by default. Names belong to the workflow. Each scene can override a checkbox. **Reset** restores that stage’s shared setting. Keep at least one active stage. Skipping an intermediate save still lets downstream nodes use its image. A blocked Switch branch can yield no image while the other stages save normally.

Review groups each pass by workflow run, in frame order. Each run contains all its stage images, grouped by native batch position. Approve or undo individual cards. Stage filters only change visibility. **Delete unapproved** on a pass still covers every stage in it.

Use `Approved/{production}/{stage}` and `{counter:04d}` to export into separate folders. In one export, stages from the same run and batch position share a counter. If only Original was approved at position 1, the matched pair at position 2 still gets 0002 in both folders. Without `{stage}`, name collisions get suffixes.

## Review and rerun

Filter by approval status or stage. Click a thumbnail to open the gallery, or choose **Gallery** on a pass to browse its visible results. Left and right arrows move between images. **−**, **Fit** and **+** control zoom. Click the image or the space around it to close the viewer.

**Approve** keeps a take in Storyboard. The checkbox beside its stage name selects it for a one-off export. **Cover** saves a separate scene preview. These choices are independent.

Choose Generate another batch on one or more completed scenes. Run processes those scenes and appends a pass. Existing approvals stay in place. Run never deletes working images. Toggle Approve on a card or press A in the gallery.

For later detailing, export PNG with **Keep prompt and workflow** enabled and ComfyUI metadata enabled. Drop the new PNG into ComfyUI to edit the shot with its effective prompts, LoRA stack, parameters and seeds. The embedded workflow reuses an SZ Image Saver feeding Batch Saver directly. Otherwise it replaces Batch Saver with a default SZ Image Saver. Keep the original workflow separately for the full production plan. The shot still needs its models and other custom nodes.

The PNG contains the same native `prompt` and `workflow` JSON as a standalone graph. Both omit production controls. External readers can follow the sampler’s positive and negative inputs to the CLIP text fields. Prompt pairs keep their resolved LoRA links, so toggling a pair after loading the workflow updates its stack.

**Mark all for rerun** selects every completed, enabled scene. **Unmark all** clears the marks. Press **Run** to submit the jobs.

## Arrange the storyboard

Batch Saver → Storyboard shows approved takes in scene and frame order. Drag cards in Grid to change the export sequence, including across scenes. Reader and the gallery follow the same order. Source opens the original scene. Reset order restores the automatic sequence. Save approved and Finalize use this order. Use an empty folder with `{counter:04d}` for a clean numbered set.

## Export

Batch Saver defaults to `Approved/{production}` under output. The folder preview follows the production name. Browse changes the base directory. Remove the token for a fixed path or use + {production} to append it. Production presets and clones keep the export settings.

**Browse** navigates inside output. **New folder** creates a subfolder immediately. **Select folder** applies the destination. Choose output itself for root-level exports. **Open Output Folder** opens the common parent when the path includes `{stage}`. **Info** lists filename tokens and examples. **Load path preset** shares the Image Saver library.

Use `{counter:04d}` to match stages of a frame. Use `{batch_index}` to identify a file’s position in the current export. For example, with Original and Detailed approved for the same frame, both can have counter 0001 while their export positions are 1 and 2. Export them together to keep the counters aligned.

For a picture-only copy, turn off **Keep prompt and workflow** before export. See [Prepare a clean example](sharing.md) before posting a file.

**Save approved** exports your approved sequence. **Save selected** exports a one-off selection. Both use [SZ Image Saver](images.md) naming and encoding options. The default filename pattern is `{counter:04d}`. Existing names get a suffix. The same export settings reuse already verified copies. Change the destination or pattern for another copy.

## Clean up working files

> **Only approval protects an image during cleanup.** A selection or hidden filter does not protect it. With zero approvals, **Finalize and clear** discards every working image without exporting anything.

- **Delete unapproved** affects the whole pass, including filtered and selected images.
- **Delete all unapproved** affects all scenes and passes in this production.
- **Finalize and clear** requires an idle queue and confirmation. It saves and verifies approved files, releases their working originals, removes unapproved images across all scenes and resets the production. A failed operation retains the remaining work for retry.

Save your production preset first if you want to reuse the plan. Working originals and cached thumbnails live under `output/.sz-production`. [Scene covers](producer.md#scene-covers) have separate storage.

---

← [Producer](producer.md) · [Local storyboard assistant](assistant.md) →
