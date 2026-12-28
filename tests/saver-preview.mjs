import assert from "node:assert/strict";
import {registerHooks} from "node:module";

const graph={_nodes:[],getNodeById(id){return this._nodes.find(n=>n.id===id);}};
globalThis.app={graph,nodeOutputs:{}};
const stub={
  "/scripts/app.js":"export const app=globalThis.app",
  "/scripts/api.js":"export const api={apiURL:s=>s,fetchApi:async(u,o)=>{globalThis.saved=JSON.parse(o.body);return {json:async()=>({ok:true})}}}",
  "/output.js":"export function revealOutput(){}",
  "/naming.js":"export function openNamingManager(){}",
  "/ui.js":`export function registerNode(id,extension){globalThis.ext=extension}
    export function showInfoDialog(){}
    export function previewWidget(){return {widget:{},image:{removeAttribute(){delete this.src}},caption:{}}}`
};
registerHooks({resolve(id,ctx,next){
  const key=Object.keys(stub).find(k=>id.endsWith(k));
  return key?{shortCircuit:true,url:"data:text/javascript,"+encodeURIComponent(stub[key])}:next(id,ctx);
}});
const frames=[],requests=[],revoked=[];
globalThis.requestAnimationFrame=fn=>frames.push(fn);
globalThis.Image=class {async decode(){}};
URL.createObjectURL=blob=>"blob:"+blob;
URL.revokeObjectURL=url=>revoked.push(url);
globalThis.fetch=async(url,{signal})=>{
  const id=new URL(url,"http://localhost").searchParams.get("preview_id");
  requests.push({id,signal});
  return {ok:true,blob:async()=>id};
};
await import("../js/saver/ais.js");
class Saver{
  graph=graph;
  id=35;
  type="SZImageSaver";
  widgets=[{name:"iterate_mode",value:true}];
  addWidget(type,name,value,callback){
    const w={type,name,value,callback};this.widgets.push(w);return w;
  }
  setSize(size){this.size=size;}
}
await ext.beforeRegisterNodeDef(Saver,{});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function tab(output){
  graph._nodes[0]?.onRemoved();
  const n=new Saver();
  graph._nodes=[n];
  app.nodeOutputs={};
  n.onNodeCreated();
  n.onConfigure();
  if(output)app.nodeOutputs[35]=output;
  ext.afterLoadGraph();
  frames.splice(0).forEach(fn=>fn());
  return n;
}
const a={ais_iterate:[{unique_id:"35",preview_id:"A"}]};
const b={ais_iterate:[{unique_id:"35",preview_id:"B"}]};
const original=tab();
original.onExecuted(a);
await flush();
assert.equal(original._aisPreview.image.src,"blob:A");
assert.equal(tab()._aisPreview,undefined);
assert.deepEqual(revoked,["blob:A"]);
const other=tab(b);
const restored=tab(a);
await flush();
assert.ok(requests[1].signal.aborted);
assert.equal(other._aisPreview.image.src,undefined);
assert.equal(restored._aisPreview.image.src,"blob:A");
assert.deepEqual(requests.map(r=>r.id),["A","B","A"]);
restored._aisPromoteWidget.callback();
assert.equal(globalThis.saved.preview_id,"A");
restored.onExecuted({images:[{}]});
assert.equal(restored._aisPreview.widget.hidden,true);
console.log("Iterate preview restoration, cancellation, promotion and cleanup passed");

