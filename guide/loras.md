# LoRA Loader

[Guide](README.md) · [Toolkit home](../README.md)

Load a model and connect its MODEL output to **SZ LoRA Loader**. Send the loader’s MODEL output to the sampler. For LoRAs that modify the text encoder, route CLIP through the loader to the text encoders too. Check the [Anima wiring](anima.md) if you need block remapping.

## LoRA triggers

Connect **LORA_STACK** on SZ LoRA Loader to **lora_stack** on SZ Prompt Manager. Another optional input appears after connecting. Each manager reads its own linked loaders when you open **Triggers** on a pair. This works before generation. The wire alone leaves prompt text unchanged.

- **Active LoRAs** groups enabled rows by loader. **All LoRAs** searches the SZ Models catalog and works without a connection.
- Click a name to select trigger groups, then **Append** or **Replace** the positive text. Groups start unselected. **+** appends a single group immediately. **?** opens Model Details.
- Use **+ My triggers** in Triggers or any LoRA details card. Enter one combination per line, keeping commas inside the combination. **Save triggers** stores the groups locally for that file hash. To remove a group, delete its line and save. These groups remain searchable alongside author triggers after sync.
- If the button is hidden, enable **Show Triggers button for LoRA stacks and SZ Models** in Prompt Manager settings.

## Linked LoRAs

1. Connect the loader's **LORA_STACK** to the Prompt Manager. With multiple active loaders, choose **Linked LoRAs target** in the manager's gear menu.
2. In **Save pair** or the library's pair editor, use **Linked LoRAs → + Add** to browse files or **Active LoRAs** to pick a loader row with both weights. Hover the image icon in either picker or the linked list to preview the cover. Selecting the same active row again resets its linked weights. Edit positive and negative in Text or Tags mode before saving. Only enabled tags go to the library. Saving updates the current pair. Closing the draft discards edits.
3. Save, load or browse to the pair. Green rows are linked to a pair. Dimmed green rows are disabled. An already enabled manual row keeps its position and weights. Hover for the owners. Manual weights take precedence, followed by the first requesting pair in graph order.
4. Disabling a pair or muting/bypassing its Prompt Manager pauses its linked rows in place. A shared row stays enabled while any linked pair is active. Detaching the last pair releases the row and restores the manual stack. Automatically added rows disappear. Previously disabled rows return to their old position and strengths.

**Settings → SZ Toolkit → Prompt Manager → Apply linked LoRAs from prompt pairs** controls automatic stack management. Links are optional. Missing files produce a warning. A catalog hash can recover moved files after Smart Sync. Without a hash, keep the same relative path.

Use **Load** to bind a pair. **Append** from another saved pair mixes text and clears the previous pair binding. In **Triggers**, **Append** keeps the loaded pair chip. **Replace** clears it and releases the pair’s linked LoRAs. The frontend writes the resulting stack into the workflow. Headless API calls use the supplied stack as saved.

---

← [Prompt Manager](prompts.md) · [Anima Smart Adapter](anima.md) →
