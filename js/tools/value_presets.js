import { app } from "../../../scripts/app.js";
import { registerNode, toolbarButton } from "../ui.js";
import { injectStyles } from "./sp/styles.js";
import { SAVE_ICON_SVG } from "./sp/icons.js";
import { makeFieldOrderControls, dropItemById, moveItemToIndex, typeBadgeClass } from "./vp/fields.js";
import { hideDataWidget } from "./vp/shadow_fields.js";
import { LIMIT, accepts, applyState, common, describe, linksAt, record, reorder } from "./vp/bindings.js";
import { button, element, library, saveState } from "./vp/build_library.js";

injectStyles("sz-size-presets-styles");

const empty = '{"version":2,"fields":[]}';

function read(raw) {
  try {
    const data=JSON.parse(raw);
    const list=Array.isArray(data)?data:data.fields;
    return list.slice(0,LIMIT).map(f=>({...f,value:Array.isArray(f.value)?f.value.join(", "):f.value}));
  } catch { return []; }
}

const MIN_WIDTH=440;

function decimals(value) {
  const [base,exp="0"]=String(value).split("e");
  return Math.max(0,(base.split(".")[1]?.length || 0)-Number(exp));
}

function numericControl(input,field,commit) {
  const wrap=element("div","szvp-number");
  const step=field.type==="INT"?Math.max(1,Math.round(field.step)):field.step;
  input.step=step;
  input.title="Drag left or right · Click to type · Step "+step;

  function adjust(start,ticks) {
    const precision=Math.min(100,Math.max(decimals(start),decimals(step)));
    const next=Number((start+ticks*step).toFixed(precision));
    const value=Math.min(field.max,Math.max(field.min,next));
    if (!accepts(field,value)) return;
    input.value=value;
    if (value!==field.value) commit(value);
  }

  let drag=null;
  input.onpointerdown=e=>{
    if (e.button!==0 || drag) return;
    e.preventDefault();
    e.stopPropagation();
    input.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,start:field.value,moved:false,ticks:0};
  };
  input.onpointermove=e=>{
    if (drag?.id!==e.pointerId) return;
    const dx=e.clientX-drag.x;
    if (!drag.moved && Math.abs(dx)<4) return;
    drag.moved=true;
    const ticks=Math.round(dx/6);
    if (ticks===drag.ticks) return;
    drag.ticks=ticks;
    adjust(drag.start,ticks);
  };
  input.onpointerup=e=>{
    if (drag?.id!==e.pointerId) return;
    const click=!drag.moved;
    drag=null;
    input.releasePointerCapture(e.pointerId);
    if (click) {
      input.focus({preventScroll:true});
      input.select();
    }
  };
  input.onpointercancel=input.onlostpointercapture=e=>{
    if (drag?.id===e.pointerId) drag=null;
  };
  function arrow(label,direction) {
    const btn=button(label,()=>adjust(field.value,direction),"szvp-number-step");
    btn.setAttribute("aria-label",(direction<0?"Decrease ":"Increase ")+field.name);
    return btn;
  }
  wrap.append(arrow("−",-1),input,arrow("+",1));
  return wrap;
}

function valueWidget(field,commit) {
  if (field.unresolved) return element("span","szvp-field-value","Unavailable");
  const numeric=field.type==="INT" || field.type==="FLOAT";
  const input=element(field.choices?"select":"input","szvp-field-value");
  if (field.choices) {
    if (!accepts(field,field.value)) input.add(new Option("Unavailable: "+field.value,"",true,true));
    field.choices.forEach((v,i)=>input.add(new Option(String(v),String(i),false,v===field.value)));
    input.onchange=()=>{if(input.value!=="") commit(field.choices[Number(input.value)]);};
  } else if (field.type==="BOOLEAN") {
    input.type="checkbox";
    input.checked=field.value;
    input.onchange=()=>commit(input.checked);
  } else {
    input.type=numeric?"number":"text";
    input.value=field.value;
    if (numeric) {
      input.min=field.min;
      input.max=field.max;
    }
    input.oninput=()=>{
      const v=numeric?input.valueAsNumber:input.value;
      if (accepts(field,v)) commit(v);
    };
    input.onchange=()=>{input.value=field.value;};
    input.onkeydown=e=>{if(e.key==="Enter") input.blur();};
  }
  input.setAttribute("aria-label",field.name);
  return numeric?numericControl(input,field,commit):input;
}

export function mountParameters(node) {
  node.properties ??= {};
  let data=node.widgets?.find(w=>w.name==="fields_json") || node.addWidget("text","fields_json",empty,()=>{},{});
  hideDataWidget(data);
  let fields=[], pending=read(data.value), queued=false, syncing=false;
  let build=null, index=0;
  const current=()=>build?.states[index];
  const root=element("div","szsp-root szvp-parameters");
  root.addEventListener("pointerdown",e=>e.stopPropagation());
  root.addEventListener("wheel",e=>e.stopPropagation());
  root.addEventListener("keydown",e=>e.stopPropagation());
  const bar=element("div","szsp-header-row");
  const preset=button("Load preset",()=>browse(preset),"szsp-load-btn");
  const manager=toolbarButton("library","Manage parameter presets");
  manager.onclick=()=>browse(manager);
  const save=button("",()=>saveState(save,build,current(),()=>fields,load),"szsp-save-btn");
  save.innerHTML=SAVE_ICON_SVG+"<span>Save state</span>";
  bar.append(preset,save,manager);
  const nav=element("div","szvp-state-line");
  const selector=element("select","szsp-popup-input");
  selector.setAttribute("aria-label","Parameter state");
  selector.onchange=()=>load(build,Number(selector.value));
  const cycle=delta=>load(build,(index+delta+build.states.length)%build.states.length);
  const clear=button("×",()=>load(null));
  clear.title="Detach preset and keep values";
  const reset=button("↺",()=>load(build,index));
  reset.title="Restore current state";
  nav.append(button("‹",()=>cycle(-1)),selector,button("›",()=>cycle(1)),reset,clear);
  const rows=element("div","szvp-fields");
  const note=element("small","szvp-notice");
  root.append(bar,nav,rows,note);
  const ui=node.addDOMWidget("sz_value_ui","div",root,{serialize:false,hideOnZoom:false});
  const height=()=>42+(build?34:0)+fields.length*34+(note.hidden?0:30);
  if (ui) {
    ui.serialize=false;
    ui.options={...ui.options,serialize:false,hideInPanel:true,getMinHeight:height};
    ui.computeSize=width=>[width||MIN_WIDTH,height()];
    ui.computeLayoutSize=()=>({minHeight:height(),minWidth:MIN_WIDTH});
  }

  function browse(anchor) {
    library(anchor,()=>fields,load,(id,next)=>{
      if (build?.id!==id) return;
      const at=next?.states.findIndex(s=>s.name===current()?.name) ?? -1;
      build=next || null;
      index=Math.max(0,at);
      persist(); paint();
    });
  }

  function persist() {
    data.value=JSON.stringify({version:2,fields:fields.map(f=>({
      ...record(f), ...(accepts(f,f.value)?{}:{invalid:true})
    }))});
    // State snapshots travel with workflows. The execution payload only contains live values.
    node.properties.szParameterPreset=build?{build,index}:null;
    node.setDirtyCanvas(true,true);
  }

  const targetLabels=[];
  function labelOutputs() {
    fields.forEach((f,i)=>{
      const out=node.outputs[i];
      // Resolve live destinations, not the original binding ID saved in a state.
      const destinations=new Map();
      const details=linksAt(node,i).map(({target_id:id,target_slot:slot})=>{
        const target=node.graph.getNodeById(id);
        const title=target?.title || target?.comfyClass || target?.type || "Node";
        const label=title+" #"+id;
        destinations.set(id,label);
        return label+" · "+(target?.inputs?.[slot]?.name || f.name);
      });
      const first=destinations.values().next().value;
      const more=destinations.size>1?" +"+(destinations.size-1):"";
      targetLabels[i]=first?"#"+destinations.keys().next().value+more:"—";
      out.name=f.name;
      out.label=first ? first+more+" · "+f.name : f.name;
      out.tooltip=details.join("\n");
      out.type=f.type;
    });
    const plus=node.outputs[fields.length];
    if (plus) {
      plus.name=plus.label="+ Connect parameter";
      plus.type="*";
      plus.tooltip="";
    }
  }

  function sort(next) {
    reorder(node,fields,next);
    fields=next;
    labelOutputs();
    persist();
    paint();
    node.graph?.change?.();
  }

  function load(next,i=0) {
    build=next;
    index=i;
    sort(build?applyState(fields,current()):fields);
  }

  function updateStatus() {
    const invalid=fields.filter(f=>!accepts(f,f.value));
    const missing=current()?.fields.filter(s=>!fields.some(f=>f.id===s.id && f.type===s.type)).length || 0;
    note.textContent=invalid.length?"Check: "+invalid.map(f=>f.name).join(", "):
      !fields.length?"Connect + to a number, switch, text or dropdown input.":
      missing?missing+" disconnected · skipped":"";
    note.hidden=!note.textContent;
    save.disabled=!fields.length || !!invalid.length;
    const visible=current()?.fields.filter(s=>fields.some(f=>s.id===f.id && s.type===f.type));
    const dirty=visible && fields.some((f,i)=>!visible[i] || visible[i].id!==f.id ||
      visible[i].value!==f.value || visible[i].name!==f.name);
    preset.textContent=build?build.name+(dirty?" *":""):"Load preset";
    preset.title=preset.textContent;
  }

  function paint() {
    nav.hidden=!build;
    selector.replaceChildren();
    build?.states.forEach((s,i)=>selector.add(new Option(s.name,String(i),false,i===index)));
    rows.replaceChildren();
    fields.forEach((f,i)=>{
      const row=element("div","szvp-field-row");
      const order=makeFieldOrderControls({index:i,id:f.id,
        onReorder:(_,pos)=>{if(pos!==i) sort(moveItemToIndex(fields,i,pos));},
        onDrop:(from,to,after)=>sort(dropItemById(fields,from,to,after))});
      order.wireRowDrop(row);
      const target=element("span","szvp-target-id",targetLabels[i]);
      target.title=node.outputs[i].tooltip;
      const name=element("input","szvp-field-name");
      name.value=f.name;
      name.maxLength=80;
      name.title=node.outputs[i].tooltip;
      name.onchange=()=>{
        f.name=name.value.trim() || f.name;
        name.value=f.name;
        labelOutputs();persist();updateStatus();
      };
      const badge=element("span",typeBadgeClass(f.type),f.type);
      const control=valueWidget(f,v=>{
        f.value=v;
        row.classList.remove("invalid");
        persist();updateStatus();
      });
      row.classList.toggle("invalid",!accepts(f,f.value));
      row.append(order.dragHandle,order.pos,target,name,badge,control);
      rows.append(row);
    });
    updateStatus();
    const h=Math.max(node.computeSize?.()[1] || 0, height()+46+node.outputs.length*21);
    node.setSize([Math.max(MIN_WIDTH,node.size?.[0] || 0),h]);
  }

  // Wait until LiteGraph has finished updating both endpoints. In particular a
  // reconnect emits a disconnect first, and workflow restore adds many links.
  function reconcile() {
    if (syncing || !node.graph) return;
    syncing=true;
    try {
      const next=[];
      const remove=[];
      for (let i=0;i<node.outputs.length;i++) {
        const links=linksAt(node,i);
        if (!links.length) {remove.push(i); continue;}
        const targetSpecs=links.map(link=>describe(node.graph.getNodeById(link.target_id),link.target_slot));
        const field=targetSpecs.reduce(common);
        const old=fields[i] || pending[i];
        if (!field) {
          // A custom widget may be unavailable on restore. Keep the wire and
          // fail visibly rather than sending an unrelated parameter.
          next.push({id:old?.id || "unknown:"+i,name:old?.name || "Unsupported",
            type:old?.type || "STRING",value:old?.value ?? "",unresolved:true});
          continue;
        }
        if (old && old.type===field.type && !old.unresolved) {
          field.id=old.id || field.id;
          field.name=old.name || field.name;
          field.value=old.value;
        } else {
          const saved=current()?.fields.find(s=>s.id===field.id && s.type===field.type);
          if (saved) {field.name=saved.name;field.value=saved.value;}
        }
        next.push(field);
      }
      pending=[];
      // Remove only empty slots, descending. LiteGraph shifts all later wires.
      const spare=next.length<LIMIT;
      for (const i of remove.reverse()) {
        if (spare && i===node.outputs.length-1 && i===next.length) continue;
        node.removeOutput(i);
      }
      fields=next;
      if (spare && node.outputs.length===fields.length) node.addOutput("+ Connect parameter","*");
      labelOutputs();
      persist();
      paint();
    } finally {syncing=false;}
  }
  function schedule() {
    if (queued || syncing) return;
    queued=true;
    queueMicrotask(()=>{
      queued=false;
      if (!node.graph) return;
      if (app.configuringGraph===true || node.graph._is_configuring===true) {
        requestAnimationFrame(schedule);
        return;
      }
      reconcile();
    });
  }

  const connect=node.onConnectOutput;
  node.onConnectOutput=function(slot,type,input,target,targetSlot) {
    if (connect?.apply(this,arguments)===false) return false;
    const desc=describe(target,targetSlot);
    if (!desc) {
      note.textContent="Unsupported input. Connect a scalar widget with readable options.";
      note.hidden=false;
      return false;
    }
    const existing=fields[slot];
    if (!existing) return slot<LIMIT && !fields.some(f=>f.id===desc.id);
    const merged=common(existing,desc);
    return !!merged && accepts(merged,existing.value);
  };
  const changed=node.onConnectionsChange;
  node.onConnectionsChange=function(...args) {
    const result=changed?.apply(this,args);
    schedule();
    return result;
  };
  const configure=node.onConfigure;
  node.onConfigure=function(info) {
    const result=configure?.apply(this,arguments);
    data=node.widgets?.find(w=>w.name==="fields_json") || data;
    hideDataWidget(data);
    pending=read(data.value);
    fields=[];
    const stored=node.properties?.szParameterPreset;
    build=stored?.build?.states?.length?stored.build:null;
    index=build?.states[stored?.index]?stored.index:0;
    schedule();
    return result;
  };
  const added=node.onAdded;
  node.onAdded=function(...args) {
    const result=added?.apply(this,args);
    schedule();
    return result;
  };
  const serialize=node.onSerialize;
  node.onSerialize=function(info) {
    const result=serialize?.apply(this,arguments);
    if (Array.isArray(info?.widgets_values)) info.widgets_values[0]=data.value;
    return result;
  };

  // Expose one spare socket until all backend return positions are used.
  while (node.outputs?.length>1) node.removeOutput(node.outputs.length-1);
  if (!node.outputs?.length) node.addOutput("+ Connect parameter","*");
  labelOutputs();
  paint();
  schedule();
}

registerNode("SZValuePresets",{
  name:"sz.toolkit.sizes.values",
  async beforeRegisterNodeDef(nodeType,nodeData) {
    const required=nodeData.input?.required;
    if (required?.fields_json) {
      nodeData.input.hidden ??= {};
      nodeData.input.hidden.fields_json=required.fields_json;
      delete required.fields_json;
    }
    const created=nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated=function(...args) {
      const result=created?.apply(this,args);
      mountParameters(this);
      return result;
    };
  },
});
