import {registerNode} from "../ui.js";
import {el,button,events,list} from "./library.js";
import {openFileDetails} from "./details.js";
import {openModelBrowser} from "../lora/ullc/lora_browser.js";
import {createPreviewButton,hidePreviewTip} from "../lora/ullc/preview_tip.js";
import {injectStyles} from "../lora/ullc/styles.js";
import {styles} from "./styles.js";

const specs={
  SZCheckpointLoader:["checkpoints","ckpt_name","Checkpoint"],
  SZCLIPLoader:["text_encoders","clip_name","CLIP","type","device"],
  SZVAELoader:["vae","vae_name","VAE"],
  SZDiffusionModelLoader:["diffusion_models","unet_name","Diffusion model","weight_dtype"]
};
const cache=new Map();
events.addEventListener("change",()=>cache.clear());
function catalog(kind) {
  if(!cache.has(kind)) {
    const job=list(kind,null,true).then(data=>data.models);
    cache.set(kind,job);
    job.catch(()=>{if(cache.get(kind)===job) cache.delete(kind);});
  }
  return cache.get(kind);
}

const key=name=>String(name??"").replaceAll("\\","/");
const widget=(node,name)=>node.widgets?.find(w=>w.name===name);
const options=w=>Array.isArray(w?.options?.values)?w.options.values:[];
function choices(rows,field,kind) {
  // Native VAE includes virtual entries such as pixel_space and TAESD.
  const values=options(field);
  const known=new Map(rows.map(m=>[key(m.filename),m]));
  const names=values.length ? values : rows.map(m=>m.filename);
  return names.map(filename=>known.get(key(filename)) ||
    {filename,model_type:kind,virtual:kind==="vae" && !key(filename).includes("."),unlisted:true});
}

function assign(node,values,grouped=false) {
  const changes=Object.entries(values).filter(([name,value])=>widget(node,name)?.value!==value);
  if(!changes.length) return;
  if(!grouped)node.graph?.beforeChange?.(node);
  try {
    for(const [name,value] of changes) {
      const field=widget(node,name);
      field.value=value;
      field.callback?.call(field,value,undefined,node);
    }
    node.setDirtyCanvas?.(true,true);
  } finally { if(!grouped)node.graph?.afterChange?.(node); }
}

// Capture only generation inputs. No paths outside Comfy's relative names or UI data.
function preset(node,id,current) {
  const [kind,name,,...params]=specs[id];
  const fields=[name,...params];
  const linked=()=>node.inputs?.some(input=>fields.includes(input.name) && input.link!=null);
  return {
    capture() {
      const filename=widget(node,name)?.value;
      if(!filename || linked()) return null;
      const model=current();
      const hash=key(model?.filename)===key(filename)?model?.hash:null;
      const settings=Object.fromEntries(params.filter(p=>widget(node,p)).map(p=>[p,widget(node,p).value]));
      return {version:1,id,kind,filename,hash:hash||null,settings};
    },
    async resolve(state) {
      if(!node.properties?.sz_receive_metadata || linked() || state?.version!==1 ||
         state.id!==id || state.kind!==kind || typeof state.filename!=="string" || !state.settings) return false;
      const rows=choices(await catalog(kind),widget(node,name),kind);
      const candidates=state.hash ? rows.filter(m=>m.hash===state.hash) : rows;
      const exact=candidates.filter(m=>key(m.filename)===key(state.filename));
      const found=exact.length===1 ? exact[0] : state.hash && candidates.length===1 ? candidates[0] : null;
      if(!found || (found.unlisted && !found.virtual) || !node.properties.sz_receive_metadata || linked()) return false;
      const values={[name]:found.filename};
      for(const p of params) {
        const input=widget(node,p);
        if(!input && !Object.hasOwn(state.settings,p)) continue;
        if(!options(input).includes(state.settings[p])) return false;
        values[p]=state.settings[p];
      }
      return values;
    },
    async apply(state) {
      const values=await this.resolve(state);
      if(!values||linked())return false;
      assign(node,values);
      return true;
    },
    async plan(inputs){
      const settings={};
      for(const p of params)if(widget(node,p))settings[p]=inputs[p]??widget(node,p).value;
      const values=await this.resolve({version:1,id,kind,filename:inputs[name],settings});
      return values&&{valid:()=>!linked(),commit:()=>assign(node,values,true)};
    }
  };
}

function fileTree(rows) {
  const branch=()=>Object.assign(Object.create(null),{__files__:[],__full_paths__:Object.create(null)});
  const tree=branch();
  for(const {filename} of rows) {
    const parts=key(filename).split("/");
    const file=parts.pop();
    if(!file || parts.includes("__files__") || parts.includes("__full_paths__")) continue;
    let folder=tree;
    for(const dir of parts) folder=folder[dir]??=branch();
    folder.__files__.push(file);
    folder.__full_paths__[file]=filename;
  }
  return tree;
}

function browse(node,id,anchor,rows,onChoose) {
  const [kind,name,label]=specs[id];
  const field=widget(node,name);
  const position=anchor.getBoundingClientRect();
  const tree=fileTree(choices(rows,field,kind));
  const metadata=new Map(rows.map(row=>[key(row.filename),row]));
  openModelBrowser(position.left,position.bottom+4,onChoose??(filename=>assign(node,{[name]:filename})),{
    label,
    cachedTree:()=>tree,
    metadata:filename=>metadata.get(key(filename)),
    async fetchTree() {
      try {
        const updated=await catalog(kind);
        if(updated===rows) return tree;
        metadata.clear();
        for(const row of updated) metadata.set(key(row.filename),row);
        return fileTree(choices(updated,field,kind));
      } catch { return tree; }
    }
  });
}

function hideFilename(field) {
  // Retain the native combo, its exact value and its position in widgets_values.
  field.hidden=true;
  field.hasLayoutSize=false;
  field.serialize=true;
  field.options={...field.options,hidden:true,hideInPanel:true,serialize:true};
  field.computeSize=()=>[0,-4];
  field.computeLayoutSize=()=>({minWidth:0,minHeight:0,maxHeight:0});
  field.draw=()=>{};
  field.mouse=()=>false;
}

// The graph and Producer share a card. Draft edits never call the live widget.
export function modelCard(node,id,field,onChoose) {
  const [kind,,label]=specs[id];
  let rows=[],current,revision=0;
  const panel=el("div","szfll-row szml-row");
  const title=el("span","szfll-name-title");
  const file=el("span","szfll-name-file");
  const folder=button("",()=>browse(node,id,folder,rows,onChoose),"szml-folder");
  folder.title="Choose "+label;
  folder.setAttribute("aria-label",folder.title);
  folder.append(el("i","pi pi-folder-open"));
  const text=el("span","szfll-name");
  text.append(title,file);
  const mark=el("span","szfll-info","?");
  mark.setAttribute("aria-hidden","true");
  const info=button("",async()=>{
    if(!current || info.disabled) return;
    info.disabled=true;
    try { await openFileDetails(current); }
    catch(e) { window.alert(e.message); }
    finally {info.disabled=!current;}
  },"szml-info");
  info.append(text,mark);
  const badge=el("div","szml-badge");
  panel.append(folder,badge,info);
  panel.addEventListener("pointerdown",e=>e.stopPropagation());
  function paint() {
    const filename=key(field.value);
    const short=filename.split("/").pop();
    current=rows.find(m=>key(m.filename)===filename);
    info.disabled=!current;
    const full=current?.civitai_model_name?.trim();
    title.textContent=full||short||"Choose "+label;
    file.textContent=full && full!==short ? short : "";
    file.hidden=!file.textContent;
    info.title=[full,filename,current?.base_model].filter(Boolean).join("\n");
    info.setAttribute("aria-label","Model info · "+title.textContent);
    badge.replaceChildren(createPreviewButton(current?.local_cover_path));
  }
  async function refresh() {
    const rev=++revision;
    paint();
    try {
      const updated=await catalog(kind);
      if(rev!==revision || rows===updated) return;
      rows=updated;
      paint();
    } catch { /* The native combo still supplies local filenames. */ }
  }

  refresh();
  return {panel,refresh,current:()=>current,dispose:()=>revision++};
}

function mount(node,id) {
  const [kind,name,label]=specs[id];
  const field=widget(node,name);
  if(!field || !node.addDOMWidget) return;
  injectStyles();
  styles();
  hideFilename(field);
  const {panel,refresh,current,dispose}=modelCard(node,id,field);
  node.szpHost=panel;
  node.szpNativeFields=specs[id].slice(3).map(name=>widget(node,name)).filter(Boolean);
  const dom=node.addDOMWidget("sz_model_card","div",panel,{
    serialize:false,hideOnZoom:false,hideInPanel:true,getMinHeight:()=>42
  });
  dom.serialize=false;
  dom.computeSize=width=>[width||320,42];
  dom.computeLayoutSize=()=>({minHeight:42,maxHeight:42,minWidth:0});
  node.szPreset=preset(node,id,current);
  node.szMetadataPlan=inputs=>node.szPreset.plan(inputs);

  const callback=field.callback;
  field.callback=function(...args) {
    const result=callback?.apply(this,args);
    queueMicrotask(refresh);
    return result;
  };
  const configure=node.onConfigure;
  node.onConfigure=function(...args) {
    const result=configure?.apply(this,args);
    hideFilename(field);
    queueMicrotask(refresh);
    return result;
  };
  const removed=node.onRemoved;
  node.onRemoved=function(...args) {
    dispose();
    if(panel.matches?.(":hover")) hidePreviewTip();
    events.removeEventListener("change",refresh);
    return removed?.apply(this,args);
  };
  const added=node.onAdded;
  node.onAdded=function(...args) {
    const result=added?.apply(this,args);
    events.addEventListener("change",refresh);
    return result;
  };
  events.addEventListener("change",refresh);
  node.setSize?.([Math.max(node.size?.[0]||0,320),node.computeSize?.()[1]||120]);
}

for(const id of Object.keys(specs)) registerNode(id,{
  name:"sz.toolkit.models."+id,
  beforeRegisterNodeDef(type) {
    const created=type.prototype.onNodeCreated;
    type.prototype.onNodeCreated=function(...args) {
      const result=created?.apply(this,args);
      mount(this,id);
      return result;
    };
  }
});
