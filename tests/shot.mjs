import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {project,scene,replaceProductionLora,templatePlan,fromPlan} from "../js/production/project.js";
import {snapshot} from "../js/production/snapshot.js";

registerHooks({resolve(id,ctx,next){
  if(id.endsWith("/scripts/app.js"))return {shortCircuit:true,url:"data:text/javascript,export const app={}"};
  if(id.endsWith("/scripts/api.js"))return {shortCircuit:true,url:"data:text/javascript,export const api={}"};
  if(id.endsWith("/pc/prefs.js"))return {shortCircuit:true,url:"data:text/javascript,export const getUiPref=()=>true"};
  if(id.endsWith("/monitor.js"))return {shortCircuit:true,url:"data:text/javascript,export const displayView=0,clearView=0"};
  return next(id,ctx);
}});
globalThis.document={getElementById:()=>true};
const {prepare,sceneStacks,keys}=await import("../js/production/runner.js");
const p=project(),s=p.scenes[0];
p.scenes.push(scene("manual"));
const graph={nodes:[]}, owner={type:"SZProducer",id:1,graph};
const output={};
function controlled(id,type,data){
  const name=keys[type],value=JSON.stringify(data);
  const n={id,type,graph,widgets:[{name,value}],inputs:[{name:"producer",type:"SZ_PROJECT",link:1}],getInputNode:()=>owner};
  output[id]={class_type:type,inputs:{[name]:value}};
  graph.nodes.push(n);
  return n;
}
const old={lora:"Old",strengthModel:0.6},loader=controlled(2,"SZLoRALoader",[old]);
const prompt=controlled(3,"SZPromptManager",[{id:"a",positive:"old",positiveMuted:[{text:"leftover"}]}]);
prompt.inputs.push({name:"lora_stack",type:"SZ_LORA_STACK",link:2});
prompt.getInputNode=i=>i?loader:owner;
const param=controlled(4,"SZValuePresets",{version:2,fields:[{id:"steps",type:"INT",name:"steps",value:20}]});
param.szpFields=()=>[{id:"steps",type:"INT",name:"steps",value:20,min:1,max:50}];
p.overrides[2]={type:loader.type,entries:[old]};
p.overrides[3]={type:prompt.type,groups:{a:{id:"a",positive:"sunrise",loadedTitle:"Test",linkedLoras:[old]}}};
p.overrides[4]={type:param.type,fields:{steps:{value:10}}};
p.scenes[1].overrides[2]={type:loader.type,explicitStack:true,entries:[{...old,strengthModel:0.4},{lora:"New"},{lora:"Style"}],loraExceptions:["old"]};
const copy=fromPlan(templatePlan(p));
replaceProductionLora(copy,2,"Old","New");
assert.equal(p.overrides[2].entries[0].lora,"Old");
assert.deepEqual(sceneStacks(prompt,copy,copy.scenes[1])[0].entries.map(r=>r.lora),["New","Style"]);
assert.equal(sceneStacks(prompt,copy,copy.scenes[1])[0].entries[0].strengthModel,0.4);
assert.deepEqual(sceneStacks(prompt,copy,copy.scenes[0])[0].entries.map(r=>r.lora),["New"]);
prepare(owner,copy,copy.scenes[0],output);
const workflow={nodes:[{id:1,type:owner.type,properties:{szProduction:copy}},
  ...graph.nodes.map(n=>({id:n.id,type:n.type,widgets_values:[n.widgets[0].value]})),
  {id:5,type:"SZBatchSaver",inputs:[{name:"producer",link:5},{name:"images",link:6}]},
  {id:6,type:"KSampler",widgets_values:[0,"randomize"]}],
  links:[[5,1,0,5,0,"SZ_PROJECT"],[6,9,0,5,1,"IMAGE"]]};
output[6]={inputs:{seed:823}};
const parameterSnapshot=workflow.nodes.find(n=>n.id===4);
parameterSnapshot.properties={szParameterValues:param.widgets[0].value};
parameterSnapshot.widgets_values_named={fields_json:param.widgets[0].value};
graph.nodes.push({id:6,widgets:[{name:"seed"},{name:"control_after_generate"}]});
snapshot(workflow,output,graph.nodes,keys);
const [stack,manager,parameters,saver,sampler]=workflow.nodes;
assert.equal(saver.type,"SZImageSaver");
assert.deepEqual(saver.inputs,[{name:"images",type:"IMAGE",link:6}]);
assert.deepEqual(saver.outputs,[{name:"images",type:"IMAGE",links:null}]);
assert.deepEqual(saver.size,[420,520]);
assert.deepEqual(workflow.links,[[6,9,0,5,0,"IMAGE"]]);
assert.deepEqual(sampler.widgets_values,[823,"fixed"]);
const [g]=JSON.parse(manager.widgets_values[0]);
assert.equal(g.positive,"sunrise");
assert.equal(g.positiveMuted,undefined);
assert.deepEqual(g.linkedLoras.map(l=>l.lora),["New"]);
assert.equal(JSON.parse(stack.widgets_values[0]).entries[0].szLink.manual,true);
assert.equal(JSON.parse(parameters.widgets_values[0]).fields[0].value,10);
assert.equal(parameters.properties.szParameterValues,parameters.widgets_values[0]);
assert.equal(parameters.widgets_values_named.fields_json,parameters.widgets_values[0]);
assert.deepEqual(JSON.parse(stack.widgets_values[0]).entries.map(e=>e.lora),["New"]);
assert.equal(JSON.parse(prompt.widgets[0].value)[0].positive,"old");
console.log("Shared replacement, triggers, muted tags and independent shot workflow passed");

// Assistant owns its initial stack, but subsequent pair loads must still work.
{
  const {sceneLinks}=await import("../js/production/runner.js");
  const {controls}=await import("../js/production/project.js");
  const {registerLinks,resolveLinks,activeLinks}=await import("../js/core/dependencies.js");
  const {reconcile}=await import("../js/core/lora_links.js");
  const catalog=[{filename:"Alice",hash:"abc"},{filename:"Claire"},{filename:"Other"}];
  registerLinks(loader,{models:()=>catalog,apply(){}});
  const plan=project(), shot=plan.scenes[0];
  prompt.widgets[0].value=JSON.stringify([{id:"a",title:"Character"},{id:"b",title:"Clothing"},
    {id:"c",title:"Scene",loadedTitle:"Stale",linkedLoras:[{lora:"Other"}]}]);
  const baseline=[{lora:"Turbo",enabled:true,strengthModel:0.8}];
  const stack=shot.overrides[2]={type:loader.type,explicitStack:true,entries:structuredClone(baseline)};
  plan.overrides[2]={type:loader.type,entries:[
    {lora:"Other",enabled:true,szLink:{path:"Other",owners:["Old workflow pair"]}}
  ]};
  const pair={id:"a",loadedTitle:"Character",linkedLoras:[{lora:"Renamed",hash:"abc"}]};
  const edits=shot.overrides[3]={type:prompt.type,groups:{a:pair}};
  function verify(expected,green){
    const ui=sceneLinks(owner,controls(owner,plan,shot));
    const queued=structuredClone(output);
    queued[3].inputs.blocks_data=prompt.widgets[0].value;
    prepare(owner,plan,shot,queued);
    const rows=JSON.parse(queued[2].inputs.loras_data).entries;
    assert.deepEqual(JSON.parse(JSON.stringify(ui.stacks.get(loader))),rows);
    assert.deepEqual([...ui.plans.get(prompt).linked],green);
    assert.deepEqual(rows.filter(e=>e.enabled!==false).map(e=>e.lora),expected);
    assert.deepEqual(sceneStacks(prompt,plan,shot)[0].entries.map(e=>e.lora),expected);
    const wf={nodes:[loader,prompt].map(n=>({id:n.id,type:n.type,widgets_values:[]}))};
    snapshot(wf,queued,graph.nodes,keys);
    const restored=JSON.parse(wf.nodes[0].widgets_values[0]).entries;
    const pairs=JSON.parse(wf.nodes[1].widgets_values[0]);
    assert.equal(pairs.find(g=>g.id==="c").linkedLoras,undefined);
    const live=resolveLinks(prompt,pairs);
    const synced=reconcile(restored,live.requests);
    assert.deepEqual([...activeLinks(live,synced)],green);
    assert.deepEqual(synced,rows);
    if(green.length){
      assert.ok(restored.some(e=>e.szLink?.owners.length===green.length));
      pairs.forEach(g=>g.enabled=false);
      const paused=reconcile(synced,resolveLinks(prompt,pairs).requests);
      assert.deepEqual(paused.filter(e=>e.enabled!==false).map(e=>e.lora),["Turbo"]);
    }
    assert.deepEqual(stack.entries,baseline);
    assert.deepEqual(JSON.parse(loader.widgets[0].value),[old]);
  }
  verify(["Turbo","Alice"],["a"]);
  pair.enabled=false;verify(["Turbo"],[]);
  pair.enabled=true;pair.linkedLoras=[{lora:"Claire"}];
  verify(["Turbo","Claire"],["a"]);
  edits.groups.b={id:"b",triggerLinked:true,linkedLoras:[{lora:"Claire"}]};
  verify(["Turbo","Claire"],["a","b"]);
  delete edits.groups.a;verify(["Turbo","Claire"],["b"]);
  delete edits.groups.b;verify(["Turbo"],[]);
  plan.overrides[3]={type:prompt.type,groups:{a:pair}};
  verify(["Turbo","Claire"],["a"]);
  pair.linkedLoras=[{lora:"Missing"}];verify(["Turbo"],[]);
  // Regular scenes have the same isolation as Assistant shots. A stale
  // workflow pair, raw stack or live parameter preset cannot inject a LoRA.
  delete stack.explicitStack;
  param.inputs.push({name:"lora_stack",type:"SZ_LORA_STACK",link:3});
  param.getInputNode=i=>i?loader:owner;
  registerLinks(param,{enabled:()=>true,warn(){},groups:()=>[{loadedTitle:"Live",linkedLoras:[old]}]});
  verify(["Turbo"],[]);
  pair.linkedLoras=[{lora:"Alice"}];
  verify(["Turbo","Alice"],["a"]);
  stack.enabled=false;
  verify([],[]);
  assert.equal(sceneLinks(owner,controls(owner,plan,shot)).canLink(loader),false);
  delete shot.overrides[2];
  delete plan.overrides[2];
  verify([],[]);
  delete shot.overrides[3];
  delete plan.overrides[3];
  assert.deepEqual(sceneStacks(prompt,plan,shot)[0].entries,[]);
  loader.inputs[0].link=null;
  const untouched=structuredClone(output);
  prepare(owner,plan,shot,untouched);
  assert.equal(untouched[2].inputs.loras_data,output[2].inputs.loras_data);
  assert.deepEqual(sceneStacks(prompt,plan,shot)[0].entries,[old]);
  console.log("Assistant pair links, shared owners, hash lookup, badges and queue parity passed");
}

{
  const wf={nodes:[
    {id:1,type:"SZProducer"},
    {id:35,type:"SZImageSaver",outputs:[{links:[18,19]}],widgets_values:["my-pattern"]},
    {id:61,type:"SZBatchSaver",inputs:[{name:"producer",link:17},{name:"images",link:18}]},
    {id:78,type:"PreviewImage",inputs:[{name:"images",link:19}]}],
    links:[[17,1,0,61,0,"SZ_PROJECT"],[18,35,0,61,1,"IMAGE"],[19,35,0,78,0,"IMAGE"]]};
  snapshot(wf,{35:{class_type:"SZImageSaver"},61:{inputs:{images:["35",0]}}},[],keys);
  assert.deepEqual(wf.nodes.map(n=>n.id),[35,78]);
  assert.deepEqual(wf.nodes[0].widgets_values,["my-pattern"]);
  assert.deepEqual(wf.nodes[0].outputs[0].links,[19]);
  assert.deepEqual(wf.links,[[19,35,0,78,0,"IMAGE"]]);
}
