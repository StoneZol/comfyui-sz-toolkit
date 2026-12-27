// Shared popup stack, placement and keyboard handling for SZ Toolkit.
function installStyles() {
    if (document.getElementById("sz-dialog-styles")) return;
    const style = document.createElement("style");
    style.id = "sz-dialog-styles";
    style.textContent = `
.sz-dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 12000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.72);
  backdrop-filter: blur(3px);
}

.sz-dialog-backdrop.sz-dialog-nested {
  z-index: 12100;
}

.sz-dialog-root {
  position: fixed;
  z-index: 11000;
  min-width: 240px;
  max-width: min(420px, calc(100vw - 16px));
  max-height: min(70vh, 560px);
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
  overflow: hidden;
}

.sz-dialog-backdrop > .sz-dialog-root {
  position: relative;
  z-index: auto;
  width: min(420px, 100%);
  max-width: min(520px, calc(100vw - 32px));
  height: auto;
  max-height: min(88vh, 760px);
  padding: 12px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.5);
}

.sz-dialog-nested {
  z-index: 12100;
}

.sz-dialog-centered {
  max-width: min(520px, calc(100vw - 16px));
  height: fit-content;
  max-height: 88vh;
  overflow: hidden;
}

.sz-dialog-backdrop > .sz-dialog-centered {
  width: min(520px, 100%);
  max-width: min(560px, calc(100vw - 32px));
  /* Don't use fit-content here — it grows past max-height and kills scroll. */
  height: auto;
  max-height: min(88vh, 760px);
}

.sz-dialog-head {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 0 0 10px;
  margin-bottom: 2px;
  border-bottom: 1px solid var(--border-color, #444);
}

.sz-dialog-close {
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-left: auto;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--descrip-text, #999);
  cursor: pointer;
}

.sz-dialog-close:hover {
  color: #f88;
  border-color: var(--border-color, #555);
  background: rgba(255, 80, 80, 0.08);
}

.sz-dialog-close svg {
  width: 14px;
  height: 14px;
  display: block;
}

.sz-dialog-centered .sz-dialog-body {
  flex: 0 1 auto;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 0;
}

.sz-dialog-backdrop .sz-dialog-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  gap: 8px;
}

.sz-dialog-title.sz-dialog-drag {
  cursor: grab;
  user-select: none;
  touch-action: none;
}

.sz-dialog-title.sz-dialog-drag:active {
  cursor: grabbing;
}

.sz-dialog-title {
  flex: 0 0 auto;
  font-size: 11px;
  letter-spacing: 0.02em;
  color: var(--descrip-text, #aaa);
  padding: 2px 4px 8px;
  user-select: none;
}

.sz-dialog-head .sz-dialog-title {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--input-text, #ddd);
  padding: 0 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sz-dialog-body {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow-y: auto;
}


:is(.szpc-popup-input, .szsp-popup-input, .szullc-preset-input) {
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

:is(.szpc-popup-input, .szsp-popup-input, .szullc-preset-input):focus {
  border-color: var(--sz-accent, #888);
}

:is(.szpc-popup-input, .szsp-popup-input, .szullc-preset-input).invalid {
  border-color: #c0392b;
}


:is(.szpc-popup-btn, .szsp-popup-btn, .szullc-preset-btn) {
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
  text-decoration: none;
  box-sizing: border-box;
}
:is(.szpc-popup-btn, .szsp-popup-btn, .szullc-preset-btn):hover:not(:disabled) {
  filter: brightness(1.15);
}

:is(.szpc-popup-btn, .szsp-popup-btn, .szullc-preset-btn):disabled {
  opacity: 0.4;
  cursor: default;
}

:is(.szpc-popup-btn, .szsp-popup-btn, .szullc-preset-btn).primary {
  background: #2f2b3d;
  border-color: #6d5aa8;
  color: #e8e4f5;
}

:is(.szpc-popup-btn, .szsp-popup-btn, .szullc-preset-btn).danger {
  background: #3a2323;
  border-color: #c0392b;
  color: #ff8a80;
}


.sz-dialog-root :is(.szpc-popup-btn, .szsp-popup-btn, .szullc-preset-btn).primary {
  background: color-mix(in srgb, var(--sz-accent) 15%, var(--comfy-menu-bg, #1e1e1e));
  border-color: color-mix(in srgb, var(--sz-accent) 65%, transparent);
  color: var(--sz-accent);
}
.sz-option {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 6px 12px;
  padding: 8px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.sz-option:hover { background: rgba(128,128,128,.1); }
.sz-option small { grid-column: 1 / -1; color: var(--descrip-text, #aaa); font-size: 12px; font-weight: 400; line-height: 1.45; }
.sz-option input[role="switch"] {
  appearance: none; position: relative; margin: 0; width: 32px; height: 18px;
  padding: 0; border: 0; border-radius: 10px; cursor: pointer; background: #63666d;
}
.sz-option input[role="switch"]::after {
  content: ""; position: absolute; top: 3px; left: 3px; width: 12px; height: 12px;
  border-radius: 50%; background: white;
}
.sz-option input[role="switch"]:checked { background: var(--sz-accent); }
.sz-option input[role="switch"]:checked::after { left: 17px; background: #29251b; }
.sz-dialog-root { --sz-accent: #80c4fa; }
.sz-dialog-root[data-module="LoRA"] { --sz-accent: #c5a1ff; }
.sz-dialog-root[data-module="Tools"] { --sz-accent: #75d7b6; }
.sz-dialog-root[data-module="Node"] { --sz-accent: #e6b84a; }
.sz-dialog-badge {
  flex: none;
  padding: 3px 7px;
  font: 700 10px/1.3 system-ui, sans-serif;
  letter-spacing: .06em;
  text-transform: uppercase;
  color: var(--sz-accent);
  border: 1px solid color-mix(in srgb, var(--sz-accent) 42%, transparent);
  border-left: 3px solid var(--sz-accent);
  border-radius: 5px;
  background: linear-gradient(90deg, color-mix(in srgb, var(--sz-accent) 18%, transparent), transparent);
}
.sz-dialog-root[data-module="LoRA"] .sz-dialog-body:has(.szullc-preset-list) { overflow: hidden; }
`;
    document.head.appendChild(style);
}

installStyles();

const popupStack = [];
function placeTracked(el, { anchor, position, centered, pinTop }) {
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



function clampPopupPosition(el, x, y) {
    const margin = 8;
    const box = el.getBoundingClientRect();
    const maxX = window.innerWidth - box.width - margin;
    const maxY = window.innerHeight - box.height - margin;
    el.style.left = `${Math.max(margin, Math.min(x, maxX))}px`;
    el.style.top = `${Math.max(margin, Math.min(y, maxY))}px`;
}

function placePopup(el, { anchor, position, centered }) {
    const margin = 8;
    const gap = 4;
    let x = position?.x ?? margin;
    let y = position?.y ?? margin;
    let anchorRect = null;
    if (!centered && anchor?.getBoundingClientRect) {
        anchorRect = anchor.getBoundingClientRect();
        y = anchorRect.bottom + gap;
    }

    if (!el.isConnected) {
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        el.style.visibility = "hidden";
        document.body.appendChild(el);
    }

    const box = el.getBoundingClientRect();
    if (centered) {
        x = (window.innerWidth - box.width) / 2;
        const anchorY = window.innerHeight * 0.42;
        y = anchorY - box.height / 2;
    } else if (anchorRect) {
        x =
            anchorRect.left +
            (anchorRect.width - box.width) / 2;
        const below = anchorRect.bottom + gap;
        const above = anchorRect.top - box.height - gap;
        const fitsBelow =
            below + box.height <=
            window.innerHeight - margin;
        y = !fitsBelow && above >= margin ? above : below;
    }
    clampPopupPosition(el, x, y);
    el.style.visibility = "visible";
}

function bindPopupDrag(root, handle, onMoved) {
    if (!handle) return;
    handle.classList.add("sz-dialog-drag");
    handle.title = handle.title || "Drag to move";

    handle.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        handle.setPointerCapture(e.pointerId);
        const rect = root.getBoundingClientRect();
        const startX = e.clientX;
        const startY = e.clientY;
        const origX = rect.left;
        const origY = rect.top;

        function onMove(ev) {
            clampPopupPosition(
                root,
                origX + (ev.clientX - startX),
                origY + (ev.clientY - startY),
            );
            onMoved?.();
        }

        function onUp(ev) {
            handle.releasePointerCapture(ev.pointerId);
            handle.removeEventListener(
                "pointermove",
                onMove,
            );
            handle.removeEventListener("pointerup", onUp);
            handle.removeEventListener(
                "pointercancel",
                onUp,
            );
        }

        handle.addEventListener("pointermove", onMove);
        handle.addEventListener("pointerup", onUp);
        handle.addEventListener("pointercancel", onUp);
    });
}

/**
 * Modal / floating popup.
 * Default: blocking overlay (dimmed backdrop, close via X or Escape — not outside click).
 * Pass `blocking: false` for the old anchored floating card (outside-click closes).
 * A non-nested open closes the whole stack. Nested opens stack on top.
 *
 * @param {object} opts
 * @param {HTMLElement} [opts.anchor]
 * @param {{x:number,y:number}} [opts.position]
 * @param {string} [opts.title]
 * @param {number} [opts.width]
 * @param {boolean} [opts.nested]
 * @param {boolean} [opts.centered]
 * @param {boolean} [opts.blocking] — default true; backdrop + X, no outside-click close
 * @param {boolean} [opts.draggable] — drag by title (ignored when blocking)
 * @param {(body: HTMLElement, api: { close: () => void, root: HTMLElement, setTitle: (t: string) => void }) => void} opts.render
 * @param {() => void} [opts.onClose]
 */
export function openDialog(opts) {
    if (!opts.nested) {
        while (popupStack.length)
            popupStack[popupStack.length - 1].close();
    }

    const blocking = opts.blocking !== false;

    const root = document.createElement("div");
    root.className = "sz-dialog-root";
    root.setAttribute("role", "dialog");
    if (blocking) root.setAttribute("aria-modal", "true");
    root.dataset.module = opts.module;
    const badge = document.createElement("span");
    badge.className = "sz-dialog-badge";
    badge.textContent = opts.badge || opts.module;
    if (opts.centered || blocking)
        root.classList.add("sz-dialog-centered");
    if (opts.width) {
        root.style.width = `${opts.width}px`;
        root.style.maxWidth = `min(${opts.width}px, calc(100vw - 32px))`;
    }
    root.addEventListener("pointerdown", (e) =>
        e.stopPropagation(),
    );
    root.addEventListener(
        "wheel",
        (e) => e.stopPropagation(),
        { passive: true },
    );

    const titleEl = document.createElement("div");
    titleEl.className = "sz-dialog-title";
    if (opts.title) titleEl.textContent = opts.title;
    else titleEl.style.display = "none";

    const body = document.createElement("div");
    body.className = "sz-dialog-body";

    const heading = document.createElement("div");
    heading.className = "sz-dialog-head";
    heading.append(badge, titleEl);
    let backdrop = null;
    let host = root;

    if (blocking) {
        backdrop = document.createElement("div");
        backdrop.className = "sz-dialog-backdrop";
        if (opts.nested)
            backdrop.classList.add("sz-dialog-nested");
        backdrop.addEventListener("pointerdown", (e) => {
            e.stopPropagation();
        });
        backdrop.addEventListener(
            "wheel",
            (e) => e.stopPropagation(),
            { passive: true },
        );

        if (opts.dismissOutside) {
            backdrop.addEventListener("pointerdown", e => {
                if (e.target === backdrop && popupStack.at(-1) === api) close();
            });
        }

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "sz-dialog-close";
        closeBtn.title = "Close";
        closeBtn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
        closeBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            close();
        });

        heading.appendChild(closeBtn);
        root.append(heading, body);
        backdrop.appendChild(root);
        host = backdrop;
    } else {
        if (opts.nested)
            root.classList.add("sz-dialog-nested");
        root.append(heading, body);
    }

    let closed = false;
    let resizeObserver;
    let pinnedTop;
    let userMoved = false;
    const draggable = Boolean(opts.draggable) && !blocking;

    function close() {
        if (closed) return;
        closed = true;
        resizeObserver?.disconnect();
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
        host.remove();
        opts.onClose?.();
    }

    function onDocDown(e) {
        if (blocking) return;
        if (popupStack[popupStack.length - 1] !== api)
            return;
        if (e.target?.closest?.(".szpc-prompt-tip")) return;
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
        body,
        reposition() {
            if (closed || !root.isConnected || blocking)
                return;
            if (userMoved) {
                const rect = root.getBoundingClientRect();
                clampPopupPosition(
                    root,
                    rect.left,
                    rect.top,
                );
                return;
            }
            if (opts.trackSize) {
                placeTracked(root, { ...opts, pinTop: pinnedTop });
                if (!opts.centered) pinnedTop = parseFloat(root.style.top);
            } else {
                placePopup(root, opts);
            }
        },
        setTitle(text) {
            titleEl.style.display = text ? "" : "none";
            titleEl.textContent = text || "";
        },
    };

    if (draggable && opts.title) {
        bindPopupDrag(root, titleEl, () => {
            userMoved = true;
        });
    }

    popupStack.push(api);
    document.body.appendChild(host);
    try {
        opts.render?.(body, api);
    } catch (error) {
        close();
        throw error;
    }
    if (closed) return api;
    api.reposition();
    if (opts.trackSize && !blocking && typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => requestAnimationFrame(api.reposition));
        resizeObserver.observe(root);
    }
    if (!blocking) {
        document.addEventListener(
            "pointerdown",
            onDocDown,
            true,
        );
    }
    document.addEventListener("keydown", onKey, true);
    return api;
}

export function openNodeSettings(node, title, options = []) {
    const receive = {
        label: "Receive metadata",
        help: "Allow a wired SZ Image Loader to apply compatible settings. Producer control takes priority.",
        value: node.properties?.sz_receive_metadata === true,
        set(value) {
            if (node.setProperty) node.setProperty("sz_receive_metadata", value);
            else node.properties.sz_receive_metadata = value;
            node.szRefreshMetadata?.();
        },
    };
    return openDialog({
        module: "Node", badge: "This node", title, width: 410,
        render(body) {
            for (const option of node.szRefreshMetadata ? [...options, receive] : options) {
                const row = document.createElement("label");
                row.className = "sz-option";
                const toggle = document.createElement(option.choices ? "select" : "input");
                if (option.choices) {
                    for (const [value, label] of option.choices) toggle.add(new Option(label, value));
                    toggle.value = String(option.value ?? "");
                    toggle.style.maxWidth = "200px";
                } else {
                    toggle.type = "checkbox";
                    toggle.setAttribute("role", "switch");
                    toggle.checked = Boolean(option.value);
                }
                toggle.setAttribute("aria-label", option.label);
                toggle.addEventListener("change", () => {
                    node.graph?.beforeChange?.();
                    try {
                        option.set(option.choices ? toggle.value : toggle.checked);
                        node.setDirtyCanvas?.(true, true);
                    } finally {
                        node.graph?.afterChange?.();
                    }
                });
                const help = document.createElement("small");
                help.textContent = option.help;
                row.append(option.label, toggle, help);
                body.appendChild(row);
            }
        },
    });
}
