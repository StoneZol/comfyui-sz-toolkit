import assert from "node:assert/strict";
import {registerHooks} from "node:module";
registerHooks({resolve(id,ctx,next){
  if(id.endsWith("/scripts/app.js"))return {shortCircuit:true,url:"data:text/javascript,export const app={}"};
  if(id.endsWith("/ui.js"))return {shortCircuit:true,url:"data:text/javascript,export function registerNode(){}"};
  return next(id,ctx);
}});
const {mountRouting}=await import("../js/tools/routing.js");
const {connectionHint,updateHint}=await import("../js/tools/routing_hints.js");
const nodes=[],graph={links:new Map(),getNodeById:id=>nodes[id]};
function make(type){
  const n={type,graph,id:nodes.length,widgets:[],properties:{},inputs:[],outputs:[],size:[200,800],
    setDirtyCanvas(){},setSize(s){this.size=s;},computeSize(){return [200,90];},
    addInput(name,type){this.inputs.push({name,type,link:null});},
    addOutput(name,type){this.outputs.push({name,type,links:[]});},
    removeOutput(i){this.outputs.splice(i,1);},removeInput(i){this.inputs.splice(i,1);}};
  nodes.push(n);
  if(!type)return n;
  if(type!=="SZRelay"){
    n.widgets.push({name:"enabled",value:true});
    n.addInput("enabled","BOOLEAN");
  }
  if(type==="SZSwitch")n.addOutput("enabled","BOOLEAN");
  for(let i=1;i<=128;i++)for(const prefix of type==="SZSwitch"?["true","false"]:["out"])n.addOutput(prefix+"_"+i,"*");
  mountRouting(n,type);
  return n;
}
function wire(from,out,to,index){
  const id=1+Math.max(0,...graph.links.keys());
  graph.links.set(id,{id,origin_id:from.id,origin_slot:out,target_id:to.id,target_slot:index});
  from.outputs[out].links.push(id);
  to.inputs[index].link=id;
  from.onConnectionsChange?.();
  to.onConnectionsChange?.();
  return graph.links.get(id);
}
const src=make(),relay=make("SZRelay"),sw=make("SZSwitch"),merge=make("SZMerge");
assert.deepEqual([relay.outputs.length,sw.outputs.length,merge.outputs.length],[0,1,0]);
src.addOutput("positive","CONDITIONING");
src.addOutput("image","IMAGE");
const first=wire(src,0,relay,0);
await Promise.resolve();
assert.equal(relay.inputs.length,2);
assert.equal(relay.outputs.length,1);
assert.equal(relay.outputs[0].label,"positive");
const second=wire(src,1,relay,1);
await Promise.resolve();
assert.equal(sw.outputs.length,1);
const fan1=wire(relay,0,sw,1);
const fan2=wire(relay,0,merge,2);
await Promise.resolve();
assert.equal(merge.outputs.length,1);
const ctrl=wire(sw,0,merge,0);
const route=wire(sw,1,merge,1);
await Promise.resolve();
await Promise.resolve();
assert.equal(sw.outputs.length,3);
assert.equal(merge.outputs[0].type,"CONDITIONING");
assert.equal(merge.inputs[1].color_on,"#42d392");
src.title="CLIP Text Encode (Positive Prompt)";
assert.equal(connectionHint(relay,true,0),"From CLIP Text Encode (Positive Prompt) #0 · positive");
assert.equal(connectionHint(relay,true,2),"");
sw.title="SZ Switch";
merge.title="SZ Merge";
assert.equal(connectionHint(sw,false,0),"To SZ Merge #3 · enabled");
assert.equal(connectionHint(relay,false,0),"To SZ Switch #2 · positive\nTo SZ Merge #3 · False · 1");
merge.title="Detailing output";
const text=connectionHint(sw,false,1);
assert.equal(text,"To Detailing output #3 · True · 1");
const label={nodeType:3,data:"Output: true_1"};
const body={childNodes:[{nodeType:8},label],style:{}};
const desc={closest:()=>({querySelector:()=>body})};
globalThis.document={getElementById:id=>id==="hint"?desc:null};
assert.ok(updateHint({getAttribute:()=>"hint"},text));
assert.equal(label.data,text);
assert.equal(desc.textContent,text);
delete globalThis.document;
sw.widgets[0].value=false;
sw.widgets[0].callback(false);
await Promise.resolve();
await Promise.resolve();
assert.equal(merge.inputs[2].color_on,"#42d392");
const options=[];
relay.getExtraMenuOptions(null,options);
options[0].submenu.options[1].submenu.options[1].callback();
assert.equal(first.target_slot,1);
assert.equal(second.target_slot,0);
assert.equal(relay.inputs[1].link,first.id);
assert.equal(fan1.origin_slot,1);
assert.equal(fan2.origin_slot,1);
assert.match(connectionHint(relay,false,1),/Detailing output/);
assert.equal(relay.outputs[1].type,"CONDITIONING");
assert.equal(relay.outputs[0].type,"IMAGE");
assert.equal(ctrl.origin_slot,0);
assert.equal(route.origin_slot,1);
const copy=make("SZRelay");
copy.inputs=structuredClone(relay.inputs);
copy.outputs=structuredClone(relay.outputs);
copy.onConfigure();
await Promise.resolve();
assert.equal(copy.outputs[1].type,"CONDITIONING");
assert.equal(copy.inputs.length,3);
function unplug(w){
  const to=nodes[w.target_id],from=nodes[w.origin_id];
  to.inputs[w.target_slot].link=null;
  const ids=from.outputs[w.origin_slot].links;
  ids.splice(ids.indexOf(w.id),1);
  graph.links.delete(w.id);
  to.onConnectionsChange?.();
  from.onConnectionsChange?.();
}
unplug(second);
await Promise.resolve();
assert.equal(relay.outputs.length,1);
assert.equal(first.target_slot,0);
assert.equal(fan1.origin_slot,0);
assert.equal(fan2.origin_slot,0);
assert.equal(relay.outputs[0].type,"CONDITIONING");
unplug(fan1);
await Promise.resolve();
assert.equal(sw.outputs.length,3); // downstream wire stays intact
unplug(route);
await Promise.resolve();
assert.equal(connectionHint(merge,true,1),"");
assert.equal(sw.outputs.length,1);
assert.equal(merge.outputs.length,1);
unplug(fan2);
await Promise.resolve();
assert.equal(merge.outputs.length,0);
for(const id of ["SZRelay","SZSwitch","SZMerge"]){
  const n=make(id);
  const prefix=id==="SZMerge"?"true_":"in_";
  for(let i=1;i<=128;i++){
    const index=n.inputs.findIndex(s=>s.name===prefix+i);
    assert.ok(index>=0);
    wire(src,1,n,index);
    await Promise.resolve();
  }
  assert.equal(n.inputs.some(s=>s.name===prefix+"129"),false);
  assert.equal(n.outputs.length,id==="SZSwitch"?257:128);
  assert.equal(n.outputs.at(-1).type,"IMAGE");
  if(id==="SZSwitch")assert.equal(n.outputs[255].type,"IMAGE");
}
console.log("Routing channel types, fan-out, ordering, reload and explicit control passed");

