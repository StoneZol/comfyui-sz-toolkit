import { openPopup } from "./popup.js";
import { fetchCivitaiLoras, modelDisplayName, modelCoverUrl } from "./civitai_toolkit.js";
import { bindManagerWheel, button, el, events, folderLevel, match } from "../../models/library.js";
import { connectedStacks, subscribe } from "../../core/connections.js";
import { resolveStacks } from "./stack_inputs.js";
import { joinFields } from "./join.js";

let coverTip = null;

function hideCoverTip() {
  if (!coverTip) return;
  coverTip.remove();
  coverTip = null;
}

function showCoverTip(anchorEl, coverUrl) {
  hideCoverTip();
  if (!coverUrl || !anchorEl) return;

  const tip = document.createElement("div");
  tip.className = "szpc-civitai-cover-tip";
  tip.addEventListener("pointerdown", (e) => e.stopPropagation());
  const img = document.createElement("img");
  img.src = coverUrl;
  img.alt = "preview";
  tip.appendChild(img);
  document.body.appendChild(tip);
  coverTip = tip;

  const rect = anchorEl.getBoundingClientRect();
  const tipW = 228;
  const tipH = 290;
  let left = rect.right + 8;
  let top = rect.top;
  if (left + tipW > window.innerWidth - 8) left = rect.left - tipW - 8;
  if (top + tipH > window.innerHeight - 8) {
    top = Math.max(8, window.innerHeight - tipH - 8);
  }
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}

function phrases(model) {
  return (model.trained_words || []).filter(word => typeof word === "string" && word.trim());
}

export function openCivitaiLoadPopup({ node, anchor, onApply }) {
  const sources = connectedStacks(node);
  let active = sources.length > 0;
  let models = [], groups = resolveStacks(sources, models);
  let folder = "", error = "", loading = true, refresh, unsubscribe;

  return openPopup({
    title: "Triggers", anchor, nested: true, width: 410, trackSize: true,
    blocking: !!anchor?.closest(".sz-dialog-backdrop"), dismissOutside: true,
    onClose() {
      unsubscribe?.();
      events.removeEventListener("change", refresh);
      hideCoverTip();
    },
    render(body, { close }) {
      body.classList.add("szpc-triggers");
      const tabs = el("div", "szpc-tr-line");
      const search = el("input", "szpc-popup-input");
      search.type = "search";
      search.placeholder = "Search LoRAs or triggers…";
      const scroll = el("div", "szpc-tr-list");
      const panel = el("div", "szpc-tr-panel");
      const actions = el("div", "szpc-tr-line");
      const status = el("small", "");
      body.append(tabs, search, status, scroll, panel, actions);
      bindManagerWheel(scroll);
      bindManagerWheel(panel);
      const activeTab = button("Active LoRAs", () => switchTo(true));
      const allTab = button("All LoRAs", () => switchTo(false));
      activeTab.disabled = !sources.length;
      activeTab.title = sources.length ? "Connected loaders" : "Connect LORA_STACK to this Prompt Manager";
      tabs.append(activeTab, allTab);
      function switchTo(value) {
        active = value;
        search.value = "";
        folder = "";
        render();
      }
      function apply(text, mode) {
        if (!text) return;
        onApply(text, mode);
        close();
      }
      function pick(model, row) {
        scroll.querySelector(".chosen")?.classList.remove("chosen");
        row.classList.add("chosen");
        panel.replaceChildren(el("strong", "", modelDisplayName(model)));
        panel.scrollTop = 0;
        actions.replaceChildren();
        const words = phrases(model);
        if (!words.length) {
          panel.append(el("small", "", model.hash ? "No trigger groups" : "Not indexed. Open ? for local details."));
          return;
        }
        const selected = new Set([0]);
        const text = () => joinFields(words.filter((_, i) => selected.has(i)));
        const append = button("Append", () => apply(text(), "append"));
        const replace = button("Replace", () => apply(text(), "replace"));
        actions.append(append, replace);
        const chips = el("div", "szpc-tr-chips");
        words.forEach((phrase, i) => {
          const chip = button(phrase, () => {
            if (selected.has(i)) selected.delete(i);
            else selected.add(i);
            chip.setAttribute("aria-pressed", String(selected.has(i)));
            append.disabled = replace.disabled = !selected.size;
          });
          chip.setAttribute("aria-pressed", String(selected.has(i)));
          chips.append(chip);
        });
        panel.append(chips);
      }
      function addRow(model) {
        const row = el("div", "szpc-tr-line");
        const label = button(modelDisplayName(model), () => pick(model, row), "szpc-tr-name");
        label.title = [model.filename, ...(model.loaderNames || [])].join("\n");
        const cover = modelCoverUrl(model);
        if (cover) {
          label.onmouseenter = () => showCoverTip(label, cover);
          label.onmouseleave = hideCoverTip;
          label.onclick = hideCoverTip;
        }
        const info = button("?", async () => {
          hideCoverTip();
          try {
            const { openFileDetails } = await import("../../models/details.js");
            if (body.isConnected) await openFileDetails(model);
          } catch (e) { status.textContent = e.message; }
        });
        info.title = "Model details";
        row.append(label);
        const words = phrases(model);
        if (words.length === 1) {
          const quick = button("+", () => apply(words[0], "append"));
          quick.title = "Append " + words[0];
          row.append(quick);
        }
        row.append(info);
        scroll.append(row);
      }
      function render() {
        hideCoverTip();
        panel.replaceChildren();
        actions.replaceChildren();
        scroll.replaceChildren();
        scroll.scrollTop = 0;
        activeTab.setAttribute("aria-pressed", String(active));
        allTab.setAttribute("aria-pressed", String(!active));
        const query = search.value.trim();
        status.textContent = loading ? "Reading SZ Models…" : error;
        if (active) {
          if (!groups.length) scroll.append(el("small", "", "No active LoRAs"));
          for (const group of groups) {
            const rows = group.rows.filter(m => match(m, query));
            if (!rows.length) continue;
            scroll.append(el("strong", "", group.title + " #" + group.id));
            rows.forEach(addRow);
          }
        } else {
          const { files, children } = folderLevel(models, folder, query);
          if (folder) scroll.append(button("‹  " + folder, () => {
            folder = folder.split("/").slice(0, -1).join("/");
            render();
          }));
          for (const [name, count] of children) scroll.append(button("▸  " + name + " · " + count, () => {
            folder = [folder, name].filter(Boolean).join("/");
            render();
          }));
          files.forEach(addRow);
        }
        if (!scroll.childElementCount && !status.textContent) status.textContent = "No matching LoRAs";
      }
      search.oninput = render;
      refresh = async () => {
        const data = await fetchCivitaiLoras();
        if (!body.isConnected) return;
        loading = false;
        error = data.error || "";
        models = data.models || [];
        groups = resolveStacks(connectedStacks(node), models);
        render();
      };
      if (node) unsubscribe = subscribe(node, () => {
        const next = connectedStacks(node);
        activeTab.disabled = !next.length;
        if (!next.length) active = false;
        groups = resolveStacks(next, models);
        render();
      });
      events.addEventListener("change", refresh);
      refresh();
      render();
      search.focus();
    },
  });
}
