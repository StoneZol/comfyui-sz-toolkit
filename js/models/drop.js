import {controllerFor} from "../production/project.js";

const types={
  loras:["SZLoRALoader","lora_name"],
  checkpoints:["SZCheckpointLoader","ckpt_name","checkpoint_name"],
  diffusion_models:["SZDiffusionModelLoader","unet_name","diffusion_model_name"],
  text_encoders:["SZCLIPLoader","clip_name","text_encoder_name"],
  vae:["SZVAELoader","vae_name"],
  ultralytics:["UltralyticsDetectorProvider","model_name"],
  hypernetworks:["HypernetworkLoader","hypernetwork_name"]
};
const path=s=>String(s).replaceAll("\\","/");
const nodes=graph=>graph.nodes??graph._nodes??[];
const kind=n=>n.comfyClass??n.type;

function filename(row){
  const name=path(row.filename);
  if(row.model_type!=="ultralytics")return name;
  const relative=name.replace(/^ultralytics\//i,"");
  return /^(bbox|segm)\//i.test(relative)?relative:null;
}

// Prefer a semantic socket name. Generic filename combos must list the
// exact relative path. Never edit a wired input.
export function destination(node,row){
  const spec=types[row.model_type],file=filename(row);
  const type=kind(node);
  if(!spec||!file||controllerFor(node))return null;
  if(type==="SZLoRALoader")return row.model_type==="loras"&&node.szAddLora
    ?{apply:()=>node.szAddLora(row.filename)}:null;
  if(!/loader|^load|detectorprovider/i.test(type))return null;
  if(type==="UltralyticsDetectorProvider"&&row.model_type!=="ultralytics")return null;
  const matches=[];
  for(const w of node.widgets??[]){
    if(node.inputs?.some(i=>i.link!=null&&(i.name===w.name||i.widget?.name===w.name)))continue;
    const named=spec.slice(1).includes(w.name);
    if(!named&&!/^(model_name|filename|file_name|model|lora|ckpt|checkpoint|vae|unet|clip|clip_name\d+)$/.test(w.name))continue;
    let values;
    try{
      values=w.options?.values;
      if(typeof values==="function")values=values.call(w);
    }catch{continue;}
    const choice=Array.isArray(values)?values.find(v=>typeof v==="string"&&path(v)===file):undefined;
    if(choice===undefined&&(!named||Array.isArray(values)||row.model_type==="ultralytics"&&kind(node)!==spec[0]))continue;
    if(choice===undefined&&w.type&&!["text","string","combo"].includes(String(w.type).toLowerCase()))continue;
    const value=choice??(row.model_type==="ultralytics"?file:row.filename);
    matches.push({named,apply(){
      if(w.value===value)return;
      w.value=value;
      w.callback?.call(w,value,undefined,node);
    }});
  }
  const best=matches.some(m=>m.named)?matches.filter(m=>m.named):matches;
  return best.length===1?best[0]:null;
}

export function dropModel(canvas,row,node,position,create){
  if(!canvas?.graph||canvas.selectOnly||canvas.read_only)return false;
  const graph=canvas.graph;
  const fresh=!node;
  if(fresh){
    const type=types[row.model_type]?.[0];
    if(!type||!filename(row))return false;
    node=create(type);
    if(!node)throw Error(type+" is unavailable. Check your installed nodes.");
  }
  const action=destination(node,row);
  if(!action)return false;
  graph.beforeChange?.(node);
  try{
    if(fresh){
      node.pos=position;
      graph.add(node);
    }
    action.apply();
    node.setDirtyCanvas?.(true,true);
    if(fresh)canvas.selectItems?.([node]);
  }catch(error){
    if(fresh&&node.graph===graph)graph.remove(node);
    throw error;
  }finally{graph.afterChange?.(node);}
  return true;
}

function dragPreview(card,row){
  const preview=document.createElement("canvas");
  const ctx=preview.getContext("2d");
  const image=card.querySelector(".szm-frame img");
  const ready=image?.complete&&image.naturalWidth&&image.naturalHeight;
  const font="600 13px system-ui";
  ctx.font=font;
  let title=row.civitai_model_name?.trim()||path(row.filename).split("/").pop();
  if(ctx.measureText(title).width>215){
    const chars=Array.from(title);
    let end=0;
    while(end<chars.length&&ctx.measureText(chars.slice(0,end+1).join("")+"…").width<=215)end++;
    title=chars.slice(0,end).join("")+"…";
  }
  const left=ready?62:12;
  preview.width=left+Math.ceil(ctx.measureText(title).width)+12;
  preview.height=ready?58:34;
  ctx.fillStyle="#22232b";
  ctx.beginPath();
  ctx.roundRect(0,0,preview.width,preview.height,9);
  ctx.fill();
  if(ready){
    const scale=46/Math.max(image.naturalWidth,image.naturalHeight);
    const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
    ctx.drawImage(image,29-w/2,29-h/2,w,h);
  }
  ctx.font=font;
  ctx.fillStyle="#f1efff";
  ctx.textBaseline="middle";
  ctx.fillText(title,left,preview.height/2);
  return preview;
}

// The object stays in this window. External text, files and internal reorder
// drags never enter the graph handler.
let drag;
export function draggableModel(card,row){
  if(!types[row.model_type]||!filename(row))return;
  card.draggable=true;
  card.addEventListener("dragstart",e=>{
    e.stopPropagation();
    drag={row};
    e.dataTransfer.effectAllowed="copy";
    e.dataTransfer.setData("application/x-sz-model",row.model_type);
    // Chromium snapshots a canvas through its layout box after dragstart.
    // A detached canvas can fall back to a crop of the original sidebar.
    const preview=dragPreview(card,row);
    preview.style.cssText="position:fixed;left:0;top:0;pointer-events:none;z-index:-1;width:"+preview.width+"px;height:"+preview.height+"px";
    document.body.append(preview);
    requestAnimationFrame(()=>preview.remove());
    e.dataTransfer.setDragImage(preview,6,6);
  });
}

function hit(app,e){
  const canvas=app.canvas,graph=canvas?.graph;
  if(!graph||canvas.selectOnly||canvas.read_only)return;
  const el=e.target;
  const id=el.closest?.("[data-node-id]")?.getAttribute("data-node-id");
  const dom=id!=null?nodes(graph).find(n=>String(n.id)===id):
    el!==canvas.canvas&&nodes(graph).find(n=>n.szpHost?.contains(el));
  if(dom)return {node:dom};
  if(el!==canvas.canvas)return;
  const [x,y]=canvas.convertEventToCanvasOffset(e);
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  return {node:graph.getNodeOnPos(x,y),position:[x,y]};
}

export function installModelDrops(app){
  if(typeof window==="undefined")return;
  let layer,previous;
  function reset(){
    layer?.remove();
    layer=previous=drag=null;
  }
  function show(canvas,hover){
    const {graph,ds}=canvas;
    if(!ds)return;
    const rect=canvas.canvas.getBoundingClientRect();
    const key=[ds.scale,...ds.offset,rect.left,rect.top,hover?.id].join("/");
    if(previous===key)return;
    previous=key;
    if(!layer){
      layer=document.createElement("div");
      layer.style.cssText="position:fixed;pointer-events:none;overflow:hidden;z-index:9999";
      document.body.append(layer);
    }
    Object.assign(layer.style,{left:rect.left+"px",top:rect.top+"px",width:rect.width+"px",height:rect.height+"px"});
    layer.replaceChildren();
    for(const node of nodes(graph)){
      if(!destination(node,drag.row))continue;
      const [x,y,w,h]=node.getBounding();
      const [left,top]=ds.convertOffsetToCanvas([x,y]);
      const mark=document.createElement("div");
      const color=node===hover?"#50e5a0":"#b29aff";
      mark.style.cssText="position:absolute;border-radius:10px;box-shadow:0 0 0 3px "+color+";background:"+color+"14";
      Object.assign(mark.style,{left:left+"px",top:top+"px",
        width:w*ds.scale+"px",height:h*ds.scale+"px"});
      layer.append(mark);
    }
  }
  for(const type of ["dragover","drop"])window.addEventListener(type,e=>{
    if(!drag||!types[drag.row.model_type])return;
    const point=hit(app,e);
    if(!point){layer?.remove();layer=previous=null;return;}
    e.preventDefault();
    e.stopImmediatePropagation();
    const {row}=drag;
    if(type==="dragover"){
      show(app.canvas,point.node);
      const allowed=point.node?destination(point.node,row):filename(row);
      e.dataTransfer.dropEffect=allowed?"copy":"none";
      return;
    }
    reset();
    try{
      if(!dropModel(app.canvas,row,point.node,point.position,id=>window.LiteGraph.createNode(id)))
        throw Error("No compatible unlocked input for "+row.filename);
    }catch(error){
      const toast=app.extensionManager?.toast;
      if(toast)toast.add({severity:"warn",summary:"SZ Models",detail:error.message,life:4000});
      else console.warn("[SZ Models]",error);
    }
  },true);
  window.addEventListener("dragend",reset,true);
  window.addEventListener("drop",reset);
  window.addEventListener("blur",reset);
}
