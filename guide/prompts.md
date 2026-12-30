# Prompt Manager

[Guide](README.md) · [Toolkit home](../README.md)

## Pairs and templates

A **pair** holds positive and negative text for one part of a prompt. A **template** saves the arrangement of pairs. For example, keep *Subject*, *Clothing* and *Setting* separate so you can swap a location without rebuilding the character.

Use **Text** for sentences. Switch a side to **Tags** to work with individual tags. Collapse an unused side to save space.

| Action | How |
| --- | --- |
| Move a tag | Drag it into another tag field. To move it to the negative side, switch that side to Tags first. |
| Copy a tag | Hold Ctrl while dropping it. |
| Adjust its weight | Hover the tag and press ↑ or → for +0.1, ↓ or ← for −0.1. Leave text editing first. |
| Keep a tag for later | Toggle it off. Muted tags stay in the workflow and are excluded from the generated text. |

Save a pair for reuse, or load a template to start with a complete layout. To use a model’s trigger words, open **Triggers** on the destination pair. Dragging a model from the sidebar targets loaders only. See [linked LoRAs](loras.md) to switch a model with its pair.

## Prompt autocomplete

Enable **Settings → SZ Toolkit → Prompt Manager → Enable prompt autocomplete**. In Text, Tags and My Triggers, use the arrows and Tab or click a suggestion. Word completes the last word. Phrase replaces the whole current comma-separated fragment. For example, with “blue shorts” and “white hair” saved, type “blue ha” and choose “hair”. Separate actions at the bottom save an unknown word or the whole phrase. Saving a phrase also indexes its words. Words in older phrases are suggested without a rebuild.

**Suggest words and phrases from local LoRA triggers** adds local trained words and personal trigger groups. Hover a LoRA suggestion for its source. Catalog terms stay out of the dictionary until saved. Prompt and LoRA category fields can complete relative LoRA folders one level at a time with Tab.

## Import autocomplete tags

In Settings → SZ Toolkit → Prompt Manager → Import autocomplete tags, select Positive or Negative and choose a UTF-8 TXT (lines or comma-separated tags), CSV (first column) or ZIP containing these lists. Limits are 32 MiB uploaded, 64 MiB unpacked and 500,000 unique tags. Import merges into the selected dictionary. Enable prompt autocomplete to see suggestions. Both spaces and underscores split words while full tags such as `blue_hair` retain their spelling.

See [saving prompt text](images.md#saving-prompt-manager-text) to check what goes into an exported image.

---

← [SZ Models](models.md) · [LoRA Loader](loras.md) →
