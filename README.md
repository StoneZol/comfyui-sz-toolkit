# SZ Toolkit

## SZ Models sidebar

After restarting ComfyUI, open **SZ Models** (grid icon). It lists files in the standard ComfyUI model folders, including additional roots registered with ComfyUI. Sync never downloads or changes model weights. Deleting a file requires separate confirmation.

1. **Smart Sync** is the default. It scans all supported model types and folders, computes SHA-256 for new or changed files, reuses cached hashes for unchanged files and fills missing metadata and static previews from Civitai. Unmatched hashes are retried after 24 hours.
2. **Import from Toolkit** reads the existing Civitai Toolkit SQLite database and scans all supported model types and folders offline. It leaves local overrides intact.

Type badges, folders, search and base filters only affect the view. Use the folder icons by the breadcrumbs and file path to open directories. Click a tile or the LoRA Loader question mark for details, previews, trigger groups, training tags and notes.

3. **Smart Sync** and **Refresh info** on an individual card prompt before sending hashes to Civitai. Refresh info also fetches the parent model description by Civitai ID when the version omits it. The description updates in the open card. On Windows, use **Settings → SZ Toolkit → Model Manager → Civitai API token** from localhost to save, replace or remove an optional key. The server stores it using Windows DPAPI for the current OS account. The saved token takes priority over CIVITAI_API_TOKEN. Removing it restores the environment fallback. Saving a token does not test its validity. The key is shared by sync jobs on this server and is never sent to thumbnail hosts. No weight download endpoint is used.
4. Run **Smart Sync** again after moving or adding files. **Stop** requests cancellation between files or hash chunks.

Only the catalog, notes and derived WebP thumbnails live under the ComfyUI user directory in sz-toolkit/catalog/. Original images stay intact. Animated and unreadable preview candidates are skipped. Prompt Manager and LoRA Loader read SZ Models directly. The old database is only used for explicit offline import.

See [third-party notices](THIRD_PARTY_NOTICES.md) for the MIT notices for Ultimate Lora Loader and Civitai Toolkit.

## Nodes

Install this directory under ComfyUI's custom_nodes, restart the server and reload the frontend. Search for **SZ Toolkit**. The original standalone extensions can stay installed. Old workflows continue to use their original nodes.

| Node | ID | Purpose |
| --- | --- | --- |
| SZ Producer | SZProducer | Build scenes, override selected workflow nodes and submit one job at a time. |
| SZ Batch Saver | SZBatchSaver | Review and approve PNG takes, mark retakes and set scene covers. |
| SZ Prompt Manager | SZPromptManager | Compose text from groups, external inputs, pairs, presets and templates. Keep separate str_pos and str_neg outputs. |
| SZ Image Loader | SZImageLoader | Load into RAM or input storage. Output IMAGE, MASK and raw metadata as DICT. |
| SZ Image Saver | SZImageSaver | Save to output or preview in iterate mode and promote selected results to Assets. |
| SZ Checkpoint Loader | SZCheckpointLoader | Load a checkpoint with MODEL, CLIP and VAE outputs. |
| SZ CLIP Loader | SZCLIPLoader | Load a text encoder with native type and device options. |
| SZ VAE Loader | SZVAELoader | Load a VAE or a built-in ComfyUI VAE option. |
| SZ Diffusion Model Loader | SZDiffusionModelLoader | Load a diffusion model with native weight precision options. |
| SZ LoRA Loader | SZLoRALoader | Ordered LoRA stack, optional CLIP, SZ Models details and saved stacks. |
| SZ Anima Smart Adapter | SZAnimaSmartAdapter | Remap a connected SZ LoRA Loader stack to Anima in memory. |
| SZ Size Presets | SZSizePresets | Save, select and swap width and height. |
| SZ Parameter Manager | SZValuePresets | Drive connected widget inputs with named preset states. |

Open **Settings → SZ Toolkit** for global behaviour. The gears on Prompt Manager and LoRA Loader only affect that node. Receive metadata stores a choice for a future release. It does not apply image settings yet. If both image loaders are installed, enable each canvas paste/drop override in only one extension. Both SZ overrides default to off.

ComfyUI supplies torch and aiohttp. Install requirements.txt in its Python environment if necessary. The saver uses Pillow when pyvips is unavailable. For optional libvips support install `pyvips[binary]>=2.2.3`. Available encoders depend on the installed libraries.

## Parameter Manager

1. Drag **+ Connect parameter** to a widget input such as KSampler steps, cfg, sampler_name or scheduler. Up to 128 controls appear automatically. Supported inputs include INT, FLOAT, BOOLEAN, STRING and COMBO with readable scalar options.
2. Drag a grip or edit a position number to move a control and its output together. You can rename the label. An output can feed several compatible inputs.
3. Choose **Save state**. Enter a preset name (for example, Anima) and a state name (Quality). Change values, keep the preset name and enter another state name (Fast). Existing names show **Overwrite state**.
4. Switch with the arrows or dropdown. The preset button shows * for edits. Reset restores the selected state. Detach keeps the live values. Browse the library to load a saved version or delete a state or preset.
5. Disconnecting the last wire removes the live controller. Stored states skip missing inputs and retain their values even on overwrite. Reconnect the same target to recover its value. Bindings use the target node ID, class and input name, so a rebuilt graph with different IDs needs its own preset. State counts show matched and total controls. Check unavailable dropdown options before running.

**Groups** opens the same custom editor in Parameter Manager and Producer. The first layout groups fields by their destination. Use **+ Group**, rename the group and drag fields by the grip. A resolution pair moves together. Removing a group leaves its parameters in Unassigned. **Exit groups** returns to the previous view and keeps the custom layout.

Use **Save** inside a group to create a preset or add named states. **Load** opens the group library. Arrows, the state selector and reset affect only compatible unlocked members. An asterisk marks changes. Group presets and full-manager presets have separate libraries. Bindings still use the receiving node ID, class and widget. Producer inherits the layout until you customize it locally. Its edits leave graph controls unchanged. Save and delete operations in the preset library are shared.

**Flat / Grouped** switches between an ordered list and sections for each receiving node. Drag the grip in a section header onto any part of another section to move all its outputs together. Each layout remembers its own order in the workflow. State changes keep the current layout.

**Locks** keep individual controls unchanged when switching presets or states and when resetting a state. Width and height have separate locks. Manual edits and automatic seed updates still work. Lock choices are saved in the workflow.

**Shared parameters** have an amber warning and a wire count, including multiple inputs on the same node. Click the warning or × to choose one wire to disconnect. With a single wire, × disconnects it immediately.

**Seed and noise_seed** offer fixed, increment, decrement and randomize after each successful queue submission. The dice button changes the value immediately. Saving a state also saves the mode.

**Width and height** form a single movable block when both are INT inputs of the same node and each has a single wire. Swap dimensions or load, save and manage sizes through the existing Size Presets library. Removing either wire restores a normal number controller.

Workflows carry a snapshot of the loaded preset. Loading from the library refreshes that snapshot.

## Prompt autocomplete

Enable **Settings → SZ Toolkit → Prompt Manager → Enable prompt autocomplete**. In Text, Tags and My Triggers, use the arrows and Tab or click a suggestion. Word completes the last word. Phrase replaces the whole current comma-separated fragment. For example, with “blue shorts” and “white hair” saved, type “blue ha” and choose “hair”. Separate actions at the bottom save an unknown word or the whole phrase. Saving a phrase also indexes its words. Words in older phrases are suggested without a rebuild.

**Suggest words and phrases from local LoRA triggers** adds local trained words and personal trigger groups. Hover a LoRA suggestion for its source. Catalog terms stay out of the dictionary until saved. Prompt and LoRA category fields can complete relative LoRA folders one level at a time with Tab.

## Saving Prompt Manager text

Connect Prompt Manager to the usual CLIP text encoders. SZ Image Saver automatically writes the resolved text into the encoder inputs in the file's ComfyUI `prompt` metadata. The separate `workflow` retains all original links. This works for direct connections and ComfyUI Concatenate Text. Literal text on other encoders stays intact. The old Embed prompts in CLIP setting is ignored.

Use the embedded workflow to reopen an editable graph. The file's API prompt contains the final strings for readers that inspect encoder text directly. Unsupported text transforms or ambiguous output lists keep their original links. Turning on metadata removal omits both fields.

## Copy a Prompt Craft library

1. Stop ComfyUI. Back up both libraries before replacing anything.
2. Open the old `comfyui-prompt-craft/db/` directory. Copy `presets.sqlite`, `previews/` and `autocomplete/` if present to `<ComfyUI user directory>/sz-toolkit/prompt/`. Create the destination if necessary. Copy matching SQLite WAL files if present after shutdown. Keep database files from the same snapshot together.
3. Restart and check the library in SZ Prompt Manager. Copying replaces the destination library. There is no automatic merge. Set global switches in ComfyUI settings.

To carry over saver patterns, copy `advanced-image-saver/naming.sqlite3` to `sz-toolkit/saver/naming.sqlite3` under the same user directory while ComfyUI is stopped.

See [architecture and roadmap](DESIGN.md) and [release notes](changelog/CHANGELOG.md). Original license notices are retained under modules/.

## LoRA triggers

Connect **LORA_STACK** on SZ LoRA Loader to **lora_stack** on SZ Prompt Manager. Another optional input appears after connecting. Each manager reads its own linked loaders when you open **Triggers** on a pair. This works before generation. The wire alone leaves prompt text unchanged.

- **Active LoRAs** groups enabled rows by loader. **All LoRAs** searches the SZ Models catalog and works without a connection.
- Click a name to select trigger groups, then **Append** or **Replace** the positive text. Groups start unselected. **+** appends a single group immediately. **?** opens Model Details.
- Use **+ My triggers** in Triggers or any LoRA details card. Enter one combination per line, keeping commas inside the combination. **Save triggers** stores the groups locally for that file hash. To remove a group, delete its line and save. These groups remain searchable alongside author triggers after sync.
- If the button is hidden, enable **Show Triggers button for LoRA stacks and SZ Models** in Prompt Manager settings.

## Linked LoRAs

1. Connect the loader's **LORA_STACK** to the Prompt Manager. With multiple active loaders, choose **Linked LoRAs target** in the manager's gear menu.
2. In **Save pair** or the library's pair editor, use **Linked LoRAs → + Add** to browse files or **Active LoRAs** to pick a loader row with both weights. Hover the image icon in either picker or the linked list to preview the cover. Selecting the same active row again resets its linked weights. Edit positive and negative in Text or Tags mode before saving. Only enabled tags go to the library. Saving updates the current pair. Closing the draft discards edits.
3. Save, load or browse to the pair. Green rows are linked to a pair. Dimmed green rows are disabled. An already enabled manual row keeps its position and weights. Hover for the owners. Manual weights take precedence, followed by the first requesting pair in graph order.
4. Disabling a pair or muting/bypassing its Prompt Manager pauses its linked rows in place. A shared row stays enabled while any linked pair is active. Detaching the last pair releases the row and restores the manual stack. Automatically added rows disappear. Previously disabled rows return to their old position and strengths.

**Settings → SZ Toolkit → Prompt Manager → Apply linked LoRAs from prompt pairs** controls automatic stack management. Links are optional. Missing files produce a warning. A catalog hash can recover moved files after Smart Sync. Without a hash, keep the same relative path.

Use **Load** to bind a pair. **Append** from another saved pair mixes text and clears the previous pair binding. In **Triggers**, **Append** keeps the loaded pair chip. **Replace** clears it and releases the pair’s linked LoRAs. The frontend writes the resulting stack into the workflow. Headless API calls use the supplied stack as saved.

## Anima wiring

Find **SZ LoRA Loader** under Loaders, **SZ Anima Smart Adapter** under Anima and both preset nodes under Tools.

1. Branch the same MODEL output to the loader's model input and the adapter's base_model.
2. Connect SZ LoRA Loader's MODEL directly to lora_model. Use the adapter's MODEL output for sampling. Route optional CLIP through the loader as usual.
3. Connect report to Preview Any to inspect applied strengths and block counts.

The adapter requires the SZ loader. It reads the ordered stack through a raw link and applies the enabled MODEL weights once to the base branch. Disabled rows still count for source_overrides. For a known sparse source, use e.g. 2=28 to specify the source block count for row 2. Reverse remapping requires experimental_reverse and discards unmatched blocks.

The bundled [maps](modules/anima/mapping/) cover 28 to 40 and 40 to 52 blocks and compose automatically. They come from [ComfyUI-Anima-Remap](https://github.com/shin131002/ComfyUI-Anima-Remap) under its [license](modules/anima/mapping/LICENSE).

## Optional data transfer

Stop ComfyUI and back up existing files before copying. Use the same SQLite precautions as for Prompt Craft. Destinations below are relative to the ComfyUI user directory.

| Source | Destination |
| --- | --- |
| Old LoRA loader db/lora_presets.sqlite | sz-toolkit/lora/lora_presets.sqlite |
| Size Presets db/presets.sqlite (sizes and values) | sz-toolkit/tools/presets.sqlite |
| User directory anima-smart-adapter/index.json | sz-toolkit/anima/index.json |

Run **Smart Sync** once in SZ Models to populate block counts. A matching legacy index can save hashing time. It is optional and remains read-only. Later scans reuse unchanged files. For a full offline check, open Settings → SZ Toolkit → Model Manager → Verify model hashes.

In Model Details, **Anima Adapter** shows the native block count and forward destinations for confirmed Anima LoRAs. For base models it shows accepted LoRA layouts. The adapter can also inspect loaded weights without a scan. Remapping creates no model files.

## Model selectors

Add a node from **SZ Toolkit → Loaders**. Use the folder button on the left to browse and search. Hover over the image badge for a preview. Click the model name or **?** for details and descriptions. Run **Smart Sync** in SZ Models to populate names, previews and descriptions. The details action can index a single file locally and open its shared card. Missing metadata does not prevent generation. The original ComfyUI loaders are unchanged.

## Import autocomplete tags

In Settings → SZ Toolkit → Prompt Manager → Import autocomplete tags, select Positive or Negative and choose a UTF-8 TXT (lines or comma-separated tags), CSV (first column) or ZIP containing these lists. Limits are 32 MiB uploaded, 64 MiB unpacked and 500,000 unique tags. Import merges into the selected dictionary. Enable prompt autocomplete to see suggestions. Both spaces and underscores split words while full tags such as `blue_hair` retain their spelling.

## Producer and Batch Saver — first prototype

1. Restart ComfyUI, refresh the browser and add both nodes under SZ Toolkit / Production on the root graph. Connect SZ Producer’s `producer` output to the `producer` input on SZ Batch Saver. Branch the final IMAGE into Batch Saver images. Leave existing savers connected. Ordinary Queue runs do not write production takes.
2. Branch the same `producer` output to the `producer` input of each SZ Prompt Manager, LoRA Loader, Parameter Manager or SZ model loader you want to control. Existing workflows also need these wires. Open Producer → Shared settings and switch on the connected nodes on the right. Enable both managers for linked prompt and LoRA changes. Turning control off or disconnecting keeps the edits inactive until restored. Every scene inherits the workflow, then the production, then its own edits. Prompt groups and parameter fields inherit individually. A local LoRA stack or a model replaces the shared one. Locked parameter fields still follow the workflow, including non-fixed seed modes.
3. Choose or add a scene. Edit prompt tiles directly. A change to an inherited pair creates a local override for this scene. Reset removes the local change. Use in all scenes promotes one group and clears only its local copies after confirmation. Preview on graph shows read-only values on Prompt Manager, LoRA Loader and Parameter Manager. Close the preview with × or reopen Producer. The same display follows submitted jobs. Live graph values remain unchanged.
4. Set Frames per scene in Shared settings. Each scene uses Shared or Custom. Disable a scene at the top of its editor to skip generation and retries while keeping its images and settings. Each frame submits one workflow run and keeps the full native image batch. Lowering the count preserves earlier results. Generate another batch uses the new count. Fixed seeds with identical inputs can repeat the same result. Keep the browser tab open while running. Closing the workspace is safe.
   - New production starts with one blank scene. New, Clone and opening another production park the current session if it has working images. Load production → Resume reopens the original session with its reviews in this browser. Session records use browser storage, images stay in `output/.sz-production`. Keep that directory intact. Forget removes only the record. Save your workflow to retain the active session across reloads.
   - Save production stores the complete plan, including shared settings, scenes, notes, counts and auto-skip. Notes are copied when cloning a scene and are never appended to prompts. These presets are browser-local and refer to existing node IDs. Load production → Edit opens a saved plan. Use Update production to confirm changes to the original. Open copy starts an independent plan.
   - Save your workflow before replacing a production to preserve take history and review decisions. The plan in the preset library does not contain rendered images or approvals.
   - Batch Saver defaults to `Approved/{production}` under output. The folder preview follows the production name. Browse changes the base directory. Remove the token for a fixed path or use + {production} to append it. Production presets and clones keep the export settings.
   - Batch Saver → Storyboard shows approved takes in scene and frame order. Drag cards in Grid to change the export sequence, including across scenes. Reader and the gallery follow the same order. Source opens the original scene. Reset order restores the automatic sequence. Save approved and Finalize use this order. Use an empty folder with `{counter:04d}` for a clean numbered set.
5. Pause after job lets the submitted job finish. Resume continues pending jobs. Retry rereads the graph after a reported error. Skip scene marks only unfinished jobs in that scene. Auto-skip is initially off. If a submission loses contact, check ComfyUI before retrying. Producer checks known prompt IDs before resubmitting. Reset queue clears the current run and errors while preserving scenes, files and review decisions. Clone production starts fresh frames and keeps old files on disk.
6. In Batch Saver, Open Output Folder opens the configured destination under output. Info explains the review controls and naming options. Each generation pass has a group of thumbnails. Click an image for a gallery with arrow navigation, zoom and Escape. Approve as many images as you want across passes. Use the frame checkbox for a one-off selection. Set Cover to keep a separate scene thumbnail.
7. Choose Generate another batch on one or more completed scenes. Run processes those scenes and appends a pass. Existing approvals stay in place. Delete only marks a working image. Use Undo delete to unmark it. On the next explicit Run, confirm removal of marked working images across this session. Pause and Retry never perform cleanup.
8. Save approved or Save selected applies the SZ Image Saver filename tokens and encoding options to the chosen images in scene, frame and take order. Enter a relative folder under ComfyUI output. Defaults are Approved and {counter:04d}. Existing names get a suffix. The same export settings reuse already verified copies. Change the destination or pattern for another copy.
9. Finalize and clear requires a decision for every image and no queued jobs. It saves approved files, verifies them before releasing their working originals, removes marked files and resets the current production. Save your production preset first if you want to reuse this plan. A failed operation retains the remaining work for retry. Working originals and cached thumbnails live under output/.sz-production. Scene covers live in user/sz-toolkit/production/previews as WebP files. In the scene editor, click the empty square or Choose file, use Paste, or press Ctrl+V with an image. Custom previews fit within 512 × 512 without cropping. Startup copies legacy scene PNG covers from output/.sz-production-covers into that library. After Save, Update or Edit, choosing Cover updates the matching scene preview in the saved template immediately, even after reordering scenes. Save new scenes or independent copies before finalizing to keep their covers. Remove preview detaches only the current scene until you update the template. Browse navigates inside output. New folder creates a subfolder immediately. Select folder applies the destination. Select output itself for root-level exports. Info lists filename tokens and examples. Load path preset shares the Image Saver library. New uses the current destination and filename pattern. Do not edit the same saved session in two tabs.
