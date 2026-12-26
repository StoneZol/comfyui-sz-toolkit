import { listCategories } from "./api.js";
import { openPopup } from "./popup.js";
import { shelfChildren } from "./shelf_paths.js";
import { EXTERNAL_TITLE, EXTERNAL_GROUP_ID, isExternalGroup } from "./external.js";

export function groupTitleError(groups, title, exceptId) {
    const name = (title || "").trim();
    if (!name) return "Name is required";
    if (
        name === EXTERNAL_TITLE ||
        name === EXTERNAL_GROUP_ID
    ) {
        return "Name reserved for External";
    }
    const key = name.toLowerCase();
    const taken = groups.some(
        (group) =>
            group.id !== exceptId &&
            !isExternalGroup(group) &&
            (group.title || "").trim().toLowerCase() ===
                key,
    );
    if (taken) return "Name already used";
    return "";
}

export function openPairSlot(anchor, groups, onSubmit, nested = false) {
  return openAddGroupPopup({
    anchor, nested, title: "Add pair",
    existingTitles: groups.map(g => g.title),
    validate: value => groupTitleError(groups, value),
    onSubmit,
  });
}

/**
 * Name a new group/pair slot: free text + shelves that already have saved pairs.
 */
export function openAddGroupPopup({
  anchor,
  title = "Add group",
  placeholder = "pair name",
  confirmLabel = "Add",
  nested = false,
  existingTitles = [],
  validate,
  onSubmit,
} = {}) {
  const taken = new Set(
    (existingTitles || []).map((t) => String(t || "").trim().toLowerCase()).filter(Boolean),
  );

  return openPopup({
    anchor,
    title,
    width: 280,
    nested,
    render(body, { close }) {
      const input = document.createElement("input");
      input.className = "szpc-popup-input";
      input.type = "text";
      input.placeholder = placeholder;

      const errorEl = document.createElement("div");
      errorEl.className = "szpc-popup-error szpc-add-group-error";

      const actions = document.createElement("div");
      actions.className = "szpc-popup-actions";

      const confirm = document.createElement("button");
      confirm.type = "button";
      confirm.className = "szpc-popup-btn primary";
      confirm.textContent = confirmLabel;
      actions.appendChild(confirm);

      const groupsBlock = document.createElement("div");
      groupsBlock.className = "szpc-add-group-block";

      const hint = document.createElement("div");
      hint.className = "szpc-add-group-hint";
      hint.textContent = "Groups";

      const list = document.createElement("div");
      list.className = "szpc-pick-list szpc-add-group-list";

      groupsBlock.append(hint, list);

      let names = [];

      function showError(message) {
        errorEl.textContent = message || "";
        input.classList.toggle("invalid", !!message);
      }

      function submit(raw) {
        const value = String(raw ?? input.value).trim();
        input.value = value;
        const error = validate?.(value);
        if (error) {
          showError(error);
          input.focus();
          return;
        }
        close();
        onSubmit?.(value);
      }

      function paintList() {
        const q = input.value.trim().toLowerCase();
        list.replaceChildren();

        const shown = names.filter((name) => {
          const key = name.toLowerCase();
          if (taken.has(key)) return false;
          if (q && !key.includes(q)) return false;
          return true;
        });

        if (!names.length) {
          const empty = document.createElement("div");
          empty.className = "szpc-popup-message";
          empty.textContent = "No groups yet";
          list.appendChild(empty);
          return;
        }

        if (!shown.length) {
          const empty = document.createElement("div");
          empty.className = "szpc-popup-message";
          empty.textContent = "No matches";
          list.appendChild(empty);
          return;
        }

        for (const name of shown) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "szpc-pick-item";
          btn.textContent = name;
          btn.title = name;
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            submit(name);
          });
          list.appendChild(btn);
        }
      }

      confirm.addEventListener("click", (e) => {
        e.stopPropagation();
        submit();
      });

      input.addEventListener("input", () => {
        if (errorEl.textContent) showError("");
        paintList();
      });

      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          submit();
        }
      });

      body.append(input, errorEl, actions, groupsBlock);
      requestAnimationFrame(() => input.focus());

      list.replaceChildren();
      const loading = document.createElement("div");
      loading.className = "szpc-popup-message";
      loading.textContent = "Loading…";
      list.appendChild(loading);

      listCategories().then((result) => {
        if (!result.ok) {
          list.replaceChildren();
          const err = document.createElement("div");
          err.className = "szpc-popup-message";
          err.textContent = result.error || "Failed to load groups";
          list.appendChild(err);
          return;
        }
        // Root collections that already hold at least one saved pair (sub-collections included).
        names = shelfChildren(result.categories || [], "")
          .filter((child) => child.total > 0)
          .map((child) => child.path);
        paintList();
      });
    },
  });
}
