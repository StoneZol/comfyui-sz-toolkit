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
