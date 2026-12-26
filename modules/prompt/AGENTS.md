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

Word-first popup suggestions use autocomplete.py suggestions with words=1, pc/completions.js and the local SZ Models cache. Keep phrase slots separate from word slots. Invalidate the affected bucket on writes. Run node tests/autocomplete.mjs and the root smoke test after changes.

## Local model library

civitai_toolkit.js reads [SZ Models](../models/AGENTS.md) directly, including before the first full scan. Retain the civitaiToolkitImport preference key for existing profiles. civitai_load.js owns the Triggers popover and opens shared Model Details via ?. Start with no selected phrases. Show user_groups separately and use editUserGroups in js/models/details.js to edit them. Test with node tests/user-triggers.mjs. stack_inputs.js maintains a spare optional input and resolves explicit loader links on demand. Never search unrelated nodes. Keep dynamic sockets lazy with rawLink in nodes.py to avoid executing the model branch for text composition. Run node tests/prompt-stacks.mjs for connection changes. Check trigger overrides, notes, tags and change notifications with node tests/models.mjs.

## Linked LoRAs

pc/linked_loras.js is shared by pair_save.js and manager_dialog.js. Follow linkedLoras through pc/api.js, routes.py and the additive presets.linked_loras migration in db/db.py. Preserve links during pair load, reload, browse, duplication and template round trips. Detaching the loaded name releases the pair. Triggers → Append keeps the loaded pair. Replace detaches it and releases its linked LoRAs. In the node trigger picker, triggerLinked keeps a draft link active without a loaded title until save or detach. Check tests/user-triggers.mjs for manual and automatic connection and the training tag picker. See js/core/connections.js, dependencies.js and lora_links.js for resolution and ownership. settings_dialog.js selects the target, prefs.js controls the global switch. Run node tests/linked-loras.mjs, node tests/prompt-stacks.mjs and the root smoke test.

## Tag editor

js/components/tag_editor.js attaches via pc/pair_field.js. group_card.js uses live fields. pair_save.js and manager_dialog.js use isolated drafts. On save, update both text fields and shadow widgets. Active LoRAs in linked_loras.js copies both strengths, including zero, and refreshes an existing link on repeated selection. Both pickers use lora/ullc/lora_browser.js (openActiveLoras and openLoraBrowser). Reuse modelIdentity for linked rows and previews. pair_preview.js uses links.covers to read current draft covers on demand. All image sources share the WebP pipeline and upload only on save. styles.js scopes presentation to .szpc-field. Plain text remains the default. Hover a badge and press Up/Right (+0.1) or Down/Left (-0.1). One window capture listener checks the hovered chip and skips text editing, modifiers and drags. Leave wheel events to ComfyUI. Top-level commas delimit tags. The component calls the existing autocomplete binding on the inline input.

Keep positive and negative as active strings for shadow widgets, library exports, Python execution and Saver. Workflow-only positiveTagMode / negativeTagMode flags select the editor. positiveMuted / negativeMuted contain disabled {index, text} records in full-list order. Disabled text is visible in workflow metadata. Clearing or replacing a pair resets muted records. Append and duplication preserve them. Check prompt_craft.js when changing these paths.

Run node tests/tag-editor.mjs from root. It uses a DOM stand-in. Ask the user to verify hover arrows versus canvas shortcuts, inline autocomplete, drag between cards with and without Ctrl, and reload in ComfyUI.

## Preview and duplicate detection

js/prompt/pc/analysis.js uses craftOutput for copy text and indexes normalized active fields using ranges and splitWeight from the tag editor. Count each repeated key once per side and each cross-side conflict once. Red takes priority over orange (different weights) and yellow (duplicates). External socket values are only available during execution.

preview.js owns the eye button, shared dialog and per-node timer. prompt_craft.js schedules on persist and card rebuild and disposes on removal. Each label is scoped to its card. Never mutate groups to render diagnostics. Settings in prefs.js control duplicate detection, conflict detection and field highlights.

Run node tests/prompt-preview.mjs and node tests/tag-editor.mjs from root. Check the real clipboard, hover hints and badge colors manually with the user.
