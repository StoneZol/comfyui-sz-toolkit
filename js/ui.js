// Shared by every SZ node. Only styles toolkit-owned DOM.
import { app } from "../../scripts/app.js";

export function registerNode(id, extension) {
  const { beforeRegisterNodeDef, ...rest } = extension;
  app.registerExtension({
    ...rest,
    async beforeRegisterNodeDef(type, data, ...args) {
      if (data.name !== id) return;
      await beforeRegisterNodeDef.call(this, type, data, ...args);
      const created = type.prototype.onNodeCreated;
      type.prototype.onNodeCreated = function (...params) {
        const result = created?.apply(this, params);
        this.properties ??= {};
        if (!Object.hasOwn(this.properties, "sz_receive_metadata")) {
          this.addProperty?.("sz_receive_metadata", false, "boolean");
          this.properties.sz_receive_metadata ??= false;
        }
        return result;
      };
    },
  });
}

export function previewWidget(node, name, { alt, empty, error, surfaces, onLoad }) {
  const element = document.createElement("div");
  element.className = "sz-preview";
  const frame = document.createElement("div");
  frame.className = "sz-preview-frame";
  const image = document.createElement("img");
  image.alt = alt;
  image.draggable = false;
  image.style.display = "none";
  const caption = document.createElement("div");
  caption.className = "sz-preview-caption";
  caption.textContent = empty ?? "";
  image.addEventListener("load", () => {
    image.style.display = "block";
    caption.textContent = `${image.naturalWidth} × ${image.naturalHeight}`;
    onLoad?.();
  });
  image.addEventListener("error", () => {
    image.style.display = "none";
    caption.textContent = error;
  });
  frame.append(image);
  element.append(frame, caption);
  const widget = node.addDOMWidget(name, name, element, {
    serialize: false, margin: 0,
    ...(surfaces ? { surfaces } : {}),
    getMinHeight: () => 228,
    getHeight: () => "100%",
  });
  return { widget, image, caption };
}

// Only pass static, toolkit-owned help markup.
export function showInfoDialog(title, html) {
  const overlay = document.createElement("div");
  overlay.className = "sz-info-overlay";
  overlay.innerHTML = `
    <div class="sz-info-modal" role="dialog" aria-label="${title}">
      <button class="sz-info-close" type="button" title="Close">×</button>
      ${html}
    </div>`;
  const close = () => {
    document.removeEventListener("keydown", onKey);
    overlay.remove();
  };
  const onKey = (event) => { if (event.key === "Escape") close(); };
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });
  overlay.querySelector(".sz-info-close").addEventListener("click", close);
  document.addEventListener("keydown", onKey);
  document.body.appendChild(overlay);
}

const css = `
    .sz-info-overlay {
      position: fixed; inset: 0; z-index: 10000; background: rgba(0,0,0,.45);
      display: flex; align-items: center; justify-content: center;
    }
    .sz-info-modal {
      width: min(560px, calc(100vw - 32px)); max-height: 80vh; overflow: auto;
      box-sizing: border-box; padding: 18px; border-radius: 8px;
      background: var(--comfy-menu-bg, #202020); color: var(--fg-color, #eee);
      border: 1px solid var(--border-color, #444); font-size: 13px; line-height: 1.5;
      box-shadow: 0 12px 40px rgba(0,0,0,.4);
    }
    .sz-info-modal h2 { margin: 0 0 10px; font-size: 16px; }
    .sz-info-modal h3 { margin: 14px 0 6px; font-size: 13px; }
    .sz-info-modal p, .sz-info-modal ul { margin: 0 0 8px; }
    .sz-info-modal code { padding: 1px 4px; background: rgba(255,255,255,.08); border-radius: 3px; }
    .sz-info-close { float: right; border: 0; background: transparent; color: inherit; cursor: pointer; font-size: 19px; }

    .sz-preview {
      display: flex; flex: 1; flex-direction: column; box-sizing: border-box;
      min-height: 228px; padding: 8px 8px 0;
      color: var(--color-foreground, var(--fg-color, inherit));
    }
    .sz-preview-frame {
      position: relative; flex: 1; min-height: 0; overflow: hidden; border-radius: var(--sz-radius);
    }
    .sz-preview-frame img {
      position: absolute; inset: 0; display: block; width: 100%; height: 100%;
      object-fit: contain; object-position: center;
    }
    .sz-preview-caption {
      padding-top: 8px; text-align: center; font-size: 13px; line-height: 20px;
    }
    .lg-node-widgets:has(.sz-preview) {
      flex: 1; align-content: stretch;
    }
    .lg-node-widgets :is([data-widget-name="sz_loader_preview"],[data-widget-name="sz_saver_preview"]):has(.sz-preview) {
      display: flex; margin-inline-end: -12px;
    }
    .lg-node-widgets :is([data-widget-name="sz_loader_preview"],[data-widget-name="sz_saver_preview"]):has(.sz-preview) > div:first-child {
      display: none;
    }
    .lg-node-widgets :is([data-widget-name="sz_loader_preview"],[data-widget-name="sz_saver_preview"]) > div:has(.sz-preview),
    .lg-node-widgets div:has(> .sz-preview) {
      display: flex; flex: 1; min-width: 0; min-height: 0;
    }
    .lg-node-widgets div:has(> .sz-preview) {
      flex-direction: column;
    }

:is(.sz-preview, .szfll-container, .szullc-preset-backdrop, .szfll-popup-overlay, .szsp-root, .szsp-popup-root, .szpc-root, .szpc-popup-backdrop, .szais-naming-backdrop,
    .sz-info-overlay, .szpc-civitai-overlay) {
  --sz-radius: 6px;
  --sz-edge: var(--border-color, #494950);
  --sz-text: var(--color-foreground, var(--fg-color, #ddd));
  --sz-focus: var(--p-primary-color, #73b3ff);
  color: var(--sz-text);
  font-family: var(--comfy-font-family, inherit);
  font-size: 13px;
}
:is(.szfll-container, .szullc-preset-backdrop, .szfll-popup-overlay, .szsp-root, .szsp-popup-root, .szpc-root, .szpc-popup-backdrop, .szais-naming-backdrop,
    .sz-info-overlay) :is(button,input,select,textarea) {
  font-family: inherit;
  border-radius: var(--sz-radius);
  accent-color: var(--sz-focus);
}
:is(.szfll-container, .szullc-preset-backdrop, .szfll-popup-overlay, .szsp-root, .szsp-popup-root, .szpc-root, .szpc-popup-backdrop, .szais-naming-backdrop,
    .sz-info-overlay) :focus-visible {
  outline: 2px solid var(--sz-focus);
  outline-offset: 1px;
}
`;

if (!document.getElementById("sz-toolkit-ui")) {
  const style = document.createElement("style");
  style.id = "sz-toolkit-ui";
  style.textContent = css;
  document.head.append(style);
}
