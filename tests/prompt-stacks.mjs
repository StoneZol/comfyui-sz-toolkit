import assert from "node:assert/strict";
import {isShadowFieldName,parseShadowFieldName} from "../js/prompt/pc/shadow_fields.js";
for(const id of ["pc_123","pair-34","assistant-56","continuity-78","template-Camera%20A"]){
  for(const key of ["positive","negative"]){
    const name=id+"_"+key;
    assert.ok(isShadowFieldName(name));
    assert.deepEqual(parseShadowFieldName(name),{id,key});
  }
}
for(const name of ["sz_prompt_ui","blocks_data","external_pos","external_neg"])assert.ok(!isShadowFieldName(name));
import {bindStackInputs, connectedStacks, resolveStacks} from "../js/prompt/pc/stack_inputs.js";

function loader(id, entries) {
  return {type:"SZLoRALoader", id, title:"Loader", inputs:[],
    widgets:[{name:"loras_data", value:JSON.stringify(entries)}]};
}
const a = loader(1,[{lora:"a\\same.safetensors"}, {lora:"off",enabled:false},
  {lora:"zero", strengthModel:0, strengthClip:1}]);
const b = loader(2,{entries:[{lora:"b/same.safetensors"}]});
const loaders = [a,b,{type:"Reroute",getInputNode:()=>b}];
function manager() {
  const node = {
    inputs:[{name:"external_pos",type:"STRING"},{name:"external_neg",type:"STRING"}],
    addInput(name,type) {this.inputs.push({name,type,link:null})},
    removeInput(i) {this.inputs.splice(i,1)},
    getInputNode(i) {return loaders[this.inputs[i].link]},
  };
  bindStackInputs(node);
  return node;
}
async function link(node,index,value) {
  node.inputs[index].link=value;
  node.onConnectionsChange();
  await Promise.resolve();
}
const one=manager(), two=manager();
await Promise.resolve();
assert.equal(one.inputs[2].name,"lora_stack");
await link(one,2,0);
await link(two,2,1);
assert.deepEqual(connectedStacks(one).map(g=>g.id),[1]);
assert.deepEqual(connectedStacks(two).map(g=>g.id),[2]);
assert.equal(connectedStacks(one)[0].entries.length,1);
await link(one,3,2);
await link(one,4,1);
assert.deepEqual(connectedStacks(one).map(g=>g.id),[1,2]);
const catalog=["a","b"].map(folder=>({filename:folder+"/same.safetensors",trained_words:[folder]}));
assert.deepEqual(resolveStacks(connectedStacks(one),catalog).map(g=>g.rows[0].trained_words),[["a"],["b"]]);
const shared = [
  {id:46,title:"Loader",entries:[{lora:"a\\same.safetensors"},{lora:"a/same.safetensors"}]},
  {id:49,title:"Loader",entries:[{lora:"a/same.safetensors"}]},
];
const unique = resolveStacks(shared, []);
assert.equal(unique.length,1);
assert.equal(unique[0].rows.length,1);
assert.deepEqual(unique[0].rows[0].loaderNames,["Loader #46","Loader #49"]);
shared[1].entries.push({lora:"b/same.safetensors"});
assert.deepEqual(resolveStacks(shared,catalog).map(g=>g.rows.length),[1,1]);
const copies = catalog.map(m=>({...m,hash:"same-sha"}));
assert.equal(resolveStacks(shared,copies).length,1);
assert.equal(copies[0].loaderNames,undefined);
assert.equal(shared[1].entries.length,2);
a.mode=4;
assert.deepEqual(connectedStacks(one).map(g=>g.id),[2]);
await link(one,3,null);
await link(one,4,null);
assert.equal(one.inputs.length,4);
assert.equal(one.inputs[2].link,0);
assert.deepEqual(connectedStacks(one),[]);
one.inputs=one.inputs.slice(0,2);
one.onConfigure();
await Promise.resolve();
assert.equal(one.inputs[2].type,"SZ_LORA_STACK");
assert.deepEqual(connectedStacks(one),[]);
console.log("LoRA stack isolation, dynamic sockets, paths and restore passed");
