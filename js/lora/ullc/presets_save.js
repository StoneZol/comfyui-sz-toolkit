import { wrapShelfInput } from "../../prompt/pc/shelf_paths.js";
import { openExistingNamePicker } from "../../prompt/pc/save_name_picker.js";
import { listCategories, listPresets, savePreset, updatePreset, skipDisabledOnSave } from "./presets_api.js";
import { prepareEntriesForSave } from "./presets_enrich.js";
import { openConfirmPopup, openPopup } from "./presets_popup.js";
import {
  UNCATEGORISED,
  normalizeShelfPath,
  openShelfPicker,
  splitShelfName,
} from "./presets_shelf.js";

export function openSavePresetDialog({ entries, loaded = null, onSaved } = {}) {
  if (!entries?.length) {
    openConfirmPopup({
      title: "Save preset",
      message: "Add at least one LoRA first.",
      confirmLabel: "OK",
      showCancel: false,
    });
    return;
  }

  return openPopup({
    title: "Save LoRA preset",
    width: 400,
    render(body, { close }) {
      const title = document.createElement("input");
      title.className = "szullc-preset-input";
      title.type = "text";
      title.placeholder = "preset name or path/name";
      if (loaded?.title) title.value = loaded.title;

      const nameRow = document.createElement("div");
      nameRow.className = "szullc-preset-folder-row";
      const existing = document.createElement("button");
      existing.type = "button";
      existing.className = "szullc-preset-btn";
      existing.textContent = "Existing";
      existing.title = "Choose a LoRA preset to overwrite";
      nameRow.append(title, existing);

      const folderRow = document.createElement("div");
      folderRow.className = "szullc-preset-folder-row";

      const folder = document.createElement("input");
      folder.className = "szullc-preset-input";
      folder.type = "text";
      folder.placeholder = `${UNCATEGORISED} or path/sub`;
      folder.value = loaded?.category || "";

      const chooseBtn = document.createElement("button");
      chooseBtn.type = "button";
      chooseBtn.className = "szullc-preset-btn";
      chooseBtn.textContent = "Choose";

      let categories = [];
      folderRow.append(wrapShelfInput(folder, () => categories), chooseBtn);

      const desc = document.createElement("textarea");
      desc.className = "szullc-preset-textarea";
      desc.placeholder = "notes (optional)";
      desc.rows = 2;

      const skipDisabled = skipDisabledOnSave();
      const enabledCount = entries.filter((e) => e?.enabled !== false).length;
      const disabledCount = entries.length - enabledCount;

      const hint = document.createElement("div");
      hint.className = "szullc-preset-hint";

      function refreshHint() {
        const n = skipDisabled ? enabledCount : entries.length;
        let text = `${n} LoRA${n === 1 ? "" : "s"} will be saved`;
        if (skipDisabled && disabledCount) {
          text += ` · ${disabledCount} disabled skipped`;
        } else if (!skipDisabled && disabledCount) {
          text += ` · includes ${disabledCount} disabled`;
        }
        hint.textContent = text;
      }
      refreshHint();

      const errorEl = document.createElement("div");
      errorEl.className = "szullc-preset-error";

      const actions = document.createElement("div");
      actions.className = "szullc-preset-actions";

      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "szullc-preset-btn";
      cancel.textContent = "Cancel";
      cancel.addEventListener("click", (e) => {
        e.stopPropagation();
        close();
      });

      const confirm = document.createElement("button");
      confirm.type = "button";
      confirm.className = "szullc-preset-btn primary";
      confirm.textContent = "Save";

      let overwrite = false;
      let selectedId = null;
      let notesEdited = false;
      desc.addEventListener("input", () => { notesEdited = true; });
      let pickerBusy = false;

      function resetOverwrite() {
        selectedId = null;
        if (!overwrite) return;
        overwrite = false;
        confirm.textContent = "Save";
        confirm.classList.remove("danger");
        confirm.classList.add("primary");
        errorEl.textContent = "";
      }

      function armOverwrite(message) {
        overwrite = true;
        errorEl.textContent = message;
        confirm.textContent = "Overwrite";
        confirm.classList.add("danger");
        confirm.classList.remove("primary");
      }

      existing.addEventListener("click", (e) => {
        e.stopPropagation();
        const current = splitShelfName(folder.value, title.value);
        openExistingNamePicker({
          module: "LoRA",
          anchor: existing,
          title: "Existing LoRA presets",
          currentName: current.name,
          currentGroup: current.folder,
          load: async () => {
            const result = await listPresets();
            if (!result.ok) throw new Error(result.error || "Failed to load LoRA presets");
            return (result.presets || []).map(preset => ({
              id: preset.id,
              name: preset.title,
              group: preset.category || UNCATEGORISED,
              description: preset.description || "",
            }));
          },
          onPick(item) {
            selectedId = item.id;
            title.value = item.name;
            folder.value = item.group;
            if (!notesEdited) desc.value = item.description;
            armOverwrite(`Will overwrite ${item.group}/${item.name}`);
          },
        });
      });

      title.addEventListener("input", resetOverwrite);
      folder.addEventListener("input", resetOverwrite);

      chooseBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (pickerBusy) return;
        pickerBusy = true;
        try {
          if (!categories.length) {
            const res = await listCategories();
            categories = res.categories || [];
          }
          await openShelfPicker({
            categories,
            current: folder.value.trim(),
            allowEmpty: true,
            allowCreate: true,
            onPick: (path) => {
              folder.value = path || "";
              resetOverwrite();
            },
            onClose: () => {
              pickerBusy = false;
            },
          });
        } catch {
          pickerBusy = false;
        }
      });

      async function doSave() {
        const split = splitShelfName(folder.value, title.value);
        const name = (split.name || "").trim();
        const category = normalizeShelfPath(split.folder) || UNCATEGORISED;
        if (!name) {
          errorEl.textContent = "Name is required";
          title.focus();
          return;
        }
        const id = selectedId;
        const replace = overwrite;
        const description = desc.value.trim();
        const controls = [confirm, existing, chooseBtn, title, folder, desc];
        for (const control of controls) control.disabled = true;
        errorEl.textContent = overwrite ? "Overwriting…" : "Saving…";
        try {
          const prepared = await prepareEntriesForSave(entries, {
            skipDisabled,
          });
          if (!prepared.length) {
            errorEl.textContent = "Nothing to save — all LoRAs are disabled";
            return;
          }
          // PATCH only the chosen record. Never use its saved entries as input.
          const result = id != null
            ? await updatePreset({id, entries: prepared, description})
            : await savePreset({category, title: name, description, entries: prepared, overwrite: replace});
          if (result.conflicts && !replace) {
            armOverwrite(
              `Already exists in ${category}: ${name}. Click Overwrite to replace.`,
            );
            return;
          }
          if (!result.ok) {
            errorEl.textContent = result.error || "Save failed";
            return;
          }
          onSaved?.({
            ...result,
            title: result.title || name,
            category: result.category || category,
          });
          close();
        } catch (err) {
          errorEl.textContent = String(err?.message || err);
        } finally {
          for (const control of controls) control.disabled = false;
        }
      }

      confirm.addEventListener("click", (e) => {
        e.stopPropagation();
        doSave();
      });

      actions.append(cancel, confirm);
      body.append(nameRow, folderRow, desc, hint, errorEl, actions);

      listCategories()
        .then((res) => {
          categories = res.categories || [];
          if (document.activeElement === folder) folder.dispatchEvent(new Event("sz-hints"));
        })
        .catch(() => {});

      requestAnimationFrame(() => title.focus());
    },
  });
}
