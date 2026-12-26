import assert from "node:assert/strict";
import {bindOwnership} from "../js/production/ownership.js";

class Element {
  children=[];
  classList=new Set();
  constructor(){
    this.classList.contains=this.classList.has;
    this.classList.remove=this.classList.delete;
  }
  append(child){
    if(typeof child==="string"){this.text=child;return;}
    this.children.push(child);
    child.remove=()=>this.children.splice(this.children.indexOf(child),1);
  }
}
globalThis.document={createElement:()=>new Element()};
const graph={}, host=new Element(), editor=new Element(), previouslyLocked=new Element();
previouslyLocked.inert=true;
host.append(editor);
host.append(previouslyLocked);
const field={options:{values:["A","B"]},value:"A",disabled:false,hidden:false};
const original=structuredClone(field);
let opened, changes=0, source=null;
const producer={id:62,type:"SZProducer",graph,szpOpen(){opened=this.id;}};
const wire={name:"producer",type:"SZ_PROJECT",link:null};
const node={graph,inputs:[wire],szpHost:host,szpNativeFields:[field],getInputNode:()=>source,
  onConnectionsChange(){changes++;return 13;}};
bindOwnership(node);
await Promise.resolve();
assert.equal(host.children.length,2);
wire.link=22;
source=producer;
assert.equal(node.onConnectionsChange(),13);
node.onConfigure();
await Promise.resolve();
assert.equal(changes,1);
assert.ok(host.classList.has("szp-owned"));
assert.ok(editor.inert&&field.hidden&&field.disabled);
assert.equal(field.value,"A");
assert.equal(host.children.length,3);
host.children[2].onclick();
assert.equal(opened,62);
wire.link=null;
node.onConnectionsChange();
await Promise.resolve();
assert.deepEqual(field,original);
assert.equal(host.children.length,2);
assert.equal(editor.inert,false);
assert.equal(previouslyLocked.inert,true);
wire.link=23;
source={type:"Reroute",graph,getInputNode:()=>producer};
node.onConfigure();
await Promise.resolve();
assert.ok(host.classList.has("szp-owned"));
node.onRemoved();
await Promise.resolve();
assert.equal(host.classList.has("szp-owned"),false);
assert.deepEqual(field,original);
node.onAdded();
await Promise.resolve();
assert.ok(host.classList.has("szp-owned"));
console.log("Producer lock, node restoration, reroute, lifecycle and preserved widgets passed");
