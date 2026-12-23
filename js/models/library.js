import { api } from "../../../scripts/api.js";

export const events = new EventTarget();
export const changed = () => events.dispatchEvent(new Event("change"));

// Keep wheel events inside the manager even when the canvas cancels native scrolling.
export function bindManagerWheel(root, list=root) {
  let lastWheel = -Infinity;
  root.addEventListener("wheel", e => {
    if (!e.deltaY || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.stopPropagation();
    if (!e.cancelable && !e.defaultPrevented) return;
    e.preventDefault();
    const nested = e.target.closest?.("textarea, .szm-description, .szm-tags");
    const now = performance.now();
    if (now-lastWheel > 400) {
      console.debug("[SZ Models] wheel", list===root ? "details" : "sidebar",
        {height:list.clientHeight, content:list.scrollHeight, top:list.scrollTop, nested:!!nested});
    }
    lastWheel = now;
    for (const box of [nested,list]) {
      if (!box || box.scrollHeight <= box.clientHeight) continue;
      const max = box.scrollHeight - box.clientHeight;
      if (e.deltaY < 0 ? box.scrollTop <= 0 : box.scrollTop >= max-0.5) continue;
      const unit = e.deltaMode===1 ? 16 : e.deltaMode===2 ? box.clientHeight : 1;
      box.scrollTop = Math.max(0,Math.min(max,box.scrollTop + e.deltaY*unit));
      break;
    }
  }, {capture:true, passive:false});
}

export async function request(path, data) {
  const options = {cache:"no-store"};
  if (data !== undefined) {
    options.method = "POST";
    if (data instanceof Blob) options.body = data;
    else {
      options.headers = {"Content-Type":"application/json"};
      options.body = JSON.stringify(data);
    }
  }
  let res;
  try {
    res = await api.fetchApi("/sz_toolkit/models/" + path, options);
    if (!res.ok) throw new Error((await res.text()).slice(0,200) || "HTTP " + res.status);
    return await res.json();
  } catch (error) {
    console.error("[SZ Models] Request failed", path.split(/[/?]/)[0], res?.status ?? "network");
    throw error;
  }
}

export async function list(kind, sha, live=false) {
  const query = new URLSearchParams({kind});
  if (sha) query.set("sha",sha);
  if (live) query.set("live","1");
  const data = await request("list?" + query);
  for (const model of data.models) model.szCatalog = true;
  return data;
}

export function match(model, query, folder, base) {
  const path = model.filename.replaceAll("\\","/");
  if (folder && !path.startsWith(folder + "/")) return false;
  if (base && model.base_model !== base) return false;
  if (!query.trim()) return true;
  const haystack = [path, model.civitai_model_name, model.version_name, model.notes,
    model.base_model, ...(model.trained_words || []), ...(model.user_groups || []), ...(model.tags || [])].join(" ").toLowerCase();
  return query.toLowerCase().trim().split(/\s+/).every(t => haystack.includes(t));
}

export function folderLevel(models, folder, query, base) {
  const branch = models.filter(m=>match(m,query,folder,base));
  const children = new Map(), files = [];
  for (const model of branch) {
    const path = model.filename.replaceAll("\\","/");
    const relative = folder ? path.slice(folder.length+1) : path;
    if (!relative.includes("/") || query.trim()) {
      files.push(model);
      continue;
    }
    const child = relative.split("/")[0];
    children.set(child, (children.get(child)||0)+1);
  }
  return {files, children:[...children].sort(([a],[b])=>a.localeCompare(b)), count:branch.length};
}

export function folderButton(getScope, status, label="Open folder") {
  const b=button("",async e=>{
    e.stopPropagation();
    b.disabled=true;
    try { await request("open_folder",getScope()); }
    catch (err) { status.textContent=err.message; }
    finally { b.disabled=false; }
  },"szm-open");
  b.title=label;
  b.setAttribute("aria-label",label);
  b.append(el("i","pi pi-folder-open"));
  return b;
}

export function el(tag, cls, text) {
  const node = document.createElement(tag);
  node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

export function modelFrame(cover,empty="No preview") {
  const frame=el("span","szm-frame");
  if(!cover){frame.textContent=empty;return frame;}
  const image=el("img","");
  image.alt="";
  image.loading="lazy";
  image.onerror=()=>{frame.textContent="No preview";};
  image.src=cover;
  frame.append(image);
  return frame;
}

export function button(text, fn, cls="") {
  const b = el("button",cls,text);
  b.type="button";
  b.addEventListener("click",fn);
  return b;
}

export function copy(text, label="Copy") {
  return button(label, async e => {
    const target = e.currentTarget;
    try {
      await navigator.clipboard.writeText(typeof text === "function" ? text() : text);
      target.textContent="Copied";
    } catch { target.textContent="Copy failed"; }
    setTimeout(()=>target.textContent=label,1400);
  });
}

let watcher;
export function watch(started=false) {
  if (watcher) return watcher;
  watcher = (async()=>{
    let state;
    do {
      state = await request("status");
      events.dispatchEvent(new CustomEvent("progress",{detail:state}));
      if (state.running) {
        started=true;
        await new Promise(resolve=>setTimeout(resolve,750));
      }
    } while (state.running);
    if (started) changed();
    return state;
  })().finally(()=>{watcher=null;});
  return watcher;
}

export async function run(action, kind, scope={}) {
  if (action === "smart" || action === "online" || action === "refresh") {
    const target = kind==="all" ? "all model types and folders" : scope.filename || (scope.folder ? kind + "/" + scope.folder : "all " + kind);
    if (!window.confirm("Sync " + target + " with Civitai?\nThis sends file SHA-256 hashes for lookup and downloads static previews. Refresh also requests model descriptions by Civitai ID. Private models may be included.")) return;
  }
  await request("sync",{action,kind,...scope});
  return watch(true);
}
