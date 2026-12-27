import { registerNode, previewWidget, showInfoDialog } from "../ui.js";
import { app } from "../../../scripts/app.js";
import { api } from "../../../scripts/api.js";
import { getWorkflowDataFromFile } from "../../../scripts/metadata/parser.js";
import { metadataBar } from "./metadata_bar.js";

const NODE = "SZImageLoader";
const ASSET_DRAG_TYPE = "application/x-comfy-asset-info";
const REPLACE_PASTE_SETTING = "SZToolkit.ImageLoader.ReplacePastedImages";
const REPLACE_DROP_SETTING = "SZToolkit.ImageLoader.ReplaceDroppedImages";
const PREVIEW_WIDGET = "sz_loader_preview";

function widget(node, name) {
  return node.widgets?.find((item) => item.name === name);
}

function maskEditorPath(value) {
  if (typeof value !== "string") return null;
  const path = value.trim().replace(/\s*\[input\]$/, "").replaceAll("\\", "/");
  return /^(?:[^/]+\/)*clipspace-painted-masked-[^/]+\.png$/.test(path) ? path : null;
}

function clearNativePreview(node) {
  node.images = undefined;
  if (app.nodeOutputs?.[node.id]) {
    const outputs = { ...app.nodeOutputs };
    delete outputs[node.id];
    app.nodeOutputs = outputs;
  }
}

async function postEditorAction(action, image) {
  const response = await api.fetchApi(`/sz_toolkit/loader/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `MaskEditor ${action} failed`);
  return result;
}

function clipboardImage(event) {
  const file = [...(event.clipboardData?.files || [])].find((item) => item.type.startsWith("image/"));
  if (file) return file;
  for (const item of event.clipboardData?.items || []) {
    if (item.kind === "file" && item.type.startsWith("image/")) return item.getAsFile();
  }
  return null;
}

function isImageFile(file) {
  return !!file && (file.type?.startsWith("image/") || /\.(?:png|jpe?g|webp|bmp|tiff?|gif)$/i.test(file.name || ""));
}

function droppedImage(event) {
  const file = [...(event.dataTransfer?.files || [])].find(isImageFile);
  if (file) return file;
  for (const item of event.dataTransfer?.items || []) {
    if (item.kind === "file" && (item.type?.startsWith("image/") || !item.type)) {
      const file = item.getAsFile?.();
      if (isImageFile(file)) return file;
    }
  }
  return null;
}

function assetImageUrl(event) {
  if (!event.dataTransfer?.types?.includes(ASSET_DRAG_TYPE)) return null;
  let assetInfo;
  try {
    assetInfo = JSON.parse(event.dataTransfer.getData(ASSET_DRAG_TYPE));
  } catch {
    assetInfo = null;
  }
  const uri = event.dataTransfer.getData("text/uri-list")
    .split(/\r?\n/).find((line) => line && !line.startsWith("#"));
  if (!uri) return null;
  const url = new URL(uri, window.location.href);
  // ComfyUI's view endpoint can re-encode previews; request the original asset.
  if (/\/(?:api\/)?view$/.test(url.pathname)) url.searchParams.delete("preview");
  return { url, name: assetInfo?.filename || assetInfo?.attachment_ref };
}

async function fetchAssetImage({ url, name: assetName }) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load asset (${response.status})`);
  const blob = await response.blob();
  const name = (assetName || url.searchParams.get("filename") || url.pathname.split("/").pop() || "asset.png")
    .split(/[\\/]/).pop();
  const inferredType = { png: "image/png", webp: "image/webp", avif: "image/avif" }[name.split(".").pop().toLowerCase()];
  const type = blob.type?.startsWith("image/") ? blob.type : inferredType || blob.type;
  const file = new File([blob], name, { type });
  if (!isImageFile(file)) throw new Error("Dropped asset is not an image");
  return file;
}

function showDropError(error) {
  window.alert(`SZ Image Loader: ${error.message}`);
}

function isCanvasDrop(event) {
  const target = event.target;
  return !!target && (app.canvasContainer?.contains?.(target) || app.canvas?.canvas?.contains?.(target));
}

function nodeAtDrop(event) {
  const canvas = app.canvas;
  const domNodeId = event.target?.closest?.("[data-node-id]")?.getAttribute("data-node-id");
  if (domNodeId != null) {
    return canvas?.graph?._nodes?.find((node) => String(node.id) === domNodeId) || null;
  }
  canvas?.adjustMouseEvent?.(event);
  if (!Number.isFinite(event.canvasX) || !Number.isFinite(event.canvasY)) return null;
  return canvas.graph?.getNodeOnPos?.(event.canvasX, event.canvasY) || null;
}

function clearDragOverNode() {
  if (!app.dragOverNode) return;
  app.dragOverNode = null;
  app.canvas?.setDirty?.(false, true);
}

function clearDomNodeDragHighlight(event) {
  // Nodes 2.0 keeps its drop highlight in a Vue-local flag. A document-level
  // drop can bypass the node's own drop handler, so trigger its dragleave.
  event.target?.closest?.("[data-node-id]")?.dispatchEvent(new Event("dragleave"));
}

function selectedStreamNode() {
  const selected = Object.values(app.canvas?.selected_nodes || {});
  return selected.length === 1 && selected[0].type === NODE ? selected[0] : null;
}

function createStreamNodeForFile(file, position) {
  const canvas = app.canvas;
  if (!canvas?.graph || canvas.selectOnly) return false;
  const node = window.LiteGraph?.createNode(NODE);
  if (!node?._streamUpload) return false;
  node.pos = [...(position || canvas.graph_mouse || [100, 100])];
  if (!canvas.graph.add(node)) return false;
  canvas.selectItems?.([node]);
  canvas.graph.change?.();
  void node._streamUpload(file);
  return true;
}

function installPasteHandler() {
  if (window.__szImageLoaderPasteInstalled) return;
  window.__szImageLoaderPasteInstalled = true;
  document.addEventListener("paste", (event) => {
    if (event.defaultPrevented) return;
    const target = event.target;
    if (target instanceof Element && target.closest("input, textarea, [contenteditable='true']")) return;
    const node = selectedStreamNode();
    const file = clipboardImage(event);
    if (!file) return;
    if (node?._streamUpload) {
      event.preventDefault();
      event.stopImmediatePropagation();
      void node._streamUpload(file);
      return;
    }
    if (app.extensionManager?.setting?.get(REPLACE_PASTE_SETTING) !== true) return;
    // Keep paste into another selected image node under ComfyUI's control.
    const selected = Object.values(app.canvas?.selected_nodes || {});
    if (selected.length === 1 && (selected[0].pasteFile || selected[0].pasteFiles)) return;
    if (!createStreamNodeForFile(file)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}

function installDropHandler() {
  if (window.__szImageLoaderDropInstalled) return;
  window.__szImageLoaderDropInstalled = true;
  document.addEventListener("drop", async (event) => {
    if (event.defaultPrevented || !isCanvasDrop(event)) return;
    const node = nodeAtDrop(event);
    // Classic canvas nodes go through ComfyUI's native drop handler, which
    // clears dragOverNode before calling our onDragDrop callback.
    if (node && !event.target?.closest?.("[data-node-id]")) return;
    let assetUrl;
    try {
      assetUrl = assetImageUrl(event);
    } catch (error) {
      showDropError(error);
      return;
    }
    const file = assetUrl ? null : droppedImage(event);
    if (!assetUrl && !file) return;
    if (node?.type === NODE && node._streamUpload) {
      event.preventDefault();
      clearDragOverNode();
      clearDomNodeDragHighlight(event);
      try {
        void node._streamUpload(assetUrl ? await fetchAssetImage(assetUrl) : file);
      } catch (error) {
        showDropError(error);
      }
      return;
    }
    if (node || event.altKey || app.canvas?.selectOnly) return;
    if (app.extensionManager?.setting?.get(REPLACE_DROP_SETTING) !== true) return;
    // Let ComfyUI handle multi-file drops and its Alt-drop workflow gesture.
    if (!assetUrl && (event.dataTransfer?.files?.length || 0) !== 1) return;
    const position = [event.canvasX, event.canvasY];
    event.preventDefault();
    clearDragOverNode();
    let imageFile = file;
    if (assetUrl) {
      try {
        imageFile = await fetchAssetImage(assetUrl);
      } catch (error) {
        showDropError(error);
        return;
      }
    }
    if (["image/png", "image/webp", "image/avif"].includes(imageFile.type)) {
      let metadata;
      try {
        metadata = await getWorkflowDataFromFile(imageFile);
      } catch (error) {
        console.warn("[SZ Image Loader] Could not inspect dropped image metadata", error);
      }
      if (metadata?.workflow || metadata?.prompt || metadata?.parameters || metadata?.templates) {
        await app.handleFile(imageFile, "file_drop");
        return;
      }
    }
    if (!createStreamNodeForFile(imageFile, position)) await app.handleFile(imageFile, "file_drop");
  }, true);
}

function ensureStyles() {
  if (document.getElementById("sz-stream-image-loader-styles")) return;
  const style = document.createElement("style");
  style.id = "sz-stream-image-loader-styles";
  style.textContent = `
    .lg-node[data-node-type="${NODE}"] [data-media-region]:has(.lg-node-content) {
      display: none !important;
    }
  `;
  document.head.appendChild(style);
}

function showInfo() {
  showInfoDialog("SZ Image Loader", `
      <h2>SZ Image Loader</h2>
      <h3>Metadata</h3>
      <p>Wire metadata to an SZ receiver and enable Receive metadata in its settings or right-click menu. Green means enabled. Red keeps the wire connected but blocks automatic transfer. Auto sends settings on a new upload. Apply metadata sends them once. Click the result count to review skipped nodes or choose between sources.</p>
      <h3>Storage</h3>
      <p><code>keep_in_memory</code> ON (default): image bytes stay in a 512 MB server cache. A MaskEditor save creates temporary files in <code>input/</code>; this node also keeps the edited result in memory and removes those files when you replace the image. Select the image again after a server restart or cache eviction.</p>
      <p>OFF: each upload is saved under <code>input/</code>, registered in Assets, and remains available after restart. Existing files are never overwritten.</p>
      <h3>Filename pattern</h3>
      <p>Used when storage is OFF. Tokens: <code>{date}</code>, <code>{time}</code>, <code>{datetime}</code>, <code>{name}</code>, <code>{stem}</code>, <code>{ext}</code>, <code>{counter}</code>. For <code>portrait.webp</code>, name is <code>portrait.webp</code>, stem is <code>portrait</code>, and ext is <code>webp</code>. Date tokens support formats such as <code>{date:%Y-%m-%d}</code>. Use <code>/</code> for subfolders.</p>
      <p>Default: <code>{date}/{stem}_{counter}</code>. Prefer <code>{stem}</code> in filenames because the original extension is appended automatically. After changing the pattern, choose the image again to apply it.</p>
      <h3>Controls</h3>
      <p><b>Choose image</b> uploads a file. With this node selected, <b>Ctrl+V</b> pastes an image from the clipboard. Enable <b>Use SZ Image Loader for pasted images</b> under <b>Settings / SZ Toolkit / Image Loader</b> to create this node instead of Load Image when pasting onto the canvas.</p>
      <p>Drop an image onto this node to replace its image. Enable <b>Use SZ Image Loader for dropped images</b> in the same settings section to create this node when dropping one image without embedded workflow onto empty canvas space. Images with embedded workflows open as workflows.</p>
      <p><b>Open Input Folder</b> opens the saved image's folder. For an in-memory image or an empty node, it opens the root <code>input/</code> folder on the ComfyUI machine.</p>
      <h3>MaskEditor</h3>
      <p>Right-click the node and choose <b>Open in MaskEditor | Image Canvas</b>. ComfyUI saves four editor layers in <code>input/</code>. With memory mode ON, the edited result is copied into memory and the four files are removed when you replace the image in this node.</p>
  `);
}

async function openInputFolder(node) {
  const image_ref = widget(node, "image_ref")?.value || "";
  const request = async (open) => {
    const response = await api.fetchApi("/sz_toolkit/loader/open_folder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_ref, open }),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.error || "Could not open input folder");
    return result.folder;
  };
  try {
    const folder = await request(false);
    for (const bridge of [window.electronAPI, window.api]) {
      if (typeof bridge?.openPath !== "function") continue;
      try {
        await bridge.openPath(folder);
        return;
      } catch (error) {
        console.warn("[SZ Image Loader] desktop openPath failed", error);
      }
    }
    await request(true);
  } catch (error) {
    window.alert(`SZ Image Loader: ${error.message}`);
  }
}

function growToFit(node) {
  const minimum = node.computeSize?.();
  const current = node.size || minimum;
  if (minimum && current) {
    const width = Math.max(current[0] || 0, minimum[0] || 0, 360);
    const height = Math.max(current[1] || 0, minimum[1] || 0, 440);
    if (width !== current[0] || height !== current[1]) node.setSize([width, height]);
  }
  node.setDirtyCanvas?.(true, true);
}

function attachPreview(node) {
  if (node._streamPreview) return;
  ensureStyles();
  node._streamPreview = previewWidget(node, PREVIEW_WIDGET, {
    alt: "Uploaded image preview",
    empty: "Choose an image",
    error: "Preview unavailable - choose the image again",
    surfaces: { canvas: "never", vueNode: "shown", panel: "never" },
  });
  growToFit(node);
}

function updatePreview(node) {
  const preview = node._streamPreview;
  if (!preview) return;
  const ref = widget(node, "image_ref")?.value;
  if (!ref) {
    preview.image.removeAttribute("src");
    preview.image.style.display = "none";
    preview.caption.textContent = "Choose an image";
    node.imgs = undefined;
    return;
  }
  preview.caption.textContent = "Loading preview…";
  const relative = ref.startsWith("file:") ? ref.slice(5) : "stream-image.png";
  const parts = relative.split("/");
  const filename = parts.pop();
  const subfolder = parts.join("/");
  preview.image.src = api.apiURL(`/sz_toolkit/loader/preview?${new URLSearchParams({ ref, filename, subfolder, type: "input" })}`);
  // The native MaskEditor discovers images through node.imgs.
  node.imgs = [preview.image];
}

registerNode(NODE, {
  name: "SZImageLoader.upload",
  settings: [
    {
      id: REPLACE_PASTE_SETTING,
      category: ["SZ Toolkit", "Image Loader", "Paste"],
      name: "Use SZ Image Loader for pasted images",
      tooltip: "When pasting an image onto the canvas, create SZ Image Loader instead of Load Image.",
      type: "boolean",
      defaultValue: false,
    },
    {
      id: REPLACE_DROP_SETTING,
      category: ["SZ Toolkit", "Image Loader", "Drop"],
      name: "Use SZ Image Loader for dropped images",
      tooltip: "When dropping one image onto empty canvas space, create SZ Image Loader instead of Load Image. Drops onto an existing SZ Image Loader always replace its image.",
      type: "boolean",
      defaultValue: false,
    },
  ],
  setup() {
    installPasteHandler();
    installDropHandler();
  },
  async beforeRegisterNodeDef(nodeType, nodeData) {
    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function (...args) {
      const result = originalCreated?.apply(this, args);
      const ref = widget(this, "image_ref");
      if (ref) {
        ref.hidden = true;
        if (ref.element) ref.element.style.display = "none";
      }
      const editorImage = widget(this, "image");
      let selectedFile = null;
      let uploadNumber = 0;
      let editorRevision = 0;
      const adoptEditor = async (path) => {
        const revision = ++editorRevision;
        try {
          const result = await postEditorAction("adopt_mask", path);
          if (revision !== editorRevision || maskEditorPath(editorImage?.value) !== path) return;
          if (!widget(this, "keep_in_memory")?.value) return;
          ref.value = result.ref;
          clearNativePreview(this);
          updatePreview(this);
        } catch (error) {
          if (revision !== editorRevision) return;
          widget(this, "keep_in_memory").value = false;
          window.alert(`SZ Image Loader: ${error.message}`);
        }
      };
      if (editorImage) {
        editorImage.hidden = true;
        if (editorImage.element) editorImage.element.style.display = "none";
        const previous = editorImage.callback;
        editorImage.callback = (value, ...args) => {
          previous?.call(editorImage, value, ...args);
          const path = maskEditorPath(value);
          if (!path) return;
          // Native MaskEditor saved the edited image under input/.
          ++uploadNumber;
          this._szMetadata?.reset();
          ref.value = `file:${path}`;
          selectedFile = null;
          clearNativePreview(this);
          updatePreview(this);
          // MaskEditor replaces the native output after this callback returns.
          queueMicrotask(() => { clearNativePreview(this); updatePreview(this); });
          if (widget(this, "keep_in_memory")?.value) void adoptEditor(path);
          api.dispatchEvent(new CustomEvent("assets.seed.completed", {
            detail: { phase: "full", created: 1 },
          }));
        };
      }
      const picker = document.createElement("input");
      picker.type = "file";
      picker.accept = "image/*";
      picker.style.display = "none";
      document.body.appendChild(picker);

      const upload = async (file,send=true) => {
        const currentUpload = ++uploadNumber;
        this._szMetadata.reset();
        const oldEditorPath = maskEditorPath(editorImage?.value);
        const releaseOldMask = !!widget(this, "keep_in_memory")?.value && !!oldEditorPath;
        try {
          const form = new FormData();
          form.append("image", file);
          form.append("save", String(!widget(this, "keep_in_memory")?.value));
          form.append("pattern", widget(this, "filename_pattern")?.value || "{date}/{stem}_{counter}");
          const response = await api.fetchApi("/sz_toolkit/loader/upload", { method: "POST", body: form });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || `Upload failed (${response.status})`);
          if (currentUpload !== uploadNumber) return;
          ++editorRevision;
          ref.value = payload.ref;
          selectedFile = file;
          this._szMetadata.reset();
          if(send)void this._szMetadata.run(true);
          if (editorImage) editorImage.value = "";
          if (this.properties) this.properties.image = "";
          clearNativePreview(this);
          updatePreview(this);
          if (releaseOldMask) {
            const shared = this.graph?._nodes?.some((node) =>
              node !== this && maskEditorPath(widget(node, "image")?.value) === oldEditorPath);
            if (!shared) {
              postEditorAction("release_mask", oldEditorPath).catch((error) =>
                console.warn("[SZ Image Loader] Could not remove old MaskEditor files", error));
            }
          }
          if (payload.ref.startsWith("file:")) {
            // Same refresh path the frontend uses after a native input upload.
            api.dispatchEvent(new CustomEvent("assets.seed.completed", {
              detail: { phase: "full", created: 1 },
            }));
          }
        } catch (error) {
          if (currentUpload !== uploadNumber) return;
          window.alert(`SZ Image Loader: ${error.message}`);
        }
      };

      this.addWidget("button", "Choose image", null, () => picker.click(), { serialize: false });
      this._szMetadata=metadataBar(this,ref);
      this.addWidget("button", "Open Input Folder", null, () => { void openInputFolder(this); }, { serialize: false });
      this.addWidget("button", "Info", null, showInfo, { serialize: false });
      this._streamUpload = upload;
      this.pasteFile = (file) => upload(file);
      this.pasteFiles = (files) => {
        const file = [...files].find((item) => item.type?.startsWith("image/"));
        return file ? upload(file) : undefined;
      };
      const previousDragOver = this.onDragOver;
      this.onDragOver = (event) =>
        event.dataTransfer?.types?.some((type) => type === "Files" || type === ASSET_DRAG_TYPE) || previousDragOver?.call(this, event) || false;
      const previousDragDrop = this.onDragDrop;
      this.onDragDrop = async (event) => {
        try {
          const assetUrl = assetImageUrl(event);
          const file = assetUrl ? await fetchAssetImage(assetUrl) : droppedImage(event);
          if (!file) return previousDragDrop?.call(this, event) || false;
          void upload(file);
          return true;
        } catch (error) {
          showDropError(error);
          return true;
        }
      };
      attachPreview(this);
      picker.addEventListener("change", () => {
        if (picker.files?.[0]) upload(picker.files[0]);
        picker.value = "";
      });

      const mode = widget(this, "keep_in_memory");
      if (mode) {
        const previous = mode.callback;
        mode.callback = (...values) => {
          previous?.apply(mode, values);
          if (selectedFile) upload(selectedFile,false);
          else {
            const path = maskEditorPath(editorImage?.value);
            if (path) {
              if (mode.value) void adoptEditor(path);
              else {
                ++editorRevision;
                ref.value = `file:${path}`;
                updatePreview(this);
              }
            }
          }
        };
      }

      this._streamAdoptEditor = adoptEditor;

      const oldRemoved = this.onRemoved;
      this.onRemoved = (...values) => {
        ++uploadNumber;
        this._szMetadata.reset();
        oldRemoved?.apply(this, values);
        picker.remove();
      };
      queueMicrotask(() => updatePreview(this));
      return result;
    };

    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function (...args) {
      const result = originalConfigure?.apply(this, args);
      const auto = widget(this, "auto_metadata");
      if (auto && typeof this.properties?.sz_auto_metadata === "boolean") {
        auto.value = this.properties.sz_auto_metadata;
        delete this.properties.sz_auto_metadata;
      }
      this._szMetadata?.reset();
      const path = maskEditorPath(widget(this, "image")?.value);
      if (path) {
        widget(this, "image_ref").value = `file:${path}`;
        if (widget(this, "keep_in_memory")?.value) void this._streamAdoptEditor?.(path);
      }
      clearNativePreview(this);
      queueMicrotask(() => updatePreview(this));
      return result;
    };
  },
});
