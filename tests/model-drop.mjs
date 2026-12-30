import assert from "node:assert/strict";
import {destination,dropModel,draggableModel,installModelDrops} from "../js/models/drop.js";
import {addOrBumpEntry} from "../js/lora/ullc/lora_stack.js";

const changes=[],nodes=[];
const graph={nodes,beforeChange(){changes.push("begin");},afterChange(){changes.push("end");},
  add(n){nodes.push(n);n.graph=this;},remove(n){nodes.splice(nodes.indexOf(n),1);}};
const canvas={graph,selectItems([node]){this.selected=node;}};
const row=(model_type,filename="folder\\demo.safetensors")=>({model_type,filename});
const make=(type,name,values)=>({type,widgets:[
  {name,value:"old",options:{values},callback(value,_,owner){assert.equal(this.value,value);owner.updated=true;}},
  {name:"strength",value:0.65}
]});
for(const [kind,type,widget] of [
  ["checkpoints","SZCheckpointLoader","ckpt_name"],["diffusion_models","SZDiffusionModelLoader","unet_name"],
  ["text_encoders","SZCLIPLoader","clip_name"],["vae","SZVAELoader","vae_name"],
  ["hypernetworks","HypernetworkLoader","hypernetwork_name"],["ultralytics","UltralyticsDetectorProvider","model_name"]
]){
  const item=row(kind,kind==="ultralytics"?"segm\\nested\\face.pt":undefined);
  const filename=item.filename.replaceAll("\\","/");
  assert(dropModel(canvas,item,null,[11,22],id=>{assert.equal(id,type);return make(id,widget,[filename]);}));
  const n=nodes.at(-1);
  assert.deepEqual(n.pos,[11,22]);
  assert.equal(canvas.selected,n);
  assert(n.updated);
  assert.equal(n.widgets[0].value,filename);
  assert.equal(n.widgets[1].value,0.65);
  n.inputs=[{name:widget,link:0}];
  assert.equal(destination(n,item),null);
}
const detector=make("UltralyticsDetectorProvider","model_name",["bbox/body.pt"]);
assert(dropModel(canvas,row("ultralytics","ultralytics/bbox/body.pt"),detector));
assert.equal(destination(detector,row("ultralytics","body.pt")),null);
assert.throws(()=>dropModel(canvas,row("ultralytics","bbox/body.pt"),null,[0,0],()=>null),/unavailable/);
const lora=row("loras");
const custom=make("OtherLoader","filename",[lora.filename]);
assert(dropModel(canvas,lora,custom));
assert.equal(destination(custom,row("loras","other.safetensors")),null);
assert.equal(destination(make("SZPromptManager","lora_name",[lora.filename]),lora),null);
assert.equal(destination(make("SaveImage","filename",[lora.filename]),lora),null);
const stack=[{lora:lora.filename,enabled:false,strength:0.4}];
const create=type=>({type,szAddLora(lora){addOrBumpEntry(stack,{lora});}});
assert(dropModel(canvas,lora,null,[0,0],create));
assert.equal(stack.length,1);
assert.equal(stack[0].strength,0.4);
assert(stack[0].enabled);
const loader=nodes.at(-1);
assert(dropModel(canvas,row("loras","next"),loader));
assert.equal(stack.length,2);
loader.inputs=[{name:"producer",type:"SZ_PROJECT",link:7}];
loader.getInputNode=()=>({graph,type:"SZProducer"});
assert.equal(destination(loader,lora),null);
assert.equal(dropModel({...canvas,read_only:true},lora,null,[0,0],create),false);
assert.deepEqual(changes,Array.from({length:changes.length/2},()=>["begin","end"]).flat());

// Exercise capture on the canvas, cancellation and non-toolkit drags.
const handlers={};
globalThis.window={addEventListener(key,cb){(handlers[key]??=[]).push(cb);},LiteGraph:{createNode:create}};
canvas.canvas={};
canvas.convertEventToCanvasOffset=()=>[45,66];
const prompt={type:"SZPromptManager",szpHost:{contains:t=>t===field}};
const field={};
nodes.push(prompt);
graph.getNodeOnPos=()=>null;
installModelDrops({canvas});
const card=new EventTarget();
const image={complete:true,naturalWidth:100,naturalHeight:200};
card.querySelector=selector=>selector===".szm-frame img"?image:null;
const draws=[];
const context={measureText:s=>({width:s.length*7}),beginPath(){},roundRect(){},fill(){},
  drawImage(...args){draws.push(args);},fillText(title){draws.push(title);}};
const frames=[];
globalThis.requestAnimationFrame=fn=>frames.push(fn);
globalThis.document={
  body:{append(el){el.isConnected=true;}},
  createElement(type){
    assert.equal(type,"canvas");
    return {style:{},getContext:()=>context,remove(){this.isConnected=false;}};
  }
};
draggableModel(card,row("loras","third"));
let preview;
const dataTransfer={setData(format){assert.notEqual(format,"text/plain");},setDragImage(el){
  assert(el.isConnected);
  preview=el;
}};
const start=()=>card.dispatchEvent(Object.assign(new Event("dragstart"),{dataTransfer}));
const dragEvent=target=>({target,dataTransfer,preventDefault(){this.cancelled=true;},stopImmediatePropagation(){}});
start();
assert.equal(preview.height,58);
assert(preview.isConnected);
frames.shift()();
assert(!preview.isConnected);
assert.deepEqual(draws,[[image,17.5,6,23,46],"third"]);
handlers.dragover[0](dragEvent(field));
assert.equal(dataTransfer.dropEffect,"none");
handlers.dragend[0]();
const foreign=dragEvent(canvas.canvas);
handlers.drop[0](foreign);
assert(!foreign.cancelled);
image.complete=false;
start();
assert.equal(preview.height,34);
frames.shift()();
assert(!preview.isConnected);
assert.equal(draws.length,3);
const drop=dragEvent(canvas.canvas);
handlers.drop[0](drop);
assert(drop.cancelled);
assert.deepEqual(nodes.at(-1).pos,[45,66]);
assert.equal(stack.length,3);
console.log("Loader-only model drops, undo boundaries, canvas creation, Producer locks and prompt exclusion passed");
