import { openDialog } from "../../dialog.js";
import { analyze, issueFor, sides } from "./analysis.js";
import { getUiPref } from "./prefs.js";

function element(tag, cls, text) {
  const el = document.createElement(tag);
  el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

function summary(report) {
  const {duplicates: d, conflicts: c} = report;
  return [d && (d + (d === 1 ? " duplicate" : " duplicates")),
          c && (c + (c === 1 ? " conflict" : " conflicts"))].filter(Boolean).join(" · ");
}

function promptSection(name, side) {
  const section = element("section", "szpc-preview-section " + name);
  const header = element("div", "szpc-preview-head");
  const title = name === "positive" ? "Positive" : "Negative";
  const copy = element("button", "szpc-popup-btn", "Copy");
  copy.type = "button";
  copy.disabled = !side.text;
  copy.setAttribute("aria-label", "Copy " + name + " prompt");
  header.append(element("strong", "", title), element("span", "", String(side.tokens.length)), copy);
  const content = element("div", "szpc-preview-content");
  let cursor = 0;
  for (const token of side.tokens) {
    const issue = side.issues.get(token.key);
    if (!issue) continue;
    const mark = element("mark", "", side.text.slice(token.start, token.end));
    mark.dataset.issue = issue.kind;
    mark.title = issue.title;
    content.append(side.text.slice(cursor, token.start), mark);
    cursor = token.end;
  }
  content.append(side.text.slice(cursor));
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(side.text);
      copy.textContent = "Copied ✓";
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(content);
      copy.textContent = "Press Ctrl+C";
    }
    setTimeout(() => { copy.textContent = "Copy"; }, 1600);
  });
  section.append(header, content);
  return section;
}

function paintFields(cards, report, highlight) {
  for (const [id, card] of cards) {
    for (const side of sides) {
      const label = card.el.querySelector(".szpc-field-label-" + side);
      if (!label) continue;
      const issues = highlight && report[side].fields.get(id);
      const note = issues ? [...issues].map(i => i.key + " · " + i.title).join("\n") : "";
      if (issues) label.dataset.issues = "⚠ " + issues.size;
      else delete label.dataset.issues;
      label.title = note;
      for (const chip of label.parentElement.querySelectorAll(".sz-tag")) {
        const text = chip.querySelector(".sz-tag-text");
        const issue = issues && !chip.classList.contains("off") && issueFor(report[side], text.textContent);
        if (issue) chip.dataset.issue = issue.kind;
        else delete chip.dataset.issue;
        // Keep the editor's shortcut hint when the warning disappears.
        const title = text.title.split("\n⚠ ")[0];
        const next = issue ? title + "\n⚠ " + issue.title : title;
        if (text.title !== next) text.title = next;
      }
    }
  }
}

export function createPromptPreview({node, cards, getGroups}) {
  const button = element("button", "szpc-header-icon-btn szpc-preview-btn");
  button.type = "button";
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const badge = element("span", "szpc-preview-count");
  badge.hidden = true;
  button.append(badge);
  let timer, body, dialog;

  function update() {
    clearTimeout(timer);
    const report = analyze(getGroups(), {
      detectDuplicates: getUiPref("detectDuplicates"),
      detectConflicts: getUiPref("detectConflicts"),
    });
    const total = report.duplicates + report.conflicts;
    const status = summary(report);
    button.title = status ? "Prompt preview · " + status : "Prompt preview";
    button.setAttribute("aria-label", button.title);
    badge.hidden = !total;
    badge.textContent = String(total);
    badge.classList.toggle("conflict", report.conflicts > 0);
    paintFields(cards, report, getUiPref("highlightTags"));
    if (!body) return;
    const scroll = body.scrollTop;
    body.replaceChildren();
    if (report.external && node.inputs?.some(i =>
      ["external_pos", "external_neg"].includes(i.name) && i.link != null)) {
      body.append(element("div", "szpc-preview-note",
        "External input is resolved at execution. Preview, checks and copy include local groups only."));
    }
    if (total) {
      const legend = element("div", "szpc-preview-legend");
      legend.append(element("strong", "", status));
      const kinds = new Set(sides.flatMap(s => [...report[s].issues.values()].map(i => i.kind)));
      for (const [kind, name] of [["duplicate","Duplicate"],["weights","Different weights"],["conflict","Conflict"]]) {
        if (!kinds.has(kind)) continue;
        const mark = element("mark", "", name);
        mark.dataset.issue = kind;
        legend.append(mark);
      }
      body.append(legend);
    }
    for (const side of sides) body.append(promptSection(side, report[side]));
    body.scrollTop = scroll;
  }

  button.addEventListener("click", () => {
    dialog = openDialog({
      module: "Prompts", title: "Prompt Preview", width: 720,
      render(container) {
        body = container;
        body.classList.add("szpc-preview");
        update();
      },
      onClose() { body = dialog = null; },
    });
  });
  return {
    button,
    schedule() { clearTimeout(timer); timer = setTimeout(update, 120); },
    dispose() { clearTimeout(timer); dialog?.close(); },
  };
}
