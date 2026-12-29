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
let lastPopup;
globalThis.dialog=opts=>{lastPopup=opts;popup=new El();opts.render(popup,{close(){}});};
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
assert.equal(describe(target,5).step,0.1);
assert.equal(describe(second,0).step,1);
target.widgets[5].options={step:0.05};
assert.equal(describe(target,5).step,0.05);
target.widgets[5].options={step:0.5,min:0,max:1};
assert.equal(describe(target,5).step,0.1);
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
const editor=()=>node.root.children[2].children[0];
const cards=()=>editor().children.slice(1);
const blocks=()=>cards().flatMap(c=>c.children.filter(x=>x.className==="szvp-custom-block"));
const rows=()=>node.outputs.slice(0,fields().length).map(o=>blocks().flatMap(b=>b.children).find(r=>r.children[2]?.title===o.tooltip));

const assertWires=()=>{
  for (const [i,link] of links) assert.equal(fields()[link.origin_slot].value,values[i]);
};
for (const i of names.keys()) await connect(i);
{
  const incoming=[{id:'[77,"Sampler","cfg"]',type:"FLOAT",value:0.65}];
  const plan=node.szMetadataPlan(incoming);
  assert.ok(plan.valid());
  plan.commit();
  assert.equal(fields().find(f=>f.name==="cfg").value,0.65);
  node.szMetadataPlan([{...incoming[0],value:0}]).commit();
  assert.equal(node.szMetadataPlan([{...incoming[0],value:2}]),null);
  assert.equal(node.szMetadataPlan([{id:'[77,"Sampler","steps"]',type:"INT",value:5}]),null);
}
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
assert.equal(Number(num.step),0.1);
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
const rename=rows()[0].children[1];
rename.value="Steps renamed";rename.onchange();
assert.equal(fields()[0].name,"Steps renamed");
rename.value="steps";rename.onchange();
assertWires();
const save=async(name)=>{
  node.root.children[0].children[1].onclick();
  popup.children[1].value="Sampler";
  popup.children[3].value=name;
  await popup.children.at(-1).onclick();
};
await save("Default");
assert.equal(rows()[0].children[2].textContent,"#9");
const control=rows()[0].children.at(-2).children[1];
control.valueAsNumber=30;control.oninput();
await save("Quality");
assert.match(loadButton.innerHTML,/<svg/);
assert.equal(loadButton.children.at(-1).textContent,"Sampler");
assert.equal(saved.states.length,2);
const selector=node.root.children[1].children[1];
const lockOf=row=>row.children.find(c=>c.className==="szvp-lock");
lockOf(rows()[0]).onclick();
selector.value="0";selector.onchange();
assert.equal(fields()[0].value,30);
assert.equal(lockOf(rows()[0])["aria-pressed"],"true");
lockOf(rows()[0]).onclick();
selector.onchange();
assert.equal(fields()[0].value,20);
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
assert(sharedRow.marks.has("szvp-shared"));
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
assert.equal(cards().length,2);
assert(!node.root.children[0].children.some(b=>["Flat","Grouped","Groups"].includes(b.textContent)));
assert(!editor().children[0].children.some(b=>b.textContent==="Exit groups"));
assertWires();
for(const [name,value] of [["height",768],["seed",21],["width",1024],["noise_seed",0]]){
  const i=target.inputs.length;
  target.inputs.push({name,type:"INT",widget:{name}});
  target.widgets.push({name,value,options:{min:0,max:2048}});
  values[i]=value;
  types.push("INT");await connect(i);
}
const box=name=>blocks().find(b=>b.children[0].children[1]?.value===name&&(name!=="width"||b.children.length===3));
assert.equal(box("width").children[2].children[0].textContent,"4:3");
box("width").children[2].children[1].onclick();
assert.equal(box("width").children[2].children[0].textContent,"3:4");
const pair=box("width");
assert.equal(pair.children[0].children[0].draggable,true);
assert(!pair.children[1].children[0].draggable);
const beforeMove=fields();
const drag={dataTransfer:{setData(){}},stopPropagation(){},preventDefault(){}};
pair.children[0].children[0].ondragstart(drag);
blocks()[0].ondrop(drag);
assert.equal(blocks()[0].children[0].children[1].value,"width");
assert.deepEqual(fields(),beforeMove);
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
const groupedPair=()=>box("width");
assert(groupedPair());
await connect(0);
assert.equal(cards().length,1);
assertWires();
// Fan out width to another node without splitting the original size pair.
const widthIndex=target.inputs.findIndex(t=>t.name==="width");
const widthSlot=links.get(widthIndex).origin_slot;
second.inputs.push({name:"width",type:"INT"});
second.widgets.push({name:"width",value:1024});
links.set(999,{id:999,target_id:12,target_slot:second.inputs.length-1,origin_slot:widthSlot});
node.onConnectionsChange();
await flush();
assert.equal(cards().length,1);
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
  const layout=node.properties.szParameterLayout;
  assert(!("grouped" in layout));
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
  const inside=selector=>selector===".szp-window"||selector===".sz-dialog-root";
  const [loadButton,saveButton]=card.children[1].children;
  loadButton.closest=saveButton.closest=inside;
  loadButton.onclick();
  await flush();
  assert.ok(lastPopup.nested&&lastPopup.blocking&&lastPopup.dismissOutside);
  card.children[1].children[1].onclick();
  assert.ok(lastPopup.nested&&lastPopup.blocking);
  popup.children[1].value="Group size";
  popup.children.at(-1).onclick();
  await flush();
  assert.equal(requests.at(-1),"/sz_toolkit/tools/values/groups");
  assert.deepEqual(saved.states[0].fields.map(f=>f.name),["width","height"]);
  assert.deepEqual(fields(),wires);
  assertWires();
  console.log("Custom groups, size moves, workflow restore, group save and state isolation passed");
  globalThis.confirm=()=>true;
  editor().children[2].children[0].children.at(-1).onclick();
  const create=editor().children.at(-1).children[0].children.at(-1);
  assert.equal(create.textContent,"+ Create group");
  create.onclick();
  assert.deepEqual(node.properties.szParameterLayout.custom.at(-1).ids,dims.map(f=>f.id));
  assert.deepEqual(fields(),wires);
  assertWires();
}

{
  const {bindParameterLinks}=await import("../js/tools/vp/state_links.js");
  const {registerLinks}=await import("../js/core/dependencies.js");
  const {notifyConnections}=await import("../js/core/connections.js");
  const {reconcile}=await import("../js/core/lora_links.js");
  const graph={nodes:[]};
  const widget={name:"loras_data",value:"[]"};
  const loader={graph,id:2,type:"SZLoRALoader",widgets:[widget]};
  const manager={graph,id:3,type:"SZValuePresets",properties:{},getInputNode:()=>loader,
    inputs:[{name:"lora_stack",type:"SZ_LORA_STACK",link:7}]};
  graph.nodes.push(loader,manager);
  registerLinks(loader,{models:()=>[{filename:"Turbo"}],apply(req){
    const next=JSON.stringify(reconcile(JSON.parse(widget.value),req));
    if(widget.value!==next){widget.value=next;notifyConnections(loader);}
  }});
  const field={id:"steps",type:"INT",name:"steps",value:20,min:1,max:50,targets:[{id:1,label:"Sampler"}]};
  const build={name:"Speed",states:[20,10].map((value,i)=>({name:String(value),fields:[{...field,value}],
    linkedLoras:i?[{lora:"Turbo"}]:[]}))};
  const data={build,index:0,fields:[field],layout:{locked:[],loraMode:"both"},select(i){this.index=i;}};
  const refresh=bindParameterLinks(manager,()=>data,()=>{},()=>{});
  await flush();
  widget.value=JSON.stringify([{lora:"Turbo"}]);
  notifyConnections(loader);await flush();
  assert.equal(field.value,10);
  assert.equal(data.index,1);
  widget.value="[]";notifyConnections(loader);await flush();
  assert.equal(field.value,20);
  data.index=1;refresh();await flush();
  assert.equal(JSON.parse(widget.value)[0].lora,"Turbo");
  data.index=0;refresh();await flush();
  assert.deepEqual(JSON.parse(widget.value),[]);
}

{
  const {resolveState}=await import("../js/tools/vp/bindings.js");
  const {matching}=await import("../js/tools/vp/group_editor.js");
  const pair=(id,kind)=>["steps","cfg"].map((name,i)=>({
    id:JSON.stringify([id,kind,name]),name,type:i?"FLOAT":"INT",value:i?5:25,
    min:i?0:1,max:50,targets:[{detail:kind+" #"+id+" · "+name}]
  }));
  const sampler=pair(4,"KSampler"),detail=pair(9,"DetailerForEach"),other=pair(17,"FaceDetailer");
  sampler[1].name="Guidance";
  sampler[0].value=10;sampler[1].value=1;
  const turbo={...stateFor("Fast",sampler),linkedLoras:[{lora:"Turbo"}]};
  assert.equal(resolveState([...detail,...sampler],turbo).pairs.get(turbo.fields[1]),sampler[1]);
  assert.equal(resolveState([...detail,...sampler],turbo,f=>sampler.includes(f)).pairs.size,0);
  assert.equal(resolveState([...detail,...other],turbo).ambiguous.size,2);
  assert.equal(matching(detail,turbo,f=>f.name==="cfg").length,1);
  assert.equal(resolveState([{...detail[1],max:0.5}],turbo).pairs.size,0);
  assert.equal(resolveState([{...detail[1],type:"INT"}],turbo).pairs.size,0);
  applyState(detail,turbo);
  assert.deepEqual(detail.map(f=>f.value),[10,1]);
  const overwrite=stateFor("Fast",detail,turbo);
  assert.deepEqual(overwrite.fields,turbo.fields);
  assert.equal(resolveState(sampler,stateFor("Detail",detail)).pairs.size,2);
  const oldFetch=globalThis.fetch;
  globalThis.fetch=async()=>Response.json({presets:[{name:"Turbo",states:[turbo]}]});
  let chosen;
  library(new El(),()=>[...detail,...other],b=>{chosen=b;},()=>{},true,true);
  await flush();
  const list=popup.children[2];
  const choose=list.children[1].children[0];
  assert.match(choose.textContent,/Choose targets/);
  choose.onclick();
  for(const [i,f] of other.entries())list.children[i].children[1].value=f.id;
  list.children.at(-1).onclick();
  assert.deepEqual(chosen.states[0].linkedLoras,turbo.linkedLoras);
  assert.deepEqual(matching([...detail,...other],chosen.states[0],()=>false).map(e=>e.field),other);
  globalThis.fetch=oldFetch;
}

{
  const {mountRouting}=await import("../js/tools/routing.js");
  const {node:manager,links:wires}=create();
  const graph=manager.graph;
  const sw={id:81,type:"SZSwitch",graph,inputs:[{name:"enabled",type:"BOOLEAN"}],
    widgets:[{name:"enabled",value:true}],outputs:[{name:"enabled",type:"BOOLEAN",links:[]}],
    size:[240,100],computeSize:()=>[240,100],setSize(){},setDirtyCanvas(){},
    addInput(name,type){this.inputs.push({name,type});},
    addOutput(name,type){this.outputs.push({name,type,links:[]});},
    removeOutput(i){this.outputs.splice(i,1);},removeInput(i){this.inputs.splice(i,1);}};
  const detail={id:18,type:"DetailerForEach",inputs:[{name:"cfg",type:"FLOAT"}],
    widgets:[{name:"cfg",value:0.7,options:{min:0,max:0.9}}]};
  graph.getNodeById=id=>[manager,target,sw,detail].find(n=>n.id===id);
  const doc=globalThis.document;
  delete globalThis.document;
  try { mountRouting(sw,sw.type); } finally { globalThis.document=doc; }
  wires.set(1,{id:1,origin_id:1,origin_slot:0,target_id:9,target_slot:5});
  manager.onConnectionsChange();
  await flush();
  const cfg=manager.szpFields()[0];
  assert.equal(manager.onConnectOutput(0,"BOOLEAN",sw.inputs[0],sw,0),false);
  assert.equal(manager.onConnectOutput(0,"*",sw.inputs[1],sw,1),true);
  wires.set(2,{id:2,origin_id:1,origin_slot:0,target_id:81,target_slot:1});
  sw.inputs[1].link=2;
  manager.onConnectionsChange();sw.onConnectionsChange();
  await flush();
  assert.equal(sw.outputs[1].type,"FLOAT");
  assert.equal(sw.outputs[2].type,"FLOAT");
  wires.set(3,{id:3,origin_id:81,origin_slot:1,target_id:18,target_slot:0});
  sw.outputs[1].links.push(3);
  sw.onConnectionsChange();
  await flush();
  assert.equal(manager.szpFields()[0].max,0.9);
  assert.equal(manager.szpFields()[0].id,cfg.id);
  wires.delete(1);
  wires.set(4,{id:4,origin_id:81,origin_slot:2,target_id:9,target_slot:5});
  sw.outputs[2].links.push(4);
  sw.onConnectionsChange();manager.onConnectionsChange();
  await flush();
  manager.onConfigure({});
  await flush();
  assert.equal(manager.szpFields()[0].id,cfg.id);
  assert.equal(manager.szpFields()[0].value,0);
  assert.equal(manager.szpFields()[0].targets.length,2);
  assert.equal(JSON.parse(manager.widgets[0].value).fields[0].invalid,undefined);
}
console.log("Turbo presets across node types and CFG through Switch passed");

// Tab restore may configure a recycled widget before Comfy hydrates its value.
{
  const {node:manager,links:wires}=create();
  const wanted={steps:32,cfg:0.8,width:1344,height:896};
  const saved=Object.keys(wanted).map((name,i)=>{
    const slot=target.inputs.findIndex(t=>t.name===name);
    if(i)manager.addOutput(name,"*");
    wires.set(i+1,{id:i+1,target_id:target.id,target_slot:slot,origin_slot:i});
    const {id,type}=describe(target,slot);
    return {name,id,type,value:wanted[name]};
  });
  const turbo=saved.map(f=>({...f,value:f.name==="cfg"?0.2:10}));
  const pack=fields=>JSON.stringify({version:2,fields});
  const build={name:"Sampler",states:[{name:"Default",fields:saved.slice(0,2)},
    {name:"Turbo",fields:turbo.slice(0,2)}]};
  const layout={custom:[{name:"Sampler",ids:saved.slice(0,2).map(f=>f.id),build,index:0}]};
  manager.properties.szParameterLayout=layout;
  const snapshot={properties:structuredClone(manager.properties),widgets_values:[pack(saved)]};
  manager.widgets[0].value=pack(turbo);
  manager.onConfigure(snapshot);
  await flush();
  const values=()=>Object.fromEntries(manager.szpFields().map(f=>[f.name,f.value]));
  assert.deepEqual(values(),wanted);
  manager.widgets[0].value=pack(turbo);
  const next={};
  manager.onSerialize(next);
  assert.deepEqual(JSON.parse(next.widgets_values[0]).fields,saved);
  manager.properties.szParameterLayout.custom[0].index=1;
  assert.equal(next.properties.szParameterLayout.custom[0].index,0);
  manager.onConfigure(next);
  await flush();
  assert.deepEqual(values(),wanted);
  assert.equal(manager.properties.szParameterLayout.custom[0].index,0);
  const changes=[];
  const events=[];
  manager.graph.beforeChange=()=>events.push("before");
  manager.graph.afterChange=()=>events.push("after");
  manager.graph.change=()=>{
    const info={widgets_values:[]};
    manager.onSerialize(info);
    changes.push(info);
  };
  const selector=()=>manager.root.children[2].children[0].children[1].children[2].children[1];
  for(const index of [1,0]){
    const control=selector();
    assert.equal(control["aria-label"],"Sampler state");
    control.value=String(index);
    control.onchange();
    const info=changes.at(-1);
    assert.equal(info.properties.szParameterLayout.custom[0].index,index);
    assert.equal(manager.widgets[0].serializeValue(),info.widgets_values[0]);
    assert.equal(info.widgets_values_named.fields_json,info.widgets_values[0]);
    assert.equal(info.properties.szParameterValues,info.widgets_values[0]);
    manager.widgets[0].value=pack([]);
    // Both widget stores can still reflect the previous tab.
    manager.onConfigure({...info,widgets_values:[pack(turbo)],widgets_values_named:{fields_json:pack(turbo)}});
    await flush();
    assert.deepEqual(values(),index?{...wanted,steps:10,cfg:0.2}:wanted);
  }
  assert.equal(changes.length,2);
  assert.deepEqual(events,["before","after","before","after"]);
  assert.equal(changes[0].properties.szParameterLayout.custom[0].index,1);
  // During graph reconstruction a downstream widget can be temporarily absent.
  const slot=target.inputs.findIndex(t=>t.name==="width");
  const original=target.inputs[slot];
  target.inputs[slot]=undefined;
  manager.onConfigure(changes[1]);
  await flush();
  target.inputs[slot]=original;
  manager.szRefreshParameters();
  await flush();
  assert.deepEqual(values(),wanted);
  manager.onConfigure({properties:{},widgets_values_named:{fields_json:pack(saved)}});
  await flush();
  assert.deepEqual(values(),wanted);
}
console.log("Tab round trip with stale Turbo widget and independent resolution passed");
