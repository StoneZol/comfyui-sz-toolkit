import {app} from "../../../scripts/app.js";
import {draggableModel,installModelDrops} from "./drop.js";
import {bindManagerWheel, modelFrame, el, button, events, list, match, folderLevel, folderButton, request, run, watch} from "./library.js";
import {showDetails} from "./details.js";
import {moveButton,showDuplicates} from "./organization.js";
import {styles} from "./styles.js";

const kinds = {loras:"LoRAs",checkpoints:"Checkpoints",diffusion_models:"Diffusion models",
  vae:"VAEs",ultralytics:"Detectors",embeddings:"Embeddings",text_encoders:"Text encoders",hypernetworks:"Hypernetworks"};

function select(title, values) {
  const box=el("select","");
  box.setAttribute("aria-label",title);
  for(const [key,value] of Object.entries(values)) box.add(new Option(value,key));
  return box;
}

function populate(box, label, values) {
  const prev=box.value;
  box.replaceChildren(new Option(label,""));
  for (const value of values) box.add(new Option(value,value));
  if(values.includes(prev)) box.value=prev;
}

export function progress(s) {
  if(!s.phase) return "";
  const parts=[s.phase + " · " + s.done + "/" + s.total];
  for (const [k,v] of Object.entries({imported:"imported",hashed:"hashed",reused:"cached",
    inspected:"headers",inspection_errors:"header errors",matched:"matched",missing:"unmatched",covers:"covers",no_cover:"no preview",errors:"errors"})) {
    if(s[k]) parts.push(s[k]+" "+v);
  }
  if(s.map_error) parts.push("Invalid Anima maps");
  return parts.join(" · ") + (s.error ? " · "+s.error : "");
}

const storageKey="SZToolkit.Models.sidebar.v1";
const views={one:["pi-stop","One column"],two:["pi-th-large","Two columns"],list:["pi-list","List"]};

function readState() {
  let saved;
  try { saved=JSON.parse(localStorage.getItem(storageKey)); } catch {}
  const tabs={};
  for(const key of Object.keys(kinds)) {
    const item=saved?.tabs?.[key];
    tabs[key]={
      folder:typeof item?.folder==="string" ? item.folder : "",
      query:typeof item?.query==="string" ? item.query : "",
      base:typeof item?.base==="string" ? item.base : "",
      top:Number.isFinite(item?.top) ? Math.max(0,item.top) : 0,
      limit:Number.isSafeInteger(item?.limit) ? Math.max(72,item.limit) : 72
    };
  }
  return {kind:Object.hasOwn(kinds,saved?.kind)?saved.kind:"loras",
    view:Object.hasOwn(views,saved?.view)?saved.view:"two",tabs};
}

let active;
function render(host) {
  styles();
  active?.abort();
  active=new AbortController();
  const {signal}=active;
  const root=el("div","szm");
  host.replaceChildren(root);
  const info=el("div","szm-status");
  const title=el("div","szm-bar");
  const count=el("span","szm-pill");
  const duplicates=button("Duplicates",async()=>{
    duplicates.disabled=true;
    info.textContent="Checking files locally…";
    try{
      const job=await run("scan","all");
      if(signal.aborted||job.phase==="Stopped")return;
      if(job.phase!=="Complete")throw Error(job.error||"Local scan did not complete.");
      showDuplicates(showDetails,job.errors);
    }catch(e){info.textContent=e.message;}
    finally{duplicates.disabled=false;}
  },"szm-duplicates");
  duplicates.title="Find identical files across all model types locally";
  duplicates.append(el("i","pi pi-clone"));
  title.append(el("strong","","SZ Model Manager"),count,duplicates);
  const reload=button("↻",()=>load());
  reload.title="Refresh files from ComfyUI";
  reload.setAttribute("aria-label",reload.title);
  const state=readState();
  let kind=state.kind, folder=state.tabs[kind].folder;
  function save() {
    try { localStorage.setItem(storageKey,JSON.stringify(state)); } catch {}
  }
  const devices=el("div","szm-actions");
  for(const [id,[icon,label]] of Object.entries(views)) {
    const option=button("",()=>{
      if(state.view===id) return;
      state.view=id;
      applyView();
      grid.scrollTop=state.tabs[kind].top=0;
      save();
    },"szm-view");
    option.append(el("i","pi "+icon));
    option.title=label;
    option.setAttribute("aria-label",label);
    devices.append(option);
  }
  function applyView() {
    grid.setAttribute("data-view",state.view);
    Object.keys(views).forEach((id,i)=>devices.children[i].setAttribute("aria-pressed",String(id===state.view)));
  }
  const types=el("div","szm-types");
  const tabs=new Map();
  function markType() {
    for(const [id,tab] of tabs) tab.setAttribute("aria-pressed",String(kind===id));
  }
  for(const [id,label] of Object.entries(kinds)) {
    const tab=button(label,()=>{
      if(kind===id) return;
      clearTimeout(timer);
      kind=state.kind=id;
      folder=state.tabs[kind].folder;
      search.value=state.tabs[kind].query;
      save();
      loaded=false;
      base.value="";
      rows=[];
      grid.replaceChildren();
      markType();
      pathBar();
      load();
    },"szm-kind");
    tabs.set(id,tab);
    types.append(tab);
  }
  markType();
  const search=el("input","");
  search.type="search";
  search.value=state.tabs[kind].query;
  search.placeholder="Names, folders, tags, triggers…";
  const crumbs=el("nav","szm-path");
  const base=select("Base model",{"":"All bases"});
  const filters=el("div","szm-filters");
  filters.append(search,base);
  const jobs=el("div","szm-bar");
  const action=select("Operation",{
    smart:"Smart Sync",import:"Import from Toolkit"
  });
  const scope=el("div","szm-muted","Both operations cover all model types and folders.");

  const meter=el("progress","");
  meter.hidden=true;
  const grid=el("div","szm-grid");
  applyView();
  bindManagerWheel(root,grid);
  let loaded=false, scrollTimer;
  grid.addEventListener("scroll",()=>{
    if(!loaded || !grid.clientHeight) return;
    state.tabs[kind].top=grid.scrollTop;
    clearTimeout(scrollTimer);
    scrollTimer=setTimeout(save,150);
  },{signal});
  signal.addEventListener("abort",()=>{clearTimeout(scrollTimer); save();});
  globalThis.addEventListener?.("pagehide",save,{signal});
  const start=button("Run",async()=>{
    start.disabled=true;
    try {
      await run(action.value,"all");
    } catch(e) { info.textContent=e.message; }
    finally { start.disabled=false; }
  },"primary");
  const stop=button("Stop",()=>request("sync",{action:"stop"}).catch(e=>info.textContent=e.message));
  stop.hidden=true;
  jobs.append(action,start,stop,reload);
  root.append(title,jobs,scope,meter,info,types,filters,crumbs,devices,grid);
  let rows=[], ready=false, requestId=0, timer;
  function go(path) {
    folder=path;
    search.value="";
    paint();
  }
  function pathBar() {
    crumbs.replaceChildren(folderButton(()=>({kind,folder}),info,"Open current folder"),button(kinds[kind],()=>go("")));
    const parts=folder ? folder.split("/") : [];
    parts.forEach((name,i)=>{
      crumbs.append(el("span","","›"),button(name,()=>go(parts.slice(0,i+1).join("/"))));
    });
  }
  function paint(restore=false) {
    const current=state.tabs[kind];
    if(!restore || current.folder!==folder) {
      current.top=0;
      current.limit=72;
    }
    Object.assign(current,{folder,query:search.value,base:base.value});
    save();
    pathBar();
    const {files:filtered,children,count:hits}=folderLevel(rows,folder,search.value,base.value);
    count.textContent=hits+" / "+rows.length;
    grid.replaceChildren();
    grid.scrollTop=0;
    for(const [name,n] of children) {
      const dest=folder ? folder+"/"+name : name;
      const item=button("",()=>go(dest),"szm-dir");
      item.title=dest;
      item.append(el("i","pi pi-folder"),el("span","",name),el("small","",String(n)),el("i","pi pi-angle-right"));
      grid.append(item);
    }
    if(!filtered.length) grid.scrollTop=current.top;
    if(!hits) {
      grid.append(el("div","szm-empty",!ready ? "Run Smart Sync to index the entire library and fill missing metadata, or Import from Toolkit to use the local database." : "No matching files."));
      return;
    }
    if (!filtered.length) return;
    let limit=0;
    function page(size=72) {
      const fragment=document.createDocumentFragment();
      for(const row of filtered.slice(limit,limit+size)) {
        const card=button("",async()=>{
          if(row.hash) return showDetails(row);
          try {
            await run("scan",row.model_type,{filename:row.filename});
            const data=await list(row.model_type);
            const indexed=data.models.find(m=>m.filename===row.filename);
            if(indexed) showDetails(indexed);
          } catch(e) { info.textContent=e.message; }
        },"szm-card");
        const filename=row.filename.split(/[\\/]/).pop();
        card.title=row.filename;
        draggableModel(card,row);
        const frame=modelFrame(row.local_cover_path,row.hash?"No preview":"Click to index");
        const image=frame.querySelector?.("img");
        if(image)image.draggable=false;
        if(row.base_model) frame.append(el("span","szm-base",row.base_model));
        card.append(frame,el("strong","",row.civitai_model_name||filename),
          el("small","",row.civitai_model_name ? filename : row.version_name || "Local file"));
        const tile=el("div","szm-tile");
        tile.append(card,moveButton(row,path=>{info.textContent="Moved to "+path;},true));
        fragment.append(tile);
      }
      limit+=size;
      current.limit=limit;
      save();
      if(limit<filtered.length) {
        const more=button("Show more",()=>{more.remove();page();},"szm-more");
        fragment.append(more);
      }
      grid.append(fragment);
    }
    page(current.limit);
    grid.scrollTop=current.top;
  }
  async function load() {
    const id=++requestId;
    try {
      const data=await list(kind,null,true);
      if(signal.aborted || id!==requestId) return;
      rows=data.models;
      console.info("[SZ Models] Loaded",kind,rows.length);
      ready=data.ready;
      while(folder && !rows.some(m=>match(m,"",folder,""))) {
        folder=folder.split("/").slice(0,-1).join("/");
      }
      const bases=[...new Set(rows.map(m=>m.base_model).filter(Boolean))].sort();
      populate(base,"All bases",bases);
      if(bases.includes(state.tabs[kind].base)) base.value=state.tabs[kind].base;
      loaded=true;
      paint(true);
    } catch(e) { info.textContent=e.message; }
  }
  base.onchange=()=>paint();
  search.oninput=()=>{
    clearTimeout(timer);
    Object.assign(state.tabs[kind],{query:search.value,top:0,limit:72});
    save();
    timer=setTimeout(()=>paint(),100);
  };
  signal.addEventListener("abort",()=>clearTimeout(timer));
  events.addEventListener("change",()=>{ if (root.isConnected) load(); },{signal});
  events.addEventListener("progress",({detail:s})=>{
    info.textContent=progress(s);
    info.title=s.current || "";
    meter.hidden=stop.hidden=!s.running;
    duplicates.disabled=start.disabled=action.disabled=s.running;
    for(const tab of tabs.values()) tab.disabled=s.running;
    meter.max=s.total||1;
    meter.value=s.done||0;
  },{signal});
  load();
  watch().catch(e=>info.textContent=e.message);
}

// Custom control: never pass credentials to the ComfyUI settings setter.
function tokenControl() {
  styles();
  const box=el("div","szm-detail");
  const field=el("input","");
  field.type="password";
  field.autocomplete="new-password";
  field.placeholder="Civitai token · saved as plaintext";
  field.setAttribute("aria-label",field.placeholder);
  field.style.flex="1 1 190px";
  field.maxLength=1024;
  const note=el("div","szm-status","Checking local token…");
  note.setAttribute("role","status");
  const save=button("Save",()=>update({token:field.value.trim()}),"primary");
  const remove=button("Remove",()=>{
    if(window.confirm("Remove the saved Civitai token from this server?")) update({remove:true});
  });
  const bar=el("div","szm-bar");
  bar.append(field,save,remove);
  box.append(bar,note);
  let state;
  function enable() {
    field.disabled=!state?.supported;
    save.disabled=field.disabled || !field.value.trim();
    remove.disabled=!state?.saved;
  }
  async function update(data) {
    save.disabled=remove.disabled=field.disabled=true;
    try {
      state=await request("token",data);
      field.value="";
      note.textContent=state.saved ? (state.legacy ? "Saved · Windows DPAPI" : "Saved on this server · plaintext") :
        state.environment ? "Using CIVITAI_API_TOKEN from the server environment" :
        state.supported ? "Optional · no token saved" : "Set CIVITAI_API_TOKEN in the server environment";
      save.textContent=state.saved ? "Replace" : "Save";
    } catch (e) { note.textContent=e.message; }
    finally { enable(); }
  }
  field.addEventListener("input",enable);
  field.addEventListener("keydown",e=>{
    e.stopPropagation();
    if(e.key==="Enter" && !save.disabled) {e.preventDefault();save.click();}
  });
  update();
  return box;
}

app.registerExtension({
  name:"sz.toolkit.models",
  settings:[{
    id:"SZToolkit.ModelManager.CivitaiToken",
    name:"Civitai API token",
    category:["SZ Toolkit","Connections","Civitai API token"],
    defaultValue:"",
    type:tokenControl,
  },{
    id:"SZToolkit.ModelManager.Verify",
    name:"Verify model hashes",
    category:["SZ Toolkit","Model Manager","Verify model hashes"],
    defaultValue:"",
    type() {
      const area=el("div","szm-detail");
      const note=el("div","szm-status");
      const verify=button("Verify all SHA-256",async()=>{
        if(!window.confirm("Recalculate SHA-256 for all model folders locally? This can take a long time. Use Stop in SZ Models to cancel.")) return;
        verify.disabled=true;
        note.textContent="Verifying… See SZ Models for progress.";
        try { note.textContent=progress(await run("verify","all")); }
        catch(e) { note.textContent=e.message; }
        finally { verify.disabled=false; }
      });
      area.append(verify,note);
      return area;
    },
  }],
  setup() {
    installModelDrops(app);
    app.extensionManager.registerSidebarTab({
      id:"sz.toolkit.models", title:"SZ Models", tooltip:"SZ Model Manager",
      icon:"pi pi-th-large", type:"custom", render
    });
  }
});
