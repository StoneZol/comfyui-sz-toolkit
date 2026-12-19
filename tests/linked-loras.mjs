import assert from "node:assert/strict";
import {registerLinks} from "../js/core/dependencies.js";
import {reconcile, indexModels, resolveLink} from "../js/core/lora_links.js";
import {notifyConnections, subscribe} from "../js/core/connections.js";
import {serializeLorasData, parseLorasData} from "../js/lora/ullc/presets_data.js";

const link = (lora,weight=1) => ({lora, strengthModel:weight,strengthClip:0.6});
const rows = [{...link("a",0.1),enabled:false}, {...link("style"),enabled:true},
  {...link("b",0.2),enabled:false}, {...link("c",0.3),enabled:false}];
const requests = ["b","a","new"].map(lora=>({link:link(lora),owner:"A"}));
const applied = reconcile(rows, requests);
assert.deepEqual(applied.map(r=>r.lora), ["style","c","b","a","new"]);
assert.deepEqual(reconcile(applied, requests),applied);
const restored = parseLorasData(serializeLorasData(applied)).entries;
assert.deepEqual(reconcile(restored,[]),rows);
assert.deepEqual(reconcile(reconcile(restored,requests.slice(1)),[]),rows);
const manual = reconcile(rows,[{link:link("style",0.5),owner:"A"}]);
assert.equal(manual[1].strengthModel,1);
assert.ok(manual[1].szLink.manual);
assert.ok(!("conflict" in manual[1].szLink));
assert.deepEqual(reconcile(manual,[]),rows);
const models = [{filename:"new",hash:"abc"},{filename:"old",hash:"def"}];
assert.equal(resolveLink({lora:"old",hash:"abc"},indexModels(models)),models[0]);
assert.equal(resolveLink({lora:"old",hash:"wrong"},indexModels(models)),null);

const graph={nodes:[]};
function loader(id) {
  const node={type:"SZLoRALoader", id, graph, rows:[]};
  graph.nodes.push(node);
  registerLinks(node,{models:()=>models, apply(req){node.rows=reconcile(node.rows,req)}});
  return node;
}
function manager(id, targets, weight) {
  const group={loadedTitle:"Djitri",linkedLoras:[link("new",weight)]};
  const node={type:"SZPromptManager", id, graph, group, properties:{},
    getInputNode(i){return targets[i]},
    inputs:targets.map((_,i)=>({name:i?"lora_stack_"+(i+1):"lora_stack",type:"SZ_LORA_STACK",link:i}))};
  graph.nodes.push(node);
  node.refresh=registerLinks(node,{groups:()=>[group],enabled:()=>true,warn:text=>node.warning=text});
  return node;
}
const a=loader(1), b=loader(2), m=manager(3,[a,b],0.7);
await Promise.resolve();
assert.match(m.warning,/Choose/);
assert.equal(a.rows.length+b.rows.length,0);
m.properties.sz_lora_target="2";
m.refresh();
const n=manager(4,[b],0.9);
await Promise.resolve();
assert.equal(a.rows.length,0);
assert.equal(b.rows.length,1);
assert.equal(b.rows[0].szLink.owners.length,2);
assert.equal(b.rows[0].strengthModel,0.7);
assert.ok(!("conflict" in b.rows[0].szLink));
let count=0;
const off=subscribe(m,()=>count++);
notifyConnections(b); off(); notifyConnections(b);
assert.equal(count,1);
m.group.enabled=false;
m.refresh();
await Promise.resolve();
assert.equal(b.rows[0].strengthModel,0.9);
assert.equal(b.rows[0].szLink.owners.length,1);
n.onRemoved();
graph.nodes.pop();
await Promise.resolve();
assert.equal(b.rows.length,0);
m.group.enabled=true;
m.group.linkedLoras=[link("missing")];
m.refresh();
await Promise.resolve();
assert.match(m.warning,/missing/);
assert.equal(b.rows.length,0);
m.group.linkedLoras=[link("new")];
m.refresh();
await Promise.resolve();
m.inputs[1].link=null;
m.onConnectionsChange();
await Promise.resolve();
assert.equal(a.rows.length,1);
assert.equal(b.rows.length,0);
// Remove the managed row and explicitly reload the very same pair twice.
a.rows.splice(0,1);
for (let i=0; i<2; i++) {
  m.refresh();
  await Promise.resolve();
  assert.deepEqual(a.rows.map(row=>row.lora),["new"]);
}
m.group.loadedTitle="";
m.refresh();
await Promise.resolve();
assert.equal(a.rows.length,0);
console.log("Linked LoRAs: graph isolation, shared owners, weight priority, moves, detach and workflow restore passed");
