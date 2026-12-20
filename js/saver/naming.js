import { api } from "../../../scripts/api.js";

const CSS = `
  .szais-naming-backdrop {
    position: fixed; inset: 0; z-index: 12000; display: flex;
    align-items: center; justify-content: center; padding: 16px;
    box-sizing: border-box; background: rgba(0,0,0,.72); backdrop-filter: blur(3px);
  }
  .szais-naming-modal {
    width: min(560px, calc(100vw - 32px)); max-height: min(88vh, 760px);
    display: flex; flex-direction: column; box-sizing: border-box; padding: 12px;
    border: 1px solid var(--border-color, #444); border-radius: 10px;
    background: var(--comfy-menu-bg, #1e1e1e); color: var(--input-text, #ddd);
    box-shadow: 0 16px 40px rgba(0,0,0,.5);
    font-family: inherit; font-size: 12px; line-height: 1.4;
  }
  .szais-naming-header, .szais-naming-toolbar { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
  .szais-naming-header { margin-bottom: 10px; }
  .szais-naming-header h2 { flex: 1; margin: 0; font-size: 14px; font-weight: 600; }
  .szais-naming-toolbar { margin-bottom: 8px; }
  .szais-naming-modal input {
    min-width: 0; box-sizing: border-box; padding: 7px 9px;
    border: 1px solid #444; border-radius: 6px;
    background: #2a2a2e; color: #ddd; font: inherit;
  }
  .szais-naming-modal input:focus { outline: none; border-color: #a78bfa; }
  .szais-naming-toolbar input { flex: 1; }
  .szais-naming-modal button { color: inherit; font: inherit; cursor: pointer; }
  .szais-naming-modal button:disabled { opacity: .4; cursor: default; }
  .szais-naming-button {
    height: 28px; padding: 0 10px; border: 1px solid var(--border-color, #444);
    border-radius: 6px; background: #2a2a2e;
  }
  .szais-naming-button:hover:not(:disabled) { filter: brightness(1.15); }
  .szais-naming-button.primary { background: #2f2b3d; border-color: #6d5aa8; color: #e8e4f5; }
  .szais-naming-button.danger { background: #3a2323; border-color: #c0392b; color: #ff8a80; }
  .szais-naming-button.small { height: 24px; padding: 0 8px; font-size: 11px; }
  .szais-naming-icon {
    flex: 0 0 26px; width: 26px; height: 26px; padding: 0;
    display: inline-flex; align-items: center; justify-content: center;
    border: 1px solid transparent; border-radius: 6px;
    background: transparent; color: #aaa !important;
  }
  .szais-naming-icon:hover:not(:disabled) { background: #333; color: #fff !important; }
  .szais-naming-icon.danger:hover:not(:disabled) { color: #ff8a80 !important; }
  .szais-naming-icon svg { width: 14px; height: 14px; stroke: currentColor; fill: none; }
  .szais-naming-list {
    min-height: 120px; max-height: min(52vh, 480px); overflow: auto;
    display: flex; flex-direction: column; gap: 6px; padding-right: 2px;
  }
  .szais-naming-row {
    display: flex; align-items: center; gap: 6px; padding: 5px 8px;
    border: 1px solid #3a3a40; border-radius: 7px; background: #2a2a2e;
  }
  .szais-naming-choice { flex: 1; min-width: 0; padding: 0; border: 0; background: transparent; text-align: left; }
  .szais-naming-choice:hover .szais-naming-name { color: #c4b5fd; }
  .szais-naming-name, .szais-naming-path {
    display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
  }
  .szais-naming-name { font-weight: 600; }
  .szais-naming-path { margin-top: 2px; color: #999; font-size: 10px; }
  .szais-naming-edit { display: flex; flex-direction: column; gap: 6px; width: 100%; }
  .szais-naming-edit input { width: 100%; }
  .szais-naming-edit-actions { display: flex; align-items: center; gap: 6px; }
  .szais-naming-edit-actions .danger { margin-right: auto; }
  .szais-naming-edit-actions .primary:first-child { margin-left: auto; }
  .szais-naming-message { padding: 12px 4px; color: #999; text-align: center; }
  .szais-naming-status { margin: 6px 0 0; color: #ff8a80; font-size: 11px; }
  .szais-naming-status:empty { display: none; }
`;

const EDIT_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4L16.5 3.5Z"/></svg>`;
const TRASH_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/></svg>`;
const CLOSE_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-width="2" stroke-linecap="round" d="M5 5l14 14M19 5 5 19"/></svg>`;

async function request(path, options) {
  const response = await api.fetchApi(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

export async function openNamingManager(node, embedded = null) {
  if (!document.getElementById("szais-naming-styles")) {
    const style = document.createElement("style");
    style.id = "szais-naming-styles";
    style.textContent = CSS;
    document.head.append(style);
  }
  const overlay = document.createElement("div");
  overlay.className = "szais-naming-backdrop";
  overlay.innerHTML = `
    <div class="szais-naming-modal" role="dialog" aria-modal="true" aria-label="Filename patterns">
      <header class="szais-naming-header">
        <h2>Filename patterns</h2>
        <button type="button" class="szais-naming-icon" data-action="close" aria-label="Close">${CLOSE_ICON}</button>
      </header>
      <div class="szais-naming-toolbar">
        <input type="search" placeholder="Search patterns" aria-label="Search patterns" />
        <button type="button" class="szais-naming-button primary" data-action="new">+ New</button>
      </div>
      <div class="szais-naming-list"></div>
      <p class="szais-naming-status" role="status"></p>
    </div>`;
  if (embedded) {
    overlay.className = "szais-naming-embedded";
    overlay.querySelector(".szais-naming-header").remove();
    const modal = overlay.firstElementChild;
    Object.assign(modal.style, {width:"100%", border:"none", padding:"0", boxShadow:"none"});
    embedded.host.append(overlay);
  } else document.body.append(overlay);

  const search = overlay.querySelector('input[type="search"]');
  const list = overlay.querySelector(".szais-naming-list");
  const status = overlay.querySelector(".szais-naming-status");
  const newButton = overlay.querySelector('[data-action="new"]');
  const filenameWidget = node?.widgets?.find((widget) => widget.name === "filename_pattern");
  let patterns = [];
  let editingId = null;
  let draft = { name: "", pattern: "" };
  let busy = false;

  function close() {
    if (embedded) return embedded.close();
    document.removeEventListener("keydown", onKeyDown);
    overlay.remove();
  }
  function onKeyDown(event) {
    if (event.key !== "Escape") return;
    if (editingId !== null) {
      editingId = null;
      render();
    } else close();
  }
  if (!embedded) document.addEventListener("keydown", onKeyDown);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });
  overlay.querySelector('[data-action="close"]')?.addEventListener("click", close);

  function edit(item) {
    if (busy) return;
    editingId = item?.id ?? "new";
    draft = { name: item?.name || "", pattern: item?.pattern ?? (embedded?.value ?? filenameWidget?.value ?? "") };
    status.textContent = "";
    render();
    list.querySelector('[data-field="name"]')?.focus();
  }

  async function mutate(operation) {
    if (busy) return;
    busy = true;
    render();
    try {
      await operation();
      patterns = (await request("/sz_toolkit/saver/patterns")).patterns;
      editingId = null;
      status.textContent = "";
    } catch (error) {
      status.textContent = error.message;
      window.alert(error.message);
    } finally {
      busy = false;
      render();
    }
  }

  function remove(item) {
    if (busy || !window.confirm(`Delete "${item.name}"?`)) return;
    void mutate(() => request(`/sz_toolkit/saver/patterns/${item.id}`, { method: "DELETE" }));
  }

  function makeButton(label, className, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = label;
    button.disabled = busy;
    button.addEventListener("click", action);
    return button;
  }

  function makeEditRow(item) {
    const row = document.createElement("div");
    row.className = "szais-naming-row";
    const form = document.createElement("form");
    form.className = "szais-naming-edit";
    const name = document.createElement("input");
    name.type = "text";
    name.maxLength = 120;
    name.placeholder = "Name";
    name.setAttribute("aria-label", "Name");
    name.dataset.field = "name";
    name.value = draft.name;
    name.disabled = busy;
    name.addEventListener("input", () => { draft.name = name.value; });
    const pattern = document.createElement("input");
    pattern.type = "text";
    pattern.maxLength = 1024;
    pattern.placeholder = "Filename pattern / path";
    pattern.setAttribute("aria-label", "Filename pattern / path");
    pattern.value = draft.pattern;
    pattern.disabled = busy;
    pattern.addEventListener("input", () => { draft.pattern = pattern.value; });
    const actions = document.createElement("div");
    actions.className = "szais-naming-edit-actions";
    if (item) actions.append(makeButton("Delete", "szais-naming-button small danger", () => remove(item)));
    actions.append(
      makeButton("Cancel", "szais-naming-button small", () => {
        editingId = null;
        status.textContent = "";
        render();
      }),
      makeButton("Save", "szais-naming-button small primary", () => form.requestSubmit()),
    );
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (busy) return;
      const payload = { name: draft.name.trim(), pattern: draft.pattern.trim() };
      if (!payload.name || !payload.pattern) {
        window.alert("Enter a name and a filename pattern");
        return;
      }
      void mutate(() => request(item ? `/sz_toolkit/saver/patterns/${item.id}` : "/sz_toolkit/saver/patterns", {
        method: item ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }));
    });
    form.append(name, pattern, actions);
    row.append(form);
    return row;
  }

  function render() {
    list.replaceChildren();
    newButton.disabled = busy;
    const term = search.value.trim().toLocaleLowerCase();
    if (editingId === "new") list.append(makeEditRow(null));
    let matches = 0;
    for (const item of patterns) {
      if (!`${item.name} ${item.pattern}`.toLocaleLowerCase().includes(term) && item.id !== editingId) continue;
      matches++;
      if (item.id === editingId) {
        list.append(makeEditRow(item));
        continue;
      }
      const row = document.createElement("div");
      row.className = "szais-naming-row";
      const choice = document.createElement("button");
      choice.type = "button";
      choice.className = "szais-naming-choice";
      choice.title = `Use ${item.name}: ${item.pattern}`;
      choice.disabled = busy || (!embedded && !filenameWidget);
      const name = document.createElement("span");
      name.className = "szais-naming-name";
      name.textContent = item.name;
      const path = document.createElement("span");
      path.className = "szais-naming-path";
      path.textContent = item.pattern;
      choice.append(name, path);
      choice.addEventListener("click", () => {
        if (embedded) {
          embedded.apply(item.pattern);
          close();
          return;
        }
        filenameWidget.value = item.pattern;
        filenameWidget.callback?.(filenameWidget.value);
        node.setDirtyCanvas?.(true, true);
        close();
      });
      const pencil = document.createElement("button");
      pencil.type = "button";
      pencil.className = "szais-naming-icon";
      pencil.setAttribute("aria-label", `Edit ${item.name}`);
      pencil.title = "Edit";
      pencil.innerHTML = EDIT_ICON;
      pencil.disabled = busy;
      pencil.addEventListener("click", () => edit(item));
      const trash = document.createElement("button");
      trash.type = "button";
      trash.className = "szais-naming-icon danger";
      trash.setAttribute("aria-label", `Delete ${item.name}`);
      trash.title = "Delete";
      trash.innerHTML = TRASH_ICON;
      trash.disabled = busy;
      trash.addEventListener("click", () => remove(item));
      row.append(choice, pencil, trash);
      list.append(row);
    }
    if (!matches && editingId !== "new") {
      const empty = document.createElement("div");
      empty.className = "szais-naming-message";
      empty.textContent = term ? "No matching patterns" : "No saved patterns";
      list.append(empty);
    }
  }

  search.addEventListener("input", render);
  newButton.addEventListener("click", () => edit(null));
  try {
    patterns = (await request("/sz_toolkit/saver/patterns")).patterns;
    if (overlay.isConnected) render();
  } catch (error) {
    status.textContent = error.message;
    window.alert(error.message);
  }
}
