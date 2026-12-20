// Bind to the receiving widget. Never persist its options or a graph object.
export { MAX_FIELDS as LIMIT } from "./fields.js";
const supported = new Set(["INT","FLOAT","BOOLEAN","STRING","COMBO"]);
const scalar = v => typeof v === "string" || typeof v === "boolean" || Number.isFinite(v);

export function describe(target, slot) {
  const input = target?.inputs?.[slot];
  if (!input) return null;
  const name = input.widget?.name || input.name;
  const widget = target.widgets?.find(w => w.name === name);
  const defs = target.constructor?.nodeData?.input;
  let spec;
  try { spec = globalThis.comfyAPI?.widgetInputs?.getWidgetConfig?.(input); } catch {}
  if (!spec || spec[0] === "*") spec = defs?.required?.[name] || defs?.optional?.[name];
  const options = {...spec?.[1], ...widget?.options};
  let choices = widget?.options?.values ?? options.options ?? (Array.isArray(spec?.[0]) ? spec[0] : input.type);
  if (typeof choices === "function") {
    try { choices = choices.call(widget); } catch { choices = null; }
  }
  let type = Array.isArray(input.type) ? "COMBO" : input.type;
  if (!type || type === "*") type = Array.isArray(spec?.[0]) ? "COMBO" : spec?.[0];
  if (!supported.has(type)) return null;
  const id = JSON.stringify([target.id, target.comfyClass || target.type, name]);
  const result = {id, name, type, value:widget?.value ?? options.default};
  if (type==="INT" && ["seed","noise_seed"].includes(name)) {
    const control=widget?.linkedWidgets?.find(w=>w.name==="control_after_generate") ??
      target.widgets?.find(w=>w.name==="control_after_generate");
    result.initialMode=control?.value;
  }
  if (type === "COMBO") {
    if (!Array.isArray(choices) || !choices.length || !choices.every(scalar)) return null;
    result.choices = [...new Set(choices)];
    result.value ??= choices[0];
    if (!scalar(result.value)) return null;
  } else if (type === "BOOLEAN") result.value ??= false;
  else if (type === "STRING") result.value ??= "";
  else {
    // Comfy's numeric canvas widget can store step in tenths of a display unit.
    result.min = Number.isFinite(options.min) ? options.min : -Number.MAX_VALUE;
    result.max = Number.isFinite(options.max) ? options.max : Number.MAX_VALUE;
    result.step = spec?.[1]?.step || options.step2 || options.step || (type === "INT" ? 1 : 0.01);
    result.value ??= Math.max(result.min, Math.min(result.max, 0));
  }
  return result;
}

export function accepts(field, value) {
  if (field.unresolved) return false;
  switch(field.type) {
    case "INT": return Number.isSafeInteger(value) && value >= field.min && value <= field.max;
    case "FLOAT": return Number.isFinite(value) && value >= field.min && value <= field.max;
    case "BOOLEAN": return typeof value === "boolean";
    case "STRING": return typeof value === "string";
    case "COMBO": return field.choices.includes(value);
    default: return false;
  }
}

export function common(a,b) {
  if (!a || !b || a.unresolved || a.type !== b.type) return null;
  const field = {...a};
  if (a.choices) {
    const allowed = new Set(b.choices);
    field.choices = a.choices.filter(v=>allowed.has(v));
    if (!field.choices.length) return null;
  }
  if (a.min != null) {
    field.min = Math.max(a.min,b.min);
    field.max = Math.min(a.max,b.max);
    if (field.min > field.max) return null;
  }
  return field;
}

export function linksAt(node,index) {
  const graph = node.graph;
  return Array.from(node.outputs[index]?.links || [], id =>
    graph.getLink?.(id) ?? graph.links?.get?.(id) ?? graph.links?.[id]).filter(Boolean);
}

// Snapshot before moving anything. New LiteGraph indexes by origin_slot;
// older versions carry the link ID array on the output object itself.
export function reorder(node, fields, next) {
  const indexes = next.map(field=>fields.indexOf(field));
  if (indexes.every((v,i)=>i===v)) return;
  if (indexes.length!==fields.length || indexes.includes(-1) || new Set(indexes).size!==fields.length)
    throw Error("Invalid output order");
  const slots = indexes.map(i=>node.outputs[i]);
  const wires = indexes.map(i=>linksAt(node,i));
  const floating = [...(node.graph?.floatingLinks?.values?.() || [])]
    .filter(link=>link.origin_id===node.id && indexes.includes(link.origin_slot))
    .map(link=>[link,indexes.indexOf(link.origin_slot)]);
  node.outputs.splice(0, slots.length, ...slots);
  wires.forEach((links,i)=>links.forEach(link=>{if(link.origin_slot!==i) link.origin_slot=i;}));
  for (const [link,i] of floating) link.origin_slot=i;
  node.setDirtyCanvas(true,true);
}

export function record({id,name,type,value,mode}) {
  return {id,name,type,value,...(mode?{mode}:{})};
}

export function stateFor(name,fields,old) {
  const present = new Set(fields.map(f=>f.id));
  return {name, fields:[...fields.map(record), ...(old?.fields || []).filter(f=>!present.has(f.id))]};
}

export function applyState(fields,state) {
  const saved = new Map(state.fields.map(f=>[f.id,f]));
  const matches = new Map();
  for (const field of fields) {
    const item = saved.get(field.id);
    if (!item || item.type!==field.type) continue;
    field.name=item.name;
    field.value=item.value;
    if (field.mode) field.mode=item.mode || "fixed";
    matches.set(item.id,field);
  }
  return [...state.fields.map(item=>matches.get(item.id)).filter(Boolean),
    ...fields.filter(f=>!matches.has(f.id))];
}
