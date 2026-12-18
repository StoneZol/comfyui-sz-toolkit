// Preserve commas in escaped text, weighted groups and prompt alternatives.
export function ranges(value) {
  const pairs = new Map([["(", ")"], ["[", "]"], ["{", "}"], ["<", ">"]]);
  const result = [], stack = [];
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if (c === "\\") { i++; continue; }
    if (pairs.has(c)) stack.push(pairs.get(c));
    else if (stack.at(-1) === c) stack.pop();
    else if (c === "," && !stack.length) {
      result.push([start, i]);
      start = i + 1;
    }
  }
  result.push([start, value.length]);
  return result;
}

function parse(value, enabled = true) {
  return ranges(value).map(([a,b]) => ({ text: value.slice(a,b).trim(), enabled }))
    .filter(t => t.text);
}

export function restoreTags(value, muted = []) {
  const tags = parse(value);
  if (Array.isArray(muted)) for (const t of muted) {
    if (Number.isInteger(t?.index) && t.index >= 0 && typeof t.text === "string" && t.text.trim())
      tags.splice(t.index, 0, { text: t.text, enabled: false });
  }
  return tags;
}

export function snapshot(tags) {
  const muted = [], active = [];
  tags.forEach(({text, enabled}, index) => {
    if (enabled) active.push(text);
    else muted.push({index, text});
  });
  return {value: active.join(", "), muted};
}

export function splitWeight(text) {
  const match = /^\(([\s\S]+):([+-]?(?:\d+\.?\d*|\.\d+))\)$/.exec(text);
  // Only unwrap a single outer weight, never two adjacent weighted spans.
  let depth = 0, explicit = Boolean(match);
  for (let i = 0; explicit && i < text.length - 1; i++) {
    if (text[i] === "\\") { i++; continue; }
    if (text[i] === "(") depth++;
    if (text[i] === ")") {
      depth--;
      if (!depth) explicit = false;
    }
  }
  explicit = explicit && depth === 1;
  return explicit ? {base: match[1], weight: Number(match[2])} : {base: text, weight: 1};
}

export function adjustWeight(text, delta) {
  const {base, weight: current} = splitWeight(text);
  const weight = Math.round((current + delta) * 1e6) / 1e6;
  if (!Number.isFinite(weight)) return text;
  return weight === 1 && ranges(base).length === 1 ? base : "(" + base + ":" + weight + ")";
}

// Capture before canvas shortcuts. Resolve hover at key time so a removed
// or hidden card cannot keep receiving keystrokes after a workflow switch.
const weightHandlers = new WeakMap();
const steps = new Map([
  ["ArrowUp", 0.1], ["ArrowRight", 0.1],
  ["ArrowDown", -0.1], ["ArrowLeft", -0.1],
]);
let listening = false;

function onWeight(chip, change) {
  weightHandlers.set(chip, change);
  if (!listening) {
    window.addEventListener("keydown", handleWeightKey, true);
    listening = true;
  }
}

function handleWeightKey(e) {
  const delta = steps.get(e.key);
  if (!delta || drag || e.defaultPrevented || e.isComposing ||
      e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const chip = document.querySelector(".sz-tag-panel .sz-tag:hover");
  const change = weightHandlers.get(chip);
  if (!change) return;
  const target = e.target;
  // Enter leaves the empty tag input focused. Allow hover shortcuts there.
  const emptyTagInput = target?.classList?.contains("sz-tag-input") && !target.value;
  if (!emptyTagInput && (target?.isContentEditable ||
      target?.closest?.("textarea, input, select, [role=textbox]"))) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  change(delta);
}

let drag = null;
const dragType = "application/x-sz-tag";

export function attachTagEditor({area, label, wrap, group, key, autocomplete, notify}) {
  const modeKey = key + "TagMode", muteKey = key + "Muted";
  const panel = document.createElement("div");
  panel.className = "sz-tag-panel";
  const input = document.createElement("textarea");
  input.rows = 1;
  input.className = "sz-tag-input";
  input.placeholder = "Add tag…";
  input.setAttribute("aria-label", key + " tag");
  autocomplete(input, key);
  const mode = document.createElement("button");
  mode.type = "button";
  mode.className = "sz-tag-mode";
  label.append(mode);
  wrap.append(panel);
  const tip = "Hover and press ↑ or → for +0.1, ↓ or ← for −0.1";
  let tags, editing = -1;

  function draft() {
    const next = tags.slice();
    next.splice(editing < 0 ? next.length : editing, editing < 0 ? 0 : 1,
      ...parse(input.value, tags[editing]?.enabled ?? true));
    return next;
  }

  function publish(next = tags) {
    const {value, muted} = snapshot(next);
    if (muted.length) group[muteKey] = muted;
    else delete group[muteKey];
    area.value = value;
    notify();
  }

  function commit(cancel = false) {
    if (editing < 0 && !input.value) return;
    if (!cancel) tags = draft();
    editing = -1;
    input.value = "";
    publish();
    render();
  }

  function edit(index) {
    editing = index;
    input.value = tags[index].text;
    render();
    input.focus();
    input.select();
  }

  function button(text, title, action) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = text;
    btn.title = title;
    btn.setAttribute("aria-label", title);
    btn.addEventListener("click", e => {
      e.stopPropagation();
      action();
    });
    return btn;
  }

  const chips = new WeakMap();
  function badge(tag) {
    const chip = document.createElement("span");
    chip.className = "sz-tag";
    chips.set(tag, chip);
    chip.draggable = true;
    const toggle = button("", "", () => {
      tag.enabled = !tag.enabled;
      paint();
      publish();
    });
    const text = button("", "", () => edit(tags.indexOf(tag)));
    text.className = "sz-tag-text";
    const remove = button("×", "Delete tag", () => {
      tags.splice(tags.indexOf(tag), 1);
      publish();
      render();
    });
    function paint() {
      chip.classList.toggle("off", !tag.enabled);
      chip.classList.toggle("weighted", /:[+-]?[\d.]+\)$/.test(tag.text));
      toggle.textContent = tag.enabled ? "●" : "○";
      toggle.title = tag.enabled ? "Disable tag" : "Enable tag";
      toggle.setAttribute("aria-label", toggle.title);
      text.textContent = tag.text;
      text.title = tag.text + "\n" + tip;
      text.setAttribute("aria-label", tag.text);
    }
    paint();
    chip.append(toggle, text, remove);
    onWeight(chip, delta => {
      tag.text = adjustWeight(tag.text, delta);
      paint();
      publish(draft());
    });
    chip.addEventListener("dragstart", e => {
      e.stopPropagation();
      e.dataTransfer.effectAllowed = "copyMove";
      e.dataTransfer.setData(dragType, chip.dataset.index);
      drag = {tag, tags, render, publish, panel};
    });
    chip.addEventListener("dragend", () => { drag = null; });
    return chip;
  }

  function render() {
    const scroll = panel.scrollTop;
    const children = tags.map((tag, i) => {
      if (i === editing) return input;
      const chip = chips.get(tag) || badge(tag);
      chip.removeAttribute("data-drop");
      chip.dataset.index = i;
      return chip;
    });
    if (editing < 0) children.push(input);
    // Retain button targets when blur commits a draft during pointerdown.
    const keep = new Set(children);
    for (const child of [...panel.children]) if (!keep.has(child)) child.remove();
    children.forEach((child, i) => {
      if (panel.children[i] !== child) panel.insertBefore(child, panel.children[i] || null);
    });
    panel.scrollTop = scroll;
  }

  panel.addEventListener("dragover", e => {
    if (!drag || !e.dataTransfer.types.includes(dragType)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = e.ctrlKey ? "copy" : "move";
    const chip = e.target.closest(".sz-tag");
    const rect = chip?.getBoundingClientRect();
    const after = rect && e.clientX > rect.left + rect.width / 2;
    panel.querySelector("[data-drop]")?.removeAttribute("data-drop");
    if (chip) chip.dataset.drop = after ? "after" : "before";
  });
  panel.addEventListener("dragleave", e => {
    if (!panel.contains(e.relatedTarget)) panel.querySelector("[data-drop]")?.removeAttribute("data-drop");
  });
  panel.addEventListener("drop", e => {
    if (!drag || !e.dataTransfer.types.includes(dragType)) return;
    e.stopPropagation();
    e.preventDefault();
    const source = drag;
    drag = null;
    const chip = e.target.closest(".sz-tag");
    let at = chip ? Number(chip.dataset.index) + Number(chip.dataset.drop === "after") : tags.length;
    const from = source.tags.indexOf(source.tag);
    if (from < 0 || !source.panel.isConnected) return;
    if (!e.ctrlKey) {
      source.tags.splice(from, 1);
      if (source.tags === tags && from < at) at--;
    }
    tags.splice(at, 0, {...source.tag});
    if (source.tags !== tags && !e.ctrlKey) {
      source.publish();
      source.render();
    }
    publish();
    render();
  });

  input.addEventListener("input", e => {
    if (e.isComposing) return;
    if (ranges(input.value).length > 1 || e.inputType === "insertFromPaste") {
      commit();
      input.focus();
    } else publish(draft());
  });
  input.addEventListener("keydown", e => {
    if (e.isComposing) return;
    if (e.key === "Escape" || e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      commit(e.key === "Escape");
      input.focus();
    } else if (e.key === "Backspace" && !input.value && tags.length) {
      e.preventDefault();
      e.stopPropagation();
      // Commit the erased tag before selecting its left neighbour.
      const previous = (editing < 0 ? tags.length : editing) - 1;
      if (editing >= 0) commit();
      if (previous >= 0) edit(previous);
      else input.focus();
    }
  });
  input.addEventListener("blur", () => commit());
  panel.addEventListener("click", e => { if (e.target === panel) input.focus(); });
  area.addEventListener("input", () => notify());


  function refresh() {
    editing = -1;
    input.value = "";
    const enabled = group[modeKey] === true;
    area.hidden = enabled;
    panel.hidden = !enabled;
    const count = group[muteKey]?.length || 0;
    mode.textContent = (enabled ? "Text" : "Tags") + (!enabled && count ? " · " + count + " off" : "");
    mode.title = enabled ? "Show active prompt text" : "Edit individual tags";
    if (enabled) {
      tags = restoreTags(area.value, group[muteKey]);
      render();
    } else panel.replaceChildren();
  }
  mode.addEventListener("click", () => {
    group[modeKey] = !group[modeKey];
    refresh();
    notify();
  });
  refresh();
  return function replace(value, keepMuted = false) {
    if (!keepMuted) delete group[muteKey];
    area.value = value ?? "";
    refresh();
  };
}
