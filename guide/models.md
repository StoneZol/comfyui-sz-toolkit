# SZ Models

[Guide](README.md) · [Toolkit home](../README.md)

## Model selectors

Add a node from **SZ Toolkit → Loaders**. Use the folder button on the left to browse and search. Hover over the image badge for a preview. Click the model name or **?** for details and descriptions. Run **Smart Sync** in SZ Models to populate names, previews and descriptions. The details action can index a single file locally and open its shared card. Missing metadata does not prevent generation. The original ComfyUI loaders are unchanged.

## Drag a card onto the graph

Drag a model from **SZ Models**. Compatible loaders light up in violet. The target under the pointer turns green. Drop on empty canvas to create a loader with the file selected.

| Card | New node |
| --- | --- |
| LoRA | SZ LoRA Loader |
| Checkpoint | SZ Checkpoint Loader |
| Diffusion model | SZ Diffusion Model Loader |
| Text encoder | SZ CLIP Loader |
| VAE | SZ VAE Loader |
| Detector | UltralyticsDetectorProvider, if installed |
| Hypernetwork | HypernetworkLoader, if installed |

Dropping a LoRA on an existing **SZ LoRA Loader** appends it. Dropping the same file again enables it and moves it to the end with its weights intact. A single-file loader replaces its selection. Native and third-party loaders need one unambiguous compatible filename field.

Wired filename inputs and loaders controlled by Producer stay locked. Prompt Manager ignores model drops. Use **Triggers** on a prompt pair to choose trigger words.

## Detectors

Select **Detectors** in SZ Models to browse the registered `ultralytics` roots. The default is `models/ultralytics`. Keep bounding-box weights under `bbox/` and segmentation weights under `segm/`. Nested folders are supported. Run **Smart Sync** to look up Civitai cards and previews by file hash. Unmatched files remain available locally. Browsing works without Impact Subpack. Running a detector requires a compatible provider.

## Sync and maintain the catalog

After restarting ComfyUI, open **SZ Models** (grid icon). It lists files in the standard ComfyUI model folders, including additional roots registered with ComfyUI. Sync never downloads or changes model weights. Deleting a file requires separate confirmation.

1. **Smart Sync** is the default. It scans all supported model types and folders, computes SHA-256 for new or changed files, reuses cached hashes for unchanged files and fills missing metadata and static previews from Civitai. Unmatched hashes are retried after 24 hours.
2. **Import from Toolkit** reads the existing Civitai Toolkit SQLite database and scans all supported model types and folders offline. It leaves local overrides intact.

   Type badges, folders, search and base filters only affect the view. Use the folder icons by the breadcrumbs and file path to open directories. Click a tile or the LoRA Loader question mark for details, previews, trigger groups, training tags and notes.

3. **Smart Sync** and **Refresh info** on an individual card prompt before sending hashes to Civitai. Refresh info also fetches the parent model description by Civitai ID when the version omits it. The description updates in the open card. Use **Settings → SZ Toolkit → Connections → Civitai API token** from localhost to save, replace or remove an optional key. The server stores new credentials in a private plaintext file. The saved token takes priority over CIVITAI_API_TOKEN. Removing it restores the environment fallback. Saving a token does not test its validity. The key is shared by sync jobs on this server and is never sent to thumbnail hosts. No weight download endpoint is used.
4. **Duplicates** scans all registered model types locally and groups files by SHA-256. It reuses cached hashes for unchanged files and counts a file registered under multiple types once. Filter by folder or model and open any path for details. Nothing is deleted automatically. **Stop** requests cancellation between files or hash chunks.
5. Use the folder arrow on a tile or **Move** in details from the local ComfyUI interface. Choose a folder under the original registered root, optionally enter a new subfolder name, then click **Move here**. The filename, catalog preview, notes and triggers stay with the model. Existing files are never overwritten. Sidecars stay in the original folder. Reselect moved files in workflows and presets that use the old path. Run **Smart Sync** after external file changes.

**Delete file…** shows the path and size before confirmation. **Delete permanently** removes the model file without using the Recycle Bin. Another indexed copy can still share its notes and preview. Check the full path before confirming.

The ComfyUI user directory under `sz-toolkit/catalog/` holds the catalog, notes, derived WebP thumbnails and any saved Civitai token. Keep it private. Animated and unreadable preview candidates are skipped. Prompt Manager and LoRA Loader read SZ Models directly. The old database is only used for explicit offline import.

See [third-party notices](../THIRD_PARTY_NOTICES.md) for the upstream projects. To use a model’s trigger words in your prompt, see [LoRA triggers](loras.md).

---

← [Images and Mask Editor](images.md) · [Prompt Manager](prompts.md) →
