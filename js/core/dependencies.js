import { getConnectedLoraLoaders, targetLoader, subscribe } from "./connections.js";
import { indexModels, resolveLink, pathKey } from "./lora_links.js";

// All ownership is derived from the current graph. No global prompt or file state.
const providers = new WeakMap(), pending = new WeakSet();
export function loaderModels(node) {
  return providers.get(node)?.models?.();
}

function schedule(graph) {
  if (!graph || pending.has(graph)) return;
  pending.add(graph);
  queueMicrotask(() => {
    if(pending.delete(graph))reconcileGraph(graph);
  });
}

// Both the live graph and a Producer shot resolve the same pair declarations.
// The caller chooses which loaders it owns and where to apply the requests.
export function resolveLinks(manager, groups, {enabled=true, accepts=()=>true, remap=link=>link}={}) {
  const connected=getConnectedLoraLoaders(manager);
  const target=targetLoader(manager,connected);
  const requests=[], warnings=new Set();
  const running=manager.mode!==2 && manager.mode!==4;
  const provider=providers.get(target);
  const models=enabled && target && provider?.models?.();
  const index=models && indexModels(models);
  for(const group of enabled?groups:[]){
    if(!(group.loadedTitle?.trim()||group.triggerLinked)||!Array.isArray(group.linkedLoras)||!group.linkedLoras.length)continue;
    if(!target){
      warnings.add(connected.length>1?"Choose a Linked LoRAs target in this node’s settings.":"Connect an active SZ LoRA Loader to lora_stack.");
      continue;
    }
    if(!accepts(target)){
      warnings.add("Enable LoRA Loader #"+target.id+" to apply linked LoRAs.");
      continue;
    }
    const active=running&&group.enabled!==false;
    const owner=(manager.title||"Prompt Manager")+" #"+manager.id+" · "+(group.loadedTitle||group.title||"Triggers");
    for(const raw of group.linkedLoras){
      if(!raw?.lora||typeof raw.lora!=="string")continue;
      const item=remap(raw,target);
      const model=index&&resolveLink(item,index);
      if(!model&&(index||provider?.exists?.(item.lora)===false)){
        warnings.add("Unavailable LoRA · "+item.lora);
        continue;
      }
      requests.push({link:{...item,lora:model?.filename||item.lora},owner,enabled:active,groupId:group.id});
    }
  }
  return {target,requests,warning:[...warnings].join("\n")};
}

export function activeLinks(plan,entries=[]){
  const paths=new Set(entries.filter(row=>row.enabled!==false).map(row=>pathKey(row.lora)));
  return new Set(plan.requests.filter(r=>r.enabled&&paths.has(pathKey(r.link.lora))).map(r=>r.groupId));
}

function updateBadges(provider){
  const plan=provider.plan;
  if(plan)provider.badges(activeLinks(plan,providers.get(plan.target)?.entries?.()));
}

// Finish the reactive part of a metadata import inside its undo boundary.
// The imported stack should not implicitly load a local parameter preset.
export function flushMetadataLinks(graph){
  if(pending.delete(graph))reconcileGraph(graph,true);
}

function reconcileGraph(graph,importing=false) {
  const managers = [], loaders = new Map();
  for (const node of graph.nodes ?? graph._nodes ?? []) {
    const provider = providers.get(node);
    if (!provider) continue;
    if (provider.apply) loaders.set(node, {provider, requests:[]});
    else managers.push([node,provider]);
  }
  for(const [manager,provider] of managers){
    const plan=resolveLinks(manager,provider.groups(importing),{enabled:provider.enabled(),accepts:n=>loaders.has(n)});
    loaders.get(plan.target)?.requests.push(...plan.requests);
    provider.warn(plan.warning);
    if(provider.badges)provider.plan=plan;
  }
  for (const {provider, requests} of loaders.values()) provider.apply(requests);
  for(const [,provider] of managers)updateBadges(provider);
}

export function registerLinks(node, provider) {
  if(provider.badges)subscribe(node,()=>updateBadges(provider));
  let graph = node.graph;
  const refresh = () => schedule(graph = node.graph || graph);
  providers.set(node, provider);
  for (const key of ["onAdded", "onConfigure", "onConnectionsChange", "onModeChange", "onRemoved"]) {
    const previous = node[key];
    node[key] = function (...args) {
      if (key === "onAdded") providers.set(node, provider);
      if (key === "onRemoved") providers.delete(node);
      const result = previous?.apply(this, args);
      refresh();
      return result;
    };
  }
  refresh();
  return refresh;
}
