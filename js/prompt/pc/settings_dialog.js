import { getConnectedLoraLoaders } from "../../core/connections.js";
import { openNodeSettings } from "../../dialog.js";

export function openSettingsPopup({ node, nodeSettings }) {
  const loaders = getConnectedLoraLoaders(node);
  return openNodeSettings(node, "Prompt Manager", [
    ...(loaders.length > 1 ? [{
      label: "Linked LoRAs target",
      help: "Choose the loader managed by saved pairs. Triggers still lists all connected loaders.",
      choices: [["", "Choose loader…"], ...loaders.map(l => [String(l.id), l.title + " #" + l.id])],
      value: node.properties?.sz_lora_target,
      set(id) {
        node.setProperty("sz_lora_target", id);
        nodeSettings.refreshLinks();
      },
    }] : []),
    {
      label: "External prompt",
      help: "Add an External pair with two STRING inputs. You can move it and toggle it like other pairs.",
      value: nodeSettings.getExternalPrompt(),
      set: nodeSettings.setExternalPrompt,
    },
  ]);
}
