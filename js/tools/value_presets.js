import {bindStackInputs} from "../prompt/pc/stack_inputs.js";
import {fieldChanges} from "../loader/transfer.js";
import {getConnectedLoraLoaders,targetLoader} from "../core/connections.js";
import {bindParameterLinks,linkModeControl} from "./vp/state_links.js";
import {initialGroups,groupEditor} from "./vp/group_editor.js";
import { app } from "../../../scripts/app.js";
import { registerNode, toolbarButton } from "../ui.js";
import { injectStyles } from "./sp/styles.js";
import { LOAD_ICON_SVG, SAVE_ICON_SVG } from "./sp/icons.js";
import { hideDataWidget } from "./vp/shadow_fields.js";
import { LIMIT, accepts, applyState, common, describe, linksAt, record, resolveState, routedOutputs, parameterLinks } from "./vp/bindings.js";
import { button, element, library, saveState } from "./vp/build_library.js";

import { destinations, makeLayout } from "./vp/layout.js";
import { disconnect, isSeed, modes, nextSeed } from "./vp/controls.js";

injectStyles("sz-size-presets-styles");

const empty = '{"version":2,"fields":[]}';
const snapshotCopy=value=>JSON.parse(JSON.stringify(value));

function read(raw) {
  try {
    const data=JSON.parse(raw);
    return data?.version===2 && Array.isArray(data.fields) ? data.fields.slice(0,LIMIT) : [];
  } catch { return []; }
}

const MIN_WIDTH=440;

export function mountParameters(node) {
  node.properties ??= {};
  node.serialize_widgets=true;
  let data=node.widgets?.find(w=>w.name==="fields_json") || node.addWidget("text","fields_json",empty,()=>{},{});
  hideDataWidget(data);
  let payload=data.value||empty;
  let fields=[], pending=read(payload), queued=false, syncing=false;
  data.serializeValue=()=>payload;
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
  const save=button("",()=>saveState(save,build,current(),()=>fields,load,false,node),"szsp-save-btn");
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
  const routing=element("div","szvp-state-line");
  const modeBar=element("div","");
  const linkWarning=element("small","szvp-notice");
  linkWarning.hidden=true;
  root.append(bar,nav,rows,note,routing,modeBar,linkWarning);
  const refreshLinks=bindParameterLinks(node,()=>({layout,build,index,fields,select:i=>{index=i;}}),
    ()=>{persist();paint();node.graph?.change?.();},
    message=>{
      if(linkWarning.textContent===message)return;
      linkWarning.textContent=linkWarning.title=message;
      linkWarning.hidden=!message;
      fit();
    });
  const ui=node.addDOMWidget("sz_value_ui","div",root,{serialize:false,hideOnZoom:false});
  const height=()=>38+extraHeight+(build?32:0)+fields.length*28+(note.hidden?0:22)+(linkWarning.hidden?0:22);
  if (ui) {
    ui.serialize=false;
    ui.options={...ui.options,serialize:false,hideInPanel:true,getMinHeight:height};
    ui.computeSize=width=>[width||MIN_WIDTH,height()];
    ui.computeLayoutSize=()=>({minHeight:height(),minWidth:MIN_WIDTH});
  }

  const unlocked=()=>fields.filter(f=>!layout.locked.includes(f.id));
  const incoming=source=>fieldChanges(fields,source).filter(([f])=>!layout.locked.includes(f.id));
  node.szMetadataMatches=source=>incoming(source).length>0;
  node.szMetadataPlan=source=>{
    const changes=incoming(source);
    if(!changes.length)return null;
    return {valid:()=>changes.every(([f,v])=>unlocked().includes(f)&&accepts(f,v)),commit(){
      for(const [f,v] of changes){
        f.value=v;
        if(f.mode)f.mode="fixed";
      }
      persist();
      paint();
    }};
  };
  function browse(anchor) {
    library(anchor,()=>fields,load,(id,next)=>{
      if (build?.id!==id) return;
      const at=next?.states.findIndex(s=>s.name===current()?.name) ?? -1;
      build=next || null;
      index=Math.max(0,at);
      persist(true); paint();
    },false,false,f=>layout.locked.includes(f.id));
  }

  function persist(notify=false) {
    const graph=notify?node.graph:null;
    graph?.beforeChange?.(node);
    try { writeState(); }
    finally { graph?.afterChange?.(node); }
    graph?.change?.();
  }
  function writeState(){
    payload=JSON.stringify({version:2,fields:fields.map(f=>({
      ...record(f), ...(f.waiting||accepts(f,f.value)?{}:{invalid:true})
    }))});
    data.value=payload;
    // State snapshots travel with workflows. The execution payload only contains live values.
    node.properties.szParameterLayout=layout;
    node.properties.szParameterPreset=build?{build,index}:null;
    // Keep an immutable copy with the group selection, even if the frontend
    // rebuilds the hidden widget from a different tab's widget store.
    node.properties.szParameterValues=payload;
    refreshLinks();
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
      out.type=f.waiting?"*":f.type;
      for(const wire of linksAt(node,i))node.graph?.getNodeById(wire.target_id)?.szSyncRouting?.();
    });
    const plus=node.outputs[fields.length];
    if (plus) {
      plus.name=plus.label="+ Connect parameter";
      plus.type="*";
      plus.tooltip="";
    }
  }

  function load(next,i=0) {
    build=next;
    index=i;
    if (build) applyState(fields,current(),f=>layout.locked.includes(f.id));
    labelOutputs();
    persist(true);
    paint();
  }

  function updateStatus() {
    const invalid=fields.filter(f=>!accepts(f,f.value));
    const pairs=current()&&resolveState(fields,current()).pairs;
    const missing=pairs?current().fields.length-pairs.size:0;
    note.textContent=invalid.length?"Check: "+invalid.map(f=>f.name).join(", "):
      !fields.length?"Connect + to a number, switch, text or dropdown input.":
      missing?missing+" disconnected · skipped":"";
    note.hidden=!note.textContent;
    save.disabled=!fields.length || !!invalid.length;
    const dirty=pairs && (pairs.size!==fields.length||[...pairs].some(([s,f])=>
      s.value!==f.value || s.name!==f.name || (f.mode && (s.mode || "fixed")!==f.mode)));
    presetLabel.textContent=build?build.name+(dirty?" *":""):"Load preset";
    preset.title=presetLabel.textContent;
  }

  function paint() {
    nav.hidden=!build;
    selector.replaceChildren();
    build?.states.forEach((s,i)=>selector.add(new Option(s.name,String(i),false,i===index)));
    rows.replaceChildren();
    const groups=layout.custom??initialGroups(fields);
    const setMode=(owner,preset,i)=>linkModeControl(owner,preset,i,()=>{
      persist();paint();node.graph?.change?.();
    });
    const loaders=getConnectedLoraLoaders(node);
    routing.replaceChildren();
    routing.hidden=loaders.length<2;
    if(!routing.hidden){
      const target=element("select","szsp-popup-input");
      target.add(new Option("Choose LoRA target…",""));
      for(const l of loaders)target.add(new Option((l.title||"Loader")+" #"+l.id,String(l.id)));
      target.value=String(targetLoader(node)?.id??"");
      target.onchange=()=>{node.setProperty("sz_lora_target",target.value);refreshLinks();node.graph?.change?.();};
      routing.append(element("small","","Linked LoRAs"),target);
    }
    const showMode=build?.states.some(s=>s.linkedLoras?.length);
    modeBar.replaceChildren();
    if(showMode)modeBar.append(setMode(layout,build,index));
    const size=groupEditor(rows,{
      fields,groups,node,linkMode:setMode,
      locked:f=>layout.locked.includes(f.id),
      toggleLock:f=>{
        layout.locked=layout.locked.includes(f.id)?layout.locked.filter(id=>id!==f.id):[...layout.locked,f.id];
        persist(true);
      },
      rename:(f,name)=>{f.name=name;labelOutputs();persist(true);updateStatus();},
      unlink:(f,anchor)=>disconnect(node,f,fields.indexOf(f),anchor),
      // Group loads and size changes finish with refresh. Publish their values
      // together with the new state index, never halfway through a group.
      change:(_field,batched)=>{if(!batched){persist(true);updateStatus();}},
      refresh:(render=true)=>{layout.custom=groups;persist(true);if(render)paint();}
    });
    extraHeight=size-fields.length*28+(routing.hidden?0:34)+(showMode?36:0);
    fit();
  }
  function fit(){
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
      const fresh=new Set();
      for (let i=0;i<node.outputs.length;i++) {
        const links=linksAt(node,i);
        if (!links.length) {remove.push(i); continue;}
        const old=fields[i] || pending[i];
        const ends=parameterLinks(node,i);
        const targets=destinations(node,i,ends.length?ends:links);
        if(!ends.length){
          // A fresh wire needs a downstream widget before it has a type.
          // Existing outputs retain their value while the user rewires them.
          if(old&&old.id&&!old.id.startsWith("waiting:")){
            next.push({...old,targets});
          }else{
            next.push({id:"waiting:"+i,name:"Connect destination",type:"STRING",
              value:"",waiting:true,unresolved:true,targets});
          }
          continue;
        }
        const targetSpecs=ends.map(link=>describe(node.graph.getNodeById(link.target_id),link.target_slot));
        const field=targetSpecs.reduce(common);
        if (!field) {
          // A custom widget may be unavailable on restore. Keep the wire and
          // fail visibly rather than sending an unrelated parameter.
          next.push({...old,id:old?.id || "unknown:"+i,name:old?.name || "Unsupported",
            type:old?.type || "STRING",value:old?.value ?? "",unresolved:true,targets});
          continue;
        }
        const sameBinding=old?.id && targetSpecs.some(spec=>spec.id===old.id);
        if (old && old.type===field.type && (!old.unresolved||sameBinding) && !old.id?.startsWith("waiting:")) {
          // When the original destination is unlinked, release its binding for reuse.
          if (sameBinding) field.id=old.id;
          field.name=old.name || field.name;
          field.value=old.value;
        } else {
          fresh.add(field);
        }
        field.targets=targets;
        if (isSeed(field)) {
          const mode=old?.mode ?? field.initialMode;
          field.mode=modes.includes(mode)?mode:"fixed";
        }
        next.push(field);
      }
      if(fresh.size&&current()){
        const {pairs}=resolveState(next,current(),f=>layout.locked.includes(f.id));
        for(const [item,f] of pairs)if(fresh.has(f)){
          f.name=item.name;f.value=item.value;
          if(f.mode&&modes.includes(item.mode))f.mode=item.mode;
        }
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
      labelOutputs();persist();paint();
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
  node.szRefreshParameters=schedule;
  const connect=node.onConnectOutput;
  node.onConnectOutput=function(slot,type,input,target,targetSlot) {
    if (connect?.apply(this,arguments)===false) return false;
    if(routedOutputs(target,targetSlot)){
      const field=fields[slot];
      return slot<LIMIT&&(!field||!input.type||input.type==="*"||input.type===field.type);
    }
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
    // Widget hydration can lag behind on a tab switch. Use the same serialized
    // snapshot for values and preset selection, including unsaved field edits.
    const values=info?.widgets_values;
    const props=info?.properties??node.properties??{};
    const saved=info?.properties?.szParameterValues ??
      (Array.isArray(values)?values[0]:values?.fields_json) ??
      info?.widgets_values_named?.fields_json ?? props.szParameterValues;
    const savedLayout=snapshotCopy(props.szParameterLayout??{});
    const stored=snapshotCopy(props.szParameterPreset??null);
    const result=configure?.apply(this,arguments);
    data=node.widgets?.find(w=>w.name==="fields_json") || data;
    hideDataWidget(data);
    data.afterQueued=advanceSeeds;
    payload=typeof saved==="string"?saved:data.value||empty;
    data.value=payload;
    data.serializeValue=()=>payload;
    pending=read(payload);
    fields=[];
    layout=makeLayout(savedLayout);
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
    const values=info.widgets_values??=[];
    if(Array.isArray(values))values[0]=payload;
    else values.fields_json=payload;
    info.widgets_values_named={...info.widgets_values_named,fields_json:payload};
    info.properties={...(info.properties??node.properties),
      szParameterValues:payload,
      szParameterLayout:snapshotCopy(layout),
      szParameterPreset:build?snapshotCopy({build,index}):null};
    return result;
  };

  if(node.addInput)bindStackInputs(node);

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
