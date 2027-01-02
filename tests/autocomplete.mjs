import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {setTimeout as wait} from "node:timers/promises";
import {cleanTerm,completions} from "../js/prompt/pc/completions.js";

const dotted=completions({head:"",lastWord:"ha",needle:"ha",wordNeedle:"ha"},
  {words:["hair."]},[{trained_words:["hair, hat., hazel eyes., (halo:1.2)."]}]);
assert.deepEqual(dotted.filter(i=>i.kind==="word").map(i=>i.text),["hair","hat","halo","hazel"]);
assert.deepEqual(dotted.filter(i=>i.kind==="phrase").map(i=>i.text),["hazel eyes"]);
assert.equal(cleanTerm("C.C."),"C.C.");
assert.equal(cleanTerm("v1.5."),"v1.5");

const models=[{filename:"Looks/Anime/portrait.safetensors",trained_words:["white hair, blue hat","Hair"],user_groups:["glowing halo"]}];
const wrapped=completions({head:"",lastWord:"ha",needle:"ha",wordNeedle:"ha"},
  {words:["hair>","hair)"]},[{trained_words:["(hat:1.2), <halo>, hair), <lora:hair_model:1>"]}]);
assert.deepEqual(wrapped.filter(i=>i.kind==="word").map(i=>i.text),["hair","hat","halo"]);
const underscored=completions({head:"red_",lastWord:"ha",needle:"red_ha",wordNeedle:"ha"},
  {},[{trained_words:["red_hair"]}]);
assert.deepEqual(underscored.map(i=>i.text),["hair","red_hair","ha","red_ha"]);
const items=completions({head:"blue",lastWord:"ha",needle:"blue ha",wordNeedle:"ha"},
  {words:["hair"],items:[{text:"blue haze"}]},models);
assert.deepEqual(items.map(i=>i.text),["hair","hat","halo","blue haze","blue hat","ha","blue ha"]);
assert.deepEqual(items.map(i=>i.kind),["word","word","word","phrase","phrase","create","create"]);
assert.deepEqual(items.slice(-2).map(i=>i.scope),["word","phrase"]);
assert.equal(items[2].source,models[0].filename);

registerHooks({resolve(id,ctx,next) {
  const mock=id.endsWith("/scripts/app.js") ? "export const app={extensionManager:{setting:{get:()=>true}}}" :
    id.endsWith("/scripts/api.js") ? "export const api=globalThis.api" :
    id.endsWith("/dialog.js") ? "export function openDialog(){}" : "";
  return mock ? {shortCircuit:true,url:"data:text/javascript,"+encodeURIComponent(mock)} : next(id,ctx);
}});
class El extends EventTarget {
  value=""; style={}; dataset={}; children=[]; clientWidth=320;
  append(...nodes){ for (const n of nodes) this.appendChild(n); }
  appendChild(n){this.children.push(n);n.parent=this;n.isConnected=true;}
  replaceChildren(){this.children=[];}
  remove(){this.parent.children=this.parent.children.filter(c=>c!==this);this.isConnected=false;}
  focus(){document.activeElement=this;this.dispatchEvent(new Event("focus"));}
  getBoundingClientRect(){return {height:80,top:10,left:10};}
  fire(type,props={}){this.dispatchEvent(Object.assign(new Event(type),props));}
}
globalThis.document={body:new El(),createElement:()=>new El()};
globalThis.window={innerWidth:1000,innerHeight:900,getComputedStyle:()=>({})};
globalThis.api={fetchApi:async()=>Response.json({models,ready:true})};
const writes=[];
globalThis.fetch=async (url,opts)=>{
  if (opts?.method==="POST") {
    writes.push(JSON.parse(opts.body));
    return Response.json({ok:true});
  }
  const q=new URL(url,"http://localhost").searchParams;
  assert.equal(q.get("words"),"1");
  return Response.json({words:["hair"],items:[{text:"blue haze"}]});
};
const {bindPromptAutocomplete}=await import("../js/prompt/pc/autocomplete.js");
const area=new El();
bindPromptAutocomplete(area,"positive");
area.focus();
async function type(text){
  area.value=text;
  area.selectionStart=area.selectionEnd=text.length;
  area.fire("input");
  await wait(110);
  return document.body.children.find(n=>n.className==="szpc-ac-popup").children;
}
const tab=()=>area.fire("keydown",{key:"Tab"});
await type("portrait, (blue_ha)");
tab();
assert.equal(area.value,"portrait, (blue_hair)");
await type("portrait, <ha>");
tab();
assert.equal(area.value,"portrait, <hair>");
await type("portrait, blue_ha");
tab();
assert.equal(area.value,"portrait, blue_hair");
await type("portrait, blue ha");
tab();
assert.equal(area.value,"portrait, blue hair");
let rows=await type("portrait, blue ha");
rows.find(r=>r.children[0].textContent==="blue haze").fire("mousedown");
assert.equal(area.value,"portrait, blue haze");
rows=await type("portrait, neon fog");
rows.at(-2).fire("mousedown");
await wait(5);
rows.at(-1).fire("mousedown");
await wait(5);
assert.deepEqual(writes.map(r=>r.text),["fog","neon fog"]);
assert.equal(area.value,"portrait, neon fog");
area.fire("keydown",{key:"Escape"});

const {bindShelfPathHints}=await import("../js/prompt/pc/shelf_paths.js");
const field=new El();
const hints=bindShelfPathHints(field,()=>[{name:"Looks"}]);
field.value="Lo";
field.focus();
await wait(10);
assert.equal(hints.children.length,1);
field.fire("keydown",{key:"Tab"});
assert.equal(field.value,"Looks/");
assert.match(hints.children[0].textContent,/Anime.*LoRA/);
field.fire("keydown",{key:"Tab"});
assert.equal(field.value,"Looks/Anime/");
console.log("Word and phrase order, LoRA dedup, Tab, both saves and folder hints passed");
