import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {setImmediate as flush} from "node:timers/promises";
import {describe,accepts,common,applyState,stateFor} from "../js/tools/vp/bindings.js";

registerHooks({resolve(id,ctx,next) {
  if(id.endsWith("/scripts/app.js")) return {shortCircuit:true,url:"data:text/javascript,export const app={registerExtension(){}}"};
  if(id.endsWith("/dialog.js")) return {shortCircuit:true,url:"data:text/javascript,export const openDialog=globalThis.dialog"};
  return next(id,ctx);
}});
class El extends EventTarget {
  children=[];style={};value="";classList={toggle(){},remove(){}};
  append(...items){this.children.push(...items);}
  appendChild(item){this.append(item);}
  replaceChildren(...items){this.children=items;}
  setAttribute(key,v){this[key]=v;}
  add(item){this.append(item);}
  querySelector(){return new El();}
  focus(){}
  select(){this.selected=true;}
  setPointerCapture(id){this.pointer=id;}
  releasePointerCapture(id){assert.equal(this.pointer,id);this.pointer=null;}
}
let popup;
globalThis.document={createElement:()=>new El(),getElementById:()=>true};
globalThis.Option=class {constructor(title,value){this.title=title;this.value=value;}};
globalThis.dialog=opts=>{popup=new El();opts.render(popup,{close(){}});};
let saved;
globalThis.fetch=async (path,opts)=>{
  saved=JSON.parse(opts.body);
  return Response.json({id:1,revision:(saved.revision||0)+1});
};
const {mountParameters}=await import("../js/tools/value_presets.js");
const names=["steps","other_steps","sampler_name","enabled","text","cfg"];
const values=[20,7,"euler",false,"a, b",0];
const types=["INT","INT","COMBO","BOOLEAN","STRING","FLOAT"];
const target={id:9,type:"Sampler",
 inputs:names.map((name,i)=>({name,type:types[i],widget:{name}})),
 widgets:names.map((name,i)=>({name,value:values[i],options:{values:i===2?["euler","dpm"]:undefined}})),
};
const second={id:12,type:"Sampler",title:"Detail pass",inputs:[{name:"steps",type:"INT"}],
  widgets:[{name:"steps",value:7}]};
target.widgets[5].options={step:0.1,min:0,max:1};
const combo=describe(target,2);
assert(accepts(combo,"euler"));
assert(!accepts(combo,"removed"));
assert(!common(combo,{...combo,choices:["x"]}));
assert(!describe({inputs:[{type:"MODEL"}]},0));
globalThis.comfyAPI={widgetInputs:{getWidgetConfig:()=>[["one","two"],{}]}};
assert.deepEqual(describe({inputs:[{name:"mode",type:"COMBO"}]},0).choices,["one","two"]);
delete globalThis.comfyAPI;

function create(){
  const links=new Map();
  const node={id:1,outputs:[],widgets:[],size:[320,100],
    graph:{getNodeById:id=>id===12?second:target,getLink:id=>links.get(id)},setDirtyCanvas(){},setSize(s){this.size=s;},
    addWidget(type,name,value){const w={type,name,value};this.widgets.push(w);return w;},
    addDOMWidget(name,type,root){this.root=root;return {};},
    addOutput(name,type){
      const slot={name,type,get links(){return [...links.values()].filter(l=>l.origin_slot===node.outputs.indexOf(slot)).map(l=>l.id);}};
      this.outputs.push(slot);
    },
    removeOutput(i){
      assert(!this.outputs[i].links.length);
      this.outputs.splice(i,1);
      for(const l of links.values()) if(l.origin_slot>i) l.origin_slot--;
    },
  };
  mountParameters(node);
  return {node,links};
}
let {node,links}=create();
async function connect(i,slot=node.outputs.length-1){
  const dest=i===1||i===6?second:target;
  const input=i===6?1:dest===second?0:i;
  assert(node.onConnectOutput(slot,types[i],dest.inputs[input],dest,input));
  links.set(i,{id:i,target_id:dest.id,target_slot:input,origin_slot:slot});
  node.onConnectionsChange();
  await flush();
}
const fields=()=>JSON.parse(node.widgets[0].value).fields;
const rows=()=>node.root.children[2].children;
const assertWires=()=>{
  for (const [i,link] of links) assert.equal(fields()[link.origin_slot].value,values[i]);
};
for (const i of names.keys()) await connect(i);
assert.equal(node.outputs.length,7);
assert.equal(node.outputs[0].label,"Sampler #9 · steps");
assert.equal(node.outputs[1].label,"Detail pass #12 · steps");
assert.equal(fields()[1].name,"steps");
assert.equal(node.size[0],440);
assert.equal(rows()[0].children[2].textContent,"#9");
assert.equal(rows()[1].children[2].textContent,"#12");
const [minus,num,plus]=rows()[5].children.at(-1).children;
const pointer=clientX=>({clientX,button:0,pointerId:1,preventDefault(){},stopPropagation(){}});
num.onpointerdown(pointer(100));
num.onpointermove(pointer(102));
num.onpointerup(pointer(102));
assert(num.selected);
assert.equal(fields()[5].value,0);
num.onpointerdown(pointer(100));
num.onpointermove(pointer(118));
assert.equal(fields()[5].value,0.3);
num.onpointermove(pointer(220));
assert.equal(fields()[5].value,1);
num.onpointermove(pointer(20));
num.onpointerup(pointer(20));
assert.equal(fields()[5].value,0);
plus.onclick(); assert.equal(fields()[5].value,0.1);
minus.onclick(); assert.equal(fields()[5].value,0);
assertWires();
const pos=rows()[1].children[1];
pos.value="1";pos.dispatchEvent(new Event("blur"));
assert.equal(links.get(1).origin_slot,0);
assert.equal(node.outputs[0].label,"Detail pass #12 · steps");
assertWires();
const save=async(name)=>{
  node.root.children[0].children[1].onclick();
  popup.children[1].value="Sampler";
  popup.children[3].value=name;
  await popup.children.at(-1).onclick();
};
await save("Default");
assert.equal(rows()[1].children[2].textContent,"#9");
const control=rows()[1].children.at(-1).children[1];
control.valueAsNumber=30;control.oninput();
await save("Quality");
assert.equal(saved.states.length,2);
const selector=node.root.children[1].children[1];
selector.value="0";selector.onchange();
assertWires();
links.delete(1);node.onConnectionsChange();await flush();
assert.equal(fields().length,5);
assertWires();
await save("Default");
assert.equal(saved.states[0].fields.length,6);
assertWires();
await connect(1);
assertWires();
const snapshot={widgets_values:[]};node.onSerialize(snapshot);
const props=structuredClone(node.properties);
const restored=create();
restored.node.properties=props;
restored.node.widgets[0].value=snapshot.widgets_values[0];
for(let i=1;i<node.outputs.length;i++) restored.node.addOutput("restored","*");
for(const [id,link] of links) restored.links.set(id,{...link});
({node,links}=restored);
node.onConfigure(snapshot);await flush();
assertWires();
assert.equal(node.properties.szParameterPreset.build.states.length,2);
assert.equal(rows().length,6);
assert.equal(node.outputs[links.get(1).origin_slot].label,"Detail pass #12 · steps");
const live=fields();
const state=stateFor("test",live);
assert.deepEqual(applyState([...live].reverse(),state).map(f=>f.id),live.map(f=>f.id));
// Fan-out to a second compatible input keeps the controller until the last wire disappears.
target.inputs.push({name:"more",type:"INT",widget:{name:"more"}});
target.widgets.push({name:"more",value:1});
types.push("INT");
second.inputs.push({name:"more",type:"INT"});
second.widgets.push({name:"more",value:1});
await connect(6,links.get(0).origin_slot);
const shared=node.outputs[links.get(6).origin_slot];
assert.equal(shared.label,"Sampler #9 +1 · steps");
assert.equal(rows()[links.get(6).origin_slot].children[2].textContent,"#9 +1");
assert.equal(shared.tooltip,"Sampler #9 · steps\nDetail pass #12 · more");
assert.equal(fields().length,6);
assert.equal(fields()[links.get(6).origin_slot].value,20);
links.delete(0);node.onConnectionsChange();await flush();
assert.equal(node.outputs[links.get(6).origin_slot].label,"Detail pass #12 · steps");
assert.equal(rows()[links.get(6).origin_slot].children[2].textContent,"#12");
assert.equal(fields().length,6);
links.delete(6);node.onConnectionsChange();await flush();
assert.equal(fields().length,5);
assertWires();
for(let i=7;i<=129;i++){
  const name="parameter"+i;
  target.inputs.push({name,type:"INT",widget:{name}});
  target.widgets.push({name,value:i});
  types.push("INT");
  await connect(i);
}
assert.equal(fields().length,128);
assert.equal(node.outputs.length,128);
assert.notEqual(node.outputs.at(-1).type,"*");
links.delete(11);node.onConnectionsChange();await flush();
assert.equal(node.outputs.at(-1).type,"*");
assert.equal(fields().length,127);
assert.equal(node.outputs.length,128);
await connect(11);
assert.equal(fields().length,128);
assert.equal(node.outputs.length,128);
assert.equal(fields()[127].value,11);
console.log("Parameter binding, COMBO, zero, false, states, wire order, removal, restore, fan-out and capacity passed");
