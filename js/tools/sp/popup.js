const STYLE_ID = "szsp-popup-styles";

const CSS = `
.szsp-popup-root {
  position: fixed;
  z-index: 11000;
  min-width: 240px;
  max-width: min(420px, calc(100vw - 16px));
  max-height: min(70vh, 560px);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  padding: 8px;
  border-radius: 10px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-menu-bg, #1e1e1e);
  color: var(--input-text, #ddd);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
  font-family: inherit;
  font-size: 12px;
}

.szsp-popup-nested {
  z-index: 11100;
}

.szsp-popup-centered {
  max-width: min(480px, calc(100vw - 16px));
  max-height: 75vh;
  overflow: hidden;
}

.szsp-popup-centered .szsp-popup-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 0;
}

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

.szsp-popup-title {
  flex: 0 0 auto;
  font-size: 11px;
  letter-spacing: 0.02em;
  color: var(--descrip-text, #aaa);
  padding: 2px 4px 8px;
  user-select: none;
}

.szsp-popup-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow-y: auto;
}

.szsp-popup-input {
  box-sizing: border-box;
  width: 100%;
  height: 30px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #222);
  color: var(--input-text, #ddd);
  font-family: inherit;
  font-size: 12px;
  outline: none;
}

.szsp-popup-input:focus {
  border-color: var(--descrip-text, #888);
}

.szsp-popup-input.invalid {
  border-color: #c0392b;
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

.szsp-popup-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 28px;
  padding: 0 10px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--input-text, #ddd);
  cursor: pointer;
  font-family: inherit;
  font-size: 12px;
}

.szsp-popup-btn:hover {
  filter: brightness(1.15);
}

.szsp-popup-btn.primary {
  background: #2f2b3d;
  border-color: #6d5aa8;
  color: #e8e4f5;
}

.szsp-popup-btn.danger {
  background: #3a2323;
  border-color: #c0392b;
  color: #ff8a80;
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

const popupStack = [];

function placePopup(el, { anchor, position, centered, pinTop }) {
    const margin = 8;
    const gap = 4;
    const minVisible = 160;
    const cssMaxH = Math.min(Math.round(window.innerHeight * 0.7), 560);
    let x = position?.x ?? margin;
    let y = position?.y ?? margin;
    let anchorRect = null;
    if (!centered && anchor?.getBoundingClientRect) {
        anchorRect = anchor.getBoundingClientRect();
    }

    if (!el.isConnected) {
        el.style.visibility = "hidden";
        document.body.appendChild(el);
    }

    el.style.maxHeight = `${cssMaxH}px`;
    const box = el.getBoundingClientRect();
    if (pinTop != null) {
        y = pinTop;
        if (anchorRect) {
            x = anchorRect.left + (anchorRect.width - box.width) / 2;
        }
    } else if (centered) {
        x = (window.innerWidth - box.width) / 2;
        const anchorY = window.innerHeight * 0.4;
        y = anchorY - box.height / 2;
        const maxBottom = window.innerHeight - margin;
        if (y + box.height > maxBottom) y = maxBottom - box.height;
        if (y < margin) y = margin;
    } else if (anchorRect) {
        x = anchorRect.left + (anchorRect.width - box.width) / 2;
        y = anchorRect.bottom + gap;
        if (y + box.height > window.innerHeight - margin) {
            const above = anchorRect.top - gap - box.height;
            if (above >= margin) y = above;
        }
    }

    const maxX = Math.max(margin, window.innerWidth - box.width - margin);
    const viewportBottom = window.innerHeight - margin;
    let spaceBelow = viewportBottom - y;
    if (spaceBelow < minVisible) {
        y = Math.max(margin, viewportBottom - Math.max(minVisible, Math.min(box.height, cssMaxH)));
        spaceBelow = viewportBottom - y;
    }
    el.style.maxHeight = `${Math.max(minVisible, Math.min(cssMaxH, spaceBelow))}px`;
    el.style.left = `${Math.max(margin, Math.min(x, maxX))}px`;
    el.style.top = `${Math.max(margin, y)}px`;
    el.style.visibility = "visible";
}

/**
 * Floating popup anchored to an element or screen point.
 * A non-nested open closes the whole stack. Nested opens stack on top;
 * Escape / outside-click closes only the top dialog.
 *
 * @param {object} opts
 * @param {HTMLElement} [opts.anchor]
 * @param {{x:number,y:number}} [opts.position]
 * @param {string} [opts.title]
 * @param {number} [opts.width]
 * @param {boolean} [opts.nested]
 * @param {boolean} [opts.centered]
 * @param {(body: HTMLElement, api: { close: () => void, root: HTMLElement, setTitle: (t: string) => void }) => void} opts.render
 * @param {() => void} [opts.onClose]
 */
export function openPopup(opts) {
    injectPopupStyles();
    if (!opts.nested) {
        while (popupStack.length)
            popupStack[popupStack.length - 1].close();
    }

    const root = document.createElement("div");
    root.className = "szsp-popup-root";
    if (opts.nested) root.classList.add("szsp-popup-nested");
    if (opts.centered)
        root.classList.add("szsp-popup-centered");
    if (opts.width) root.style.width = `${opts.width}px`;
    root.addEventListener("pointerdown", (e) =>
        e.stopPropagation(),
    );
    root.addEventListener(
        "wheel",
        (e) => e.stopPropagation(),
        { passive: true },
    );

    const titleEl = document.createElement("div");
    titleEl.className = "szsp-popup-title";
    if (opts.title) titleEl.textContent = opts.title;
    else titleEl.style.display = "none";

    const body = document.createElement("div");
    body.className = "szsp-popup-body";

    root.append(titleEl, body);

    let closed = false;
    let resizeObserver = null;
    let repositionScheduled = false;
    let pinnedTop = null;
    const placementOpts = {
        anchor: opts.anchor,
        position: opts.position,
        centered: opts.centered,
    };

    function reposition() {
        if (closed) return;
        placePopup(root, {
            ...placementOpts,
            pinTop: !opts.centered && pinnedTop != null ? pinnedTop : undefined,
        });
        if (!opts.centered) {
            const top = parseFloat(root.style.top);
            if (Number.isFinite(top)) pinnedTop = top;
        }
    }

    function scheduleReposition() {
        if (repositionScheduled || closed) return;
        repositionScheduled = true;
        requestAnimationFrame(() => {
            repositionScheduled = false;
            reposition();
        });
    }

    function close() {
        if (closed) return;
        closed = true;
        resizeObserver?.disconnect();
        resizeObserver = null;
        while (
            popupStack.length &&
            popupStack[popupStack.length - 1] !== api
        ) {
            popupStack[popupStack.length - 1].close();
        }
        const index = popupStack.indexOf(api);
        if (index >= 0) popupStack.splice(index, 1);
        document.removeEventListener(
            "pointerdown",
            onDocDown,
            true,
        );
        document.removeEventListener(
            "keydown",
            onKey,
            true,
        );
        root.remove();
        opts.onClose?.();
    }

    function onDocDown(e) {
        if (popupStack[popupStack.length - 1] !== api)
            return;
        if (e.target?.closest?.(".szsp-prompt-tip")) return;
        if (
            root.contains(e.target) ||
            e.target === opts.anchor
        )
            return;
        const inStack = popupStack.some((item) =>
            item.root.contains(e.target),
        );
        if (inStack) {
            close();
            return;
        }
        if (popupStack[0] && popupStack[0] !== api) {
            popupStack[0].close();
            return;
        }
        close();
    }

    function onKey(e) {
        if (e.key !== "Escape") return;
        if (popupStack[popupStack.length - 1] !== api)
            return;
        e.preventDefault();
        e.stopPropagation();
        close();
    }

    const api = {
        close,
        root,
        reposition,
        setTitle(text) {
            titleEl.style.display = text ? "" : "none";
            titleEl.textContent = text || "";
        },
    };

    popupStack.push(api);
    opts.render?.(body, api);
    reposition();
    if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(scheduleReposition);
        resizeObserver.observe(root);
    }
    document.addEventListener(
        "pointerdown",
        onDocDown,
        true,
    );
    document.addEventListener("keydown", onKey, true);
    return api;
}

/**
 * Name/value prompt built on openPopup.
 */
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

