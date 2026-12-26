import {getUiPref} from "../prompt/pc/prefs.js";
import {app} from "../../../scripts/app.js";
import {api} from "../../../scripts/api.js";
import {displayView,clearView} from "./monitor.js";
import {sourceFor,controls,promptGroups} from "./project.js";
import {getConnectedLoraLoaders,targetLoader} from "../core/connections.js";
import {reconcile} from "../core/lora_links.js";
import {nextSeed} from "../tools/vp/controls.js";
import {accepts} from "../tools/vp/bindings.js";
import {parseLorasData,serializeLorasData} from "../lora/ullc/presets_data.js";

export const kind=n=>n.comfyClass??n.type;
export const graphNodes=n=>n.graph?.nodes??n.graph?._nodes??[];
export const widget=(n,key)=>n.widgets?.find(w=>w.name===key);
export const groups=raw=>{const data=JSON.parse(raw||"[]");return data.groups??data;};
export const keys={SZPromptManager:"blocks_data",SZLoRALoader:"loras_data",SZValuePresets:"fields_json",
  SZCheckpointLoader:"ckpt_name",SZDiffusionModelLoader:"unet_name",SZCLIPLoader:"clip_name",SZVAELoader:"vae_name"};
export function saverFor(node) {
  const match=graphNodes(node).filter(n=>kind(n)==="SZBatchSaver" && sourceFor(n)===node && ![2,4].includes(n.mode));
  if(match.length!==1) throw Error("Connect exactly one active SZ Batch Saver to this Producer.");
  return match[0];
}

function advance(p,scene,node,field,bounds,updates) {
  if(!field.mode||field.mode==="fixed") return;
  const key=JSON.stringify([node.id,field.id,field.mode,field.value,scene?.id]);
  const start=p.seeds[key]??field.value;
  field.value=field.mode==="randomize"?nextSeed(bounds,field.mode):start;
  if(field.mode!=="randomize") updates[key]=nextSeed({...bounds,value:start},field.mode);
}

// Change only the serialized prompt. Never dispatch widget callbacks on the live graph.
export function prepare(producer,p,scene,output) {
  const updates={}, targets=new Set();
  const overrides=controls(producer,p,scene);
  for(const [id,spec] of Object.entries(overrides)) {
    const n=graphNodes(producer).find(item=>String(item.id)===id);
    const key=keys[spec.type], data=output[id];
    if(!n||!key||kind(n)!==spec.type||data?.class_type!==spec.type) throw Error("Missing or bypassed "+spec.type+" #"+id);
    const input=data.inputs[key];
    if(Array.isArray(input)) throw Error("#"+id+" "+key+" is driven by another node. Edit its source.");
    if(spec.type==="SZPromptManager") {
      const current=promptGroups(groups(input),spec,true);
      data.inputs[key]=JSON.stringify(current);
      const target=targetLoader(n,getConnectedLoraLoaders(n));
      if(!getUiPref("linkedLoras")) continue;
      if(target){
        const loader=overrides[target.id];
        if(loader&&!loader.explicitStack)targets.add(target);
      }
      else if(Object.values(spec.groups).some(g=>g.linkedLoras?.length)) throw Error("Choose a linked LoRA loader on #"+id);
    } else if(spec.type==="SZLoRALoader") data.inputs[key]=serializeLorasData(spec.entries);
    else if(spec.type!=="SZValuePresets") data.inputs[key]=spec.value;
  }
  for(const target of targets) {
    const data=output[target.id]?.inputs;
    if(!data) continue;
    const requests=[];
    for(const n of graphNodes(producer)) {
      if(kind(n)!=="SZPromptManager"||!output[n.id]||targetLoader(n,getConnectedLoraLoaders(n))!==target) continue;
      for(const g of groups(output[n.id].inputs.blocks_data)) {
        if(g.loadedTitle||g.triggerLinked) for(const link of g.linkedLoras??[]) requests.push({link,owner:n.id+"/"+g.id,enabled:g.enabled!==false});
      }
    }
    data.loras_data=serializeLorasData(reconcile(parseLorasData(data.loras_data).entries,requests));
  }
  for(const n of graphNodes(producer)) {
    const inputs=output[n.id]?.inputs;
    if(!inputs) continue;
    if(kind(n)==="SZValuePresets") {
      if(!overrides[n.id])continue;
      const data=JSON.parse(inputs.fields_json);
      const fields=n.szpFields?.()??[];
      const locked=n.properties?.szParameterLayout?.locked??[];
      const changes=overrides[n.id]?.fields??{};
      for(const id of Object.keys(changes)) if(!fields.some(f=>f.id===id)) throw Error("Disconnected parameter on #"+n.id);
      for(const f of data.fields) {
        const bounds=fields.find(item=>item.id===f.id);
        const change=!locked.includes(f.id)&&changes[f.id];
        if(change) {
          if(!bounds||!accepts(bounds,change.value)) throw Error("Invalid "+f.name+" on #"+n.id);
          f.value=change.value;
          if(f.mode) f.mode=change.mode??f.mode;
        }
        if(bounds) advance(p,change?scene:null,n,f,bounds,updates);
      }
      inputs.fields_json=JSON.stringify(data);
    } else for(const key of ["seed","noise_seed"]) {
      if(!Number.isSafeInteger(inputs[key])) continue;
      const w=widget(n,key), mode=w?.linkedWidgets?.find(v=>v.name==="control_after_generate")??widget(n,"control_after_generate");
      if(!mode) continue;
      const field={id:key,mode:mode.value,value:inputs[key]};
      advance(p,null,n,field,{min:w?.options?.min??0,max:w?.options?.max??Number.MAX_SAFE_INTEGER},updates);
      inputs[key]=field.value;
    }
  }
  return updates;
}

function uncertain(message) {return Object.assign(Error(message),{uncertain:true});}
async function read(path) {
  const response=await api.fetchApi(path,{signal:AbortSignal.timeout(15000)});
  if(!response.ok) throw Error(response.statusText);
  return response.json();
}
export async function collect(id,saverId) {
  let misses=0;
  for(;;) {
    await new Promise(resolve=>setTimeout(resolve,950));
    let entry;
    try {
      entry=(await read("/history/"+encodeURIComponent(id)))[id];
      if(!entry) {
        if(++misses<5) continue;
        misses=0;
        const q=await read("/queue");
        if([...q.queue_pending,...q.queue_running].some(row=>row[1]===id)) continue;
        entry=(await read("/history/"+encodeURIComponent(id)))[id];
      }
    } catch {throw uncertain("Connection lost. Retry checks the submitted job first.");}
    if(!entry) throw Error("Job removed from queue or history. Check ComfyUI before retrying.");
    const failure=entry.status?.messages?.find(([type])=>["execution_error","execution_interrupted"].includes(type));
    if(failure) {
      const [type,m]=failure;
      throw Error((m.node_type??"Workflow")+" #"+(m.node_id??"?")+" · "+(m.exception_message??type));
    }
    return (entry.outputs?.[saverId]?.images??[]).map(({filename,subfolder,type})=>({filename,subfolder,type}));
  }
}
export async function previewScene(node,p,scene){
  const {output}=JSON.parse(JSON.stringify(await app.graphToPrompt(node.graph)));
  prepare(node,p,scene,output);
  displayView(node,output,controls(node,p,scene),"Preview · "+scene.name);
}
export async function submit(node,p,{scene,slot}) {
  if(!slot.request) {
    if(!node.graph||node.graph!==(app.rootGraph??app.graph)||node.graph.getNodeById(node.id)!==node) throw uncertain("Open the original root workflow to continue.");
    const saver=saverFor(node);
    // The frontend can return Vue proxies. Copy the JSON payload in the same form sent to /prompt.
    const {workflow,output}=JSON.parse(JSON.stringify(await app.graphToPrompt(node.graph)));
    if (!node.graph || node.graph!==(app.rootGraph??app.graph) || saverFor(node)!==saver)
      throw uncertain("Workflow changed during submission. Check the producer connection.");
    const data=output[saver.id];
    if(!data?.inputs.images||String(data.inputs.producer?.[0])!==String(node.id)||!output[node.id]) throw Error("Connect images and producer on Batch Saver.");
    const updates=prepare(node,p,scene,output);
    data._meta={...data._meta,sz_job:{producer:String(node.id),session:p.id,scene:scene.id,slot:slot.id}};
    let response;
    try {
      response=await api.queuePrompt(0,{output,workflow},{partialExecutionTargets:[String(saver.id)]});
    } catch(e) {
      const detail=e.response?.node_errors??e.node_errors;
      if(e instanceof TypeError) throw uncertain("Submission uncertain. Check the ComfyUI queue before retrying.");
      throw Error(detail?JSON.stringify(detail).slice(0,2000):e.message);
    }
    if(!response.prompt_id) throw uncertain("No prompt ID returned. Check ComfyUI.");
    slot.request={id:response.prompt_id,saverId:saver.id};
    Object.assign(p.seeds,updates);
    node.szpRefresh?.();
    try {displayView(node,output,controls(node,p,scene),scene.name+" · Frame "+(scene.slots.indexOf(slot)+1));}
    catch (e) {console.warn("[SZ Producer] Graph preview unavailable",e);}
  }
  try {
    const images=await collect(slot.request.id,slot.request.saverId);
    delete slot.request;
    return images;
  } catch(e) {
    if(!e.uncertain) delete slot.request;
    throw e;
  } finally {clearView(node);}
}
