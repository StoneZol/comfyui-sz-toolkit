# SZPromptManager

[Root checks](../../AGENTS.md) · [Frontend](../../js/AGENTS.md). Python paths are local. JS paths start at the repository root.

## Find the change

- nodes.py → craft parses blocks_data. compose_side joins enabled groups in order for slot 0 positive and slot 1 negative. External text belongs at the external group. Preserve the difference between empty text and an unresolved external input during metadata reconstruction.
- routes.py owns /sz_toolkit/prompt/. db/db.py handles library records, folders, previews and preferences. db/autocomplete.py owns ingestion, bucket indexing, lookup and deletion. whats_new.py handles release information.
- js/prompt/prompt_craft.js wires the node. Under js/prompt/pc/ start with group_card.js and add_group.js for rows, buttons.js for controls, external.js for sockets, shadow_fields.js and join.js for field handling, settings_dialog.js and prefs.js for preferences.
- For libraries follow manager_dialog.js, load_dialog.js, save_dialog.js, pair_*.js or template_*.js → api.js → routes.py. For suggestions see autocomplete.js and autocomplete_manager.js.

## Keep stable

Negative lookup includes positive suggestions with deduplication. Positive lookup stays positive-only. Editing or deleting entries must respect the owning side. Keep separate storage buckets.

[Image Saver](../saver/AGENTS.md) uses compose_side for fallback. Preserve graph links and avoid a global last-prompt cache. If output text differs from the saved API prompt, compare the manager slot, encoder input and saver ancestry.

Run root smoke checks check_autocomplete and check_encoder_metadata. For changes to group order test one disabled group and an external pair between two enabled groups on both outputs.
