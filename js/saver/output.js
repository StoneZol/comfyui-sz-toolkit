import { api } from "../../../scripts/api.js";

async function tryDesktopOpenPath(absPath) {
  if (!absPath) return false;
  const bridges = [window.electronAPI, window.api].filter(Boolean);
  for (const bridge of bridges) {
    try {
      if (typeof bridge.openPath === "function") {
        await bridge.openPath(absPath);
        return true;
      }
    } catch (err) {
      console.warn("[AIS] desktop openPath failed", err);
    }
  }
  // Fallback: relative to Comfy basePath via openFolder-style helpers is not
  // exposed for arbitrary subfolders — server open handles that.
  return false;
}

export async function revealOutput(payload) {
  async function resolve(open) {
    const res = await api.fetchApi("/sz_toolkit/saver/open_output", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, open }),
    });
    const data = await res.json();
    if (!data.ok) throw Error(data.error || "Cannot open output folder");
    return data.folder;
  }
  if (!await tryDesktopOpenPath(await resolve(false))) await resolve(true);
}
