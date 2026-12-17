import { openNodeSettings } from "../../dialog.js";

export function openSettingsPopup({ node, nodeSettings }) {
  return openNodeSettings(node, "Prompt Manager", [
    {
      label: "Embed prompts in CLIP for PNG metadata",
      help: "Write joined prompts into CLIP Text Encode for external readers. Reloading the PNG may require reconnecting the prompt links.",
      value: nodeSettings.getEmbedClipMeta(),
      set: nodeSettings.setEmbedClipMeta,
    },
    {
      label: "External prompt",
      help: "Add an External pair with two STRING inputs. You can move it and toggle it like other pairs.",
      value: nodeSettings.getExternalPrompt(),
      set: nodeSettings.setExternalPrompt,
    },
  ]);
}
