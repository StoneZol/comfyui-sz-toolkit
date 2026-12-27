import {receiving,sourceOf,typeOf} from "./ports.js";
import {targetLoader} from "../core/connections.js";
import {pathKey} from "../core/lora_links.js";
import {flushMetadataLinks} from "../core/dependencies.js";
import {accepts} from "../tools/vp/bindings.js";

const aliases={
  SZSizePresets:["EmptyLatentImage","EmptySD3LatentImage"],
  SZCheckpointLoader:["CheckpointLoaderSimple","CheckpointLoader"],
  SZDiffusionModelLoader:["UNETLoader"],SZCLIPLoader:["CLIPLoader"],SZVAELoader:["VAELoader"]
};
const parse=v=>{try{return typeof v==="string"?JSON.parse(v):v;}catch{return null;}};
const object=v=>v&&typeof v==="object"&&!Array.isArray(v);
const path=v=>typeof v==="string"&&v.length<1024&&!/[:\x00-\x1f]/.test(v)&&pathKey(v).split("/").every(p=>p&&p!=="."&&p!=="..");
const validWeight=v=>v===undefined||Number.isFinite(v);
const weights=row=>({strengthModel:row.strengthModel??row.strength??1,strengthClip:row.strengthClip??row.strength??1});
const validRow=r=>object(r)&&path(r.lora)&&[r.strength,r.strengthModel,r.strengthClip].every(validWeight);

function cleanGroups(data){
  const groups=data?.groups??data;
  if(!Array.isArray(groups)||!groups.length||groups.length>256)return null;
  const ids=new Set(),out=[];
  for(const g of groups){
    if(!object(g)||typeof g.id!=="string"||!g.id||ids.has(g.id)||["__proto__","constructor","prototype"].includes(g.id))return null;
    if(!["positive","negative"].some(k=>typeof g[k]==="string"))return null;
    ids.add(g.id);
    const group={id:g.id,positive:"",negative:"",title:"Group"};
    for(const k of ["title","positive","negative","loadedTitle","loadedCategory","loadedDescription","browseShelf"])
      if(typeof g[k]==="string")group[k]=g[k];
    for(const k of ["enabled","collapsed","positiveTagMode","negativeTagMode","positiveCollapsed","negativeCollapsed","triggerLinked"])
      if(typeof g[k]==="boolean")group[k]=g[k];
    if(Number.isSafeInteger(g.loadedPresetId))group.loadedPresetId=g.loadedPresetId;
    for(const key of ["positiveMuted","negativeMuted"])if(Array.isArray(g[key]))
      group[key]=g[key].filter(m=>object(m)&&typeof m.text==="string").map(m=>({text:m.text,index:m.index}));
    if(Array.isArray(g.linkedLoras))group.linkedLoras=g.linkedLoras.filter(validRow).map(l=>({
      lora:l.lora,...weights(l),hash:typeof l.hash==="string"?l.hash:""}));
    out.push(group);
  }
  return out;
}

function cleanStack(data){
  const rows=Array.isArray(data)?data:data?.entries;
  if(!Array.isArray(rows)||rows.length>256||!rows.every(validRow))return null;
  if(new Set(rows.map(r=>pathKey(r.lora))).size!==rows.length)return null;
  return rows.map(r=>({lora:r.lora,enabled:r.enabled!==false,...weights(r),
    managed:!!r.szLink&&!r.szLink.manual}));
}

function binding(id){
  const parsed=parse(id);
  return Array.isArray(parsed)&&parsed.length===3?parsed.slice(1).join("\0"):null;
}

export function fieldChanges(fields,candidates){
  const edits=[];
  for(const f of fields){
    const key=binding(f.id);
    if(!key||fields.some(other=>other!==f&&binding(other.id)===key))continue;
    const matches=candidates.filter(r=>r&&binding(r.id)===key&&(!r.type||r.type===f.type)&&!r.invalid&&accepts(f,r.value));
    if(matches.length===1)edits.push([f,matches[0].value]);
  }
  return edits;
}

// Treat imported graphs as data. Never configure a node from a foreign graph.
export function sources(data,type){
  const api=object(data?.prompt)?data.prompt:{};
  const workflow=Array.isArray(data?.workflow?.nodes)?data.workflow.nodes.filter(object):[];
  const byId=new Map(workflow.map(n=>[String(n.id),n]));
  const rows=Object.entries(api).filter(([,n])=>object(n?.inputs)).map(([id,n])=>({
    id,type:n.class_type,title:byId.get(id)?.title||n._meta?.title||n.class_type,inputs:n.inputs
  }));
  const widget={SZPromptManager:"blocks_data",SZLoRALoader:"loras_data",SZValuePresets:"fields_json"};
  const result=[];
  function add(row,payload){
    if(payload)result.push({id:row.id,label:String(row.title||row.type)+" #"+row.id,payload,inputs:row.inputs});
  }
  if(Object.hasOwn(widget,type)){
    for(const n of workflow)if(n.type===type&&!rows.some(r=>r.id===String(n.id)))
      rows.push({id:String(n.id),type,title:n.title,inputs:{[widget[type]]:n.widgets_values?.[0]}});
  }
  for(const r of rows.filter(r=>r.type===type)){
    const raw=parse(r.inputs[widget[type]]);
    if(type==="SZPromptManager")add(r,cleanGroups(raw));
    else if(type==="SZLoRALoader")add(r,cleanStack(raw));
    else if(type==="SZValuePresets"){
      if(Array.isArray(raw?.fields))add(r,raw.fields);
    }else add(r,r.inputs);
  }
  if(result.length)return result;
  if(aliases[type])for(const r of rows)if(aliases[type].includes(r.type))add(r,r.inputs);
  if(type==="SZPromptManager"){
    for(const r of rows.filter(r=>["KSampler","KSamplerAdvanced"].includes(r.type))){
      const text=side=>{
        const link=r.inputs[side],node=Array.isArray(link)&&api[link[0]];
        return node?.class_type==="CLIPTextEncode"?node.inputs?.text:undefined;
      };
      const positive=text("positive"),negative=text("negative");
      if(typeof positive==="string"&&typeof negative==="string")
        add(r,[{id:"imported-prompt",title:"Image prompt",enabled:true,positive,negative}]);
    }
  }
  if(type==="SZValuePresets"){
    const fields=[];
    for(const r of rows)for(const [name,value] of Object.entries(r.inputs)){
      if(!["steps","cfg","seed","noise_seed","sampler_name","scheduler","denoise","width","height","batch_size"].includes(name))continue;
      if(!object(value)&&!Array.isArray(value))fields.push({id:JSON.stringify([r.id,r.type,name]),value});
    }
    if(fields.length)add({id:"native",title:"Workflow"},fields);
  }
  if(type==="SZLoRALoader"){
    const loaders=rows.filter(r=>["LoraLoader","LoraLoaderModelOnly"].includes(r.type));
    for(const r of loaders){
      const stack=[],seen=new Set();
      let next=r;
      while(next&&!seen.has(next.id)){
        seen.add(next.id);
        const i=next.inputs;
        stack.unshift({lora:i.lora_name,strengthModel:i.strength_model,strengthClip:i.strength_clip});
        next=loaders.find(n=>n.id===String(i.model?.[0]));
      }
      if(!loaders.some(n=>String(n.inputs.model?.[0])===r.id))add(r,cleanStack(stack));
    }
  }
  return result;
}

export async function transfer(loader,data,picks=new Map(),current=()=>true,selected=false){
  const graph=loader.graph;
  const targets=(graph?.nodes??graph?._nodes??[]).filter(n=>n.szMetadataPlan&&sourceOf(n)===loader&&(!selected||picks.get(n)));
  const items=targets.map(node=>({node,label:(node.title||typeOf(node))+" #"+node.id}));
  const connected=n=>n.graph===graph&&sourceOf(n)===loader&&receiving(n);
  await Promise.all(items.map(async item=>{
    const {node}=item;
    if(!connected(node)){item.reason="Blocked";return;}
    try{
      const options=sources(data,typeOf(node)).filter(s=>!node.szMetadataMatches||node.szMetadataMatches(s.payload));
      if(!options.length){item.reason="No compatible metadata";return;}
      const source=options.length===1?options[0]:options.find(s=>s.id===picks.get(node));
      if(!source){
        item.reason="Choose source";
        item.options=options.map(({id,label})=>({id,label}));
        return;
      }
      item.source=source;
      item.plan=await node.szMetadataPlan(source.payload);
      if(!item.plan)item.reason="Missing, locked or incompatible values";
    }catch{item.reason="Invalid or unavailable settings";}
  }));
  if(!current()||graph!==loader.graph)return null;
  for(const item of items)if(!connected(item.node))item.reason="Blocked";
  const active=items.filter(i=>!i.reason&&i.plan);
  if(active.length)graph.beforeChange?.();
  try{
    // Resolve links only when the corresponding loader accepted this image.
    for(const item of active.sort((a,b)=>Number(!!a.plan.groups)-Number(!!b.plan.groups))){
      try{
        const {node,plan}=item;
        if(!connected(node)||plan.valid?.()===false){item.reason="Changed during import";continue;}
        if(plan.groups){
          const loader=targetLoader(node);
          const stack=active.find(i=>i.node===loader&&i.applied);
          if(!stack&&loader&&plan.hasLinks){item.reason="Existing pair controls a protected LoRA stack";continue;}
          const paired=plan.allowLinks!==false&&stack&&Object.entries(item.source.inputs).some(([k,v])=>/^lora_stack(_\d+)?$/.test(k)&&Array.isArray(v)&&v[1]===2&&String(v[0])===stack.source.id);
          for(const g of plan.groups){
            g.linkedLoras=(g.linkedLoras??[]).filter(link=>paired&&stack.plan.paths.has(pathKey(link.lora)));
            if(!g.linkedLoras.length)delete g.triggerLinked;
          }
        }
        plan.commit();
        if(plan.groups){
          const stack=active.find(i=>i.node===targetLoader(node)&&i.applied);
          for(const group of plan.groups)for(const link of group.linkedLoras??[])stack?.plan.link?.(pathKey(link.lora));
        }
        item.applied=true;
      }catch{item.reason="Could not apply settings";}
    }
    if(active.length)flushMetadataLinks(graph);
  }finally{if(active.length)graph.afterChange?.();}
  return items.map(({node,label,reason,options,applied})=>({node,label,reason,options,applied}));
}
