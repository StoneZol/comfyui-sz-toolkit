# Anima Smart Adapter

[Guide](README.md) · [Toolkit home](../README.md)

## Anima wiring

Find **SZ LoRA Loader** under Loaders, **SZ Anima Smart Adapter** under Anima and both preset nodes under Tools.

1. Branch the same MODEL output to the loader's model input and the adapter's base_model.
2. Connect SZ LoRA Loader's MODEL directly to lora_model. Use the adapter's MODEL output for sampling. Route optional CLIP through the loader as usual.
3. Connect report to Preview Any to inspect applied strengths and block counts.

The adapter requires the SZ loader. It reads the ordered stack through a raw link and applies the enabled MODEL weights once to the base branch. Disabled rows still count for source_overrides. For a known sparse source, use e.g. 2=28 to specify the source block count for row 2. Reverse remapping requires experimental_reverse and discards unmatched blocks.

The bundled [maps](../modules/anima/mapping/) cover 28 to 40 and 40 to 52 blocks and compose automatically. They come from [ComfyUI-Anima-Remap](https://github.com/shin131002/ComfyUI-Anima-Remap) under its [license](../modules/anima/mapping/LICENSE).

## Check model compatibility

Run **Smart Sync** once in SZ Models to populate block counts. A matching legacy index can save hashing time. It is optional and remains read-only. Later scans reuse unchanged files. For a full offline check, open Settings → SZ Toolkit → Model Manager → Verify model hashes.

In Model Details, **Anima Adapter** shows the native block count and forward destinations for confirmed Anima LoRAs. For base models it shows accepted LoRA layouts. The adapter can also inspect loaded weights without a scan. Remapping creates no model files.

---

← [LoRA Loader](loras.md) · [Parameter Manager](parameters.md) →
