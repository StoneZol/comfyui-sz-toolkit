import {api} from "../../../scripts/api.js";
import {uid} from "./project.js";

export const drafts=new WeakMap();

async function snapshot(body){
  const res=await api.fetchApi("/sz_toolkit/production/assistant/state",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  if(res.status===404)throw Error("Restart ComfyUI to enable assistant snapshots.");
  const result=await res.json();
  if(!res.ok)throw Error(result.error||"Assistant database unavailable");
  return result;
}

export function serializeDraft(d){
  const {story,count,native,search,reference,prompt,loader,memory,signature,fixed,beats,size}=d;
  return {story,count,native,search,reference,prompt,loader,memory,signature,fixed,beats,size,
    picks:[...d.picks],keep:[...d.keep],fields:d.layout?.fields,
    scenes:d.scenes.map(s=>({...s,loras:s.loras.map(({filename,hash,civitai_model_name,base_model})=>
      ({filename,hash,civitai_model_name,base_model}))}))};
}
export function restoreDraft(p,state){
  const {fields,picks,keep,...data}=state;
  return {...data,id:p.id,log:[],keep:new Set(keep),picks:new Map(picks),layout:fields?{fields}:null};
}
export async function saveDraft(p,entry){
  const d=drafts.get(p.scenes);
  if(!d)return;
  const {id}=await snapshot({state:serializeDraft(d)});
  entry.assistantKey=id;
}
export async function loadDraft(p){
  const data=await snapshot({id:p.assistantKey});
  return restoreDraft(p,data.state);
}

export function cloneDraft(p,copy){
  const d=drafts.get(p.scenes);
  if(d)drafts.set(copy.scenes,restoreDraft(copy,JSON.parse(JSON.stringify(serializeDraft(d)))));
}

export function pending(d){
  return d.scenes.filter(s=>!s.applied||s.changed);
}

// Only touch the prompt and loader on edited shots. Slots, takes, covers and other nodes survive.
export function applyShots(p,rows,generated,blank){
  let index;
  for(const [i,draft] of rows.entries()){
    const s=generated[i];
    const linked=draft.applied&&p.scenes.find(v=>v.assistantShot===draft.applied);
    if(linked){
      linked.name=s.name;
      linked.notes=s.notes;
      for(const [id,spec] of Object.entries(s.overrides)){
        const old=linked.overrides[id];
        if(spec.groups&&old?.groups){
          const groups={...old.groups};
          for(const key of draft.written??[])delete groups[key];
          linked.overrides[id]={...old,...spec,enabled:true,groups:{...groups,...spec.groups}};
        }else if(spec.fields&&old?.fields){
          linked.overrides[id]={...old,enabled:true,fields:{...old.fields,...spec.fields}};
        }else linked.overrides[id]=spec;
      }
      index??=p.scenes.indexOf(linked);
    }else{
      s.assistantShot=uid();
      if(blank&&i===0)p.scenes.splice(0,1,s);
      else p.scenes.push(s);
      draft.applied=s.assistantShot;
      index??=p.scenes.indexOf(s);
    }
    draft.written=Object.keys(Object.values(s.overrides).find(v=>v.groups)?.groups??{});
    draft.changed=false;
  }
  return index;
}

const recoveryKey="SZToolkit.Assistant.recovery";
export function recovery(){
  try{return JSON.parse(localStorage.getItem(recoveryKey));}catch{return null;}
}
export async function checkpoint(d){
  const key=recovery()?.key||uid();
  await snapshot({working:key,state:serializeDraft(d)});
  localStorage.setItem(recoveryKey,JSON.stringify({key,project:d.id}));
}
export async function recover(p){
  const slot=recovery();
  const result=await snapshot({working:slot.key});
  const saved=restoreDraft(p,result.state);
  if(slot.project!==p.id)for(const shot of saved.scenes){
    if(!shot.applied||!p.scenes.some(s=>s.assistantShot===shot.applied))delete shot.applied;
  }
  return saved;
}
