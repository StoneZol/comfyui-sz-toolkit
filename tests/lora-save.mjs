// Node 24. Render the real save form and nested picker against an isolated API.
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {setImmediate as flush} from "node:timers/promises";

class El extends EventTarget {
  value = "";
  children = [];
  classList = {add(){}, remove(){}};
  setAttribute(){}
  focus(){}
  append(...nodes){ this.children.push(...nodes); }
  appendChild(node){ this.append(node); }
  replaceChildren(){ this.children = []; }
  click(){ this.dispatchEvent(new Event("click")); }
  all(cls){
    return [...(this.className === cls ? [this] : []), ...this.children.flatMap(c=>c.all(cls))];
  }
}
globalThis.document = {
  head:new El(), getElementById:()=>null,
  createElement:()=>new El(), createTextNode:()=>new El(),
};
globalThis.requestAnimationFrame = queueMicrotask;
const dialogs = [], calls = [];
const presets = [1,2].map(id=>({id, title:"Same", category:"Looks/Sub"+id, description:"Note "+id}));
globalThis.mockDialog = opts => {
  const body = new El();
  dialogs.push({body,opts});
  const api = {close:()=>dialogs.pop()};
  opts.render(body, api);
  return api;
};
globalThis.mockLibrary = {
  listCategories:async()=>({categories:[]}),
  listPresets:async()=>({ok:true,presets}),
  skipDisabledOnSave:()=>true,
  updatePreset:async data=>{ calls.push(data); return {ok:true,id:data.id}; },
  savePreset:async data=>{ calls.push(data); return {ok:true}; },
};
registerHooks({
  resolve(id, context, next) {
    const source = {
      "dialog.js":"export const openDialog = globalThis.mockDialog",
      "presets_api.js":"export const {listCategories,listPresets,skipDisabledOnSave,savePreset,updatePreset}=globalThis.mockLibrary",
      "presets_enrich.js":"export const prepareEntriesForSave=async (rows,opts)=>rows.filter(r=>!opts.skipDisabled || r.enabled)",
    }[id.split("/").at(-1)];
    return source ? {shortCircuit:true,url:"data:text/javascript,"+encodeURIComponent(source)} : next(id,context);
  },
});
const {openSavePresetDialog} = await import("../js/lora/ullc/presets_save.js");
const entries = [{lora:"current",enabled:true},{lora:"off",enabled:false}];
async function choose() {
  openSavePresetDialog({entries});
  const [nameRow,folderRow,desc,,,actions] = dialogs[0].body.children;
  const [name,existing] = nameRow.children;
  const [folder] = folderRow.children[0].children;
  const confirm = actions.children[1];
  existing.click();
  await flush();
  const {opts,body} = dialogs[1];
  assert.equal(opts.module,"LoRA");
  assert.ok(opts.nested);
  assert.equal(body.all("szpc-pick-item").length,2);
  const filter = body.children[0];
  filter.value = "Sub2\\ Same";
  filter.dispatchEvent(new Event("input"));
  const results = body.all("szpc-pick-item");
  assert.equal(results.length,1);
  results[0].click();
  assert.equal(dialogs.length,1);
  assert.equal(name.value,"Same");
  assert.equal(folder.value,"Looks/Sub2");
  assert.equal(desc.value,"Note 2");
  assert.equal(confirm.textContent,"Overwrite");
  return {confirm,name,folder};
}
const first = await choose();
assert.equal(calls.length,0);
first.confirm.click();
await flush();
assert.deepEqual(calls.shift(),{id:2,entries:[entries[0]],description:"Note 2"});
for (const field of ["name","folder"]) {
  const form = await choose();
  form[field].value = "New";
  form[field].dispatchEvent(new Event("input"));
  assert.equal(form.confirm.textContent,"Save");
  form.confirm.click();
  await flush();
  const call = calls.shift();
  assert.equal(call.overwrite,false);
  assert.equal(call.id,undefined);
}
console.log("LoRA existing preset selection and overwrite checks passed");
