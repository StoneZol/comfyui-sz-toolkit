export function uid(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
}
export const slot=()=>({id:uid(),status:"Pending",takes:[],index:0});
export function scene(name="Scene 01",from={}) {
  return {id:uid(),name,notes:from.notes??"",repeats:from.repeats??1,overrides:JSON.parse(JSON.stringify(from.overrides??{})),cover:from.cover,
    slots:Array.from({length:from.slots?.length||1},slot)};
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
export function flag(item,action) {
  const {file,slot}=item;
  if(action==="approve"){
    file.approved=!item.approved;
    file.deleted=false;
  } else {
    file.deleted=!file.deleted;
    file.approved=false;
    file.selected=false;
  }
  item.approved=file.approved;
  if(slot.status==="Approved")slot.status="Review";
}
export function markScene(scene) {
  const current=scene.nextBatch;
  scene.nextBatch=!current;
  for(const slot of scene.slots) {
    if(current)slot.status=slot.priorStatus??"Review";
    else {slot.priorStatus=slot.status;slot.status="Retake";}
    if(current)delete slot.priorStatus;
  }
}
export function stats(p) {
  const slots=p.scenes.flatMap(s=>s.slots);
  const count=status=>slots.filter(slot=>slot.status===status).length;
  const list=images(p);
  return {total:slots.length, files:list.length,approved:list.filter(i=>i.approved).length, retake:count("Retake"),
    pending:count("Pending"), review:list.filter(i=>!i.approved&&!i.file.deleted).length, failed:count("Failed")};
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

// Keep run state separate from the plan and completed takes. One in-flight prompt per producer.
export class Queue {
  constructor(plan,submit,changed) {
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
    this.jobs=scheduled(this.p,failedOnly).flatMap(scene=>scene.slots.flatMap(slot=>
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
  reset() {
    if(this.busy) return;
    this.jobs=[];
    this.total=this.done=0;
    this.state="Idle";
    this.error=null;
    this.p.errors=[];
    this.changed();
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
// A production owns shared values. A scene only stores the differences.
export function effective(p,s) {
  const merged={...p.overrides};
  for(const [id,local] of Object.entries(s.overrides)) {
    const shared=merged[id];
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
  const marked=p.scenes.filter(s=>s.nextBatch);
  return marked.length&&!failedOnly?marked:p.scenes;
}
export function runCount(p){
  return scheduled(p).reduce((n,s)=>n+s.slots.reduce((a,v)=>a+remaining(s,v),0),0);
}
export function templatePlan(p){
  return JSON.parse(JSON.stringify({name:p.name,autoSkip:p.autoSkip,overrides:p.overrides??{},
    scenes:p.scenes.map(s=>({name:s.name,notes:s.notes??"",cover:s.cover,repeats:s.repeats??1,
      overrides:s.overrides,slots:s.slots.map(()=>({}))}))}));
}
export function fromPlan(plan) {
  return {...project(),name:plan.name,autoSkip:!!plan.autoSkip,
    overrides:JSON.parse(JSON.stringify(plan.overrides??{})),scenes:plan.scenes.map(s=>scene(s.name,s))};
}

export function promptGroups(base,spec,strict=false) {
  const groups=new Map(base.map(g=>[g.id,g]));
  for(const [id,edit] of Object.entries(spec.groups)) {
    if(edit.szRemoved) groups.delete(id);
    else if(groups.has(id)||edit.szAdded) groups.set(id,{...groups.get(id),...edit});
    else if(strict) throw Error("Prompt group no longer exists. Reset this override.");
  }
  const order=new Map(spec.order?.map((id,i)=>[id,i]));
  return [...groups.values()].sort((a,b)=>(order.get(a.id)??order.size)-(order.get(b.id)??order.size));
}
