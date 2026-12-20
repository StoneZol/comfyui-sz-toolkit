import assert from "node:assert/strict";
import {Queue,project,slot,scene,stats,sourceFor} from "../js/production/project.js";

const producer={type:"SZProducer"};
const reroute={type:"Reroute",graph:{},getInputNode:()=>producer};
const saver={type:"SZBatchSaver",graph:null,getInputNode(){
  if(!this.graph) throw Error("NullGraphError");
  return reroute;
}};
assert.equal(sourceFor(saver),null);
saver.graph=reroute.graph;
assert.equal(sourceFor(saver),producer);
reroute.getInputNode=()=>reroute;
assert.equal(sourceFor(saver),null);

const p=project();
p.scenes[0].slots.push(slot(),slot());
p.scenes.push(scene("Next"));
const [first,second,third]=p.scenes[0].slots;
let fail=true;
const requests=[];
const q=new Queue(p,async ({slot})=>{
  requests.push(slot.id);
  if(slot===second&&fail)throw Error("failed on #32");
  return [{filename:"take.png"}];
},()=>{});
const running=q.start();
q.pause();
assert.equal(q.state,"Pausing");
q.reset();
assert.equal(q.jobs.length,4);
await running;
assert.equal(q.state,"Paused");
assert.equal(q.active.slot,second);
first.status="Approved";
await q.resume();
assert.equal(q.state,"Error");
assert.equal(q.error,"failed on #32");
fail=false;
await q.resume();
assert.equal(q.state,"Completed");
assert.deepEqual(requests,[first.id,second.id,second.id,third.id,p.scenes[1].slots[0].id]);
second.status=third.status="Retake";
q.reset();
assert.equal(first.status,"Approved");
assert.equal(second.takes.length,1);
fail=true;
await q.start();
q.skip();
assert.equal(stats(p).failed,2);
assert.equal(second.takes.length,1);
p.autoSkip=true;
p.scenes[1].slots[0].status="Retake";
await q.start();
assert.equal(q.state,"Completed");
assert.equal(p.errors.length,1);
assert.equal(p.scenes[1].slots[0].takes.length,2);
fail=false;
await q.start(true);
assert.equal(stats(p).failed,0);
assert.equal(second.takes.length,2);
assert.equal(first.takes.length,1);
second.status="Retake";
q.submit=async()=>{throw Object.assign(Error("offline"),{uncertain:true});};
await q.start();
assert.equal(q.state,"Error");
q.reset();
assert.equal(q.state,"Idle");
assert.equal(q.jobs.length,0);
assert.equal(second.status,"Retake");
console.log("Pause, reset, retry, skip, auto-skip, approvals and wiring passed");

// Shared edits remain live across scene clones. Local overrides win per group and per field.
const {effective,templatePlan,fromPlan,runCount}=await import("../js/production/project.js");
const plan=project();
plan.overrides={1:{type:"SZPromptManager",groups:{cast:{positive:"Alice"},pose:{positive:"walking"}}},
  2:{type:"SZValuePresets",fields:{steps:{value:12},cfg:{value:5}}}};
const walk=plan.scenes[0];
walk.overrides={1:{type:"SZPromptManager",groups:{pose:{positive:"running"}}},
  2:{type:"SZValuePresets",fields:{cfg:{value:6}}}};
walk.slots.push(slot());
walk.repeats=3;
assert.equal(runCount(plan),6);
const shots=new Queue(plan,async()=>[{filename:"take.png"}],()=>{});
const firstRun=shots.start();
shots.pause();
await firstRun;
assert.equal(runCount(plan),5);
shots.reset();
await shots.start();
assert.equal(runCount(plan),0);
assert.deepEqual(walk.slots.map(v=>v.takes.length),[3,3]);
const copy=fromPlan(templatePlan(plan));
assert.equal(runCount(copy),6);
assert.notEqual(copy.id,plan.id);
copy.overrides[1].groups.cast.positive="Bob";
assert.equal(plan.overrides[1].groups.cast.positive,"Alice");
const merged=effective(copy,copy.scenes[0]);
assert.equal(merged[1].groups.cast.positive,"Bob");
assert.equal(merged[1].groups.pose.positive,"running");
assert.equal(merged[2].fields.cfg.value,6);
assert.equal(merged[2].fields.steps.value,12);
assert.equal(fromPlan({name:"old",scenes:[{name:"one",slots:[{}]}]}).scenes[0].repeats,1);
console.log("Shared settings, local overrides, cloning and repeated frames passed");
const {images,flag,markScene}=await import("../js/production/project.js");
const review=project();
review.scenes.push(scene("Second"));
const queue=new Queue(review,async()=>[{filename:"a.png"},{filename:"b.png"}],()=>{});
await queue.start();
const [one,two]=images(review);
flag(one,"approve");flag(two,"approve");
markScene(review.scenes[0]);
assert.equal(runCount(review),1);
await queue.start();
const next=images(review);
assert.deepEqual(next.map(v=>v.pass),[1,1,2,2,1,1]);
flag(next[2],"approve");
flag(next[3],"delete");
const reopened=JSON.parse(JSON.stringify(review));
assert.equal(images(reopened).filter(v=>v.approved).length,3);
assert.equal(images(reopened).filter(v=>v.file.deleted).length,1);
flag(images(reopened)[3],"delete");
assert.equal(images(reopened).filter(v=>v.file.deleted).length,0);
assert.equal(runCount(reopened),0);
console.log("Scene passes, per-image approvals, deletion marks and reload passed");

{
  const {promptGroups}=await import("../js/production/project.js");
  const plan=project(), first=plan.scenes[0];
  const base=[{id:"a",positive:"Base"},{id:"b",positive:"Camera"}];
  plan.overrides[2]={type:"SZPromptManager",groups:{a:{id:"a",positive:"Shared"},
    c:{id:"c",szAdded:true,positive:"Style"}},order:["c","b","a"]};
  first.overrides[2]={type:"SZPromptManager",groups:{b:{id:"b",szRemoved:true},a:{id:"a",positive:"Scene"}}};
  const copy=fromPlan(templatePlan(plan));
  const spec=effective(copy,copy.scenes[0])[2];
  assert.deepEqual(promptGroups(base,spec,true).map(g=>g.positive),["Style","Scene"]);
  spec.order=["a","c"];
  assert.deepEqual(promptGroups(base,spec,true).map(g=>g.id),["a","c"]);
  assert.deepEqual(promptGroups(base,plan.overrides[2]).map(g=>g.positive),["Style","Camera","Shared"]);
  assert.equal(base[0].positive,"Base");
  assert.throws(()=>promptGroups([],{groups:{missing:{}}},true),/no longer exists/);
}

{
  const original=project();
  original.scenes[0].notes="Wide shot\nKeep the same light";
  original.scenes.push(scene("Copy",original.scenes[0]));
  original.scenes[0].notes="Changed";
  const restored=fromPlan(JSON.parse(JSON.stringify(templatePlan(original))));
  assert.deepEqual(restored.scenes.map(s=>s.notes),["Changed","Wide shot\nKeep the same light"]);
  assert.equal(fromPlan({scenes:[{name:"Old"}]}).scenes[0].notes,"");
}
