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
  children=[];style={};value="";isConnected=true;marks=new Set();
  classList={add:k=>this.marks.add(k),toggle:(k,on)=>on?this.marks.add(k):this.marks.delete(k),
    remove:(...keys)=>keys.forEach(k=>this.marks.delete(k))};
  getBoundingClientRect(){return {top:0,height:40};}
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
const requests=[];
globalThis.fetch=async (path,opts)=>{
  requests.push(path);
  if (opts.method==="GET") return Response.json({presets:[]});
  saved=JSON.parse(opts.body);
  return Response.json({id:1,revision:(saved.revision||0)+1});
};
const {mountParameters}=await import("../js/tools/value_presets.js");
const {library}=await import("../js/tools/vp/build_library.js");
library(new El(),()=>[],()=>{},()=>{});
await flush();
assert.deepEqual(requests,["/sz_toolkit/tools/values/builds"]);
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
    graph:{removeLink(id){links.delete(id);node.onConnectionsChange();},getNodeById:id=>id===12?second:target,getLink:id=>links.get(id)},setDirtyCanvas(){},setSize(s){this.size=s;},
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
const loadButton=node.root.children[0].children[0];
assert.match(loadButton.innerHTML,/<svg/);
assert.equal(loadButton.children.at(-1).textContent,"Load preset");
assert.equal(node.outputs.length,7);
assert.equal(node.outputs[0].label,"Sampler #9 · steps");
assert.equal(node.outputs[1].label,"Detail pass #12 · steps");
assert.equal(fields()[1].name,"steps");
assert(!rows()[2].children.some(c=>c.className.includes("szvp-field-type")));
assert.equal(fields()[2].type,"COMBO");
assert.equal(node.size[0],440);
assert.equal(rows()[0].children[2].textContent,"#9");
assert.equal(rows()[1].children[2].textContent,"#12");
const [minus,num,plus]=rows()[5].children.at(-2).children;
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
const control=rows()[1].children.at(-2).children[1];
control.valueAsNumber=30;control.oninput();
await save("Quality");
assert.match(loadButton.innerHTML,/<svg/);
assert.equal(loadButton.children.at(-1).textContent,"Sampler");
assert.equal(saved.states.length,2);
const selector=node.root.children[1].children[1];
const lockOf=row=>row.children.find(c=>c.className==="szvp-lock");
lockOf(rows()[1]).onclick();
selector.value="0";selector.onchange();
assert.equal(fields()[1].value,30);
assert.equal(lockOf(rows()[1])["aria-pressed"],"true");
lockOf(rows()[1]).onclick();
selector.onchange();
assert.equal(fields()[1].value,20);
assertWires();
links.delete(1);node.onConnectionsChange();await flush();
assert.equal(fields().length,5);
assertWires();
await save("Default");
assert.equal(saved.states[0].fields.length,6);
assertWires();
await connect(1);
assertWires();
lockOf(rows()[links.get(0).origin_slot]).onclick();
const snapshot={widgets_values:[]};node.onSerialize(snapshot);
const props=structuredClone(node.properties);
const restored=create();
restored.node.properties=props;
restored.node.widgets[0].value=snapshot.widgets_values[0];
for(let i=1;i<node.outputs.length;i++) restored.node.addOutput("restored","*");
for(const [id,link] of links) restored.links.set(id,{...link});
({node,links}=restored);
node.onConfigure(snapshot);await flush();
assert.equal(lockOf(rows()[links.get(0).origin_slot])["aria-pressed"],"true");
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
assert.equal(shared.label,"Sampler #9 ⚠ ×2 · steps");
assert.equal(rows()[links.get(6).origin_slot].children[2].textContent,"⚠ ×2");
assert.equal(shared.tooltip,"Sampler #9 · steps\nDetail pass #12 · more");
assert.equal(fields().length,6);
assert.equal(fields()[links.get(6).origin_slot].value,20);
const sharedRow=rows()[links.get(6).origin_slot];
assert.match(sharedRow.className,/szvp-shared/);
sharedRow.children[2].onclick();
assert.equal(popup.children.length,3);
popup.children[1].children[1].onclick();
await flush();
assert(!links.has(0) && links.has(6));
assert.equal(node.outputs[links.get(6).origin_slot].label,"Detail pass #12 · steps");
assert.equal(rows()[links.get(6).origin_slot].children[2].textContent,"#12");
assert.equal(fields().length,6);
rows()[links.get(6).origin_slot].children.at(-1).onclick();await flush();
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
assert.equal(fields()[links.get(11).origin_slot].value,11);
// Two wires into different inputs on the same node are also shared.
({node,links}=create());
await connect(0);
await connect(7,0);
assert.equal(rows()[0].children[2].textContent,"⚠ ×2");
rows()[0].children.at(-1).onclick();
popup.children[2].children[1].onclick();
await flush();
assert(links.has(0) && !links.has(7));
await connect(1);
await connect(3);
const view=node.root.children[0].children[2];
view.onclick();
assert.deepEqual(fields().map(f=>f.value),[20,false,7]);
const headers=()=>rows().map(r=>r.children[0]);
function dragEvent(el,type,clientY=2) {
  const event=Object.assign(new Event(type,{cancelable:true}),{clientY,dataTransfer:{setData(){},setDragImage(){}}});
  el.dispatchEvent(event);
  return event.defaultPrevented;
}
function dragGroup(from,to) {
  const origin=rows()[from], dest=rows()[to];
  dragEvent(headers()[from].children[0],"dragstart");
  assert(origin.marks.has("dragging"));
  const child=dest.children.at(-1);
  assert(!dragEvent(child,"dragover"));
  assert.equal(child.marks.size,0);
  assert(dragEvent(dest,"dragover"));
  assert(dest.marks.has(from<to?"drop-below":"drop-above"));
  assert(!dragEvent(child,"drop"));
  assert(dragEvent(dest,"drop"));
  assert(!origin.marks.has("dragging"));
  assertWires();
}
dragGroup(0,1);
assert.deepEqual(fields().map(f=>f.value),[7,20,false]);
dragGroup(1,0);
assert.deepEqual(fields().map(f=>f.value),[20,false,7]);
assert.equal(headers().length,2);
const order=headers()[1].children[1];
order.value="1";order.dispatchEvent(new Event("blur"));
assert.deepEqual(fields().map(f=>f.value),[7,20,false]);
assertWires();
view.onclick();assert.deepEqual(fields().map(f=>f.value),[20,7,false]);
view.onclick();assert.deepEqual(fields().map(f=>f.value),[7,20,false]);
assertWires();
view.onclick();
for(const [name,value] of [["height",768],["seed",21],["width",1024],["noise_seed",0]]){
  const i=target.inputs.length;
  target.inputs.push({name,type:"INT",widget:{name}});
  target.widgets.push({name,value,options:{min:0,max:2048}});
  values[i]=value;
  types.push("INT");await connect(i);
}
const box=name=>rows().find(r=>r.className==="szvp-block" && r.children[0].children.find(c=>c.className==="szvp-field-name")?.value===name);
assert.equal(box("width").children[2].children[0].textContent,"4:3");
box("width").children[2].children[1].onclick();
assert.equal(box("width").children[2].children[0].textContent,"3:4");
const pair=box("width");
const hasControl=(row,cls)=>row.children.some(c=>c.className===cls);
assert(hasControl(pair.children[0],"szvp-field-pos"));
assert(hasControl(pair.children[1],"szvp-grip-space"));
dragEvent(pair.children[0].children[0],"dragstart");
dragEvent(rows()[0],"dragover");dragEvent(rows()[0],"drop");
assert.deepEqual(fields().slice(0,2).map(f=>f.value),[768,1024]);
const setMode=(name,mode)=>{
  const select=box(name).children[1].children[1];
  select.value=mode;select.onchange();
};
setMode("seed","increment");
setMode("noise_seed","decrement");
await save("Seeds");
node.widgets[0].afterQueued();
const value=name=>fields().find(f=>f.name===name).value;
assert.equal(value("seed"),22);
assert.equal(value("noise_seed"),2048);
setMode("seed","fixed");
lockOf(box("seed").children[0]).onclick();
lockOf(box("width").children[0]).onclick();
box("width").children[2].children[1].onclick();
node.root.children[1].children[3].onclick();
assert.equal(value("seed"),22);
assert.equal(fields().find(f=>f.name==="seed").mode,"fixed");
assert.equal(value("width"),1024);
assert.equal(value("height"),1024);
lockOf(box("seed").children[0]).onclick();
lockOf(box("width").children[0]).onclick();
node.root.children[1].children[3].onclick();
assert.equal(value("seed"),21);
node.widgets[0].afterQueued();
assert.equal(value("seed"),22);
box("width").children[1].children.at(-1).onclick();
await flush();
assert(!box("width"));
assert.equal(value("width"),768);
({node,links}=create());
for (const name of ["width","height"]) await connect(target.inputs.findIndex(t=>t.name===name));
node.root.children[0].children[2].onclick();
const groupedPair=()=>rows()[0].children.find(r=>r.className==="szvp-block");
for (const cls of ["szvp-field-pos","szvp-drag-handle","szvp-grip-space","szvp-target-id"]) {
  assert(!groupedPair().children.some(row=>hasControl(row,cls)));
}
await connect(0);
for (const cls of ["szvp-field-pos","szvp-drag-handle"]) {
  assert(hasControl(groupedPair().children[0],cls));
  assert(!hasControl(groupedPair().children[1],cls));
}
assert(hasControl(groupedPair().children[1],"szvp-grip-space"));
assertWires();
const position=groupedPair().children[0].children[1];
position.value="2";
position.dispatchEvent(new Event("blur"));
assert.deepEqual(fields().map(f=>f.name),["steps","width","height"]);
assertWires();
// Fan out width to another node without splitting the original size pair.
const widthIndex=target.inputs.findIndex(t=>t.name==="width");
const widthSlot=links.get(widthIndex).origin_slot;
second.inputs.push({name:"width",type:"INT"});
second.widgets.push({name:"width",value:1024});
links.set(999,{id:999,target_id:12,target_slot:second.inputs.length-1,origin_slot:widthSlot});
node.onConnectionsChange();
await flush();
assert.equal(rows().length,1);
assert.equal(groupedPair().children[2].children[0].textContent,"4:3");
const warning=groupedPair().children[0].children.find(c=>c.className==="szvp-target-id");
assert.equal(warning.textContent,"⚠ ×2");
assert.match(warning.title,/Detail pass #12/);
assert.equal(fields().length,3);
assert.equal(links.get(999).origin_slot,links.get(widthIndex).origin_slot);
warning.onclick();
popup.children[2].children[1].onclick();
await flush();
assert(!links.has(999));
assert(groupedPair());
assertWires();
console.log("Parameters, locks, shared wires, group DnD, size pairs, queued seed modes and capacity passed");

// Custom group order is visual and must never move LiteGraph output slots.
{
  const {distribute,matching,moveBlock}=await import("../js/tools/vp/group_editor.js");
  const live=node.szpFields();
  const wires=fields();
  node.root.children[0].children.find(b=>b.textContent==="Groups").onclick();
  const layout=node.properties.szParameterLayout;
  assert(layout.customActive);
  const editor=()=>rows()[0];
  assert.equal(editor().className,"szvp-custom szvp-parameters");
  editor().children[0].children[0].onclick();
  assert.equal(layout.custom.length,2);
  const pair=distribute(live,layout.custom)[0].blocks.find(b=>b.members.length===2);
  moveBlock(layout.custom,pair,layout.custom[1]);
  const restored=JSON.parse(JSON.stringify(node.properties));
  node.properties=restored;
  node.onConfigure({});
  await flush();
  const groups=distribute(node.szpFields(),node.properties.szParameterLayout.custom);
  assert.deepEqual(groups.map(g=>g.blocks.flatMap(b=>b.members.map(f=>f.name))),[["steps"],["width","height"]]);
  assert.deepEqual(fields(),wires);
  assertWires();
  const dims=groups[1].blocks[0].members;
  const state={fields:wires.map(f=>({...f,value:512}))};
  const edits=matching(dims,state,f=>f.name==="width");
  assert.deepEqual(edits.map(e=>e.field.name),["height"]);
  const seed={name:"seed",mode:"randomize",type:"INT",id:"s",min:0,max:100,value:4};
  assert.equal(matching([seed],{fields:[{id:"s",type:"INT",value:0}]},()=>false)[0].mode,"randomize");
  assert.equal(matching([seed],{fields:[{...seed,value:101}]},()=>false).length,0);
  const card=editor().children[2];
  card.children[1].children[1].onclick();
  popup.children[1].value="Group size";
  popup.children.at(-1).onclick();
  await flush();
  assert.equal(requests.at(-1),"/sz_toolkit/tools/values/groups");
  assert.deepEqual(saved.states[0].fields.map(f=>f.name),["width","height"]);
  assert.deepEqual(fields(),wires);
  assertWires();
  console.log("Custom groups, size moves, workflow restore, group save and state isolation passed");
}
