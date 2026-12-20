import { CHEVRON_ICON_SVG } from "./icons.js";

// Only live cards fold. Keep the editor mounted so its mode, draft and size survive.
export function attachFieldFold({ wrap, label, area, group, key, onChange }) {
  const prop = key + "Collapsed";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "szpc-field-toggle";
  toggle.innerHTML = CHEVRON_ICON_SVG;
  const name = document.createElement("span");
  name.textContent = label.textContent;
  const preview = document.createElement("span");
  preview.className = "szpc-field-summary";
  toggle.append(name, preview);
  label.replaceChildren(toggle);

  function sync() {
    const text = area.value.trim();
    const muted = group[key + "Muted"]?.length || 0;
    const folded = group[prop] ?? (key === "negative" && !text && !muted);
    wrap.classList.toggle("szpc-folded", folded);
    toggle.setAttribute("aria-expanded", String(!folded));
    toggle.title = (folded ? "Expand " : "Collapse ") + key;
    preview.textContent = folded ? text.slice(0, 100) || (muted ? muted + " off" : "") : "";
    return folded;
  }
  toggle.addEventListener("pointerdown", e => e.stopPropagation());
  toggle.addEventListener("click", e => {
    e.stopPropagation();
    group[prop] = !wrap.classList.contains("szpc-folded");
    sync();
    onChange?.();
  });
  sync();
  return sync;
}
