# SZImageSaver

[Root checks](../../AGENTS.md) · [Frontend](../../js/AGENTS.md). Python paths are local. JS paths start at the repository root.

## Trace a save

- nodes.py exposes the class. Execution lives in ais/node.py → save_images, _cache_session and _save_unique_outputs. ais/session.py keeps transient IterateSession objects. ais/api.py registers /sz_toolkit/saver handlers including promotion, asset/history updates and folder actions.
- ais/naming.py expands filename tokens. ais/patterns.py persists naming patterns. Match browser changes in js/saver/naming.js and js/saver/ais.js.
- ais/encode.py handles pixel conversion, limits and pyvips/Pillow encoding. ais/metadata.py writes PNG text and Comfy EXIF. For wrong prompt content start one stage earlier in ais/prompt_metadata.py.

## Diagnose missing text

1. Inspect the saved API prompt separately from workflow. Check class_type and links from this saver upstream. A separate inpaint workflow may contain only its own prompts.
2. encoder_prompt walks ancestors and resolves linked CLIPTextEncode text fields. _cached_text reads execution outputs. Static fallback handles [SZPromptManager](../prompt/AGENTS.md), reroutes and supported string operations. Legacy PromptCraft has no dedicated fallback.
3. Keep unresolved links intact. Resolve only in a copy of the saved API prompt. Preserve live inputs and workflow wiring. Iterate and Save New must use the same snapshot. Respect remove_metadata.

Run root smoke check_encoder_metadata. When changing encoding compare decoded prompt and workflow with stripping on and off, including a branch unrelated to this saver. Verify optional backends separately when available.
