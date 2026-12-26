import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {setImmediate as flush} from "node:timers/promises";

registerHooks({resolve(id,ctx,next) {
  const mock = id.endsWith("/scripts/app.js") ? "export const app={}" :
    id.endsWith("/scripts/api.js") ? "export const api=globalThis.api" :
    id.endsWith("/dialog.js") ? "export const openDialog=globalThis.dialog" : "";
  return mock ? {shortCircuit:true,url:"data:text/javascript,"+mock} : next(id,ctx);
}});
class El extends EventTarget {
  children=[]; value=""; isConnected=true; dataset={};
  classList={add(){},remove(){}};
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
  setAttribute(key,value){this[key]=value;}
  focus(){}
  setSelectionRange(){}
  querySelector(){return null;}
  click(){this.dispatchEvent(new Event("click"));}
}
globalThis.document={createElement:()=>new El(),getElementById:()=>true};
globalThis.requestAnimationFrame=queueMicrotask;
const dialogs=[];
globalThis.dialog=opts=>{
  const body=new El();
  dialogs.push(body);
  opts.render(body,{close(){body.isConnected=false;opts.onClose?.();}});
  return body;
};
const model={hash:"test",filename:"demo",model_type:"loras",trained_words:["first","second"],user_groups:[]};
globalThis.api={async fetchApi(url,opts){
  if(url.includes("training_tags?"))return Response.json({tags:[["silk",42],["cape",12]]});
  if(url.endsWith("/user_groups")){
    const payload=JSON.parse(opts.body);
    assert.deepEqual(payload.previous,model.user_groups);
    model.user_groups=payload.groups;
    return Response.json({groups:payload.groups});
  }
  return Response.json({ready:true,models:[model]});
}};
const {openCivitaiLoadPopup, applyTriggerText}=await import("../js/prompt/pc/civitai_load.js");
let applied;
let loaded = true;
const detach = () => { loaded = false; };
async function pick(){
  const body=openCivitaiLoadPopup({onApply:(text,mode)=>{applied=applyTriggerText("old",text,mode,detach);}});
  await flush();
  const [,,,list,panel,actions]=body.children;
  list.children[0].children[0].click();
  assert(actions.children[0].disabled && actions.children[1].disabled);
  assert(panel.children[1].children.every(c=>c["aria-pressed"]==="false"));
  return {panel,actions};
}
const first=await pick();
first.panel.children[1].children[1].click();
first.actions.children[0].click();
assert.equal(applied,"old, second");
assert.equal(loaded,true);
const {panel,actions}=await pick();
actions.children[2].click();
await import("../js/models/details.js");
await flush();
const [,,input,,bar]=dialogs.at(-1).children;
input.value="green hair, golden eyes\nwhite apron";
bar.children[0].click();
await flush();
assert.deepEqual(model.user_groups,["green hair, golden eyes","white apron"]);
assert(actions.children[0].disabled);
panel.children.at(-1).children[0].click();
actions.children[1].click();
assert.equal(applied,"green hair, golden eyes");
assert.equal(loaded,false);
console.log("Empty selection, second trigger, personal group save, refresh and replace passed");
const {app}=await import("/scripts/app.js");
let auto=false;
app.extensionManager={setting:{get:key=>key.endsWith("autoConnectTriggers")?auto:undefined}};
const loader={id:1,type:"SZLoRALoader",widgets:[{name:"loras_data",value:"[]"}]};
const node={inputs:[{type:"SZ_LORA_STACK",name:"lora_stack",link:1}],getInputNode:()=>loader};
async function card(group){
  const body=openCivitaiLoadPopup({node,group,onConnect(){},onApply(text,mode){
    if(mode==="replace"){group.loadedTitle="";group.linkedLoras=[];}
    group.positive=text;
  }});
  await flush();
  const [tabs,,,list,panel,actions]=body.children;
  tabs.children[1].click();
  list.children[0].children[0].click();
  return {panel,actions,connect:panel.children[1].children[0]};
}
const draft={loadedTitle:"old",linkedLoras:[{lora:"old"}]};
const manual=await card(draft);
manual.connect.click();
assert.equal(draft.linkedLoras.length,2);
manual.panel.children[2].children[0].click();
manual.actions.children[1].click();
assert.deepEqual(draft.linkedLoras.map(l=>l.lora),["demo"]);
assert(draft.triggerLinked);
auto=true;
loader.widgets[0].value=JSON.stringify([{lora:"demo",enabled:false,strengthModel:0.65,strengthClip:0}]);
const blank={};
const inactive=await card(blank);
inactive.panel.children[2].children[1].click();
inactive.actions.children[0].click();
assert.deepEqual(blank.linkedLoras,[{lora:"demo",hash:"test",strengthModel:0.65,strengthClip:0}]);
loader.widgets[0].value=JSON.stringify([{lora:"demo",enabled:true}]);
const existing={};
const active=await card(existing);
assert(active.connect.disabled);
active.panel.children[2].children[0].click();
active.actions.children[0].click();
assert.equal(existing.linkedLoras,undefined);

model.trained_words=[];
const {events}=await import("../js/models/library.js");
events.dispatchEvent(new Event("change"));
const training=await card({});
training.panel.children[2].click();
await flush();
const [,tools,cloud]=dialogs.at(-1).children;
cloud.children[0].click();
cloud.children[1].click();
tools.children.at(-1).click();
assert(dialogs.at(-1).children[2].value.endsWith("silk, cape"));
console.log("Trigger links, Replace, inactive weights, duplicate prevention and training tags passed");
