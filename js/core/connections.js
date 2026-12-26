import { parseLorasData } from "../lora/ullc/presets_data.js";

const TYPE = "SZ_LORA_STACK";
export const isStack = input => input.type === TYPE && /^lora_stack(?:_\d+)?$/.test(input.name);

export function getConnectedLoraLoaders(node) {
  const groups = [];
  const seen = new Set();
  node?.inputs?.forEach((input, slot) => {
    if (!isStack(input) || input.link == null) return;
    let source = node.getInputNode(slot);
    const visited = new Set();
    while (source?.type === "Reroute" && !visited.has(source)) {
      visited.add(source);
      source = source.getInputNode(0);
    }
    if (!source || (source.comfyClass ?? source.type) !== "SZLoRALoader" ||
        seen.has(source) || source.mode === 2 || source.mode === 4) return;
    seen.add(source);
    groups.push(source);
  });
  return groups;
}

export function connectedStacks(node, includeInactive = false, resolveEntries = null) {
  return getConnectedLoraLoaders(node).map(source => {
    const raw = source.widgets?.find(w => w.name === "loras_data")?.value;
    const entries = resolveEntries?.(source) ?? parseLorasData(raw).entries;
    const clip = source.inputs?.some(s => s.name === "clip" && s.link != null);
    const active = entries.filter(e => e?.lora && e.enabled !== false &&
      (Number(e.strengthModel ?? e.strength ?? 1) !== 0 ||
       (clip && Number(e.strengthClip ?? e.strength ?? 1) !== 0)));
    return { id: source.id, title: source.title || "SZ LoRA Loader", entries: includeInactive ? entries.filter(e => e?.lora) : active };
  });
}

// Read links from the current graph only. Reroutes and shared sources are
// resolved by the same traversal used by the trigger picker.
export function getConnectedPromptManagers(loader) {
  return (loader.graph?.nodes ?? loader.graph?._nodes ?? []).filter(node =>
    (node.comfyClass ?? node.type) === "SZPromptManager" &&
    getConnectedLoraLoaders(node).includes(loader));
}

export function targetLoader(manager, loaders = getConnectedLoraLoaders(manager)) {
  if (loaders.length === 1) return loaders[0];
  return loaders.find(loader => String(loader.id) === String(manager.properties?.sz_lora_target));
}

const subscriptions = new WeakMap();
export function subscribe(node, listener) {
  if (!subscriptions.has(node)) subscriptions.set(node, new Set());
  const listeners = subscriptions.get(node);
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function notifyConnections(node) {
  for (const listener of subscriptions.get(node) || []) listener();
  if ((node.comfyClass ?? node.type) !== "SZLoRALoader") return;
  for (const manager of node.graph?.nodes ?? node.graph?._nodes ?? []) {
    if (!subscriptions.has(manager) || !["SZPromptManager","SZValuePresets"].includes(manager.comfyClass ?? manager.type) ||
        !getConnectedLoraLoaders(manager).includes(node)) continue;
    for (const listener of subscriptions.get(manager) || []) listener(node);
  }
}
