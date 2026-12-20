import assert from "node:assert/strict";
import { attachFieldFold } from "../js/prompt/pc/field_fold.js";
import { serializeGroupForPersist } from "../js/prompt/pc/external.js";
import { adjustWeight, attachTagEditor, restoreTags, snapshot } from "../js/components/tag_editor.js";

assert.equal(adjustWeight("green hair", .1), "(green hair:1.1)");
assert.equal(adjustWeight("(green hair:1.1)", -.1), "green hair");
assert.equal(adjustWeight("(a:1.25)", .1), "(a:1.35)");
assert.equal(adjustWeight("(a:1.1) (b:1.2)", -.1), "((a:1.1) (b:1.2):0.9)");
assert.equal(adjustWeight("(a (b):1.2)", -.1), "(a (b):1.1)");
assert.equal(adjustWeight("(a, b:1.1)", -.1), "(a, b:1)");
const src = "blue, (cat, dog:1.1), a\\,b, {a,b|c}, blue";
const tags = restoreTags(src);
assert.equal(tags.length, 5);
tags[1].enabled = tags[2].enabled = false;
const saved = snapshot(tags);
assert.equal(saved.value, "blue, {a,b|c}, blue");
assert.deepEqual(restoreTags(saved.value, saved.muted), tags);

// Small DOM stand-in for event and workflow tests without a live ComfyUI.
class Element {
  children = [];
  dataset = {};
  value = "";
  events = {};
  isConnected = true;
  classList = {toggle() {}};
  setAttribute() {}
  removeAttribute() {}
  focus() {}
  select() { this.selected = true; }
  addEventListener(name, fn) { this.events[name] = fn; }
  fire(name, props = {}) {
    this.events[name]({target:this, preventDefault(){}, stopPropagation(){}, ...props});
  }
  closest() { return this.className === "sz-tag" ? this : null; }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this);
  }
  insertBefore(child, ref) {
    child.remove();
    child.parent = this;
    this.children.splice(ref ? this.children.indexOf(ref) : this.children.length, 0, child);
  }
  append(...children) { for (const c of children) this.insertBefore(c,null); }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  setRangeText(t, a, b) { this.value = this.value.slice(0,a) + t + this.value.slice(b); }
}
globalThis.window = {
  addEventListener(name, handler, capture) {
    assert.equal(name,"keydown");
    assert.equal(this.handler,undefined);
    this.handler = handler;
    this.capture = capture;
  },
};
globalThis.document = {createElement: () => new Element()};
function mount(group, key = "positive") {
  const area = new Element(), label = new Element(), wrap = new Element();
  area.value = group[key] || "";
  const replace = attachTagEditor({area,label,wrap,group,key,autocomplete(){},
    notify(){group[key] = area.value;}});
  return {area, mode:label.children[0], panel:wrap.children[0], group, replace};
}
const a = mount({positive:"old,  text"});
a.mode.fire("click");
assert.equal(a.group.positive,"old,  text");
assert.equal(window.capture,true);
assert.equal(a.panel.children[0].events.wheel,undefined);
let hovered = null;
document.querySelector = selector => {
  assert.equal(selector,".sz-tag-panel .sz-tag:hover");
  return hovered;
};
function key(key, props = {}) {
  let prevented = false, stopped = false;
  window.handler({key, preventDefault(){prevented=true;},
    stopImmediatePropagation(){stopped=true;}, ...props});
  assert.equal(prevented,stopped);
  return prevented;
}
assert.equal(key("ArrowUp"),false);
hovered = a.panel.children[0];
assert.equal(key("ArrowUp",{ctrlKey:true}),false);
assert.equal(key("ArrowLeft",{isComposing:true}),false);
assert.equal(key("ArrowRight",{target:{closest:()=>true}}),false);
assert.equal(key("Enter"),false);
assert.equal(a.group.positive,"old,  text");
for (const [arrow, value] of [
  ["ArrowUp","(old:1.1)"], ["ArrowRight","(old:1.2)"],
  ["ArrowLeft","(old:1.1)"], ["ArrowDown","old"], ["ArrowUp","(old:1.1)"],
]) {
  assert.equal(key(arrow),true);
  assert.equal(a.group.positive,value+", text");
}
hovered = null;
a.panel.children[0].children[0].fire("click");
assert.equal(a.group.positive,"text");
const b = mount(JSON.parse(JSON.stringify(a.group)));
assert.equal(b.panel.children[0].children[1].textContent,"(old:1.1)");
b.panel.children[1].children[1].fire("click");
const input = b.panel.children[1];
assert.ok(input.selected);
input.value = "draft";
input.fire("input");
assert.equal(b.group.positive,"draft");
input.fire("keydown",{key:"Escape"});
assert.equal(b.group.positive,"text");
input.value = "x, y";
input.fire("input");
assert.equal(b.group.positive,"text, x, y");
const dataTransfer = {types:[], setData(t){this.types=[t];}};
b.panel.children[1].fire("dragstart",{dataTransfer});
a.panel.fire("drop",{dataTransfer,ctrlKey:true});
assert.equal(a.group.positive,"text, text");
b.panel.children[2].fire("dragstart",{dataTransfer});
a.panel.fire("drop",{dataTransfer});
assert.equal(a.group.positive,"text, text, x");
assert.equal(b.group.positive,"text, y");
a.panel.children[3].fire("dragstart",{dataTransfer});
a.panel.fire("drop",{dataTransfer,target:a.panel.children[1]});
assert.equal(a.group.positive,"x, text, text");
b.replace("new");
assert.equal(b.group.positiveMuted,undefined);
b.mode.fire("click");
assert.equal(b.area.events.wheel,undefined);
assert.equal(key("ArrowRight"),false);
// Cross-side moves use the same editors for a pair and for separate groups.
const pair = {positive:"sky, (fog:0.8)", negative:"", positiveTagMode:true, negativeTagMode:true};
const pos = mount(pair);
const neg = mount(pair, "negative");
pos.panel.children[1].fire("dragstart", {dataTransfer});
neg.panel.fire("drop", {dataTransfer});
assert.equal(pair.positive, "sky");
assert.equal(pair.negative, "(fog:0.8)");
const other = mount({positive:"sun", positiveTagMode:true});
neg.panel.children[0].fire("dragstart", {dataTransfer});
other.panel.fire("drop", {dataTransfer, target:other.panel.children[0]});
assert.equal(pair.negative, "");
assert.equal(other.group.positive, "(fog:0.8), sun");
other.panel.children[0].fire("dragstart", {dataTransfer});
neg.panel.fire("drop", {dataTransfer, ctrlKey:true});
assert.equal(other.group.positive, "(fog:0.8), sun");
assert.equal(pair.negative, "(fog:0.8)");
neg.panel.children[0].children[0].fire("click");
neg.panel.children[0].fire("dragstart", {dataTransfer});
pos.panel.fire("drop", {dataTransfer});
assert.equal(pair.negativeMuted, undefined);
assert.equal(pair.negative, "");
assert.equal(pair.positive, "sky");
assert.deepEqual(pair.positiveMuted, [{index:1, text:"(fog:0.8)"}]);

// Simulate native deletion of a selected tag, then another empty Backspace.
const chain = mount({positive:"first, second, third", positiveTagMode:true});
const field = chain.panel.children.at(-1);
function backspace() {
  field.fire("keydown", {key:"Backspace"});
}
function eraseSelection() {
  assert.ok(field.selected);
  field.selected = false;
  field.value = "";
  field.fire("input");
}
for (const name of ["third", "second", "first"]) {
  backspace();
  assert.equal(field.value, name);
  eraseSelection();
}
backspace();
assert.equal(chain.group.positive, "");
assert.deepEqual(chain.panel.children, [field]);
field.value = "a, b, c";
field.fire("input");
chain.panel.children[1].children[1].fire("click");
eraseSelection();
backspace();
assert.equal(field.value, "a");
field.fire("keydown", {key:"Escape"});
assert.equal(chain.group.positive, "a, c");
// Field folding is visual only, independent per side and explicit choices survive reload.
function foldField(group, key) {
  const wrap = new Element(), area = new Element(), label = new Element();
  const classes = new Set();
  wrap.classList = {
    contains: c => classes.has(c),
    toggle: (c, on) => on ? classes.add(c) : classes.delete(c),
  };
  area.value = group[key] || "";
  label.textContent = key;
  const sync = attachFieldFold({wrap, label, area, group, key});
  const toggle = label.children[0];
  return {area, sync, click: () => toggle.fire("click"), summary: toggle.children[1]};
}
const foldingPair = {positive:"bright", negative:"", positiveTagMode:true};
const posField = foldField(foldingPair, "positive"), negField = foldField(foldingPair, "negative");
assert.equal(posField.sync(), false);
assert.equal(negField.sync(), true);
negField.area.value = "dark";
assert.equal(negField.sync(), false);
negField.area.value = "";
negField.sync();
negField.click();
posField.click();
assert.equal(posField.summary.textContent, "bright");
const restored = JSON.parse(JSON.stringify(serializeGroupForPersist(foldingPair)));
assert.equal(foldField(restored, "positive").sync(), true);
assert.equal(foldField(restored, "negative").sync(), false);
assert.equal(restored.positive, "bright");
assert.equal(restored.positiveTagMode, true);
assert.equal(foldField({negativeMuted:[{index:0,text:"old"}]}, "negative").sync(), false);
console.log("Tag editor and field folding checks passed");
