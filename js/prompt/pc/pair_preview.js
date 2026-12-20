import { IMAGE_ICON_SVG } from "./icons.js";
import {
  clearPresetPreview,
  clearTemplatePreview,
  setPresetPreview,
  setTemplatePreview,
} from "./api.js";
import { injectPopupStyles } from "./popup.js";
import { normalizeShelfPath, SHELF_SEP } from "./shelf_paths.js";

const MAX_EDGE = 512;
const WEBP_QUALITY = 0.85;

let coverTip = null;

/** Library key written into blocks_data / URL: `одежда/office suit/v1`. */
export function pairPreviewKey(category, title) {
  const shelf = normalizeShelfPath(category);
  const name = String(title || "").trim();
  if (!name) return "";
  return shelf ? `${shelf}${SHELF_SEP}${name}` : name;
}

function withBust(url, bust = "") {
  if (!url) return "";
  const qs = bust ? `?v=${encodeURIComponent(bust)}` : "";
  return `${url}${qs}`;
}

/** Prefer shelf/title path (stable after F5); fall back to numeric id. */
export function presetPreviewUrl(presetOrId, bust = "") {
  if (presetOrId && typeof presetOrId === "object") {
    const key = pairPreviewKey(presetOrId.category, presetOrId.title);
    if (key) {
      return withBust(
        `/sz_toolkit/prompt/preset_preview/by/${key.split(SHELF_SEP).map(encodeURIComponent).join("/")}`,
        bust,
      );
    }
    const id = Number(presetOrId.id || 0);
    return id ? withBust(`/sz_toolkit/prompt/preset_preview/${id}`, bust) : "";
  }
  const id = Number(presetOrId || 0);
  return id ? withBust(`/sz_toolkit/prompt/preset_preview/${id}`, bust) : "";
}

/** Prefer folder/name path; fall back to numeric id. */
export function templatePreviewUrl(templateOrId, bust = "") {
  if (templateOrId && typeof templateOrId === "object") {
    const key = pairPreviewKey(templateOrId.folder, templateOrId.name || templateOrId.title);
    if (key) {
      return withBust(
        `/sz_toolkit/prompt/template_preview/by/${key.split(SHELF_SEP).map(encodeURIComponent).join("/")}`,
        bust,
      );
    }
    const id = Number(templateOrId.id || 0);
    return id ? withBust(`/sz_toolkit/prompt/template_preview/${id}`, bust) : "";
  }
  const id = Number(templateOrId || 0);
  return id ? withBust(`/sz_toolkit/prompt/template_preview/${id}`, bust) : "";
}

/**
 * Write the ready preview URL into blocks_data once (LoRA coverPath style).
 * Hover only reads group.loadedPreviewPath — never rebuilds.
 */
export function writeLoadedPreviewMeta(
  group,
  { id = 0, hasPreview = false, bust = "", category = "", title = "" } = {},
) {
  if (!group || typeof group !== "object") return;
  const presetId = Number(id || 0);
  const shelf = normalizeShelfPath(category || group.loadedCategory);
  const name = String(title || group.loadedTitle || "").trim();
  const key = pairPreviewKey(shelf, name);
  const on = Boolean(hasPreview) && Boolean(key || presetId);
  const rev = String(bust || Date.now());
  group.loadedPresetId = on ? presetId : 0;
  group.loadedHasPreview = on;
  group.loadedPreviewRev = on ? rev : "";
  group.loadedPreviewKey = on && key ? key : "";
  // Full ready URL — persisted in blocks_data next to loadedTitle.
  group.loadedPreviewPath = on
    ? presetPreviewUrl(key ? { category: shelf, title: name, id: presetId } : presetId, rev)
    : "";
}

export function clearLoadedPreviewMeta(group) {
  writeLoadedPreviewMeta(group, { id: 0, hasPreview: false });
}

/** Ready path from blocks_data only (no rebuild on hover). */
export function loadedPreviewSrc(group) {
  if (!group?.loadedHasPreview) return "";
  return String(group.loadedPreviewPath || "").trim();
}

export function hidePairPreviewTip() {
  if (!coverTip) return;
  coverTip.remove();
  coverTip = null;
}

/** Same pattern as Ultimate LoRA Loader: plain img.src from a known path. */
export function showPairPreviewTip(anchorEl, coverUrl) {
  hidePairPreviewTip();
  if (!coverUrl || !anchorEl) return;
  // Styles for .szpc-pair-preview-tip are in popup CSS (position/z-index).
  injectPopupStyles();

  const tip = document.createElement("div");
  tip.className = "szpc-pair-preview-tip";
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

export function bindPairPreviewHover(btn, getUrl) {
  if (!btn) return;
  // Property handlers like LoRA loader — more reliable inside Comfy DOM widgets.
  btn.onmouseenter = () => {
    const url = typeof getUrl === "function" ? getUrl() : getUrl;
    if (url) showPairPreviewTip(btn, url);
  };
  btn.onmouseleave = () => hidePairPreviewTip();
  btn.onmousedown = (e) => e.stopPropagation();
  btn.onclick = (e) => {
    e.stopPropagation();
    e.preventDefault();
    const url = typeof getUrl === "function" ? getUrl() : getUrl;
    if (url) showPairPreviewTip(btn, url);
  };
}

/** Compact eye control (div, no native title — it covers the tip). */
export function makePairPreviewBtn(getUrl, { className = "szpc-pair-preview-btn" } = {}) {
  const btn = document.createElement("div");
  btn.className = className;
  btn.innerHTML = IMAGE_ICON_SVG;
  bindPairPreviewHover(btn, getUrl);
  return btn;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = url;
  });
}

/** Resize pasted/file image → WebP blob (max edge 512). */
export async function compressPreviewBlob(blob) {
  const source = blob || null;
  if (!source || !String(source.type || "").startsWith("image/")) {
    throw new Error("Clipboard has no image");
  }
  const objectUrl = URL.createObjectURL(source);
  try {
    const img = await loadImage(objectUrl);
    const scale = Math.min(1, MAX_EDGE / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round((img.width || 1) * scale));
    const height = Math.max(1, Math.round((img.height || 1) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, width, height);
    const out = await new Promise((resolve) => {
      canvas.toBlob((b) => resolve(b), "image/webp", WEBP_QUALITY);
    });
    if (!out) throw new Error("Failed to encode preview");
    return out;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function readClipboardImageBlob() {
  if (!navigator.clipboard?.read) {
    throw new Error("Clipboard image paste is not supported here");
  }
  const items = await navigator.clipboard.read();
  for (const item of items) {
    const type = (item.types || []).find((t) => t.startsWith("image/"));
    if (!type) continue;
    return item.getType(type);
  }
  throw new Error("No image in clipboard");
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read image"));
    reader.readAsDataURL(blob);
  });
}

/**
 * Save/Edit UI: in-frame preview source menu.
 * Holds pending blob until uploadAfterSave(id).
 * `kind: "template"` uploads to template_preview routes.
 */
export function mountPreviewEditor(
  host,
  {
    initialUrl = "",
    widthCap = true,
    kind = "pair",
    statusReady = "",
    covers = null,
  } = {},
) {
  const isTemplate = kind === "template";
  const setPreview = isTemplate ? setTemplatePreview : setPresetPreview;
  const clearPreview = isTemplate ? clearTemplatePreview : clearPresetPreview;
  const readyText =
    statusReady ||
    (isTemplate ? "Preview ready — saved with the template" : "Preview ready — saved with the pair");

  const root = document.createElement("div");
  root.className = "szpc-pair-preview-edit" + (widthCap ? " capped" : "");

  const thumb = document.createElement("div");
  thumb.className = "szpc-pair-preview-thumb is-empty";

  function button(label) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "szpc-popup-btn";
    btn.textContent = label;
    return btn;
  }
  const img = document.createElement("img");
  img.alt = "Preview";
  img.hidden = true;
  const trigger = button("+ Add preview");
  trigger.classList.add("szpc-preview-trigger");
  trigger.setAttribute("aria-expanded", "false");
  const actions = document.createElement("div");
  actions.className = "szpc-pair-preview-edit-actions";
  actions.hidden = true;
  const pasteBtn = button("Paste");
  const chooseBtn = button("Choose…");
  const loraBtn = button("From added LoRA");
  const clearBtn = button("Clear");
  clearBtn.hidden = true;
  const file = document.createElement("input");
  file.type = "file";
  file.accept = "image/*";
  file.hidden = true;
  const status = document.createElement("div");
  status.className = "szpc-pair-preview-edit-status";
  status.setAttribute("role", "status");
  thumb.append(img, trigger, actions);
  root.append(thumb, file, status);
  host.appendChild(root);

  let pendingBlob = null;
  let clearExisting = false;
  let objectUrl = "";

  function paint(url) {
    const next = String(url || "").trim();
    // Don't revoke the URL we're about to show (ingestBlob used to set objectUrl then paint it).
    if (objectUrl && objectUrl !== next) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = "";
    }
    if (next) {
      if (next.startsWith("blob:")) objectUrl = next;
      img.onload = () => {
        img.hidden = false;
        trigger.textContent = "Change preview";
        thumb.classList.remove("is-empty");
        clearBtn.hidden = false;
      };
      img.onerror = () => {
        if (objectUrl === next) {
          URL.revokeObjectURL(objectUrl);
          objectUrl = "";
        }
        img.removeAttribute("src");
        img.hidden = true;
        trigger.textContent = "+ Add preview";
        thumb.classList.add("is-empty");
        clearBtn.hidden = true;
      };
      // Reset first so repeated pastes of the same blob URL still fire onload.
      img.removeAttribute("src");
      img.hidden = true;
      img.src = next;
    } else {
      img.onload = null;
      img.onerror = null;
      img.removeAttribute("src");
      img.hidden = true;
      trigger.textContent = "+ Add preview";
      thumb.classList.add("is-empty");
      clearBtn.hidden = true;
    }
  }

  if (initialUrl) paint(initialUrl);
  else paint("");

  let revision = 0;
  function closeMenu() {
    actions.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  }
  function openMenu() {
    if (!actions.hidden) return;
    actions.replaceChildren(pasteBtn, chooseBtn);
    if (covers) actions.append(loraBtn);
    actions.append(clearBtn);
    actions.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
  }
  trigger.onmouseenter = openMenu;
  trigger.onclick = () => { openMenu(); pasteBtn.focus({preventScroll:true}); };
  thumb.onmouseleave = closeMenu;
  thumb.onfocusout = e => {
    if (e.relatedTarget && !thumb.contains(e.relatedTarget)) closeMenu();
  };

  let processing = null;
  function ingest(source) {
    const job = prepare(source);
    processing = job;
    return job.finally(() => {
      if (processing === job) processing = null;
    });
  }
  async function prepare(source) {
    const ticket = ++revision;
    closeMenu();
    status.textContent = "Preparing preview…";
    try {
      const compressed = await compressPreviewBlob(await source());
      if (ticket !== revision) return;
      pendingBlob = compressed;
      clearExisting = false;
      paint(URL.createObjectURL(compressed));
      status.textContent = readyText;
    } catch (err) {
      if (ticket === revision) status.textContent = err?.message || "Preview failed";
      return {ok:false, error:status.textContent};
    }
  }
  pasteBtn.onclick = () => ingest(readClipboardImageBlob);
  chooseBtn.onclick = () => { closeMenu(); file.click(); };
  file.onchange = () => {
    const image = file.files?.[0];
    file.value = "";
    if (image) ingest(() => image);
  };
  function useCover(cover) {
    return ingest(async () => {
      const response = await fetch(cover.url, {mode:"same-origin"});
      if (!response.ok) throw new Error("Cannot load LoRA cover");
      return response.blob();
    });
  }
  loraBtn.onclick = async () => {
    const ticket = ++revision;
    try {
      const items = await covers();
      if (ticket !== revision || actions.hidden) return;
      if (!items.length) {
        closeMenu();
        status.textContent = "Link a LoRA with a cover first.";
        return;
      }
      if (items.length === 1) return useCover(items[0]);
      const back = button("‹ Back");
      back.onclick = () => { closeMenu(); trigger.click(); };
      actions.replaceChildren(back);
      for (const item of items) {
        const row = button("");
        row.classList.add("szpc-preview-source");
        row.title = item.file;
        const icon = document.createElement("img");
        icon.src = item.url;
        icon.alt = "";
        const name = document.createElement("span");
        name.textContent = item.name;
        row.append(icon, name);
        row.onclick = () => useCover(item);
        actions.append(row);
      }
      back.focus({preventScroll:true});
    } catch {
      status.textContent = "Cannot load linked covers";
    }
  };
  clearBtn.onclick = () => {
    ++revision;
    processing = null;
    closeMenu();
    pendingBlob = null;
    clearExisting = Boolean(initialUrl);
    paint("");
    status.textContent = clearExisting ? "Preview will be removed on save" : "";
  };
  root.addEventListener("paste", e => {
    for (const item of e.clipboardData?.items || []) {
      if (!item.type?.startsWith("image/")) continue;
      e.preventDefault();
      e.stopPropagation();
      ingest(() => item.getAsFile());
      return;
    }
  });
  return {
    root,
    async uploadAfterSave(entityId) {
      if (processing) {
        const failure = await processing;
        if (failure) return failure;
      }
      const id = Number(entityId || 0);
      if (!id) return { ok: true };
      if (pendingBlob) {
        const dataUrl = await blobToDataUrl(pendingBlob);
        return setPreview({ id, data: dataUrl, mime: pendingBlob.type });
      }
      if (clearExisting) {
        return clearPreview(id);
      }
      return { ok: true };
    },
    hasPending() {
      return Boolean(processing || pendingBlob) || clearExisting;
    },
  };
}
