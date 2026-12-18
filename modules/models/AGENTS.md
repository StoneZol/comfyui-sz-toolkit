# SZ Model Manager

Read [root checks](../../AGENTS.md). This module registers a sidebar and HTTP routes, no graph class.

- __init__.py owns /sz_toolkit/models under list, status, sync, edit and cover. catalog.py owns SQLite. files are ComfyUI registry locations, assets use SHA-256, versions link to models. One version can include multiple hashes. A renamed file retains its notes and explicit triggers. An empty custom list intentionally clears synced triggers. Null restores defaults.
- sync.py uses folder_paths.get_filename_list and get_full_path. Never derive paths from API filenames. Scan, verify and import are offline. Read the old Civitai Helper database in SQLite mode=ro. Import leaves overrides intact. Reuse matching Anima signatures and verify changed files. Only reconcile vanished files in completed scopes.
- Online metadata actions run on explicit request for indexed local files. Recheck path, size and mtime before using a cached digest. Send hashes only to the version endpoint. No weights, installation or download URLs. Never forward the optional environment token to media hosts.
- covers.py checks allowed media hosts, byte limits, dimensions and animation before encoding static thumbnails. Never modify originals. Derived PNGs and catalog.sqlite live under user/sz-toolkit/catalog. Keep manual covers across refreshes.
- js/models/sidebar.js registers SZ Models. library.js handles API, filters, progress and events. details.js is also the LoRA row ? dialog. styles.js scopes UI. Prompt Manager and LoRA Loader read local LoRA records and invalidate on change. Standalone Toolkit remains a compatibility fallback before indexing.
- Run tests/test_models.py with the ComfyUI root and node tests/models.mjs as shown in the root guide. Use temporary folders and stub requests. The user checks ComfyUI visuals.

- Folder navigation uses folderLevel in js/models/library.js with a per-tab current path. Scope includes descendants. The open_folder route resolves paths from the ComfyUI registry. Test with mocks, never launch the user's file manager as a test.
- Paste preview shares Prompt Manager's clipboard reader. covers.store commits before releasing unreferenced hash-named PNGs. Preserve shared covers and original sidecars.
- sidebar.js registers the password control under Settings → SZ Toolkit → Model Manager. Never use the generic settings setter for keys. token_store.py uses Windows user-scope DPAPI and falls back to CIVITAI_API_TOKEN when no key is saved. Return flags only, no secrets. Test with dummy credentials in temporary storage.
- bindManagerWheel handles the sidebar grid and details body locally. Keep nested descriptions and textareas scrollable. Filter logs by [SZ Models] in ComfyUI for job progress and in browser DevTools for requests and wheel diagnostics (Verbose). Never log request bodies, tokens or remote URLs.
