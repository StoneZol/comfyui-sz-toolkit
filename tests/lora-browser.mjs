// Run with Node 24: node tests/lora-browser.mjs
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { setImmediate as flush } from "node:timers/promises";

registerHooks({
  resolve(id, context, next) {
    if (id.endsWith("/scripts/app.js")) {
      return { shortCircuit: true, url: "data:text/javascript,export const app={}" };
    }
    if (id.endsWith("/scripts/api.js")) {
      return { shortCircuit: true, url: "data:text/javascript,export const api=globalThis.mockApi" };
    }
    return next(id, context);
  },
});

class Element extends EventTarget {
  children = [];
  style = {};
  classList = { add() {}, remove() {} };
  setAttribute(key, value) { this[key] = value; }
  removeAttribute(key) { delete this[key]; }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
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
globalThis.fetch = async () => Response.json({ api_prefix: "/test", log_prefix: "test" });
const trees = [], metadata = [];
globalThis.mockApi = { fetchApi: url => new Promise(resolve => {
  assert(url.startsWith("/sz_toolkit/models/list?") || url.endsWith("/tree"));
  (url.endsWith("/tree") ? trees : metadata).push(resolve);
}) };
let now = 1000000;
Date.now = () => now;
const { loadConfig } = await import("../js/lora/ullc/config.js");
await loadConfig();
const { openLoraBrowser, openActiveLoras, modelIdentity } = await import("../js/lora/ullc/lora_browser.js");
const { fetchLoraTree, isLoraMissing } = await import("../js/lora/ullc/lora_tree.js");
const { getCachedLoraMeta } = await import("../js/lora/ullc/civitai_toolkit_info.js");
const tree = { __files__: [], art: { __files__: ["a"], __full_paths__: { a: "art/a" } } };
let selected;
function open() {
  openLoraBrowser(0, 0, path => { selected = path; });
  return document.body.children.at(-1);
}

const popup = open();
const parallel = fetchLoraTree();
assert.equal(trees.length, 1);
trees[0](Response.json(tree));
const original = await parallel;
await flush();
assert.equal(metadata.length, 1);
// No metadata response yet, but navigation must already work.
popup.find("szfll-entry").onclick();
const search = popup.find("szfll-search");
search.value = "pending";
metadata[0](Response.json({ready:false,models:[
  {filename:"art/a",model_type:"loras",base_model:"Anima",hash:"ABC",local_cover_path:"a.png",trained_words:["test"]},
  {filename:"art/alternate",model_type:"loras",hash:"def",local_cover_path:"alt.png",trained_words:["test"]},
  {filename:"different/a",model_type:"loras",hash:"ghi"}
]}));
await flush();
assert.equal(popup.find("szfll-search"), search);
assert.equal(search.value, "pending");
assert.equal(popup.find("szfll-base-model").textContent, "Anima");
assert.equal(getCachedLoraMeta("missing"), null);
assert.equal(getCachedLoraMeta("missing/a"),null);
assert.equal(getCachedLoraMeta("art/a").hash,"ABC");
assert.equal(getCachedLoraMeta("art/not-indexed"),null);
const extra = getCachedLoraMeta("art/alternate");
assert.equal(extra.hash,"def");
assert.equal(extra.local_cover_path,"alt.png");
assert.deepEqual(extra.trained_words,["test"]);
popup.find("szfll-entry").onclick();
assert.equal(selected, "art/a");

now += 16000;
const stale = open();
assert(stale.find("szfll-entry"));
assert.equal(trees.length, 2);
trees[1](Response.json(tree));
await flush();
assert.equal(await fetchLoraTree(), original);
assert.equal(metadata.length, 1);
now += 16000;
const updated = open();
updated.find("szfll-entry").onclick();
tree.art.__files__.push("b");
tree.art.__full_paths__.b = "art/b";
trees[2](Response.json(tree));
await flush();
assert.equal(updated.find("szfll-popup-list").children.length, 2);
assert.equal(isLoraMissing("art/b"), false);
const previous = await fetchLoraTree();
const failed = fetchLoraTree(true);
trees[3](new Response("unavailable", { status: 503 }));
const log = console.error;
console.error = () => {};
try { assert.equal(await failed, previous); } finally { console.error = log; }
assert.equal(isLoraMissing("art/b"), false);
const query = stale.find("szfll-search");
query.value = "anima";
query.oninput();
await new Promise(resolve => setTimeout(resolve, 250));
assert.equal(stale.find("szfll-base-model").textContent, "Anima");
stale.find("szfll-entry").onclick();
assert.equal(selected, "art/a");
now += 310000;
const warm = open();
assert(warm.find("szfll-entry"));
trees[4](Response.json(tree));
await flush();
assert.equal(metadata.length, 2);
warm.find("szfll-entry").onclick();
warm.find("szfll-entry").onclick();
assert.equal(warm.isConnected, false);
metadata[1](new Response("unavailable", {status:503}));
await flush();
assert.equal(getCachedLoraMeta("art/a").base_model, "Anima");
const active = {lora:"art/a",strengthModel:0.65,strengthClip:0};
let picked;
openActiveLoras(10,20,[{title:"Character",id:12,entries:[active]}],entry=>{picked=entry});
const panel=document.body.children.at(-1);
assert.equal(panel.find("szfll-search-group").textContent,"Character #12");
assert.equal(panel.find("szfll-entry-strength").textContent,"M 0.65");
assert.equal(panel.find("szfll-base-model").textContent,"Anima");
const [preview,base,labels]=modelIdentity("art/a",{civitai_model_name:"Example",base_model:"Anima",local_cover_path:"/sz_toolkit/models/cover/demo.png"});
assert.equal(typeof preview.onmouseenter,"function");
assert.equal(labels.find("szfll-entry-label-sub").textContent,"a");
panel.find("szfll-entry").onclick();
assert.equal(picked,active);
const { makeRow } = await import("../js/lora/ullc/lora_row.js");
const {serializeLorasData, parseLorasData} = await import("../js/lora/ullc/presets_data.js");
const weights = {lora:"art/a", enabled:false, strengthModel:0.1, strengthClip:0.75};
let saved;
const weighted = makeRow(weights, {
  showClipStrength:true, onChange:()=>{ saved=serializeLorasData([weights]); },
});
const [model,clip] = weighted.children.filter(el=>el.className==="szfll-strength-wrap");
const [minus,number,plus] = model.children;
assert.equal(Number(number.step),0.05);
assert.deepEqual([minus.textContent,plus.textContent],["◀","▶"]);
const point = clientX=>({clientX, pointerId:3, button:0, preventDefault(){}, stopPropagation(){}});
number.setPointerCapture = number.releasePointerCapture = ()=>{};
number.select = ()=>{ number.selected=true; };
number.onpointerdown(point(100));
number.onpointerup(point(101));
assert(number.selected);
number.onpointerdown(point(100));
number.onpointermove(point(112));
assert.equal(weights.strengthModel,0.2);
number.onpointermove(point(88));
number.onpointerup(point(88));
assert.equal(weights.strengthModel,0);
plus.onclick();
assert.equal(weights.strengthModel,0.05);
minus.onclick();
assert.equal(weights.strengthModel,0);
const scrollWeight=(el,deltaY)=>el.dispatchEvent(Object.assign(new Event("wheel",{cancelable:true}),{deltaY}));
assert.equal(scrollWeight(number,120),false);
assert.equal(weights.strengthModel,-0.05);
scrollWeight(number,120);
assert.equal(weights.strengthModel,-0.1);
assert.equal(weights.strengthClip,0.75);
const clipInput = clip.children[1];
scrollWeight(clipInput,-120);
assert.equal(weights.strengthClip,0.8);
scrollWeight(clipInput,-120);
assert.equal(weights.strengthClip,0.85);
clipInput.valueAsNumber=0;
clipInput.oninput();
clipInput.valueAsNumber=NaN;
clipInput.oninput();
clipInput.onblur();
assert.equal(clipInput.value,"0");
const restored = parseLorasData(saved).entries[0];
assert.equal(restored.strengthClip,0);
assert.equal(restored.strengthModel,-0.1);
assert.equal(restored.enabled,false);
const single = makeRow(restored,{showClipStrength:false, onChange(){}});
assert.equal(single.children.filter(el=>el.className==="szfll-strength-wrap").length,1);
assert.equal(restored.strengthClip,0);

const {linkEditor} = await import("../js/prompt/pc/linked_loras.js");
const source = {lora:"art/a",strengthModel:0.8,strengthClip:0.75};
const editor = linkEditor(null,[source]);
const [,linkedModel,linkedClip] = editor.root.find("szpc-link-row szpc-link-file").children;
const linkedInput = linkedModel.children[1];
assert.equal(linkedInput.value,"0.8");
assert.equal(linkedClip.children[1].value,"0.75");
linkedModel.children[2].onclick();
assert.equal(linkedInput.value,"0.9");
linkedInput.setPointerCapture = linkedInput.releasePointerCapture = ()=>{};
linkedInput.onpointerdown(point(100));
linkedInput.onpointermove(point(88));
linkedInput.onpointerup(point(88));
assert.equal(editor.snapshot()[0].strengthModel,0.7);
assert.equal(editor.snapshot()[0].strengthClip,0.75);
assert.equal(source.strengthModel,0.8);
linkedClip.children[1].valueAsNumber=0;
linkedClip.children[1].oninput();
assert.equal(editor.snapshot()[0].strengthClip,0);
// Saving an existing active LoRA should mark that same row as linked.
const {reconcile} = await import("../js/core/lora_links.js");
const manualRows = [{...source, enabled:true}];
const requests = editor.snapshot().map(link=>({link,owner:"Portrait"}));
const bound = reconcile(manualRows,requests);
assert.equal(bound.length,1);
assert.equal(bound[0].szLink.manual,true);
assert.equal(bound[0].strengthModel,0.8);
assert.equal(bound[0].strengthClip,0.75);
const linkedRow = makeRow(bound[0],{onChange(){}});
assert.match(linkedRow.className,/\blinked-prompt\b/);
assert.match(linkedRow.title,/Portrait/);
const reloaded = parseLorasData(serializeLorasData(bound)).entries;
assert.match(makeRow(reloaded[0],{onChange(){}}).className,/\blinked-prompt\b/);
const detached = reconcile(reloaded,[]);
assert.equal(detached.length,1);
assert.equal(detached[0].enabled,true);
assert.doesNotMatch(makeRow(detached[0],{onChange(){}}).className,/\blinked-prompt\b/);
let replacements = 0;
const row = makeRow({lora:"art/a", enabled:true}, {
  showClipStrength:true, onReplace:() => replacements++,
});
row.getBoundingClientRect = () => ({left:10,bottom:40});
const initialCount = document.body.children.length;
function clickRow(target, start = target) {
  row.onpointerdown({target:start});
  row.onclick({target,detail:1,stopPropagation() {}});
}
for (const child of row.children) {
  if (child === row.find("szfll-name")) continue;
  clickRow(child);
  for (const nested of child.children) clickRow(nested);
  clickRow(row, child);
}
assert.equal(document.body.children.length, initialCount);
for (const target of [row, row.find("szfll-name-title"), row.find("szfll-name-file")]) {
  clickRow(target);
  assert.equal(document.body.children.length, initialCount + 1);
  const picker = document.body.children.at(-1);
  picker.find("szfll-entry").onclick(); // art folder
  picker.find("szfll-entry").onclick(); // file
  assert.equal(picker.isConnected, false);
}
assert.equal(replacements, 3);
console.log("LoRA browser cache, metadata, active picker and row swap checks passed");
