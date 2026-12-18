# SZSizePresets and SZValuePresets

[Root checks](../../AGENTS.md) · [Frontend](../../js/AGENTS.md). Python paths are local. JS paths start at the repository root.

Both nodes live in nodes.py. routes.py splits /sz_toolkit/tools/sizes/ and /sz_toolkit/tools/values/. Both libraries share tools/presets.sqlite. Trace category and preset changes through db/db.py and value-specific handling in db/values.py.

## Size

SZSizePresets.get_size returns width then height as INT. Check Python constraints alongside js/tools/size_presets.js. Under js/tools/sp/ start with api.js, manager_dialog.js, load_dialog.js and save_dialog.js. Check config.json for frontend identifiers.

## Values

SZValuePresets.get_values reads fields_json. db/values.py → canonicalize_fields handles typed values. MAX_FIELDS is 16. Python exposes wildcard sockets in field order and pads unused outputs with 0.0. IS_CHANGED uses the serialized fields.

js/tools/value_presets.js wires the node. Under js/tools/vp/ inspect field_config.js, fields.js and shadow_fields.js for types, labels and serialization. api.js and the dialog files handle libraries. Distinguish individual field records from whole value presets.

Run root smoke check_stack for basic dimensions, storage and INT output. For field changes also test BOOLEAN false, FLOAT zero, STRING, malformed JSON, maximum field count and a workflow reload with downstream links. Check that editing one library leaves the other intact.
