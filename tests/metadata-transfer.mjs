import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {transfer,sources,fieldChanges} from "../js/loader/transfer.js";
import {sourceOf,paintPort,bindReceiver} from "../js/loader/ports.js";

const graph={nodes:[],changes:[],beforeChange(){this.changes.push("before");},afterChange(){this.changes.push("after");}};
const loader={id:1,type:"SZImageLoader",graph,outputs:[{name:"metadata",type:"DICT"}]};
const manager="SZPromptManager",lora="SZLoRALoader";
const group={id:"char",title:"Character",loadedTitle:"Blossom",positive:"blue eyes",positiveTagMode:true,
  positiveMuted:[{index:1,text:"coat"}],negative:"haze",loadedPreviewPath:"https://invalid.invalid/",
  linkedLoras:[{lora:"x.safetensors"}]};
const image={prompt:{
  36:{class_type:manager,inputs:{blocks_data:JSON.stringify([group]),lora_stack:["37",2]}},
  37:{class_type:lora,inputs:{loras_data:JSON.stringify({entries:[{lora:"x.safetensors",strength:0.6}]})}}
}};
function receiver(id,type=manager,enabled=true){
  const n={id,type,properties:{sz_receive_metadata:enabled},graph,
    inputs:[{name:"metadata",type:"DICT",link:id}],
    getInputNode(i){return i?this.stack:loader;},
    szMetadataPlan(value){return {groups:type===manager?value:null,paths:new Set(value.map(v=>v.lora)),commit(){n.received=value;}};}
  };
  graph.nodes.push(n);
  return n;
}
const a=receiver(2),blocked=receiver(3,manager,false),stack=receiver(4,lora),locked=receiver(5);
a.inputs.push({name:"lora_stack",type:"SZ_LORA_STACK",link:7});
a.stack=stack;
locked.inputs.push({name:"producer",type:"SZ_PROJECT",link:8});
locked.stack={type:"SZProducer",graph};
const routed=receiver(6);
const reroute={type:"Reroute",inputs:[{link:9}],getInputNode:()=>loader};
routed.getInputNode=()=>reroute;
const other=receiver(7);
other.getInputNode=()=>({...loader,id:22});
let report=await transfer(loader,image);
assert.equal(report.length,5);
assert.equal(report.filter(i=>i.applied).length,3);
assert.equal(blocked.received,undefined);
assert.equal(other.received,undefined);
assert.equal(locked.received,undefined);
assert.deepEqual(a.received[0].positiveMuted,group.positiveMuted);
assert.equal(a.received[0].loadedPreviewPath,undefined);
assert.equal(a.received[0].linkedLoras.length,1);
assert.equal(routed.received[0].linkedLoras.length,0);
assert.equal(stack.received[0].strengthModel,0.6);
assert.deepEqual(graph.changes,["before","after"]);
reroute.getInputNode=()=>reroute;
assert.equal(sourceOf(routed),null);
const orig=a.received;
await transfer(loader,{});
assert.equal(a.received,orig);
const two={prompt:{...image.prompt,99:{class_type:manager,inputs:{blocks_data:[{id:"b",positive:"other"}]}}}};
report=await transfer(loader,two);
assert.equal(report.find(i=>i.node===a).options.length,2);
assert.equal(a.received,orig);
await transfer(loader,two,new Map([[a,"99"]]),()=>true,true);
assert.equal(a.received[0].positive,"other");
stack.properties.sz_receive_metadata=false;
await transfer(loader,image);
assert.deepEqual(a.received[0].linkedLoras,[]);
const before=a.received;
let resolve;
a.szMetadataPlan=value=>new Promise(r=>resolve=()=>r({commit(){a.received=value;}}));
let valid=true;
const pending=transfer(loader,image,new Map(),()=>valid);
valid=false;resolve();
assert.equal(await pending,null);
assert.equal(a.received,before);
const earlier=transfer(loader,image);
a.inputs[0].link=null;resolve();await earlier;
assert.equal(a.received,before);
const normal={prompt:{
  10:{class_type:"CLIPTextEncode",inputs:{text:"light"}},
  11:{class_type:"CLIPTextEncode",inputs:{text:"blur"}},
  12:{class_type:"KSampler",inputs:{positive:["10",0],negative:["11",0],steps:14}},
  13:{class_type:"UNETLoader",inputs:{unet_name:"model.safetensors"}}
}};
assert.equal(sources(normal,manager)[0].payload[0].negative,"blur");
assert.equal(sources(normal,"SZDiffusionModelLoader")[0].payload.unet_name,"model.safetensors");
const f={id:'[33,"KSampler","steps"]',type:"INT",min:1,max:50};
const fields=sources(normal,"SZValuePresets")[0].payload;
assert.deepEqual(fieldChanges([f],fields),[[f,14]]);
assert.deepEqual(fieldChanges([f],fields.concat(fields)),[]);
assert.deepEqual(fieldChanges([{...f,max:10}],fields),[]);
assert.equal(sources({prompt:{1:{class_type:lora,inputs:{loras_data:[{lora:"../model"}]}}}},lora).length,0);
assert.equal(sources({workflow:{nodes:[{id:1,type:manager,widgets_values:[JSON.stringify([group])]}]}},manager).length,1);
paintPort(loader,true,true);
assert.equal(loader.outputs[0].color_on,"#42d392");
paintPort(loader,true,false);
assert.equal(loader.outputs[0].color_off,"#f36b76");
blocked.addInput=(name,type)=>blocked.inputs.push({name,type});
bindReceiver(blocked);
assert.equal(blocked.inputs[0].color_on,"#f36b76");
assert.equal(blocked.getExtraMenuOptions,undefined);
blocked.properties.sz_receive_metadata=true;
blocked.szRefreshMetadata();
const model=receiver(99,"SZVAELoader",false),menu=[];
bindReceiver(model);
model.getExtraMenuOptions(null,menu);
assert.match(menu[0].content,/Receive metadata .*Off/);
menu[0].callback();
assert.equal(model.inputs[0].color_on,"#42d392");
assert.equal(blocked.inputs[0].color_on,"#42d392");
assert.equal(blocked.inputs[0].link,3);
assert.equal(blocked.inputs[0].name,"metadata");
blocked.inputs=[];
blocked.onConfigure();
await Promise.resolve();
assert.equal(blocked.inputs[0].type,"DICT");
assert.equal(blocked.inputs[0].color_off,"#42d392");
blocked.inputs[0].link=3;
console.log("Metadata routing, opt-in, control, cancellation, native inputs, colors and restoration passed");

registerHooks({resolve(id,context,next){
  if(id.endsWith("/scripts/api.js"))return {shortCircuit:true,url:"data:text/javascript,export const api=globalThis.api"};
  if(id.endsWith("/dialog.js"))return {shortCircuit:true,url:"data:text/javascript,export const openDialog=()=>{}"};
  return next(id,context);
}});
let reads=0;
globalThis.api={async fetchApi(){reads++;return Response.json(normal);}};
const {metadataBar}=await import("../js/loader/metadata_bar.js");
loader.widgets=[{type:"toggle",name:"auto_metadata",value:false}];
loader.addWidget=(type,name,value,callback,options)=>{
  const widget={type,name,value,callback,options};
  loader.widgets.push(widget);
  return widget;
};
const controls=metadataBar(loader,{value:"memory:file"});
const [toggle,apply,summary]=loader.widgets;
assert.equal(loader.widgets.length,3);
assert.equal(toggle.type,"toggle");
assert.equal(apply.type,"button");
assert.equal(toggle.value,false);
await controls.run(true);
assert.equal(reads,0);
assert.equal(loader.outputs[0].color_on,"#f36b76");
await controls.run();
assert.equal(reads,1);
assert.equal(blocked.received[0].positive,"light");
assert.equal(toggle.value,false);
toggle.value=true;
toggle.callback(true);
assert.equal(toggle.value,true);
assert.equal(loader.outputs[0].color_off,"#42d392");
await controls.run(true);
assert.equal(reads,2);
assert.match(summary.label,/applied/);
assert.equal(apply.disabled,false);
controls.reset();
assert.equal(reads,2);
console.log("Loader Auto gate, manual apply and status bar passed");
