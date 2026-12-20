import { attachFieldFold } from "./field_fold.js";
import { attachTagEditor } from "../../components/tag_editor.js";
import { bindPromptAutocomplete } from "./autocomplete.js";

const TEXTAREA_MIN_HEIGHT = 72;
const TEXTAREA_MAX_HEIGHT = 800;

function heightKeyFor(fieldKey) {
  return fieldKey === "positive" ? "heightPositive" : "heightNegative";
}

function clampTextareaHeight(raw) {
  const h = Math.round(Number(raw));
  if (!Number.isFinite(h)) return 0;
  if (h < TEXTAREA_MIN_HEIGHT || h > TEXTAREA_MAX_HEIGHT) return 0;
  return h;
}

export function previewWithNotes(host, notes) {
  const section = document.createElement("div");
  section.className = "szpc-preview-notes";
  notes.setAttribute("aria-label", "Notes");
  section.append(host, notes);
  return section;
}

export function makeField(group, key, labelText, { onChange, onPrompt, foldable = false } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "szpc-field";

  const label = document.createElement("div");
  label.className = `szpc-field-label szpc-field-label-${key}`;
  label.textContent = labelText;

  const area = document.createElement("textarea");
  area.className = "szpc-textarea";
  area.placeholder = labelText;
  area.setAttribute("aria-label", labelText);
  area.value = group[key] || "";
  area.addEventListener("pointerdown", (e) => e.stopPropagation());
  function notify() {
    group[key] = area.value;
    onPrompt?.(key, area.value);
    onChange?.();
  }
  bindPromptAutocomplete(area, key);

  const heightKey = heightKeyFor(key);
  const saved = clampTextareaHeight(group[heightKey]);
  if (saved) area.style.height = `${saved}px`;

  // Persist only after a user resize (pointerup). ResizeObserver was rewriting
  // heights on Comfy restart / fillDom reflow and wiping saved sizes.
  function commitHeight() {
    // Auto-sized fields must not overwrite saved manual canvas heights.
    if (area.closest("[data-testid='node-widget'], .lg-node-widget, .szpc-save-pair, .szpc-auto-size") &&
        CSS.supports("field-sizing", "content")) return;
    const h = clampTextareaHeight(area.getBoundingClientRect().height);
    if (!h || group[heightKey] === h) return;
    group[heightKey] = h;
    onChange?.();
  }
  area.addEventListener("pointerup", commitHeight);
  area.addEventListener("mouseup", commitHeight);

  wrap.append(label, area);
  const syncFold = foldable && attachFieldFold({ wrap, label, area, group, key, onChange });
  const replace = attachTagEditor({
    area, label, wrap, group, key, notify, autocomplete: bindPromptAutocomplete,
  });
  return { wrap, area, replace(value, keepMuted) {
    replace(value, keepMuted);
    if (syncFold) syncFold();
  }};
}

// Edits stay local to the dialog until the preset has been saved successfully.
export function pairDraft(group) {
  const draft = {};
  const fields = ["positive", "negative"].map(key => {
    draft[key] = group[key] || "";
    draft[key + "TagMode"] = !!group[key + "TagMode"];
    draft[key + "Muted"] = group[key + "Muted"]?.map(item => ({...item}));
    return makeField(draft, key, key);
  });
  return { fields, snapshot() {
    const result = {};
    for (const [i,key] of ["positive", "negative"].entries()) {
      result[key] = fields[i].area.value;
      result[key + "TagMode"] = draft[key + "TagMode"];
      result[key + "Muted"] = draft[key + "Muted"];
    }
    return result;
  }};
}
