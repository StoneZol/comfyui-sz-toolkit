# SZSizePresets and SZValuePresets

[Root checks](../../AGENTS.md) · [Frontend](../../js/AGENTS.md). Python paths are local. JS paths start at the repository root.

Both nodes live in nodes.py. routes.py splits /sz_toolkit/tools/sizes/ and /sz_toolkit/tools/values/. Both libraries share tools/presets.sqlite. Trace category and preset changes through db/db.py and value-specific handling in db/values.py.

## Size

SZSizePresets.get_size returns width then height as INT. Check Python constraints alongside js/tools/size_presets.js. Under js/tools/sp/ start with api.js, manager_dialog.js, load_dialog.js and save_dialog.js. Check config.json for frontend identifiers.

## Values

SZValuePresets.get_values reads version 2 fields_json via db/builds.py. Each connected output is a scalar, including COMBO and STRING. db/values.py still handles legacy arrays. Keep MAX_FIELDS at 128 in Python and JS. Unused Python outputs are padded with 0.0.

js/tools/value_presets.js reconciles graph connections after LiteGraph finishes mutations. vp/bindings.js reads widget metadata and moves output slots with their link endpoints. Snapshot wires before changing indices. Remove only disconnected slots, descending. Match by receiving node ID, class and widget name. Keep live fields separate from the workflow snapshot in properties.szParameterPreset. vp/build_library.js owns the library, state editor and legacy import. POST /sz_toolkit/tools/values/builds uses revision checks. Never drop disconnected records on overwrite. Legacy library routes remain available.

Run node tests/parameters.mjs for connection, reordering and restoration tests.

Run root smoke check_stack for basic dimensions, storage and INT output. For field changes also test BOOLEAN false, FLOAT zero, STRING, malformed JSON, maximum field count and a workflow reload with downstream links. Check that editing one library leaves the other intact.
