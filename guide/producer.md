# Producer

[Guide](README.md) · [Toolkit home](../README.md)

**Preview.** Producer submits variations of an existing graph. You keep the sampler, detailer, upscaler and other processing nodes in their usual places.

| Term | What it means |
| --- | --- |
| Scene | One shot with its own settings, notes and optional cover. |
| Frame | One planned execution of the workflow. |
| Pass | A round of runs for one scene. **Generate another batch** starts another pass when you press Run. |
| Stage | One connected IMAGE input on Batch Saver, such as Original or Detailed. |
| Take | One saved image from one stage. A native image batch can produce several takes at once. |

## Wire the graph

On the root graph, add **SZ Producer** and **SZ Batch Saver** from **SZ Toolkit → Production**. Connect the `producer` output to exactly one active Batch Saver’s `producer` input. Connect the final IMAGE to **+ Image**. For a before-and-after comparison, also connect the image before the detailer. Each connection exposes a spare input.

Use **Producer → Shared settings → Output stages** to name each stage and choose **Save by default**. In a scene, toggle a stage to override the default. **Reset** returns it to Shared. Leave at least one stage enabled in every active scene. See [multi-stage review](batch-saver.md#save-several-stages-in-one-run).

Use **Run** inside Producer to collect takes. Ordinary ComfyUI Queue runs use the graph’s own values and can still write files through regular output nodes. They do not add takes to Batch Saver.

Branch the same `producer` output to the `producer` input of each SZ Prompt Manager, LoRA Loader, Parameter Manager or SZ model loader you want to control. Existing workflows also need these wires. Open Producer → Shared settings and switch on the connected nodes on the right. Enable both managers for linked prompt and LoRA changes. Turning control off or disconnecting keeps the edits inactive until restored.

While wired, each graph editor shows a lock and the Producer ID. Click the lock to open Producer. Disconnect the wire to edit the original node again. The lock also applies when the scene switch is off.

Prompt groups and parameter fields inherit workflow values, then shared settings, then scene edits. **Wired LoRA loaders start empty** for Producer runs. A switched-off loader sends an empty stack. Use **Import workflow stack** to copy the current rows and weights as manual entries. Workflow prompt links and live parameter preset bindings do not add LoRAs to the production automatically. Load linked pairs in Shared settings or the scene to use their bindings. Unwired loaders and ordinary ComfyUI Queue runs still use the graph.

Enabled shared LoRAs apply by file path to existing and new scenes, including Assistant shots. Editing a shared weight, disabling or removing that LoRA in a scene creates a local exception. Reset LoRA exceptions restores inheritance. Disabling a shared LoRA reveals the underlying scene setting. A local model replaces the shared model. Locked parameter fields still follow the workflow, including non-fixed seed modes.

## Edit a scene

Load a linked prompt pair in the scene or Shared settings to add its LoRA to the displayed stack. A green pair has an active linked LoRA. Turn off the pair to pause its link. A second active owner keeps the file enabled. Automatically linked rows follow their pair and show their source on hover. Manual rows keep their own weights. Assistant shots ignore unrelated workflow links but accept links from subsequent scene and shared edits. The live graph stays unchanged.

Choose or add a scene. Edit prompt tiles directly. A change to an inherited pair creates a local override for this scene. Reset removes the local change. Use in all scenes promotes one group and clears only its local copies after confirmation. Preview on graph shows read-only values on Prompt Manager, LoRA Loader and Parameter Manager. Close the preview with × or reopen Producer. The same display follows submitted jobs. Live graph values remain unchanged.

In **Shared settings**, choose a LoRA in the loader's replacement list and click **Replace across scenes**. The list includes local stacks. Confirm the replacement to update this loader across the production, including disabled rows. Duplicate files merge. The previous row supplies its weights. Linked prompt requests for the old file also follow the replacement. **Reset linked LoRA redirects** clears those redirects without undoing stack edits.

During a run you can edit prompts, LoRAs and parameters for future submissions. Submitted jobs retain their settings. **View results** opens the same scene in Batch Saver. Mark **Generate another batch** in either tab for a completed scene, then press Run.

## Plan a run

Set Frames per scene in Shared settings. Each scene uses Shared or Custom. Disable a scene at the top of its editor to skip generation and retries while keeping its images and settings. Each frame submits one workflow run and keeps the full native image batch. Lowering the count preserves earlier results. Generate another batch uses the new count. Fixed seeds with identical inputs can repeat the same result. Keep the browser tab open while running. Closing the workspace is safe.

For example, three enabled scenes with two frames each submit six jobs. If Original and Detailed each return four images per job, Batch Saver receives 48 takes. Turn off Detailed for one scene and the same six jobs produce 40 takes. Skipping a save still lets downstream nodes request that image.

## Pause or recover

Pause after job lets the submitted job finish. Resume continues pending jobs. Retry rereads the graph after a reported error. Skip scene marks only unfinished jobs in that scene. Auto-skip is initially off. If a submission loses contact, check ComfyUI before retrying. Producer checks known prompt IDs before resubmitting. Reset queue clears the current run and errors while preserving scenes, files and review decisions. Clone production starts fresh frames and keeps old files on disk.

## Save and resume

**Save the plan.** Save production stores the complete plan, including shared settings, scenes, notes, counts and auto-skip. Notes are copied when cloning a scene and are never appended to prompts. These presets are browser-local and refer to existing node IDs. Load production → Edit opens a saved plan. Use Update production to confirm changes to the original. Open copy starts an independent plan.

**Resume a session.** New production starts with one blank scene. New, Clone and opening another production park the current session if it has working images. Load production → Resume reopens the original session with its reviews in this browser. Session records use browser storage, images stay in `output/.sz-production`. Keep that directory intact. Forget removes only the record. Save your workflow to retain the active session across reloads.

Save your workflow before replacing a production to preserve take history and review decisions. The plan in the preset library does not contain rendered images or approvals. Do not edit the same saved session in two tabs.

## Scene covers

Scene covers live in user/sz-toolkit/production/previews as WebP files. In the scene editor, click the empty square or Choose file, use Paste, or press Ctrl+V with an image. Custom previews fit within 512 × 512 without cropping. Startup copies legacy scene PNG covers from output/.sz-production-covers into that library. After Save, Update or Edit, choosing Cover updates the matching scene preview in the saved template immediately, even after reordering scenes. Save new scenes or independent copies before finalizing to keep their covers. Remove preview detaches only the current scene until you update the template.

Open [Batch Saver](batch-saver.md) to review results. To plan scenes from a story, try the [Assistant](assistant.md).

---

← [Parameter Manager](parameters.md) · [Batch Saver](batch-saver.md) →
