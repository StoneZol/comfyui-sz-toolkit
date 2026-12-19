# SZAnimaSmartAdapter

[Root checks](../../AGENTS.md) · [Frontend](../../js/AGENTS.md). Python paths are local. JS paths start at the repository root.

## Connection errors

nodes.py → SmartAdapter.apply and stack inspect the dynamic prompt. Connect the exact same MODEL socket to base_model and the [SZ LoRA Loader](../lora/AGENTS.md) model input. Connect its MODEL output 0 directly to lora_model. This lazy raw link identifies the stack. The adapter applies weights from the base. CLIP stays on the loader branch. Outputs are MODEL and a STRING report.

Check class ID, slot and base link before changing mapping logic. source_overrides uses one-based row numbers including disabled rows, e.g. 1=28,3=40. Disabled rows and zero model strength do not apply weights.

## Detection and sync

- adapter.py → detect, indices and block inspect tensor keys. mappings, route and translate use mapping/expand_manifest_28_40.json and mapping/expand_manifest_40_52.json. Reverse translation is experimental and lossy. Validate new layouts with fixtures before adding routes.
- __init__.py registers POST /sz_toolkit/anima/sync and GET /sz_toolkit/anima/status. js/anima/adapter.js owns frontend controls. nodes.py → index_path resolves the optional inventory.
- adapter.py → sync skips unchanged size and nanosecond mtime with a known digest unless verification is requested. SHA-256 can reuse a known detection. Keep unknown and error counts distinct and preserve temporary-file replacement.

[SZ Models](../models/AGENTS.md) shares digests for identical path, size and mtime. A verification pass still rehashes the file.
 
Run root smoke check_stack. For sync changes use temporary safetensors fixtures and check repeated scans, forced verification and changed files. Avoid scanning the user's full library for tests.
- compatibility in adapter.py checks Anima metadata or the paired ComfyUI checkpoint keys on demand. Header results are cached in memory by file identity. Forward routes use installed manifests. LoRAs report target layouts, base models report supported incoming LoRA layouts. Never infer family from block count alone.
