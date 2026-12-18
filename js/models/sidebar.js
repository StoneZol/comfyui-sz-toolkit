import {app} from "../../../scripts/app.js";
import {bindManagerWheel, el, button, events, list, match, folderLevel, folderButton, request, run, watch} from "./library.js";
import {showDetails} from "./details.js";
import {styles} from "./styles.js";

const kinds = {loras:"LoRAs",checkpoints:"Checkpoints",diffusion_models:"Diffusion models",
  vae:"VAEs",embeddings:"Embeddings",text_encoders:"Text encoders",hypernetworks:"Hypernetworks"};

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
    matched:"matched",missing:"unmatched",covers:"covers",no_cover:"no preview",errors:"errors"})) {
    if(s[k]) parts.push(s[k]+" "+v);
  }
  return parts.join(" · ") + (s.error ? " · "+s.error : "");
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
  title.append(el("strong","","SZ Model Manager"),count);
  const reload=button("↻",()=>load());
  reload.title="Refresh files from ComfyUI";
  reload.setAttribute("aria-label",reload.title);
  let kind="loras", folder="";
  const devices=el("div","szm-actions");
  devices.append(reload,folderButton(()=>({kind,folder}),info,"Open current folder"));
  title.append(devices);
  const types=el("div","szm-types");
  const tabs=new Map();
  function markType() {
    for(const [id,tab] of tabs) tab.setAttribute("aria-pressed",String(kind===id));
  }
  for(const [id,label] of Object.entries(kinds)) {
    const tab=button(label,()=>{
      if(kind===id) return;
      kind=id;
      folder=search.value=base.value="";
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
  search.placeholder="Names, folders, tags, triggers…";
  const crumbs=el("nav","szm-path");
  const base=select("Base model",{"":"All bases"});
  const filters=el("div","szm-filters");
  filters.append(search,base);
  const jobs=el("div","szm-bar");
  const action=select("Operation",{
    scan:"Scan local",import:"Import Toolkit metadata + scan",online:"Fill missing info + previews",
    refresh:"Refresh info + previews",verify:"Rehash locally"
  });
  const scope=el("div","szm-muted");

  const meter=el("progress","");
  meter.hidden=true;
  const grid=el("div","szm-grid");
  bindManagerWheel(root,grid);
  const start=button("Run",async()=>{
    start.disabled=true;
    try {
      await run(action.value,kind,{folder});
    } catch(e) { info.textContent=e.message; }
    finally { start.disabled=false; }
  },"primary");
  const stop=button("Stop",()=>request("sync",{action:"stop"}).catch(e=>info.textContent=e.message));
  stop.hidden=true;
  jobs.append(action,start,stop);
  root.append(title,types,filters,jobs,scope,meter,info,crumbs,grid);
  let rows=[], ready=false, requestId=0, timer;
  function go(path) {
    folder=path;
    search.value="";
    paint();
  }
  function pathBar() {
    crumbs.replaceChildren(button(kinds[kind],()=>go("")));
    const parts=folder ? folder.split("/") : [];
    parts.forEach((name,i)=>{
      crumbs.append(el("span","","›"),button(name,()=>go(parts.slice(0,i+1).join("/"))));
    });
  }
  function paint() {
    pathBar();
    const {files:filtered,children,count:hits}=folderLevel(rows,folder,search.value,base.value);
    const inScope=rows.filter(m=>match(m,"",folder,""));
    const total=inScope.filter(m=>m.hash).length;
    count.textContent=hits+" / "+rows.length;
    scope.textContent="Job scope · "+(folder || kinds[kind])+" · "+total+"/"+inScope.length+" indexed. Search and base only filter the view.";
    grid.replaceChildren();
    grid.scrollTop=0;
    for(const [name,n] of children) {
      const dest=folder ? folder+"/"+name : name;
      const item=button("",()=>go(dest),"szm-dir");
      item.title=dest;
      item.append(el("i","pi pi-folder"),el("span","",name),el("small","",String(n)),el("i","pi pi-angle-right"));
      grid.append(item);
    }
    if(!hits) {
      grid.append(el("div","szm-empty",!ready ? "Choose Import Toolkit metadata + scan for an existing library, or Scan local to start offline. Run once per model type." : "No matching files."));
      return;
    }
    if (!filtered.length) return;
    let limit=0;
    function page() {
      const fragment=document.createDocumentFragment();
      for(const row of filtered.slice(limit,limit+72)) {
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
        const frame=el("div","szm-frame");
        if(row.local_cover_path) {
          const image=el("img","");
          image.alt="";
          image.loading="lazy";
          image.src=row.local_cover_path;
          frame.append(image);
        } else frame.textContent=row.hash ? "No preview" : "Click to index";
        if(row.base_model) frame.append(el("span","szm-base",row.base_model));
        card.append(frame,el("strong","",row.civitai_model_name||filename),
          el("small","",row.civitai_model_name ? filename : row.version_name || "Local file"));
        const tile=el("div","szm-tile");
        tile.append(card,folderButton(()=>({kind:row.model_type,filename:row.filename}),info,"Open containing folder"));
        fragment.append(tile);
      }
      limit+=72;
      if(limit<filtered.length) {
        const more=button("Show more",()=>{more.remove();page();},"szm-more");
        fragment.append(more);
      }
      grid.append(fragment);
    }
    page();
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
      populate(base,"All bases",[...new Set(rows.map(m=>m.base_model).filter(Boolean))].sort());
      paint();
    } catch(e) { info.textContent=e.message; }
  }
  base.onchange=()=>paint();
  search.oninput=()=>{clearTimeout(timer); timer=setTimeout(paint,100);};
  signal.addEventListener("abort",()=>clearTimeout(timer));
  events.addEventListener("change",()=>{ if (root.isConnected) load(); },{signal});
  events.addEventListener("progress",({detail:s})=>{
    info.textContent=progress(s);
    info.title=s.current || "";
    meter.hidden=stop.hidden=!s.running;
    start.disabled=action.disabled=s.running;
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
  field.placeholder="Paste Civitai API token";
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
      note.textContent=state.saved ? "Saved on this server · Windows DPAPI" :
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
    category:["SZ Toolkit","Model Manager","Civitai API token"],
    defaultValue:"",
    type:tokenControl,
  }],
  setup() {
    app.extensionManager.registerSidebarTab({
      id:"sz.toolkit.models", title:"SZ Models", tooltip:"SZ Model Manager",
      icon:"pi pi-th-large", type:"custom", render
    });
  }
});
