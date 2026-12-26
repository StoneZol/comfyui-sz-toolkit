import { makeStrengthStepper } from "../../components/lora_strength.js";
import { app } from "../../../../scripts/app.js";
import { isLoraMissing } from "./lora_tree.js";
import { openLoraBrowser } from "./lora_browser.js";
import { IMAGE_ICON_SVG, TRASH_ICON_SVG } from "./icons.js";
import { displayFieldsFromEntry, seedEntryDisplay } from "./civitai_toolkit_info.js";
import { bindPreviewHover } from "./preview_tip.js";
// ---------------------------------------------------------------------------
// Node widget
// ---------------------------------------------------------------------------

// Keep the native move cursor across row gaps. Only rows handle actual drops.
export function bindRowDragCursor(list, isDragging) {
  function showMove(event) {
    if (!isDragging()) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
  }
  list.addEventListener("dragenter", showMove);
  list.addEventListener("dragover", showMove);
}

export function makeRow(entry, { onChange, onRemove, onReplace, onInfoToolkit, showClipStrength, onDragStart, onDragOver, onDrop, onDragEnd, onPriorityChange, currentPriority, readOnly=false }) {
  const row = document.createElement("div");
  row.className = rowClassName(entry);
  if (entry.szLink) {
    const {owners, manual} = entry.szLink;
    row.title = [manual ? "Manual LoRA · used by" : "Linked to", ...owners].join("\n");
  }
  // Row itself isn't draggable - only the dedicated drag handle icon
  // triggers a drag, so clicking the toggle/priority/strength/trash
  // controls never gets mistaken for a drag gesture. The row still needs
  // to be a drop target though, so drag events are wired on `row` for
  // dragover/drop, and on `dragHandle` for dragstart specifically.
  row.ondragover = (e) => {
    e.preventDefault();
    onDragOver?.(e, row);
  };
  row.ondrop = (e) => {
    e.preventDefault();
    onDrop?.(e, row);
  };

  const dragHandle = document.createElement("div");
  dragHandle.className = "szfll-drag-handle";
  dragHandle.innerHTML = `<svg viewBox="0 0 10 16" xmlns="http://www.w3.org/2000/svg">
    <circle cx="2" cy="2" r="1.4"/><circle cx="8" cy="2" r="1.4"/>
    <circle cx="2" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/>
    <circle cx="2" cy="14" r="1.4"/><circle cx="8" cy="14" r="1.4"/>
  </svg>`;
  dragHandle.draggable = true;
  dragHandle.ondragstart = (e) => {
    e.dataTransfer.effectAllowed = "move";
    // Firefox requires setData to be called for drag to actually start
    e.dataTransfer.setData("text/plain", "");
    onDragStart?.(e, row);
  };
  dragHandle.ondragend = (e) => {
    onDragEnd?.(e, row);
  };

  const priority = document.createElement("input");
  priority.type = "number";
  priority.className = "szfll-priority";
  priority.step = "1";
  priority.min = "1";
  priority.readOnly = true;
  priority.value = String(currentPriority ?? 1);

  function applyPriority(raw) {
    const parsed = parseInt(raw, 10);
    if (!isNaN(parsed)) {
      onPriorityChange?.(parsed);
    }
  }

  function openPriorityDialog(event) {
    openValueDialog({
      event,
      label: "Priority",
      currentValue: () => currentPriority ?? 1,
      formatValue: (v) => String(v),
      applyValue: applyPriority,
    });
  }

  priority.onclick = (e) => {
    e.stopPropagation();
    e.preventDefault();
    priority.blur();
    openPriorityDialog(e);
  };
  priority.onfocus = (e) => {
    priority.blur();
    openPriorityDialog(e);
  };
  priority.onchange = () => {
    applyPriority(priority.value);
  };

  const toggle = document.createElement("div");
  toggle.className = "szfll-toggle-switch" + (entry.enabled ? " on" : "");
  const knob = document.createElement("div");
  knob.className = "szfll-toggle-knob";
  toggle.appendChild(knob);
  toggle.onclick = () => {
    entry.enabled = !entry.enabled;
    toggle.className = "szfll-toggle-switch" + (entry.enabled ? " on" : "");
    row.className = rowClassName(entry);
    onChange();
  };

  const previewBtn = document.createElement("div");
  previewBtn.className = "szfll-preview-btn";
  previewBtn.innerHTML = IMAGE_ICON_SVG;

  let coverUrl = null;
  bindPreviewHover(previewBtn, () => coverUrl);

  const name = document.createElement("div");
  name.className = "szfll-name";
  const shortName = entry.lora.split(/[/\\]/).pop();
  const missing = isLoraMissing(entry.lora);

  const nameTitle = document.createElement("div");
  nameTitle.className = "szfll-name-title";
  nameTitle.textContent = missing ? "⚠ " + shortName : shortName;

  const nameFile = document.createElement("div");
  nameFile.className = "szfll-name-file";
  nameFile.style.display = "none";

  name.appendChild(nameTitle);
  name.appendChild(nameFile);

  if (missing) {
    name.classList.add("szfll-name-missing");
    name.title = `File not found on disk:\n${entry.lora}\n\nClick to choose a replacement.`;
  }

  if (onReplace) {
    const isSwapArea = target => target === row || name.contains(target);
    let startedInControl = false;
    row.onpointerdown = e => { startedInControl = !isSwapArea(e.target); };
    function swap(e) {
      e.stopPropagation();
      const rect = row.getBoundingClientRect();
      openLoraBrowser(rect.left, rect.bottom + 4, path => onReplace(path));
    }
    row.onclick = e => {
      if (e.defaultPrevented || !isSwapArea(e.target)) return;
      if (e.detail && startedInControl) return;
      swap(e);
    };
    name.tabIndex = 0;
    name.setAttribute("role", "button");
    name.setAttribute("aria-label", "Replace LoRA: " + shortName);
    name.onkeydown = e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      if (!e.repeat) swap(e);
    };
  }
  // Paint display fields onto the row. NOTE: do NOT gate on name.isConnected —
  // makeRow runs before the row is appended to the document, so isConnected is
  // always false here. Setting textContent on a detached node is fine.
  function applyDisplay(fields) {
    if (!fields) return;
    const civitaiName = (fields.civitaiName || "").trim();
    if (civitaiName && civitaiName.toLowerCase() !== shortName.toLowerCase()) {
      nameTitle.textContent = missing ? "⚠ " + civitaiName : civitaiName;
      nameFile.textContent = shortName;
      nameFile.style.display = "";
    } else if (!missing) {
      nameTitle.textContent = shortName;
      nameFile.style.display = "none";
      nameFile.textContent = "";
    }
    if (fields.coverPath) {
      coverUrl = fields.coverPath;
      previewBtn.classList.add("has-preview");
    } else {
      coverUrl = null;
      previewBtn.classList.remove("has-preview");
    }
    if (!missing) {
      const bm = (fields.baseModel || "").trim();
      if (bm || row.title) name.title = [bm, row.title].filter(Boolean).join("\n");
      else name.removeAttribute("title");
    }
  }

  // 1) Instant paint from whatever was last saved in loras_data.
  applyDisplay(displayFieldsFromEntry(entry));

  // 2) If Toolkit index is already warm, fold fresh values into the entry
  //    (persisted by onChange). Cold index is handled once at node level via
  //    onCivitaiMetaReady → syncEntriesDisplayFromCache.
  if (!missing && seedEntryDisplay(entry)) {
    applyDisplay(displayFieldsFromEntry(entry));
    onChange?.();
  }

  function focusAndSelectDialogInput() {
    // The dialog mounts asynchronously (it's a Vue component), so grab
    // its input on the next couple of frames rather than assuming it
    // exists the instant prompt() returns. Match broadly since we don't
    // have a stable class name to rely on.
    let attempts = 0;
    const tryFocus = () => {
      attempts++;
      const inputs = document.querySelectorAll("input");
      for (const el of inputs) {
        const rect = el.getBoundingClientRect();
        if (el.readOnly || rect.width === 0 || rect.height === 0 || !document.body.contains(el)) {
          continue;
        }
        el.focus();
        requestAnimationFrame(() => {
          try {
            el.select();
          } catch (e) {
            /* select() can throw on some input types - ignore */
          }
          try {
            el.setSelectionRange(0, el.value.length);
          } catch (e) {
            /* setSelectionRange unsupported on this input type - ignore */
          }
        });
        return;
      }
      if (attempts < 8) {
        requestAnimationFrame(tryFocus);
      }
    };
    requestAnimationFrame(tryFocus);
  }

  // Keep the native dialog for row priority.
  function openValueDialog({ event, label, currentValue, formatValue, applyValue }) {
    const canvas = app?.canvas;
    if (canvas?.prompt) {
      canvas.prompt(
        label,
        formatValue(currentValue()),
        (value) => {
          if (value === null || value === undefined || value === "") return;
          applyValue(value);
        },
        event
      );
      return;
    }

    const dialogApi = app?.extensionManager?.dialog;
    if (dialogApi?.prompt) {
      dialogApi
        .prompt({
          title: "Value",
          message: label,
          defaultValue: formatValue(currentValue()),
        })
        .then((value) => {
          if (value === null || value === undefined) return;
          applyValue(value);
        });
      focusAndSelectDialogInput();
      return;
    }

    const raw = window.prompt(label, formatValue(currentValue()));
    if (raw !== null) applyValue(raw);
  }

  // Ensure both fields exist on the entry even if only one is shown -
  // strengthClip is still stored (e.g. so it's ready if clip gets
  // connected later) even when not currently editable in the UI.
  if (entry.strengthModel === undefined) entry.strengthModel = 1.0;
  if (entry.strengthClip === undefined) entry.strengthClip = entry.strengthModel;

  const strengthOptions = {step:0.05, wheel:true};
  const modelStrength = makeStrengthStepper(
    () => entry.strengthModel ?? 1.0,
    (v) => {
      entry.strengthModel = v;
      onChange();
    },
    showClipStrength ? "Model Strength" : "Strength", strengthOptions
  );

  let clipStrength = null;
  if (showClipStrength) {
    clipStrength = makeStrengthStepper(
      () => entry.strengthClip ?? 1.0,
      (v) => {
        entry.strengthClip = v;
        onChange();
      },
      "Clip Strength", strengthOptions
    );
  }

  const infoToolkit = document.createElement("div");
  infoToolkit.className = "szfll-info";
  infoToolkit.textContent = "?";
  infoToolkit.title = "SZ Model Manager · details and triggers";
  infoToolkit.onclick = (e) => {
    e.stopPropagation();
    onInfoToolkit?.(entry.lora);
  };

  const remove = document.createElement("div");
  remove.className = "szfll-remove";
  remove.innerHTML = TRASH_ICON_SVG;
  remove.onclick = () => onRemove();

  row.appendChild(dragHandle);
  row.appendChild(priority);
  row.appendChild(toggle);
  row.appendChild(previewBtn);
  row.appendChild(name);
  row.appendChild(modelStrength);
  if (clipStrength) row.appendChild(clipStrength);
  row.appendChild(infoToolkit);

  if(readOnly){
    for(const control of [dragHandle,priority,toggle,name,modelStrength,clipStrength])if(control)control.inert=true;
    dragHandle.draggable=false;
    row.title ||= "Inherited LoRA · Customize to edit";
  }else row.appendChild(remove);

  return row;
}

export function rowClassName(entry) {
  let cls = "szfll-row";
  if (!entry.enabled) cls += " disabled";
  if (entry.enabled) cls += " enabled-highlight";
  if (entry.szLink) cls += " linked-prompt";
  if (isLoraMissing(entry.lora)) cls += " missing";
  return cls;
}

