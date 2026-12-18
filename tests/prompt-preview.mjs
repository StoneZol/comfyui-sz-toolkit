import assert from "node:assert/strict";
import { analyze, issueFor } from "../js/prompt/pc/analysis.js";
import { EXTERNAL_GROUP_ID } from "../js/prompt/pc/external.js";
import { craftOutput } from "../js/prompt/pc/join.js";

const rows = [
  {id:"a", title:"Clothes", positive:" Mini  skirt, (red, blue:1.2), shoes, scarf, hat, hat ",
    negative:"blur,  lowres", positiveMuted:[{index:1,text:"shoes"}]},
  {id:"b", title:"Scene", positive:"mini SKIRT,  (shoes:1.3), scarf pin, user\\,name, <test>",
    negative:"SCARF, BLUR"},
  {id:"c", title:"Off", enabled:false, positive:"lowres, mini skirt, shoes, scarf"},
  {id:EXTERNAL_GROUP_ID, positive:"ignore"},
];
const original = structuredClone(rows);
const report = analyze(rows);
assert.deepEqual(rows, original);
assert.equal(report.external,true);
assert.equal(report.duplicates,4);
assert.equal(report.conflicts,1);
assert.equal(report.positive.tokens.length,11);
assert.equal(report.positive.text,craftOutput(rows).str_pos);
assert.equal(report.negative.text,"blur, lowres, SCARF, BLUR");
assert.equal(report.positive.text.includes("ignore"),false);
assert.equal(report.positive.fields.has("c"),false);
assert.equal(report.positive.issues.has("scarf pin"),false);
assert.equal(report.negative.issues.has("lowres"),false);
assert.equal(issueFor(report.positive,"(shoes:1.3)").kind,"weights");
assert.equal(issueFor(report.positive,"MiNi   SKIRT").kind,"duplicate");
assert.match(issueFor(report.positive,"mini skirt").title,/Clothes.*Scene/);
assert.equal(report.positive.issues.get("scarf").kind,"conflict");
assert.equal(report.negative.issues.get("scarf").kind,"conflict");
assert.equal(report.positive.issues.get("hat").kind,"duplicate");
assert.equal(analyze(rows,{detectDuplicates:false}).duplicates,0);
assert.equal(analyze(rows,{detectConflicts:false}).conflicts,0);
assert.equal(analyze([]).positive.text,"");
assert.equal(analyze([{positive:"shoes",positiveMuted:[{index:1,text:"shoes"}]}]).duplicates,0);
assert.equal(analyze([{positive:"a, a, A"}]).duplicates,1);
assert.equal(analyze([{positive:"(a, b:1.1), a, b"}]).duplicates,0);
assert.equal(analyze([{positive:"(A:1), a"}]).positive.issues.get("a").kind,"duplicate");
assert.equal(analyze([{positive:"a, a",negative:"a"}]).positive.issues.get("a").kind,"conflict");

// Exercise the preview renderer without importing the ComfyUI application.
import { readFile } from "node:fs/promises";
class El {
  children = [];
  classList = {add(){},toggle(){}};
  dataset = {};
  setAttribute() {}
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren() { this.children.length = 0; }
  addEventListener(event, fn) { this[event] = fn; }
  get text() { return this.textContent || this.children.map(x => typeof x === "string" ? x : x.text).join(""); }
}
globalThis.document = {createElement:()=>new El()};
const body = new El();
const openDialog = opts => { opts.render(body); return {close:opts.onClose}; };
const source = await readFile(new URL("../js/prompt/pc/preview.js",import.meta.url),"utf8");
const createPreview = Function("openDialog","getUiPref","analyze","issueFor","sides",
  source.replace(/^import .*$/gm,"").replace("export function","function")+"\nreturn createPromptPreview;")(
    openDialog,()=>true,analyze,issueFor,["positive","negative"]);
function chip(value, muted = false) {
  const text = {textContent:value, title:value+" hint"};
  return {dataset:{}, classList:{contains:()=>muted}, querySelector:()=>text};
}
const chips = [chip("mini skirt"),chip("shoes"),chip("scarf"),chip("scarf",true)];
const label = {dataset:{},parentElement:{querySelectorAll:()=>chips}};
const cards = new Map([["a",{el:{querySelector:s=>s.endsWith("positive") ? label : null}}]]);
const preview = createPreview({node:{inputs:[{name:"external_pos",link:0}]}, cards,getGroups:()=>rows});
preview.button.click();
assert.match(body.children[0].text,/External input/);
assert.deepEqual(chips.map(c=>c.dataset.issue),["duplicate","weights","conflict",undefined]);
assert.match(chips[0].querySelector().title,/Clothes.*Scene/);
assert.equal(preview.button.children[0].text,"5");
let copied;
Object.defineProperty(globalThis,"navigator",{configurable:true, value:{clipboard:{writeText:async t=>{copied=t;}}}});
for (const [i, side] of ["positive","negative"].entries()) {
  const [head, content] = body.children[i+2].children;
  assert.equal(content.text,report[side].text);
  await head.children[2].click();
  assert.equal(copied,report[side].text);
}
rows[1].enabled = false;
preview.schedule();
await new Promise(resolve => setTimeout(resolve,150));
assert.equal(chips[0].dataset.issue,undefined);
assert.equal(chips[0].querySelector().title,"mini skirt hint");
assert.equal(preview.button.children[0].text,"1");
preview.dispose();
console.log("Prompt analysis, rendered text and copy checks passed");
