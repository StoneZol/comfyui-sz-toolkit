import { getConnectedLoraLoaders, targetLoader } from "./connections.js";
import { indexModels, resolveLink } from "./lora_links.js";

// All ownership is derived from the current graph. No global prompt or file state.
const providers = new WeakMap(), pending = new WeakSet();
function schedule(graph) {
  if (!graph || pending.has(graph)) return;
  pending.add(graph);
  queueMicrotask(() => {
    pending.delete(graph);
    reconcileGraph(graph);
  });
}

function reconcileGraph(graph) {
  const managers = [], loaders = new Map();
  for (const node of graph.nodes ?? graph._nodes ?? []) {
    const provider = providers.get(node);
    if (!provider) continue;
    if (provider.apply) loaders.set(node, {provider, requests:[]});
    else managers.push([node,provider]);
  }
  for (const [manager, provider] of managers) {
    const groups = provider.groups().filter(g => (g.loadedTitle || g.triggerLinked) &&
      Array.isArray(g.linkedLoras) && g.linkedLoras.length);
    const warnings = new Set();
    const running = manager.mode !== 2 && manager.mode !== 4;
    if (groups.length && provider.enabled()) {
      const connected = getConnectedLoraLoaders(manager);
      const target = loaders.get(targetLoader(manager, connected));
      if (!target) warnings.add(connected.length > 1 ?
        "Choose a Linked LoRAs target in this node’s settings." : "Connect an active SZ LoRA Loader to lora_stack.");
      else {
        const models = target.provider.models();
        const index = models && indexModels(models);
        for (const group of groups) {
          const enabled = running && group.enabled !== false;
          const owner = (manager.title || "Prompt Manager") + " #" + manager.id + " · " + (group.loadedTitle || group.title || "Triggers");
          for (const item of group.linkedLoras) {
            if (!item || typeof item.lora !== "string") continue;
            const model = index && resolveLink(item, index);
            if (!model && (index || !target.provider.exists(item.lora))) {
              warnings.add("Unavailable LoRA · " + item.lora);
              continue;
            }
            const link = {...item, lora:model?.filename || item.lora};
            target.requests.push({link, owner, enabled});
          }
        }
      }
    }
    provider.warn([...warnings].join("\n"));
  }
  for (const {provider, requests} of loaders.values()) provider.apply(requests);
}

export function registerLinks(node, provider) {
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
