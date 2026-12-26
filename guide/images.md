# Images and Mask Editor

[Guide](README.md) · [Toolkit home](../README.md)

## Load an image

Use **SZ Image Loader** to keep a temporary image in memory or save it under ComfyUI input for later use. Choose disk storage for a source you need after a restart. The node exposes image, mask and raw metadata outputs. Reading metadata leaves the graph settings unchanged.

Under **Settings → SZ Toolkit → Image Loader**, enable paste or drop to create an SZ Image Loader on empty canvas space. If another extension handles the same action, choose one handler.

## Mask Editor DLC

Enable **Settings → SZ Toolkit → Mask Editor → Enable Mask Editor DLC** (off by default). In Paint Pen, click the color swatch for the HSV/HEX picker or press **C** for the eyedropper. If screen sampling is unavailable, click the canvas to sample a pixel. Right-click a recent color to remove it. The last 20 colors share browser storage with the standalone DLC. Disable the standalone extension before enabling this option.

## Save a single result

Connect the final image to **SZ Image Saver**. Use iterate mode while comparing variations, then promote the results you want to keep. Save a path preset to reuse its directory and filename pattern in [Batch Saver](batch-saver.md).

## Saving Prompt Manager text

Connect Prompt Manager to the usual CLIP text encoders. SZ Image Saver automatically writes the resolved text into the encoder inputs in the file's ComfyUI `prompt` metadata. The separate `workflow` retains all original links. This works for direct connections and ComfyUI Concatenate Text. Literal text on other encoders stays intact. The old Embed prompts in CLIP setting is ignored.

Use the embedded workflow to reopen an editable graph. The file's API prompt contains the final strings for readers that inspect encoder text directly. Unsupported text transforms or ambiguous output lists keep their original links. Turning on metadata removal omits both fields.

---

← [Node reference](nodes.md) · [SZ Models](models.md) →
