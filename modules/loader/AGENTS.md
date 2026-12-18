# SZImageLoader

[Root checks](../../AGENTS.md) · [Frontend](../../js/AGENTS.md). Python paths are local. JS paths start at the repository root.

- nodes.py → load_image returns IMAGE, MASK, DICT in that order. Start with _effective_ref for source selection, _saved_path for input path containment, VALIDATE_INPUTS and IS_CHANGED for stale previews or execution.
- store.py manages transient references and source bytes. routes.py owns /sz_toolkit/loader/ upload, preview, adopt_mask, release_mask and open_folder. Check both memory and saved-file modes when changing reference handling.
- metadata.py → read_metadata and _png handle source fields. Keep original values including JSON stored as strings. Treat input as untrusted data. Do not execute embedded graphs or silently apply settings.
- js/loader/stream_image_loader.js handles selection, upload, preview and mask interaction. Shared preview rendering lives in js/ui.js.

The IMAGE socket alone does not carry the DICT. For missing generation text inspect the source file first, then [Saver](../saver/AGENTS.md). Loading an image does not automatically transfer its generation graph into a new save.

Run tests/test_loader.py directly as shown in the root guide. It covers memory and disk, path traversal, metadata, mask cleanup and asset registration. Also run root smoke for the real pack import and image round trip.
