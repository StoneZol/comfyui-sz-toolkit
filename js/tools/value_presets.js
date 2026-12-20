import { bindNumberDrag } from "../components/number_drag.js";
import { app } from "../../../scripts/app.js";
import { registerNode, toolbarButton } from "../ui.js";
import { injectStyles } from "./sp/styles.js";
import { LOAD_ICON_SVG, SAVE_ICON_SVG } from "./sp/icons.js";
import { makeFieldOrderControls, dropItemById, moveItemToIndex } from "./vp/fields.js";
import { hideDataWidget } from "./vp/shadow_fields.js";
import { LIMIT, accepts, applyState, common, describe, linksAt, record, reorder } from "./vp/bindings.js";
import { button, element, library, saveState } from "./vp/build_library.js";

import { destinations, flatten, makeLayout, remember, sections } from "./vp/layout.js";
import { disconnect, isSeed, modes, nextSeed, seedBar, sizeBar, stateLock } from "./vp/controls.js";

injectStyles("sz-size-presets-styles");

const empty = '{"version":2,"fields":[]}';

function read(raw) {
  try {
    const data=JSON.parse(raw);
    return data?.version===2 && Array.isArray(data.fields) ? data.fields.slice(0,LIMIT) : [];
  } catch { return []; }
}

const MIN_WIDTH=440;

function numericControl(input,field,commit) {
  const wrap=element("div","szvp-number");
  const step=field.type==="INT"?Math.max(1,Math.round(field.step)):field.step;
  const adjust=bindNumberDrag(input,step,()=>field.value,next=>{
    const value=Math.min(field.max,Math.max(field.min,next));
    if (!accepts(field,value)) return;
    input.value=value;
    if (value!==field.value) commit(value);
  });
  function arrow(label,direction) {
    const btn=button(label,()=>adjust(direction),"szvp-number-step");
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
  // Producer reads live bounds and choices without storing graph references in the plan.
  node.szpFields=()=>fields;
  let build=null, index=0, extraHeight=0;
  let layout=makeLayout(node.properties.szParameterLayout);
  const current=()=>build?.states[index];
  const root=element("div","szsp-root szvp-parameters");
  node.szpHost=root;
  root.addEventListener("pointerdown",e=>e.stopPropagation());
  root.addEventListener("wheel",e=>e.stopPropagation());
  root.addEventListener("keydown",e=>e.stopPropagation());
  const bar=element("div","szsp-header-row");
  const preset=button("",()=>browse(preset),"szsp-load-btn");
  const presetLabel=element("span","","Load preset");
  preset.innerHTML=LOAD_ICON_SVG;
  preset.append(presetLabel);
  const manager=toolbarButton("library","Manage parameter presets");
  manager.onclick=()=>browse(manager);
  const save=button("",()=>saveState(save,build,current(),()=>fields,load),"szsp-save-btn");
  save.innerHTML=SAVE_ICON_SVG+"<span>Save state</span>";
  const view=button("Flat",()=>{
    layout.grouped=!layout.grouped;
    arrange();
  },"szvp-view");
  view.title="Toggle flat list / grouped by destination";
  bar.append(preset,save,view,manager);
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
  const height=()=>38+extraHeight+(build?32:0)+fields.length*28+(note.hidden?0:22);
  if (ui) {
    ui.serialize=false;
    ui.options={...ui.options,serialize:false,hideInPanel:true,getMinHeight:height};
    ui.computeSize=width=>[width||MIN_WIDTH,height()];
    ui.computeLayoutSize=()=>({minHeight:height(),minWidth:MIN_WIDTH});
  }

  const unlocked=()=>fields.filter(f=>!layout.locked.includes(f.id));
  function browse(anchor) {
    library(anchor,unlocked,load,(id,next)=>{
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
    node.properties.szParameterLayout=layout;
    node.properties.szParameterPreset=build?{build,index}:null;
    node.setDirtyCanvas(true,true);
  }

  function labelOutputs() {
    fields.forEach((f,i)=>{
      const out=node.outputs[i];
      const first=f.targets[0];
      const count=f.targets.length;
      out.name=f.name;
      out.label=first.label+(count>1?" ⚠ ×"+count:"")+" · "+f.name;
      out.tooltip=f.targets.map(t=>t.detail).join("\n");
      out.type=f.type;
    });
    const plus=node.outputs[fields.length];
    if (plus) {
      plus.name=plus.label="+ Connect parameter";
      plus.type="*";
      plus.tooltip="";
    }
  }

  function arrange(groups=sections(fields,layout),notify=true) {
    remember(layout,groups);
    const next=flatten(groups);
    reorder(node,fields,next);
    fields=next;
    labelOutputs();
    persist();
    paint();
    if (notify) node.graph?.change?.();
  }

  function load(next,i=0) {
    build=next;
    index=i;
    if (build) applyState(unlocked(),current());
    labelOutputs();
    persist();
    paint();
  }

  function updateStatus() {
    const invalid=fields.filter(f=>!accepts(f,f.value));
    const missing=current()?.fields.filter(s=>!fields.some(f=>f.id===s.id && f.type===s.type)).length || 0;
    note.textContent=invalid.length?"Check: "+invalid.map(f=>f.name).join(", "):
      !fields.length?"Connect + to a number, switch, text or dropdown input.":
      missing?missing+" disconnected · skipped":"";
    note.hidden=!note.textContent;
    save.disabled=!fields.length || !!invalid.length;
    const dirty=current() && fields.some(f=>!current().fields.some(s=>
      s.id===f.id && s.value===f.value && s.name===f.name && s.type===f.type &&
      (!f.mode || (s.mode || "fixed")===f.mode)));
    presetLabel.textContent=build?build.name+(dirty?" *":""):"Load preset";
    preset.title=presetLabel.textContent;
  }

  function paint() {
    nav.hidden=!build;
    selector.replaceChildren();
    build?.states.forEach((s,i)=>selector.add(new Option(s.name,String(i),false,i===index)));
    view.textContent=layout.grouped?"Grouped":"Flat";
    view.setAttribute("aria-pressed",String(layout.grouped));
    rows.replaceChildren();
    extraHeight=0;
    const groups=sections(fields,layout);
    const drag={};
    function grip(list,idx,replace) {
      return makeFieldOrderControls({index:idx,id:list[idx].id,drag,scope:list,group:list===groups,
        onReorder:(_,pos)=>{if(pos!==idx) replace(moveItemToIndex(list,idx,pos));},
        onDrop:(from,to,after)=>{
          if (list.some(item=>item.id===from)) replace(dropItemById(list,from,to,after));
        }});
    }
    function renderRow(f,order,refresh,indent=false) {
      const i=fields.indexOf(f);
      const shared=f.targets.length>1;
      const row=element("div","szvp-field-row"+(shared?" szvp-shared":""));
      const target=shared
        ? button("⚠ ×"+f.targets.length,()=>disconnect(node,f,i,target),"szvp-target-id")
        : element("span","szvp-target-id","#"+f.targets[0].id);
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
      const lock=stateLock(()=>layout.locked.includes(f.id),()=>{
        layout.locked=layout.locked.includes(f.id)
          ?layout.locked.filter(id=>id!==f.id):[...layout.locked,f.id];
        persist();
      });
      const control=valueWidget(f,v=>{
        f.value=v;
        row.classList.remove("invalid");
        refresh?.();
        persist();updateStatus();
      });
      row.classList.toggle("invalid",!accepts(f,f.value));
      const unlink=button("×",()=>disconnect(node,f,i,unlink),"szvp-unlink");
      unlink.title=shared?"Choose a connection to remove":"Disconnect "+f.targets[0].detail;
      if (order) row.append(order.dragHandle,order.pos);
      else if (indent) row.append(element("span","szvp-grip-space"));
      if (!layout.grouped || shared) row.append(target);
      row.append(name,lock,control,unlink);
      return row;
    }
    groups.forEach((g,gi)=>{
      const container=layout.grouped?element("div","szvp-group"):rows;
      if (layout.grouped) {
        const head=element("div","szvp-field-row szvp-section");
        if (groups.length>1) {
          const order=grip(groups,gi,arrange);
          order.wireRowDrop(container);
          head.append(order.dragHandle,order.pos);
        }
        head.append(element("strong","",g.label));
        container.append(head);
        rows.append(container);
        extraHeight+=28;
      }
      g.blocks.forEach((block,bi)=>{
        const order=!layout.grouped || g.blocks.length>1
          ? grip(g.blocks,bi,blocks=>{g.blocks=blocks;arrange(groups);})
          : null;
        const [first,second]=block.members;
        const change=()=>{persist();paint();};
        const sizes=second?sizeBar(first,second,change):null;
        const row=renderRow(first,order,sizes?.refresh);
        if (!sizes && !isSeed(first)) {
          order?.wireRowDrop(row);
          container.append(row);
          return;
        }
        const box=element("div","szvp-block");
        order?.wireRowDrop(box);
        box.append(row);
        if (sizes) box.append(renderRow(second,null,sizes.refresh,!!order),sizes.bar);
        else box.append(seedBar(first,change));
        container.append(box);
        extraHeight+=32;
      });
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
        const targets=destinations(node,i);
        const targetSpecs=links.map(link=>describe(node.graph.getNodeById(link.target_id),link.target_slot));
        const field=targetSpecs.reduce(common);
        const old=fields[i] || pending[i];
        if (!field) {
          // A custom widget may be unavailable on restore. Keep the wire and
          // fail visibly rather than sending an unrelated parameter.
          next.push({id:old?.id || "unknown:"+i,name:old?.name || "Unsupported",
            type:old?.type || "STRING",value:old?.value ?? "",unresolved:true,targets});
          continue;
        }
        if (old && old.type===field.type && !old.unresolved) {
          // When the original destination is unlinked, release its binding for reuse.
          if (old.id && targetSpecs.some(spec=>spec.id===old.id)) field.id=old.id;
          field.name=old.name || field.name;
          field.value=old.value;
        } else {
          const saved=!layout.locked.includes(field.id) && current()?.fields.find(s=>s.id===field.id && s.type===field.type);
          if (saved) {field.name=saved.name;field.value=saved.value;}
        }
        field.targets=targets;
        if (isSeed(field)) {
          const mode=old?.mode ?? (layout.locked.includes(field.id)?undefined:current()?.fields.find(s=>s.id===field.id)?.mode) ?? field.initialMode;
          field.mode=modes.includes(mode)?mode:"fixed";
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
      arrange(undefined,false);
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

  function advanceSeeds() {
    let dirty=false;
    for (const f of fields) {
      if (!f.mode || f.mode==="fixed" || !accepts(f,f.value)) continue;
      f.value=nextSeed(f,f.mode);
      dirty=true;
    }
    if (dirty) {persist();paint();}
  }
  data.afterQueued=advanceSeeds;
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
    data.afterQueued=advanceSeeds;
    pending=read(data.value);
    fields=[];
    layout=makeLayout(node.properties?.szParameterLayout);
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
