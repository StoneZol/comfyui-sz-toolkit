# Shared persistence

[Root guide](../AGENTS.md) · [Architecture](../DESIGN.md)

storage.py → data_dir(module) creates the directory under folder_paths.get_user_directory()/sz-toolkit/ and returns a string. Pass a fixed module name. Resolve per-file paths in the owning module. Never use a request path as a module name.

| Relative data | Owner under modules/ |
| --- | --- |
| prompt/presets.sqlite and preview assets | prompt/db/db.py |
| prompt/autocomplete/ side and bucket databases | prompt/db/autocomplete.py |
| tools/presets.sqlite | tools/db/db.py and tools/db/builds.py |
| lora/lora_presets.sqlite | lora/db/db.py |
| production/previews/ | production/files.py |
| production/assistant.sqlite | production/assistant_store.py |
| production/mcp-connection.json | production/mcp_server.py (temporary credential, never export) |
| saver/naming.sqlite3 | saver/ais/patterns.py |
| catalog/catalog.sqlite and catalog/covers/ | models/catalog.py and models/covers.py |
| catalog/civitai.token and legacy catalog/civitai.dpapi | models/token_store.py |
| knowledge/connection.json and knowledge/embeddings.sqlite | production/knowledge.py |
| agents/*.md | production/knowledge.py |
| anima/index.json | anima/nodes.py and anima/adapter.py |

Loader disk uploads use ComfyUI input storage. Generated images use output storage. Loader memory references and Saver iterate sessions are transient.

For path changes run the root smoke test and check creation and reopening under a temporary user directory. Keep migrations explicit and test against copies. Existing libraries may contain manually imported standalone presets with relative preview paths.
