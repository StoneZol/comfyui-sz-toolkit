# Node reference

[Guide](README.md) · [Toolkit home](../README.md)

Search by display name in ComfyUI. The ID column gives the class name used in API prompts.

| Node | ID | Purpose |
| --- | --- | --- |
| SZ Producer | SZProducer | Build scenes, override selected workflow nodes and submit one job at a time. |
| SZ Batch Saver | SZBatchSaver | Capture multiple image stages per run, approve individual results and export a storyboard. |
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
| SZ Parameter Manager | SZValuePresets | Group connected controls, switch states and link LoRAs to presets. |
| SZ Relay | SZRelay | Pass several independent wires through a compact node. |
| SZ Switch | SZSwitch | Send all connected channels to their True or False outputs. |
| SZ Merge | SZMerge | Request only the selected side of each input pair. |

**SZ Models** is a [sidebar](models.md#drag-a-card-onto-the-graph). **Assistant** and **MCP** open inside [Producer](producer.md). The [Mask Editor DLC](images.md#mask-editor-dlc) is a setting. None of these needs an extra graph node.

## Optional processing branches

1. Connect the image to **SZ Switch**. Feed **True** through the detailer to **True · 1** on **SZ Merge**. Connect **False** directly to **False · 1**.
2. Wire the Switch **enabled** BOOLEAN output to the Merge **enabled** input. Connect the Merge output to your saver. Turning the Switch off now skips the detailer. A separate output node on that branch can still request work independently.
3. For scene control, connect **SZ Parameter Manager** to the Switch toggle. You can also use Merge alone with its local toggle. Merge never searches for a Switch.

All three nodes support up to 128 channels. Connecting an input creates its data outputs and exposes the next spare input. Merge accepts either side first. Switch always shows its control output. Unplugging a source keeps existing downstream wires intact until you disconnect them.

Use the **Channels** context menu to rename or reorder channels. Green indicates the selected side, gray the inactive side, and purple an external value unknown until execution. An empty selected input blocks that channel.

Hover a connected socket to see the other node’s title, ID and port. To compare the input and result, connect the image before Switch and the output of Merge to separate [Batch Saver stages](batch-saver.md#save-several-stages-in-one-run). With Switch off, Merge returns the original image. Disable that extra save for scenes where you only need one copy.

## Settings and dependencies

Open **Settings → SZ Toolkit** for global behaviour. Each receiver controls [image settings transfer](images.md#transfer-settings-from-an-image) with **Receive metadata**. If both image loaders are installed, enable each canvas paste/drop override in only one extension. Both SZ overrides default to off.

ComfyUI supplies torch and aiohttp. Install requirements.txt in its Python environment if necessary. The saver uses Pillow when pyvips is unavailable. For optional libvips support install `pyvips[binary]>=2.2.3`. Available encoders depend on the installed libraries.

---

← [Getting started](start.md) · [Images and Mask Editor](images.md) →
