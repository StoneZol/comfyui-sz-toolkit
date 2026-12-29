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
    const step = spec?.[1]?.step || options.step2 || options.step;
    // Keep fine controls precise even when other widgets (e.g. CFG) use coarse steps.
    if (type === "INT") result.step = step || 1;
    else result.step = Number.isFinite(step) && step > 0 ? Math.min(step, 0.1) : 0.1;
    result.value ??= Math.max(result.min, Math.min(result.max, 0));
  }
  return result;
}

export function accepts(field, value) {
  if (field.unresolved) return false;
  switch(field.type) {
    case "INT": return Number.isSafeInteger(value) && value >= (field.min??-Infinity) && value <= (field.max??Infinity);
    case "FLOAT": return Number.isFinite(value) && value >= (field.min??-Infinity) && value <= (field.max??Infinity);
    case "BOOLEAN": return typeof value === "boolean";
    case "STRING": return typeof value === "string";
    case "COMBO": return field.choices?.includes(value)??scalar(value);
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

// Only data inputs are transparent. Switch.enabled is an ordinary BOOLEAN.
export function routedOutputs(node,slot) {
  const name=node?.inputs?.[slot]?.name;
  const match=/^in_(\d+)$/.exec(name);
  if(!match)return null;
  const i=Number(match[1]);
  switch(node.comfyClass??node.type){
    case "SZRelay": return [i-1];
    case "SZSwitch": return [i*2-1,i*2];
    default: return null;
  }
}

export function parameterLinks(node,index) {
  const result=[], seen=new Set();
  function visit(wire){
    if(seen.has(wire.id))return;
    seen.add(wire.id);
    const target=node.graph.getNodeById(wire.target_id);
    const outputs=routedOutputs(target,wire.target_slot);
    if(!outputs)result.push(wire);
    else for(const i of outputs)linksAt(target,i).forEach(visit);
  }
  linksAt(node,index).forEach(visit);
  return result;
}

export function notifyParameterSources(node,seen=new Set()){
  if(seen.has(node))return;
  seen.add(node);
  for(const input of node.inputs){
    if(input.link==null||!input.name.startsWith("in_"))continue;
    const graph=node.graph;
    const wire=graph?.getLink?.(input.link)??graph?.links?.get?.(input.link)??graph?.links?.[input.link];
    if(!wire)continue;
    const source=graph.getNodeById(wire.origin_id);
    if(source?.szRefreshParameters)source.szRefreshParameters();
    else if(source?.szSyncRouting)notifyParameterSources(source,seen);
  }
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
  const ids=new Map();
  if(old)for(const [item,f] of resolveState(fields,old).pairs)ids.set(f,item.id);
  const saved=fields.map(f=>({...record(f),id:ids.get(f)??f.id}));
  const present=new Set(saved.map(f=>f.id));
  return {name, fields:[...saved, ...(old?.fields || []).filter(f=>!present.has(f.id))]};
}

// User-facing aliases can change. Match the actual widget name encoded in
// [node id, class, input name], reserving exact bindings before any fallback.
function socketKey(field) {
  try {
    const binding=JSON.parse(field.id);
    if(Array.isArray(binding)&&typeof binding[2]==="string"&&binding[2])
      return field.type+"/"+binding[2];
  } catch {}
  return null;
}

export function resolveState(fields,state,locked=()=>false) {
  const pairs=new Map(), ambiguous=new Map();
  const byId=new Map(fields.map(f=>[f.id,f]));
  const reserved=new Set();
  const compatible=(f,item)=>f.type===item.type&&!locked(f)&&!item.invalid&&accepts(f,item.value);
  const pending=[];
  for(const item of state.fields){
    const field=byId.get(item.id);
    if(!field){pending.push(item);continue;}
    reserved.add(field);
    if(compatible(field,item))pairs.set(item,field);
  }
  const groups=new Map();
  for(const f of fields){
    const key=socketKey(f);
    if(!key||reserved.has(f))continue;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(f);
  }
  const candidates=new Map(),uses=new Map();
  for(const item of pending){
    const key=socketKey(item);
    const options=(groups.get(key)??[]).filter(f=>compatible(f,item));
    if(Object.hasOwn(state.routes??{},item.id)){
      const selected=options.find(f=>f.id===state.routes[item.id]);
      if(selected&&!reserved.has(selected)){pairs.set(item,selected);reserved.add(selected);}
      continue;
    }
    candidates.set(item,options);
    for(const f of options)uses.set(f,(uses.get(f)??0)+1);
  }
  for(const [item,options] of candidates){
    const free=options.filter(f=>!reserved.has(f));
    if(free.length===1&&uses.get(free[0])===1)pairs.set(item,free[0]);
    else if(free.length)ambiguous.set(item,free);
  }
  return {pairs,ambiguous};
}

export function applyState(fields,state,locked) {
  const {pairs}=resolveState(fields,state,locked);
  const matched=new Set(pairs.values());
  for (const [item,field] of pairs) {
    field.name=item.name;
    field.value=item.value;
    if (field.mode) field.mode=item.mode || "fixed";
  }
  return [...state.fields.map(item=>pairs.get(item)).filter(Boolean),
    ...fields.filter(f=>!matched.has(f))];
}
