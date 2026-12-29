import {compressPreviewBlob} from "../prompt/pc/pair_preview.js";
import {api} from "../../../scripts/api.js";
import {images,project,libraryKey,productionFolder} from "./project.js";
import {frameNumbers} from "./stages.js";

export const defaults={folder:"Approved/{production}",pattern:"{counter:04d}",format:"png",quality:90,compression:4,effort:4,lossless:false,metadata:true};
export async function uploadPreview(image){
  const body=await compressPreviewBlob(image);
  const response=await api.fetchApi("/sz_toolkit/production/cover",{
    method:"POST",headers:{"Content-Type":"image/webp"},body
  });
  if(response.status===404)throw Error("Restart ComfyUI to enable custom scene previews.");
  const data=await response.json();
  if(!response.ok||data.type!=="sz-cover")throw Error(data.error||"Could not upload preview");
  return data;
}

export async function operation(p,item,action,options={}) {
  const {file,scene,slot}=item;
  const path=[".sz-production",p.id,scene.id,slot.id].join("/");
  if(file.subfolder?.replaceAll("\\","/")!==path)throw Error("Working image belongs to another session");
  const response=await api.fetchApi("/sz_toolkit/production/image",{method:"POST",
    headers:{"Content-Type":"application/json"},body:JSON.stringify({session:p.id,scene:scene.id,
      slot:slot.id,filename:file.filename,action,...options})});
  const data=await response.json();
  if(!response.ok)throw Error(data.error||"Image operation failed");
  return data;
}

export function blocked(q) {
  return q.active||q.busy||q.filesBusy||q.p.scenes.some(s=>s.slots.some(v=>v.request));
}

export async function discard(p,items,update,final=false) {
  const live=new Map(images(p).map(i=>[i.file,i]));
  for(const item of items){
    const current=live.get(item.file);
    if(!current||current.pass!==item.pass||current.slot!==item.slot||current.scene!==item.scene||current.approved!==item.approved)
      throw Error("Review changed. Check approvals and retry.");
    if(current.approved&&(!final||!item.file.receipt))throw Error("Export approved images first.");
  }
  for(const item of items) {
    const {slot,file}=item;
    if(!slot.takes.includes(file))throw Error("Image no longer in this pass.");
    // Old saved covers point to the working image. Move that reference before pruning.
    const matches=s=>s.cover?.filename===file.filename&&s.cover?.subfolder===file.subfolder;
    const saved=JSON.parse(localStorage.getItem(libraryKey)??"[]");
    const old=saved.flatMap(entry=>entry.scenes).filter(matches);
    const current=p.scenes.filter(matches);
    if(old.length||current.length) {
      const cover=await operation(p,item,"cover");
      for(const scene of [...old,...current])scene.cover=cover;
      if(old.length)localStorage.setItem(libraryKey,JSON.stringify(saved));
    }
    await operation(p,item,item.approved?"release":"delete",{receipt:file.receipt});
    const pos=slot.takes.indexOf(file);
    if(pos<0)throw Error("Session changed during cleanup.");
    slot.takes.splice(pos,1);
    if(pos<slot.index)slot.index--;
    slot.index=Math.max(0,Math.min(slot.index,slot.takes.length-1));
    update();
  }
}

export async function exportFiles(p,items,settings,progress,update,final=false) {
  // A retry after partial release must still use the original numbering.
  const ids=items.map(({file})=>file.subfolder+"/"+file.filename);
  const old=final?p.finalExport:null;
  const offset=old?old.ids.length-ids.length:0;
  const resume=old&&old.settings===JSON.stringify(settings)&&offset>=0&&ids.every((id,i)=>old.ids[i+offset]===id);
  const numbers=resume?old.numbers??old.ids.map((_,i)=>i+1):frameNumbers(items);
  if(final&&!resume)p.finalExport={ids,numbers,settings:JSON.stringify(settings)};
  const total=resume?old.ids.length:items.length;
  let index=0;
  const errors=[];
  for(const item of items){
    index++;
    const sequence=index+(resume?offset:0);
    const number=numbers[sequence-1];
    const stage=productionFolder("{production}",item.file.stage?.name??"Image");
    const resolved={...settings,folder:settings.folder?.replaceAll("{stage}",()=>stage),
      pattern:settings.pattern?.replaceAll("{stage}",()=>stage)};
    const key=JSON.stringify([resolved,number,total,sequence]);
    const receipt=item.file.receipt?.settings===key?item.file.receipt:undefined;
    progress("Saving "+index+" / "+items.length);
    try {
      const result=await operation(p,item,"export",{number,total,sequence,settings:resolved,receipt});
      item.file.receipt={...result,settings:key};
      update();
    } catch(e){errors.push(item.file.filename+" · "+e.message);}
  }
  if(errors.length)throw Error(errors.join("\n"));
}
export function clearSession(q){
  for(const key of Object.keys(q.p))delete q.p[key];
  Object.assign(q.p,project());
  q.index=0;
  q.reset();
}
