# Frontend navigation

Read the [root guide](../AGENTS.md) and the matching module guide before editing a feature. The module guides live beside Python and also cover JS.

| JS subtree | Companion guide |
| --- | --- |
| core/ | [Connections and linked LoRAs](../DESIGN.md#explicit-connections-and-linked-loras) |
| prompt/ | [prompt](../modules/prompt/AGENTS.md) |
| loader/ | [loader](../modules/loader/AGENTS.md) |
| saver/ | [saver](../modules/saver/AGENTS.md) |
| lora/ | [lora](../modules/lora/AGENTS.md) |
| anima/ | [anima](../modules/anima/AGENTS.md) |
| models/ | [models](../modules/models/AGENTS.md) |
| tools/ | [tools](../modules/tools/AGENTS.md) |

- ui.js exports registerNode, toolbarButton, previewWidget and showInfoDialog. Check registerNode first for shared lifecycle and property defaults.
- dialog.js exports openDialog and openNodeSettings. Reuse shared headers, badges, buttons, placement and close behavior. Keep feature CSS scoped. Check multiple open dialogs and cleanup on close.
- Put global behavior in Settings → SZ Toolkit under SZToolkit.<module>.*. Keep per-instance choices on the node. Preserve an existing sz_receive_metadata value on workflow load. It defaults to false and currently reserves consent for future import.
- Inspect the feature entry for serialization and widget setup before changing a dialog. Keep frontend field names, socket indexes, Python INPUT_TYPES and route payloads aligned. The LoRA config JSON also drives Python.
- For UI changes describe a reload and workflow round trip for the user to test. Include Nodes 2.0 DOM widgets where relevant. For picker logic run node tests/lora-browser.mjs from the repository root.
