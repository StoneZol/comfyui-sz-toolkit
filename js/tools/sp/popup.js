import { openDialog } from "../../dialog.js";
const STYLE_ID = "szsp-popup-styles";

const CSS = `
.szsp-popup-fixed {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 8px;
}

.szsp-popup-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 2px;
}

.szsp-popup-footer {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 8px;
  margin-top: 8px;
  border-top: 1px solid var(--border-color, #444);
}

.szsp-popup-footer .szsp-popup-actions {
  align-self: flex-end;
}

.szsp-popup-error {
  min-height: 14px;
  padding: 0 2px;
  color: #ff8a80;
  font-size: 11px;
}

.szsp-popup-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}

.szsp-popup-message {
  padding: 2px 4px 0;
  line-height: 1.4;
  color: var(--input-text, #ddd);
}

.szsp-save-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #3a3a3a);
}

.szsp-save-cat {
  font-size: 11px;
  letter-spacing: 0.02em;
  color: var(--descrip-text, #aaa);
  user-select: none;
}

.szsp-popup-textarea {
  box-sizing: border-box;
  width: 100%;
  min-height: 44px;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #222);
  color: var(--input-text, #ddd);
  font-family: inherit;
  font-size: 12px;
  line-height: 1.35;
  resize: vertical;
  outline: none;
}

.szsp-popup-textarea:focus {
  border-color: var(--descrip-text, #888);
}

.szsp-save-slots {
  padding: 2px 4px 0;
  color: var(--descrip-text, #aaa);
  line-height: 1.4;
}

.szsp-toggle-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 2px;
  color: var(--descrip-text, #aaa);
  font-size: 11px;
  user-select: none;
}

.szsp-toggle {
  position: relative;
  flex: 0 0 30px;
  width: 30px;
  height: 16px;
  border-radius: 999px;
  background: #46464c;
  cursor: pointer;
  transition: background 0.15s ease;
}

.szsp-toggle.on {
  background: #a78bfa;
}

.szsp-toggle-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #e8e8ea;
  transition: left 0.15s ease;
  pointer-events: none;
}

.szsp-toggle.on .szsp-toggle-knob {
  left: 16px;
}

.szsp-preset-peek {
  flex: 0 0 28px;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--descrip-text, #888);
  cursor: pointer;
  padding: 0;
}

.szsp-preset-peek:hover {
  color: var(--input-text, #ddd);
  background: var(--comfy-menu-bg, #1e1e1e);
  border-color: var(--border-color, #444);
}

.szsp-preset-peek svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szsp-prompt-tip {
  position: fixed;
  z-index: 12000;
  max-width: min(360px, calc(100vw - 16px));
  max-height: min(50vh, 360px);
  overflow: auto;
  box-sizing: border-box;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #555);
  background: #1c1c1f;
  color: var(--input-text, #ddd);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
  font-family: inherit;
  font-size: 12px;
  line-height: 1.4;
  pointer-events: auto;
}

.szsp-prompt-tip-label {
  font-size: 10px;
  letter-spacing: 0.02em;
  margin-top: 6px;
}

.szsp-prompt-tip-label:first-child {
  margin-top: 0;
}

.szsp-prompt-tip-pos {
  color: #6bbf7a;
}

.szsp-prompt-tip-neg {
  color: #e07070;
}

.szsp-prompt-tip-text {
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--input-text, #ddd);
}

.szsp-save-folder-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.szsp-save-folder-row .szsp-popup-input {
  flex: 1 1 auto;
  min-width: 0;
  width: auto;
}

.szsp-save-folder-row .szsp-popup-btn {
  flex: 0 0 auto;
}

.szsp-pick-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 240px;
  overflow-y: auto;
}

.szsp-pick-list.szvp-library {
  max-height: min(52vh, 430px);
  min-height: 0;
}
.szsp-pick-list.szvp-library > * { flex-shrink: 0; }

.szsp-pick-item {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 28px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--input-text, #ddd);
  cursor: pointer;
  font-family: inherit;
  font-size: 12px;
  text-align: left;
}

.szsp-pick-item:hover {
  filter: brightness(1.12);
}

.szsp-pick-item.selected {
  background: #2f2b3d;
  border-color: #6d5aa8;
  color: #e8e4f5;
}

.szsp-preset-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.szsp-preset-folder {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.szsp-preset-folder-head {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 28px;
  padding: 0 4px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--input-text, #ddd);
  cursor: pointer;
  font-family: inherit;
  font-size: 12px;
  text-align: left;
}

.szsp-preset-folder-head:hover {
  background: var(--comfy-input-bg, #2a2a2e);
}

.szsp-preset-folder-chevron {
  flex: 0 0 14px;
  width: 14px;
  height: 14px;
  color: var(--descrip-text, #888);
}

.szsp-preset-folder-chevron svg {
  width: 14px;
  height: 14px;
  display: block;
  transition: transform 0.15s ease;
}

.szsp-preset-folder.collapsed .szsp-preset-folder-chevron svg {
  transform: rotate(-90deg);
}

.szsp-preset-folder-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szsp-preset-folder-count {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--descrip-text, #888);
}

.szsp-preset-folder-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.szsp-preset-folder.collapsed .szsp-preset-folder-body {
  display: none;
}

.szsp-mgr-tabs {
  display: flex;
  gap: 4px;
}

.szsp-mgr-tab {
  flex: 1 1 0;
  height: 28px;
  border: 1px solid var(--border-color, #444);
  border-radius: 6px;
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--descrip-text, #aaa);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
}

.szsp-mgr-tab.active {
  color: var(--input-text, #ddd);
  border-color: #6d5aa8;
  background: #2f2b3d;
}

.szsp-mgr-list {
  min-height: 120px;
}

.szsp-mgr-folder-head {
  cursor: default;
}

.szsp-mgr-folder-head:hover {
  background: transparent;
}

.szsp-mgr-folder-toggle {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  min-height: 28px;
  padding: 0 4px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.szsp-mgr-folder-toggle:hover {
  background: var(--comfy-input-bg, #2a2a2e);
}

.szsp-mgr-folder-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 4px;
}

.szsp-mgr-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
}

.szsp-mgr-item-info {
  flex: 1 1 auto;
  min-width: 0;
}

.szsp-mgr-item-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.szsp-mgr-item-name {
  font-size: 12px;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szsp-mgr-item-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--descrip-text, #888);
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szsp-mgr-item-actions {
  flex: 0 0 auto;
  display: flex;
  gap: 4px;
}

.szsp-mgr-icon-btn {
  flex: 0 0 28px;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--descrip-text, #888);
  cursor: pointer;
  padding: 0;
}

.szsp-mgr-icon-btn:hover {
  color: var(--input-text, #ddd);
  background: var(--comfy-menu-bg, #1e1e1e);
  border-color: var(--border-color, #444);
}

.szsp-mgr-icon-btn.danger:hover {
  color: #e07070;
  border-color: #7a3a3a;
}

.szsp-mgr-icon-btn svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szsp-mgr-prompt-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.szsp-mgr-prompt-label {
  font-size: 11px;
  letter-spacing: 0.02em;
}

.szsp-mgr-prompt-label.positive {
  color: #6bbf7a;
}

.szsp-mgr-prompt-label.negative {
  color: #e07070;
}

.szsp-mgr-prompt-area {
  min-height: 64px;
  max-height: min(25vh, 240px);
  resize: vertical;
}

.szsp-preset-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: 8px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--input-text, #ddd);
  box-sizing: border-box;
  font: inherit;
  text-align: left;
}

.szsp-size-filters{display:flex;flex-wrap:wrap;gap:6px;margin:9px 0}
.szsp-size-filters button[aria-pressed=true],.szsp-size-grid .current-size{background:#47396a;border-color:#a68aff;color:white}
.szsp-size-grid .szsp-preset-folder:not(.collapsed) .szsp-preset-folder-body{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr))}
.szsp-size-grid .szsp-preset-name small{display:block;opacity:.72;margin-top:3px}
.szsp-size-grid button:disabled{opacity:.45;cursor:not-allowed}
.szsp-preset-item:hover {
  filter: brightness(1.12);
  border-color: #6d5aa8;
}

button.szsp-preset-item {
  cursor: pointer;
}

.szsp-preset-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
}

.szsp-preset-load-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.szsp-preset-name {
  flex: 1 1 auto;
  min-width: 0;
  width: 100%;
  font-size: 12px;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szsp-preset-slots {
  font-size: 11px;
  color: var(--descrip-text, #aaa);
  line-height: 1.35;
}

.szsp-preset-desc-row {
  display: flex;
  align-items: flex-start;
  gap: 4px;
}

.szsp-preset-desc {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 11px;
  color: var(--descrip-text, #888);
  line-height: 1.35;
  white-space: pre-wrap;
}

.szsp-preset-load,
.szsp-preset-collapse {
  flex: 0 0 28px;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--descrip-text, #888);
  cursor: pointer;
  padding: 0;
}

.szsp-preset-load:hover,
.szsp-preset-collapse:hover {
  color: var(--input-text, #ddd);
  background: var(--comfy-menu-bg, #1e1e1e);
  border-color: var(--border-color, #444);
}

.szsp-preset-load svg,
.szsp-preset-collapse svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szsp-preset-collapse svg {
  transition: transform 0.15s ease;
}

.szsp-preset-item.desc-collapsed .szsp-preset-collapse svg {
  transform: rotate(-90deg);
}
`;

function injectPopupStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
}

export function openPopup(opts) {
    injectPopupStyles();
    const inProducer = !!opts.anchor?.closest?.(".szp-window");
    return openDialog({
        module: "Tools", blocking: inProducer, dismissOutside: inProducer, trackSize: true,
        ...opts, nested: opts.nested || !!opts.anchor?.closest?.(".sz-dialog-root"),
    });
}

export function openInputPopup({
    anchor,
    position,
    title = "Name",
    placeholder = "",
    confirmLabel = "Add",
    initialValue = "",
    validate,
    onSubmit,
    nested = false,
} = {}) {
    return openPopup({
        anchor,
        position,
        title,
        width: 280,
        nested,
        render(body, { close }) {
            const input = document.createElement("input");
            input.className = "szsp-popup-input";
            input.type = "text";
            input.placeholder = placeholder;
            input.value = initialValue;

            const errorEl = document.createElement("div");
            errorEl.className = "szsp-popup-error";

            const actions = document.createElement("div");
            actions.className = "szsp-popup-actions";

            const confirm =
                document.createElement("button");
            confirm.type = "button";
            confirm.className = "szsp-popup-btn primary";
            confirm.textContent = confirmLabel;

            function showError(message) {
                errorEl.textContent = message || "";
                input.classList.toggle(
                    "invalid",
                    !!message,
                );
            }

            function submit() {
                const value = input.value.trim();
                const error = validate?.(value);
                if (error) {
                    showError(error);
                    input.focus();
                    return;
                }
                close();
                onSubmit?.(value);
            }

            confirm.addEventListener("click", (e) => {
                e.stopPropagation();
                submit();
            });
            input.addEventListener("input", () => {
                if (errorEl.textContent) showError("");
            });
            input.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    submit();
                }
            });

            actions.appendChild(confirm);
            body.append(input, errorEl, actions);
            requestAnimationFrame(() => input.focus());
        },
    });
}

/**
 * Confirm / cancel prompt built on openPopup.
 */
export function openConfirmPopup({
    anchor,
    position,
    title = "Confirm",
    message = "",
    confirmLabel = "Delete",
    cancelLabel = "Cancel",
    showCancel = true,
    danger = true,
    onConfirm,
    nested = false,
} = {}) {
    return openPopup({
        anchor,
        position,
        title,
        width: 280,
        nested,
        render(body, { close }) {
            const text = document.createElement("div");
            text.className = "szsp-popup-message";
            text.textContent = message;

            const actions = document.createElement("div");
            actions.className = "szsp-popup-actions";

            const cancel = document.createElement("button");
            cancel.type = "button";
            cancel.className = "szsp-popup-btn";
            cancel.textContent = cancelLabel;
            cancel.addEventListener("click", (e) => {
                e.stopPropagation();
                close();
            });

            const confirm =
                document.createElement("button");
            confirm.type = "button";
            confirm.className = `szsp-popup-btn ${danger ? "danger" : "primary"}`;
            confirm.textContent = confirmLabel;
            confirm.addEventListener("click", (e) => {
                e.stopPropagation();
                close();
                onConfirm?.();
            });

            if (showCancel) actions.appendChild(cancel);
            actions.appendChild(confirm);
            body.append(text, actions);
            requestAnimationFrame(() => confirm.focus());
        },
    });
}
