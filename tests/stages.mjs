import assert from "node:assert/strict";
import {syncSockets,stages,stageTargets,results,executions,frameNumbers} from "../js/production/stages.js";
import {project,templatePlan,fromPlan} from "../js/production/project.js";
import {snapshot} from "../js/production/snapshot.js";

const p=project(),s=p.scenes[0];
const saver={id:5,properties:{},size:[300,300],graph:{links:{}},
  inputs:[{name:"producer",type:"SZ_PROJECT",link:7},{name:"images",type:"IMAGE",link:null}],
  addInput(name,type){this.inputs.push({name,type,link:null});},
  removeInput(i){this.inputs.splice(i,1);},
  getInputNode(i){const id=this.inputs[i].link;return {id,title:"Source "+id};}};
for(const link of [1,2,3]){
  saver.inputs.at(-1).link=link;
  saver.graph.links[link]={target_slot:link};
  syncSockets(saver);
}
assert.equal(saver.inputs.length,5);
const [a,b,c]=stages(saver,p,s);
p.stages={[b.id]:false};
s.stages[b.id]=true;
saver.properties.szStageNames={[b.identity]:"Detail"};
const plan=fromPlan(templatePlan(p));
assert.equal(stages(saver,plan)[1].enabled,false);
assert.equal(stages(saver,plan,plan.scenes[0])[1].enabled,true);
function queue(scene){
  const output={5:{class_type:"SZBatchSaver",inputs:{producer:["4",0]}}};
  const workflow={nodes:[{id:4,type:"SZProducer"},{id:5,type:"SZBatchSaver",inputs:structuredClone(saver.inputs)}],
    links:[[7,4,0,5,0,"SZ_PROJECT"]]};
  for(const [i,input] of saver.inputs.entries()){
    if(!i||input.link==null)continue;
    output[5].inputs[input.name]=[String(input.link),0];
    workflow.links.push([input.link,input.link,0,5,i,"IMAGE"]);
  }
  const ids=stageTargets(saver,p,scene,s.slots[0],workflow,output);
  snapshot(workflow,output,[],{});
  assert.equal(workflow.links.length,ids.length);
  for(const id of ids){
    const wire=workflow.links.find(l=>String(l[3])===id);
    assert.equal(wire[4],0);
    assert.equal(String(wire[1]),output[id].inputs.images[0]);
    assert.deepEqual(Object.keys(output[id].inputs),["producer","images"]);
  }
  return ids.map(id=>output[id]._meta.sz_job.stage.name);
}
assert.deepEqual(queue(s),["Source 1","Detail","Source 3"]);
assert.deepEqual(queue({}),["Source 1","Source 3"]);
s.stages[a.id]=false;
assert.deepEqual(queue(s),["Detail","Source 3"]);
saver.inputs[1].link=null;
syncSockets(saver);
assert.equal(saver.inputs.length,4);
assert.equal(saver.graph.links[2].target_slot,1);
assert.deepEqual(stages(saver,p,s).map(i=>i.id),[b.id,c.id]);
assert.deepEqual(queue({}),["Source 3"]);
const batch=results({5:{images:[{stage:a},{stage:a}]},7:{images:[{stage:c},{stage:c}]}},["5","6","7"],"one");
const items=batch.map(file=>({file}));
items.push({file:{...batch[0],run:"two"}});
assert.deepEqual(executions(items).map(run=>run.length),[4,1]);
assert.deepEqual(frameNumbers(items),[1,1,2,2,3]);
assert.deepEqual(frameNumbers(items.slice(1)),[1,2,2,3]);
console.log("Batch Saver sockets, scene settings, isolated output targets and run grouping passed");
