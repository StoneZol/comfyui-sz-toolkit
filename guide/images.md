# Images and Mask Editor

[Guide](README.md) · [Toolkit home](../README.md)

## Load an image

Use **SZ Image Loader** to keep a temporary image in memory or save it under ComfyUI input for later use. Choose disk storage for a source you need after a restart. The node exposes image, mask and raw metadata outputs.

Under **Settings → SZ Toolkit → Image Loader**, enable paste or drop to create an SZ Image Loader on empty canvas space. If another extension handles the same action, choose one handler.

## Transfer settings from an image

1. Connect the loader’s **metadata** output to the **metadata** input on each destination. Both red and green sockets accept wires.
2. Enable **Receive metadata** in the settings of Prompt Manager or LoRA Loader. For other receivers, right-click the node and select **Receive metadata**. A green input accepts compatible settings. A red input keeps its values. Producer-controlled nodes stay locked.
3. Use **Apply metadata** for a single transfer or enable **auto_metadata** on the loader. A green output sends settings when you choose, paste or drop a new image onto the loader. A red output means manual transfer only. Both switches default to off and travel with the workflow.
4. Click the result count to inspect skipped nodes. If several sources match, click **Choose source**, pick the source for each receiver, then **Apply selected**.

Prompt Manager accepts pairs with tags, muted tags and weights. To restore linked pairs, enable both Prompt Manager and its connected LoRA Loader. The stack requires matching local filenames. Parameter Manager matches target node classes and input names, respects locks and fixes imported seeds. Size Presets and the checkpoint, diffusion, CLIP and VAE loaders accept compatible settings. Save paths and production plans stay local.

For regular ComfyUI images, the importer recognizes direct CLIPTextEncode prompts feeding KSampler, common sampler values, sizes, model inputs and LoRA chains. It reads embedded values without running the source workflow. Reopening the graph, editing a mask and changing storage mode do not trigger Auto.

## Mask Editor DLC

Enable **Settings → SZ Toolkit → Mask Editor → Enable Mask Editor DLC** (off by default). In Paint Pen, click the color swatch for the HSV/HEX picker or press **C** for the eyedropper. If screen sampling is unavailable, click the canvas to sample a pixel. Right-click a recent color to remove it. The last 20 colors share browser storage with the standalone DLC. Disable the standalone extension before enabling this option.

## Save a single result

Connect the final image to **SZ Image Saver**. Use iterate mode while comparing variations, then promote the results you want to keep. Save a path preset to reuse its directory and filename pattern in [Batch Saver](batch-saver.md).

Switching between open workflows restores the last Iterate preview from memory. When two workflows reuse a saver ID, the server keeps up to eight displaced previews with a combined 128 MiB budget for pixels and PNGs. Save important frames before restarting ComfyUI or closing the workflow.

## Saving Prompt Manager text

Connect Prompt Manager to the usual CLIP text encoders. SZ Image Saver automatically writes the resolved text into the encoder inputs in the file's ComfyUI `prompt` metadata. The separate `workflow` retains all original links. This works for direct connections and ComfyUI Concatenate Text. Literal text on other encoders stays intact. The old Embed prompts in CLIP setting is ignored.

Use the embedded workflow to reopen an editable graph. The file's API prompt contains the final strings for readers that inspect encoder text directly. Unsupported text transforms or ambiguous output lists keep their original links. Turning on metadata removal omits both fields.

---

← [Node reference](nodes.md) · [SZ Models](models.md) →
