import { parseLorasData } from "../../lora/ullc/presets_data.js";

const TYPE = "SZ_LORA_STACK";
const isStack = input => input.type === TYPE && /^lora_stack(?:_\d+)?$/.test(input.name);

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

export function connectedStacks(node) {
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
    const raw = source.widgets?.find(w => w.name === "loras_data")?.value;
    const { entries } = parseLorasData(raw);
    const clip = source.inputs?.some(s => s.name === "clip" && s.link != null);
    const active = entries.filter(e => e?.lora && e.enabled !== false &&
      (Number(e.strengthModel ?? e.strength ?? 1) !== 0 ||
       (clip && Number(e.strengthClip ?? e.strength ?? 1) !== 0)));
    groups.push({ id: source.id, title: source.title || "SZ LoRA Loader", entries: active });
  });
  return groups;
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
