// Run with Node 24. No real ComfyUI server or browser.
import {registerHooks} from "node:module";
import assert from "node:assert/strict";
import {setImmediate as flush} from "node:timers/promises";
registerHooks({resolve(id,context,next) {
  if(id.endsWith("/dialog.js")) return {shortCircuit:true,url:"data:text/javascript,export const openDialog=opts=>globalThis.openTestDialog(opts)"};
  if(id.endsWith("/scripts/app.js")) return {shortCircuit:true,url:"data:text/javascript,export const app=globalThis.app"};
  if(id.endsWith("/scripts/api.js")) return {shortCircuit:true,url:"data:text/javascript,export const api=globalThis.api"};
  return next(id,context);
}});
class Element extends EventTarget {
  children = [];
  style = {};
  classList = { add() {} };
  append(...nodes) { nodes.forEach(n => this.appendChild(n)); }
  appendChild(node) { node.parent = this; this.children.push(node); }
  set innerHTML(_) { this.children = []; }
  get isConnected() { return this === document.body || !!this.parent?.isConnected; }
  contains(node) { return this === node || this.children.some(c => c.contains(node)); }
  remove() { this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
  replaceWith(node) { this.parent.children[this.parent.children.indexOf(this)] = node; node.parent = this.parent; }
  focus() { document.activeElement = this; }
  setSelectionRange() {}
  find(name) {
    if (this.className === name) return this;
    for (const child of this.children) {
      const match = child.find(name);
      if (match) return match;
    }
  }
}

globalThis.document = Object.assign(new EventTarget(), { body: new Element(), createElement: () => new Element() });
globalThis.window = { innerWidth: 1400, innerHeight: 900 };
globalThis.requestAnimationFrame = queueMicrotask;

document.head=new Element();
document.getElementById=()=>null;
Element.prototype.getBoundingClientRect=()=>({left:10,right:30,top:15,bottom:40});
Element.prototype.setAttribute=function(k,v){this[k]=v;};
Element.prototype.replaceChildren=function(...args){this.children=[]; this.append(...args);};
let details;
globalThis.openTestDialog=opts=>{
  details?.remove();
  details=new Element();
  document.body.append(details);
  opts.render(details,{close(){}});
};
const extensions=[];
globalThis.app={registerExtension:ext=>extensions.push(ext)};
let rows=[],requests=0;
globalThis.api={async fetchApi(url){
  assert(url.startsWith("/sz_toolkit/models/list?"));
  if(url.includes("kind=loras")) return Response.json({ready:true,models:[]});
  ++requests;
  return Response.json({models:rows});
}};
await import("../js/models/loaders.js");
const {changed}=await import("../js/models/library.js");
assert.equal(extensions.length,4);
const combo=(name,...values)=>({name,value:values[0],options:{values}});
for(const [id,kind,name] of [
  ["SZCLIPLoader","text_encoders","clip_name"],
  ["SZCheckpointLoader","checkpoints","ckpt_name"],
  ["SZDiffusionModelLoader","diffusion_models","unet_name"],
  ["SZVAELoader","vae","vae_name"]
]) {
  const ext=extensions.find(e=>e.name.endsWith("."+id));
  rows=[{filename:"a/model.safetensors",hash:"abc",model_type:kind,base_model:"Anima",
    civitai_model_name:"Full title",local_cover_path:"/preview",trained_words:[],tags:[],size:100,notes:"Local notes"},
    {filename:"b/model.safetensors",hash:"def",model_type:kind,civitai_model_name:"Other"}];
  class Node {
    widgets=[combo(name,...rows.map(m=>m.filename)),combo("type","moss_image","stable_diffusion"),
      combo("device","cpu","default"),combo("weight_dtype","default","fp8_e4m3fn")];
    addDOMWidget(name,type,panel,opts) {
      assert.equal(opts.serialize,false);
      this.panel=panel;
      return {};
    }
  }
  await ext.beforeRegisterNodeDef(Node,{name:id});
  const node=new Node();
  node.onNodeCreated();
  await flush();
  const [folder,badge,info]=node.panel.children;
  const [copy,mark]=info.children;
  assert.equal(mark.textContent,"?");
  assert.equal(mark["aria-hidden"],"true");
  info.dispatchEvent(new Event("click"));
  await flush();
  assert.equal(details.find("szm-hash").children[1].textContent,"abc");
  assert(details.children[0].find("szm-hash"));
  assert.equal(node.widgets[0].hidden,true);
  assert.equal(node.widgets[0].serialize,true);
  assert.equal(node.widgets[1].hidden,undefined);
  assert.equal(copy.children[0].textContent,"Full title");
  assert.equal(copy.children[1].textContent,"model.safetensors");
  assert(!node.panel.find("szml-cover"));
  badge.children[0].onmouseenter();
  assert.equal(document.body.find("szfll-preview-tip").children[0].src,"/preview");
  badge.children[0].onmouseleave();
  assert(!document.body.find("szfll-preview-tip"));
  const saved=node.szPreset.capture();
  assert.equal(saved.hash,"abc");
  assert.equal(saved.kind,kind);
  assert(!JSON.stringify(saved).includes("Full title"));
  const file=node.widgets[0];
  folder.dispatchEvent(new Event("click"));
  await flush();
  const popup=document.body.children.at(-1);
  assert.equal(popup.find("szfll-crumb current").textContent,kind==="diffusion_models"?"Diffusion model":kind==="text_encoders"?"CLIP":kind==="vae"?"VAE":"Checkpoint");
  const folders=popup.find("szfll-entry").parent;
  assert.equal(folders.children.length,2);
  folders.children[1].onclick();
  popup.find("szfll-entry").onclick();
  assert(!popup.isConnected);
  assert.equal(file.value,"b/model.safetensors");
  await flush();
  assert.equal(copy.children[0].textContent,"Other");
  file.value=rows[0].filename;
  node.onConfigure();
  await flush();
  assert.equal(copy.children[0].textContent,"Full title");
  file.value=rows[1].filename;
  node.onConfigure();
  await flush();
  assert.equal(copy.children[0].textContent,"Other");
  assert.equal(await node.szPreset.apply(saved),false);
  node.properties.sz_receive_metadata=true;
  const plan=await node.szMetadataPlan({[name]:rows[0].filename,...saved.settings});
  assert.ok(plan.valid());
  assert.equal(file.value,rows[1].filename);
  plan.commit();
  assert.equal(file.value,rows[0].filename);
  file.value=rows[1].filename;
  assert.equal(await node.szPreset.apply({...saved,id:"different"}),false);
  assert.equal(await node.szPreset.apply({...saved,hash:"missing"}),false);
  if(id==="SZCLIPLoader") {
    assert.deepEqual(saved.settings,{type:"moss_image",device:"cpu"});
    node.widgets[1].value="stable_diffusion";
    assert.equal(await node.szPreset.apply({...saved,settings:{type:"unknown",device:"cpu"}}),false);
    assert.equal(file.value,rows[1].filename);
  }
  assert(await node.szPreset.apply(saved));
  await flush();
  assert.equal(node.widgets[1].value,"moss_image");
  assert.equal(file.value,rows[0].filename);
  rows[0].filename="renamed.safetensors";
  file.options.values[0]=rows[0].filename;
  changed();
  await flush();
  assert(await node.szPreset.apply(saved));
  assert.equal(file.value,"renamed.safetensors");
  rows[1].hash="abc";
  changed();
  await flush();
  assert.equal(await node.szPreset.apply(saved),false);
  node.inputs=[{name,link:2}];
  assert.equal(node.szPreset.capture(),null);
  assert.equal(await node.szPreset.apply(saved),false);
  node.onRemoved();
  const before=requests;
  changed();
  await flush();
  assert.equal(requests,before);
}
const {showDetails}=await import("../js/models/details.js");
const old={filename:"local/custom.safetensors",model_type:"loras",hash:"old",file_changed:true};
const fresh={...old,hash:"new",file_changed:false,trained_words:[],tags:[],notes:"",size:200};
let verified=0;
api.fetchApi=async(url,opts)=>{
  if(url.endsWith("/sync")){
    assert.deepEqual(JSON.parse(opts.body),{action:"verify",kind:"loras",filename:old.filename});
    verified++;
    return Response.json({running:true});
  }
  if(url.endsWith("/status"))return Response.json({phase:"Complete",hashed:1,running:false});
  assert(url.includes("/models/list?"));
  return Response.json({models:[url.includes("sha=old")?old:fresh]});
};
showDetails(old);
await flush();
assert.equal(verified,1);
assert.equal(details.find("szm-hash").children[1].textContent,"new");
const tools=details.find("szm-bar").children;
assert(!tools.some(b=>b.textContent==="Rescan file"));
let asked=false;
window.confirm=()=>{asked=true;return false;};
fresh.hash="retrained";
tools.find(b=>b.textContent==="Refresh info").dispatchEvent(new Event("click"));
await flush();
assert.equal(verified,2);
assert(asked);
assert.equal(details.find("szm-hash").children[1].textContent,"retrained");
assert.equal(details.find("szm-status").textContent,"Local metadata refreshed.");
console.log("Four compact selectors, shared LoRA browser, hover badges, hidden native fields, opt-in and preset resolution passed");
