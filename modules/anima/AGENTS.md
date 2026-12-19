# SZAnimaSmartAdapter

[Root checks](../../AGENTS.md) · [Frontend](../../js/AGENTS.md). Python paths are local. JS paths start at the repository root.

## Connection errors

nodes.py → SmartAdapter.apply and stack inspect the dynamic prompt. Connect the exact same MODEL socket to base_model and the [SZ LoRA Loader](../lora/AGENTS.md) model input. Connect its MODEL output 0 directly to lora_model. This lazy raw link identifies the stack. The adapter applies weights from the base. CLIP stays on the loader branch. Outputs are MODEL and a STRING report.

Check class ID, slot and base link before changing mapping logic. source_overrides uses one-based row numbers including disabled rows, e.g. 1=28,3=40. Disabled rows and zero model strength do not apply weights.

## Detection and sync

- adapter.py → detect, indices and block inspect tensor keys. mappings, route and translate use mapping/expand_manifest_28_40.json and mapping/expand_manifest_40_52.json. Reverse translation is experimental and lossy. Validate new layouts with fixtures before adding routes.
- [SZ Models](../models/AGENTS.md) owns the scan worker and hash verification. adapter.py → inspect_header stores observations by SHA through the worker. Bump INSPECTOR_REVISION when detection changes. prepare_routes warms the manifest cache.
- compatibility requires Anima metadata or paired checkpoint keys. LoRAs report forward targets and bases report incoming layouts. Use on-demand header inspection for older rows.
- nodes.py checks the override, catalog.local_for_path and loaded weights in order. The connected model determines the target. Keep translation in memory and preserve the native fast path.

Run tests/smoke.py and tests/test_models.py with temporary fixtures for repeated scans, forced verification and changed files. Avoid scanning the user's library for tests.
