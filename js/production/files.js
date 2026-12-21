import {compressPreviewBlob} from "../prompt/pc/pair_preview.js";
import {api} from "../../../scripts/api.js";
import {images,project,libraryKey} from "./project.js";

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

export async function discard(p,items,update) {
  for(const item of items) {
    const {slot,file}=item;
    if(!file.deleted&&!file.receipt)throw Error("Review all images first.");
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
    await operation(p,item,file.deleted?"delete":"release",{receipt:file.receipt});
    slot.takes.splice(slot.takes.indexOf(file),1);
    slot.index=Math.max(0,Math.min(slot.index,slot.takes.length-1));
    update();
  }
}

export async function exportFiles(p,items,settings,progress,update) {
  let index=0;
  const errors=[];
  for(const item of items){
    index++;
    const key=JSON.stringify([settings,index,items.length]);
    const receipt=item.file.receipt?.settings===key?item.file.receipt:undefined;
    progress("Saving "+index+" / "+items.length);
    try {
      const result=await operation(p,item,"export",{number:index,total:items.length,settings,receipt});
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
