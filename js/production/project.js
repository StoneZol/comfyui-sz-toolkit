import {indexOfLora,normLoraPath,replaceEntryAt} from "../lora/ullc/lora_stack.js";

export function uid(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
}
export const slot=()=>({id:uid(),status:"Pending",takes:[],index:0});
export function scene(name="Scene 01",from={}) {
  return {id:uid(),name,enabled:from.enabled!==false,customFrames:from.customFrames??(from.runOverrides?.frames||from.runOverrides?.repeats||undefined),notes:from.notes??"",overrides:JSON.parse(JSON.stringify(from.overrides??{})),cover:from.cover,
    stages:{...from.stages},slots:Array.from({length:frameCount(from)},slot)};
}
export function productionFolder(folder,name){
  // A production name is always one path component, even if it contains slashes.
  let part=String(name??"").trim().replace(/[\\/:*?"<>|{}%\x00-\x1f]+/g,"_")
    .replace(/^[ .]+/,"").slice(0,120).replace(/[ .\uD800-\uDBFF]+$/,"");
  if(!part)part="Untitled";
  if(/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(part))part="_"+part;
  return folder.trim().replaceAll("\\","/").replaceAll("{production}",()=>part);
}
export function frameCount(s){
  return s.frames??((s.slots?.length||1)*(s.repeats??1));
}
export function sharedFrames(p){
  return p.sharedFrames??((p.sharedRuns?.frames??1)*(p.sharedRuns?.repeats??1));
}
export function customFrames(p,s){
  return s.customFrames??(!!s.runOverrides?.frames||!!s.runOverrides?.repeats||frameCount(s)!==sharedFrames(p));
}
// Keep the slots beyond the current plan for review, export and later re-enabling.
export function plannedSlots(s){
  return s.slots.slice(0,s.frames??s.slots.length);
}
function resize(s,n){
  if(s.nextBatch){
    markScene(s);
    s.frames=n;
    while(s.slots.length<n)s.slots.push(slot());
    markScene(s);
    return;
  }
  s.frames=n;
  while(s.slots.length<n)s.slots.push(slot());
}
export function newScene(p,name){
  const s=scene(name);
  resize(s,sharedFrames(p));
  return s;
}
export function setFrames(p,s,n){
  if(n!==null&&(!Number.isInteger(n)||n<1))throw Error("Invalid frame count");
  if(s){
    s.customFrames=n!==null;
    resize(s,n??sharedFrames(p));
  }else{
    for(const item of p.scenes){
      item.customFrames=customFrames(p,item);
      if(!item.customFrames)resize(item,n);
    }
    p.sharedFrames=n;
  }
}
// Legacy repeated runs share a disk slot. Keep its ID and all takes there.
// Extra completed runs occupy review positions and never resubmit on load.
function normalizeFrames(p){
  for(const s of p.scenes){
    const repeats=s.repeats??1;
    if(repeats>1){
      s.slots=s.slots.flatMap(v=>{
        const left=remaining(s,v);
        const extra=Array.from({length:repeats-1},(_,i)=>({
          ...slot(),status:i<left-1?v.status:"Review",priorStatus:v.priorStatus
        }));
        delete v.remaining;
        return [v,...extra];
      });
    }
    delete s.repeats;
  }
}
export function project() {
  return {id:uid(),name:"New production",overrides:{},scenes:[scene()],autoSkip:false,errors:[],seeds:{}};
}
export function images(p) {
  return p.scenes.flatMap(scene=>scene.slots.flatMap((slot,frame)=>slot.takes.map((file,i)=>({
    scene,slot,frame,file,pass:file.pass??1,
    approved:file.approved??(slot.status==="Approved"&&slot.index===i)
  }))));
}
// Placement belongs to the edit. The original scene and slot still own the PNG.
export function storyboard(p,all=images(p)){
  const buckets=new Map(p.scenes.map(s=>[s.id,[]]));
  for(const item of all){
    if(!item.approved)continue;
    const target=buckets.get(item.file.storyScene)??buckets.get(item.scene.id);
    target.push(item);
  }
  for(const group of buckets.values())
    group.sort((a,b)=>(a.file.storyRank??Infinity)-(b.file.storyRank??Infinity));
  return buckets;
}
export function moveShot(p,item,dest,before=null){
  const groups=storyboard(p);
  const target=groups.get(dest);
  if(!target||item.file===before)return;
  const from=[...groups.values()].find(group=>group.some(v=>v.file===item.file));
  if(!from)return;
  from.splice(from.findIndex(v=>v.file===item.file),1);
  const index=before?target.findIndex(v=>v.file===before):target.length;
  if(index<0)return;
  target.splice(index,0,item);
  item.file.storyScene=dest;
  target.forEach((v,i)=>v.file.storyRank=i);
}
export function resetStory(p){
  for(const {file} of images(p)){
    delete file.storyScene;
    delete file.storyRank;
  }
}
export function flag(item,action) {
  const {file,slot}=item;
  if(action!=="approve")throw Error("Unknown review action");
  file.approved=!item.approved;
  delete file.deleted;
  item.approved=file.approved;
  if(slot.status==="Approved")slot.status="Review";
}
export function markScene(scene) {
  const current=scene.nextBatch;
  scene.nextBatch=!current;
  for(const slot of current?scene.slots:plannedSlots(scene)) {
    if(current&&slot.status!=="Retake")continue;
    if(current)slot.status=slot.priorStatus??"Review";
    else {slot.priorStatus=slot.status;slot.status="Retake";}
    if(current)delete slot.priorStatus;
  }
}
export function stats(p) {
  const slots=p.scenes.filter(s=>s.enabled!==false).flatMap(plannedSlots);
  const count=status=>slots.filter(slot=>slot.status===status).length;
  const list=images(p);
  return {total:slots.length, files:list.length,approved:list.filter(i=>i.approved).length, retake:count("Retake"),
    pending:count("Pending"), review:list.filter(i=>!i.approved).length, failed:count("Failed")};
}

export function sourceFor(node) {
  const seen=new Set();
  while (node && !seen.has(node)) {
    seen.add(node);
    const type=node.comfyClass ?? node.type;
    if(type==="SZProducer") return node;
    if(type!=="SZBatchSaver" && type!=="Reroute") break;
    if (!node.graph) return null;
    node=node.getInputNode?.(0);
  }
  return null;
}

export function controllerFor(n) {
  if(!n?.graph)return null;
  const slot=n.inputs?.findIndex(i=>i.name==="producer"&&i.type==="SZ_PROJECT")??-1;
  if(slot<0||n.inputs[slot].link==null)return null;
  const owner=sourceFor(n.getInputNode?.(slot));
  return owner?.graph===n.graph?owner:null;
}

export function wiredTo(n,producer) {
  return !!producer && controllerFor(n)===producer && ![2,4].includes(n.mode);
}

export function controls(producer,p,s) {
  const values=effective(p,s);
  const nodes=producer.graph?.nodes??producer.graph?._nodes??[];
  return Object.fromEntries(nodes.filter(n=>values[n.id]?.type===(n.comfyClass??n.type)&&wiredTo(n,producer))
    .map(n=>[n.id,values[n.id]]));
}

// Keep run state separate from the plan and completed takes. One in-flight prompt per producer.
export class Queue {
  constructor(plan,submit,changed) {
    normalizeFrames(plan);
    for(const item of images(plan))item.file.approved??=item.approved;
    this.p=plan;
    this.submit=submit;
    this.changed=changed;
    this.jobs=[];
    this.state="Idle";
    this.done=0;
    this.busy=false;
  }
  get active(){return this.jobs[0];}
  start(failedOnly=false) {
    if(this.busy||this.active) return;
    this.jobs=scheduled(this.p,failedOnly).flatMap(scene=>plannedSlots(scene).flatMap(slot=>
      (failedOnly?slot.status==="Failed":["Pending","Retake","Failed"].includes(slot.status))?[{scene,slot}]:[]));
    if(!this.active) return;
    for(const scene of new Set(this.jobs.map(j=>j.scene))) {
      if(scene.nextBatch) {
        scene.pass=(scene.pass??1)+1;
        scene.nextBatch=false;
        for(const v of scene.slots)delete v.priorStatus;
      }
    }
    this.total=this.jobs.reduce((n,j)=>n+remaining(j.scene,j.slot),0);
    this.done=0;
    this.p.errors=[];
    return this.resume();
  }
  pause() {
    if(this.state!=="Running") return;
    this.state=this.busy?"Pausing":"Paused";
    this.changed();
  }
  reset(notify=true) {
    if(this.busy) return;
    this.jobs=[];
    this.total=this.done=0;
    this.state="Idle";
    this.error=null;
    this.p.errors=[];
    if(notify)this.changed();
  }
  skip() {
    if(this.busy||!this.active) return;
    const scene=this.active.scene;
    while(this.active?.scene===scene) this.jobs.shift().slot.status="Failed";
    this.state=this.active?"Paused":"Completed";
    this.error=null;
    this.changed();
  }
  async resume() {
    if(this.busy||!this.active) return;
    this.state="Running";
    this.error=null;
    while(this.active && this.state==="Running") {
      const job=this.active;
      this.busy=true;
      this.changed();
      try {
        const takes=await this.submit(job);
        if(!takes?.length) throw Error("Batch Saver returned no images");
        job.slot.index=job.slot.takes.length;
        job.slot.takes.push(...takes.map(file=>({...file,pass:job.scene.pass??1,approved:false})));
        job.slot.remaining=remaining(job.scene,job.slot)-1;
        if(!job.slot.remaining) {
          delete job.slot.remaining;
          job.slot.status="Review";
          this.jobs.shift();
        }
        this.done++;
      } catch(e) {
        this.error=String(e.message||e);
        this.p.errors.push({scene:job.scene.name,slot:job.scene.slots.indexOf(job.slot)+1,message:this.error});
        const auto=this.p.autoSkip && !e.uncertain && this.state==="Running";
        this.state="Error";
        this.busy=false;
        if(auto) {this.skip();if(this.active)this.state="Running";}
      }
      this.busy=false;
      if(!this.active) this.state="Completed";
      if(this.state==="Pausing") this.state="Paused";
      this.changed();
    }
  }
}
// Overlay enabled shared rows by path without changing the saved scene.
export function sceneLoras(shared,local){
  const paths=new Set(local.loraExceptions??[]);
  const inherited=new Map();
  const original=new Map(local.entries.map(row=>[normLoraPath(row.lora),row]));
  const entries=local.entries.slice();
  for(const row of shared?.enabled===false?[]:shared?.entries??[]){
    const key=normLoraPath(row.lora);
    if(!key||row.enabled===false||paths.has(key))continue;
    const i=indexOfLora(entries,row.lora);
    // A snapshot of an auto-linked row must not become a permanent manual
    // LoRA or overwrite a local row before the shot's owners are resolved.
    if(i>=0&&row.szLink&&!row.szLink.manual)continue;
    const copy={...row,enabled:true};
    inherited.set(key,copy);
    if(i<0)entries.push(copy);
    else entries[i]=copy;
  }
  // An edit to one row must never freeze unrelated shared weights in this scene.
  function save(changed){
    for(const [key,row] of inherited){
      if(row===changed||!entries.includes(row))paths.add(key);
    }
    local.entries=entries.map(row=>{
      const key=normLoraPath(row.lora);
      return inherited.get(key)===row&&!paths.has(key)?original.get(key):row;
    }).filter(Boolean);
    local.loraExceptions=[...paths];
  }
  return {entries,save,inherited};
}

// Scope replacements to one loader. Include disabled rows so later enabling
// a local override cannot silently bring back the previous character.
export function replaceProductionLora(p,id,from,to){
  const key=normLoraPath(from), next=normLoraPath(to);
  if(!key||!next||key===next)return;
  for(const scope of [p,...p.scenes]){
    const spec=scope.overrides[id];
    if(spec?.type!=="SZLoRALoader"||!spec.entries)continue;
    const i=indexOfLora(spec.entries,from);
    if(i>=0)replaceEntryAt(spec.entries,i,to);
    if(spec.loraExceptions)spec.loraExceptions=[...new Set(spec.loraExceptions.map(k=>k===key?next:k))];
  }
  redirectLora(p.overrides[id],from,to);
  for(const scene of p.scenes){
    const spec=scene.overrides[id];
    if(spec?.replacements?.length)redirectLora(spec,from,to);
  }
}

export function redirectLora(spec,from,to){
  const key=normLoraPath(from), next=normLoraPath(to);
  if(!key||!next||key===next)return;
  const swaps=spec.replacements??=[];
  for(const item of swaps)if(normLoraPath(item.to)===key)item.to=to;
  spec.replacements=[...swaps.filter(item=>item.from!==key&&item.from!==next),{from:key,to}];
}

export function productionLink(spec,link){
  const mapped=spec.inheritedSwaps?.find(item=>item.from===normLoraPath(link.lora))?.to??link.lora;
  const to=spec.replacements?.find(item=>item.from===normLoraPath(mapped))?.to??mapped;
  return to!==link.lora?{lora:to,strengthModel:link.strengthModel,strengthClip:link.strengthClip}:link;
}

// A production owns shared values. A scene only stores the differences.
export function effective(p,s) {
  const merged=Object.fromEntries(Object.entries(p.overrides).filter(([,v])=>v.enabled!==false));
  for(const [id,local] of Object.entries(s.overrides)) {
    if(local.enabled===false){delete merged[id]; continue;}
    const shared=merged[id];
    if(local.type==="SZLoRALoader"&&shared?.type===local.type){
      merged[id]={...local,inheritedSwaps:shared.replacements,entries:sceneLoras(shared,local).entries};
      continue;
    }
    const part=local.type==="SZPromptManager"?"groups":local.type==="SZValuePresets"?"fields":null;
    merged[id]=part&&shared?.type===local.type
      ?{...shared,...local,[part]:{...shared[part],...local[part]}}:local;
  }
  return merged;
}
export function remaining(s,v) {
  if(!["Pending","Failed","Retake"].includes(v.status)) return 0;
  return v.remaining??s.repeats??1;
}
function scheduled(p,failedOnly=false){
  const active=p.scenes.filter(s=>s.enabled!==false);
  const marked=active.filter(s=>s.nextBatch);
  return marked.length&&!failedOnly?marked:active;
}
export function runCount(p){
  return scheduled(p).reduce((n,s)=>n+plannedSlots(s).reduce((a,v)=>a+remaining(s,v),0),0);
}
export const libraryKey="SZToolkit.Production.presets.v1";

// Map runtime IDs to the saved scene positions once, before any local reordering.
// A new preset revision gets its own ID so stale sessions cannot edit a replacement.
export function bindCovers(p,entry){
  p.coverBinding={id:entry.presetId,sceneIds:p.scenes.map(s=>s.id)};
}

export function assignCover(p,s,cover,source,storage=localStorage){
  const binding=p.coverBinding;
  const index=binding?.sceneIds.indexOf(s.id)??-1;
  if(binding?.id&&index>=0){
    const presets=JSON.parse(storage.getItem(libraryKey)??"[]");
    const saved=presets.find(v=>v.full&&v.presetId===binding.id)?.scenes[index];
    if(!saved)throw Error("The linked template changed or was deleted. Save the production again before setting its cover.");
    saved.cover=cover;
    storage.setItem(libraryKey,JSON.stringify(presets));
  }
  s.cover=cover;
  s.coverSource=source;
}

export function templatePlan(p){
  return JSON.parse(JSON.stringify({name:p.name,stages:p.stages,assistantKey:p.assistantKey,sharedFrames:sharedFrames(p),exportSettings:p.exportSettings,autoSkip:p.autoSkip,overrides:p.overrides??{},
    scenes:p.scenes.map(s=>({name:s.name,assistantShot:s.assistantShot,enabled:s.enabled!==false,customFrames:customFrames(p,s),frames:frameCount(s),notes:s.notes??"",cover:s.cover,
      stages:s.stages,overrides:s.overrides}))}));
}
export function fromPlan(plan) {
  return {...project(),name:plan.name,stages:{...plan.stages},assistantKey:plan.assistantKey,sharedFrames:sharedFrames(plan),
    exportSettings:plan.exportSettings?{...plan.exportSettings}:undefined,autoSkip:!!plan.autoSkip,
    overrides:JSON.parse(JSON.stringify(plan.overrides??{})),scenes:plan.scenes.map(s=>({...scene(s.name,s),assistantShot:s.assistantShot}))};
}

// Park sessions separately from reusable presets. Never duplicate image bytes.
const parkedKey="SZToolkit.Production.parked.v1";
export function parkedSessions(storage=localStorage) {
  const list=JSON.parse(storage.getItem(parkedKey)??"[]");
  if(!Array.isArray(list))throw Error("Invalid session list");
  return list;
}
export function forgetSession(id,storage=localStorage){
  storage.setItem(parkedKey,JSON.stringify(parkedSessions(storage).filter(item=>item.plan.id!==id)));
}
export function switchProduction(q,next,storage=localStorage){
  if(q.active||q.busy||q.filesBusy||q.p.scenes.some(s=>s.slots.some(v=>v.request)))
    throw Error("Finish the current job and reset the queue before switching.");
  const parked=parkedSessions(storage);
  const target=typeof next==="string"?parked.find(item=>item.plan.id===next):next;
  if(!target?.plan?.scenes?.length)throw Error("Session no longer available.");
  const p=q.p;
  const keep=parked.filter(item=>item.plan.id!==p.id&&item.plan.id!==target.plan.id);
  if(images(p).length||target.keepPrevious)keep.unshift({plan:p,index:q.index??0,editing:q.editing,category:q.category,saved:Date.now()});
  // Write before changing the live project so quota failures leave it untouched.
  if(parked.length||keep.length)storage.setItem(parkedKey,JSON.stringify(keep));
  for(const key of Object.keys(p))delete p[key];
  Object.assign(p,target.plan);
  normalizeFrames(p);
  q.editing=target.editing??null;
  q.category=target.category??"";
  q.index=Math.min(target.index??0,p.scenes.length-1);
  q.fileStatus="";
  const errors=p.errors;
  q.reset(false);
  p.errors=errors;
}

export function promptGroups(base,spec,strict=false) {
  const groups=new Map(base.map(g=>[g.id,g]));
  for(const [id,edit] of Object.entries(spec.groups)) {
    if(edit.szRemoved) groups.delete(id);
    else if(groups.has(id)||edit.szAdded){
      const next={...groups.get(id),...edit};
      for(const side of ["positive","negative"]){
        if(Object.hasOwn(edit,side)&&!edit[side+"Muted"])delete next[side+"Muted"];
      }
      groups.set(id,next);
    }
    else if(strict) throw Error("Prompt group no longer exists. Reset this override.");
  }
  const order=new Map(spec.order?.map((id,i)=>[id,i]));
  return [...groups.values()].sort((a,b)=>(order.get(a.id)??order.size)-(order.get(b.id)??order.size));
}
