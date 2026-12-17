import { openNodeSettings } from "../../dialog.js";

export function openSettingsPopup({ node, nodeSettings }) {
  return openNodeSettings(node, "Prompt Manager", [
    {
      label: "External prompt",
      help: "Add an External pair with two STRING inputs. You can move it and toggle it like other pairs.",
      value: nodeSettings.getExternalPrompt(),
      set: nodeSettings.setExternalPrompt,
    },
  ]);
}
