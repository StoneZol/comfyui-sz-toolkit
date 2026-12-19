import { isStack, notifyConnections } from "../../core/connections.js";
export { connectedStacks } from "../../core/connections.js";

const TYPE = "SZ_LORA_STACK";

export function bindStackInputs(node) {
  let queued = false;
  function refresh() {
    if (queued) return;
    queued = true;
    // Wait until LiteGraph has restored links or finished the disconnect.
    queueMicrotask(() => {
      const slots = node.inputs.filter(isStack);
      const empty = slots.filter(s => s.link == null);
      for (const extra of empty.slice(1).reverse()) node.removeInput(node.inputs.indexOf(extra));
      if (!empty.length) {
        let n = 1;
        const name = () => n === 1 ? "lora_stack" : "lora_stack_" + n;
        while (slots.some(s => s.name === name())) n++;
        node.addInput(name(), TYPE, { shape: 7 });
      }
      queued = false;
      notifyConnections(node);
    });
  }
  for (const key of ["onConnectionsChange", "onConfigure"]) {
    const previous = node[key];
    node[key] = function (...args) {
      const result = previous?.apply(this, args);
      refresh();
      return result;
    };
  }
  refresh();
}



export function resolveStacks(groups, models) {
  const path = name => name.replaceAll("\\", "/");
  const files = new Map(models.map(m => [path(m.filename), m]));
  // Only deduplicate the picker. Keep the loader stacks and catalog intact.
  const seen = new Map();
  const result = [];
  for (const group of groups) {
    const rows = [];
    const source = group.title + " #" + group.id;
    for (const entry of group.entries) {
      const filename = path(entry.lora);
      const model = files.get(filename);
      const key = model?.hash ? "sha:" + model.hash : "path:" + filename;
      const previous = seen.get(key);
      if (previous) {
        if (!previous.loaderNames.includes(source)) previous.loaderNames.push(source);
        continue;
      }
      const row = {
        filename, model_type: "loras", civitai_model_name: entry.civitaiName,
        trained_words: [], ...model, loaderNames: [source],
      };
      seen.set(key, row);
      rows.push(row);
    }
    if (rows.length) result.push({ ...group, rows });
  }
  return result;
}
