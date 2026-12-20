export function uid(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
}
export const slot=()=>({id:uid(),status:"Pending",takes:[],index:0});
export function scene(name="Scene 01",from={}) {
  return {id:uid(),name,overrides:JSON.parse(JSON.stringify(from.overrides??{})),cover:from.cover,
    slots:Array.from({length:from.slots?.length||1},slot)};
}
export function project() {
  return {id:uid(),name:"New production",scenes:[scene()],autoSkip:false,errors:[],seeds:{}};
}
export function stats(p) {
  const slots=p.scenes.flatMap(s=>s.slots);
  const count=status=>slots.filter(slot=>slot.status===status).length;
  return {total:slots.length, approved:count("Approved"), retake:count("Retake"),
    pending:count("Pending"), review:count("Review"), failed:count("Failed")};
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
    this.jobs=this.p.scenes.flatMap(scene=>scene.slots.flatMap(slot=>
      (failedOnly?slot.status==="Failed":["Pending","Retake","Failed"].includes(slot.status))?[{scene,slot}]:[]));
    if(!this.active) return;
    this.total=this.jobs.length;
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
        job.slot.takes.push(...takes);
        job.slot.status="Review";
        this.jobs.shift();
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
