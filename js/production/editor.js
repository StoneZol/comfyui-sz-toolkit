import {initialGroups,groupEditor} from "../tools/vp/group_editor.js";
import {el,button} from "./ui.js";
import {makeGroupCard} from "../prompt/pc/group_card.js";
import {openPairSlot,groupTitleError} from "../prompt/pc/add_group.js";
import {openSavePairPopup} from "../prompt/pc/pair_save.js";
import {baseShelfName,nextDuplicateTitle} from "../prompt/pc/titles.js";
import {isInShelfTree} from "../prompt/pc/shelf_paths.js";
import {controls,effective,sceneLoras,replaceProductionLora,redirectLora,promptGroups,uid,wiredTo} from "./project.js";
import {targetLoader} from "../core/connections.js";
import {listPresets} from "../prompt/pc/api.js";
import {isExternalGroup} from "../prompt/pc/external.js";
import {parseLorasData} from "../lora/ullc/presets_data.js";
import {openLoraBrowser} from "../lora/ullc/lora_browser.js";
import {makeLayout} from "../tools/vp/layout.js";
import {library as parameterLibrary} from "../tools/vp/build_library.js";
import {confirmReplacePair,openLoadPairPopup} from "../prompt/pc/pair_load.js";
import {openLoadTemplatePopup} from "../prompt/pc/template_load.js";
import {applyTriggerText,openCivitaiLoadPopup} from "../prompt/pc/civitai_load.js";
import {joinFields} from "../prompt/pc/join.js";
import {modelCard} from "../models/loaders.js";
import {openLoadPresetDialog} from "../lora/ullc/presets_load.js";
import {makeRow} from "../lora/ullc/lora_row.js";
import {openLoraDetails,prefetchCivitaiMeta,seedEntryDisplay} from "../lora/ullc/civitai_toolkit_info.js";
import {addOrBumpEntry,replaceEntryAt,normLoraPath} from "../lora/ullc/lora_stack.js";
import {keys,kind,graphNodes,widget,groups,sceneStacks,sceneLinks} from "./runner.js";

export function row(...children) {
  const box=el("div","row");
  box.append(...children);
  return box;
}
export const text=v=>el("span","grow",v);
export const note=v=>el("small","",v);
export const label=v=>el("div","caption",v);
export function input(title,value,onchange,type="text") {
  const box=el("input","grow");
  box.type=type;
  box.placeholder=title;
  box.setAttribute("aria-label",title);
  box.value=value??"";
  box.oninput=()=>{if(type!=="number"||Number.isFinite(box.valueAsNumber)) onchange(type==="number"?box.valueAsNumber:box.value);};
  return box;
}
export function check(title,value,change) {
  const box=el("input","");
  box.type="checkbox";
  box.checked=value;
  box.onchange=()=>change(box.checked);
  const wrap=el("label","row");
  wrap.append(box,title);
  return wrap;
}
export function select(title,options,value,change) {
  const box=el("select","grow");
  box.setAttribute("aria-label",title);
  for(const item of options) box.add(new Option(String(item),String(item),false,item===value));
  box.onchange=()=>change(options[box.selectedIndex]);
  return box;
}
const badge=v=>el("span","szm-pill",v);
const clone=v=>JSON.parse(JSON.stringify(v));
const title=n=>(n.title||kind(n))+" #"+n.id;
function prompts(box,n,spec,redraw,dirty,p,global,sceneTarget,links) {
  const plan=links.plans.get(n);
  if(plan?.warning)box.append(el("small","notice",plan.warning));
  const scope=global?p:sceneTarget;
  function local(){
    if(!scope.overrides[n.id]){
      scope.overrides[n.id]={type:kind(n),groups:spec.groups};
      const head=box.firstElementChild;
      head.querySelector(".szm-pill").textContent=global?"Shared":"Scene";
      head.append(button("Reset overrides",()=>{delete scope.overrides[n.id];redraw();}));
    }
    return scope.overrides[n.id];
  }
  const inherited=global||p.overrides[n.id]?.enabled===false?{}:p.overrides[n.id]?.groups??{};
  const merged=(global?p.overrides:effective(p,sceneTarget))[n.id]??spec;
  const all=promptGroups(groups(widget(n,"blocks_data")?.value),merged);
  const grid=el("div","szpc-root szpc-auto-size pair-grid");
  const order=all.map(g=>g.id);
  function insert(source,at) {
    const id="pair-"+uid();
    local().groups[id]={...clone(source),id,szAdded:true};
    order.splice(at,0,id);
    local().order=order;
    redraw();
  }
  const tools=row(button("Load template",event=>openLoadTemplatePopup({anchor:event.currentTarget,nested:true,onPick:(tpl,mode)=>{
    const dest=local().groups;
    const find=title=>all.find(g=>g.title?.trim().toLowerCase()===title.trim().toLowerCase());
    if(mode==="replace") for(const g of all)if(!isExternalGroup(g))dest[g.id]={...g,enabled:false};
    for(const slot of tpl.slots??[]){
      if(!slot.title||slot.enabled===false)continue;
      const original=find(slot.title);
      if(isExternalGroup(original))continue;
      const id=original?.id??"template-"+encodeURIComponent(slot.title);
      const old=dest[id]??inherited[id]??original;
      dest[id]={...slot,id,enabled:true,szAdded:!original||!!original.szAdded,
        loadedTitle:slot.loadedTitle||"",linkedLoras:slot.linkedLoras??[],
        triggerLinked:!slot.loadedTitle&&!!slot.linkedLoras?.length,
        positive:slot.positive||(mode==="merge"?old?.positive:"")||"",
        negative:slot.negative||(mode==="merge"?old?.negative:"")||""};
    }
    redraw();
  }})),button("+ Pair",e=>openPairSlot(e.currentTarget,all,name=>
    insert({title:name,enabled:true,positive:"",negative:""},all.length),true)));
  if(spec.order)tools.append(button("Reset order",()=>{delete spec.order;redraw();}));
  for(const [id,g] of Object.entries(spec.groups))if(g.szRemoved)
    tools.append(button("Restore "+g.title,()=>{delete spec.groups[id];redraw();}));
  box.append(tools,grid);
  for(const [index,g] of all.entries()) {
    if(isExternalGroup(g))continue;
    const draft=clone(g);
    // Editing inherited text alone must not import a hidden workflow binding.
    if(!spec.groups[g.id]&&!inherited[g.id])delete draft.linkedLoras;
    const tile=el("div","pair-tile");
    const origin=badge("");
    const reset=button("Reset",()=>{delete spec.groups[g.id];redraw();});
    function sync(){
      const own=!!spec.groups[g.id];
      origin.dataset.source=origin.textContent=own?(global?"Shared":"Scene"):inherited[g.id]?"Shared":"Workflow";
      reset.hidden=!own;
    }
    function commit(){
      if(!draft.loadedTitle&&!draft.triggerLinked)draft.linkedLoras=[];
      local().groups[g.id]=draft;
      sync();
      dirty();
    }
    function move(id,to){
      if(!order.includes(id))return;
      order.splice(order.indexOf(id),1);
      order.splice(Math.max(0,to),0,id);
      local().order=order;
      redraw();
    }
    function use(pair,append=false){
      if(!pair)return;
      for(const key of ["positive","negative"]){
        draft[key]=append?joinFields([draft[key],pair[key]]):pair[key]||"";
        if(!append)draft[key+"Muted"]=[];
      }
      if(append){
        card.setLoadedTitle("");draft.loadedDescription="";
      }else{
        draft.linkedLoras=pair.linkedLoras??[];
        draft.loadedDescription=pair.description||"";
        if(!isInShelfTree(pair.category,draft.browseShelf))draft.browseShelf="";
        card.setLoadedTitle(pair.title,pair.category,pair);
      }
      commit();redraw();
    }
    async function browse(){
      const shelf=draft.browseShelf||draft.loadedCategory||baseShelfName(draft.title);
      const {presets=[]}=await listPresets({category:shelf,recursive:true});
      const index=presets.findIndex(v=>v.id&&v.id===draft.loadedPresetId||
        v.title===draft.loadedTitle&&v.category===(draft.loadedCategory||shelf));
      return {shelf,index,total:presets.length,presets};
    }
    const load=anchor=>openLoadPairPopup({anchor,nested:true,category:baseShelfName(draft.title),
      loadedCategory:draft.loadedCategory,onPick:pair=>{
        if(draft.positive?.trim()||draft.negative?.trim())confirmReplacePair({anchor,nested:true,onConfirm:()=>use(pair)});
        else use(pair);
      },onAppend:pair=>use(pair,true)});
    const binding=()=>draft.linkedLoras?.length?JSON.stringify([draft.enabled,draft.loadedTitle,draft.triggerLinked,draft.linkedLoras]):"";
    const initialBinding=binding();
    const card=makeGroupCard(draft,{
      index,onChange:()=>{commit();if(initialBinding!==binding())redraw();},
      onRename:name=>groupTitleError(all,name,g.id),
      onRemove:()=>{
        if(g.szAdded&&!inherited[g.id])delete spec.groups[g.id];
        else local().groups[g.id]={id:g.id,title:draft.title,szRemoved:true};
        redraw();
      },
      onDuplicate:()=>insert({...draft,title:nextDuplicateTitle(all,draft.title)},index+1),onReorder:move,
      onDrop:(from,to,after)=>move(from,index+Number(after)-Number(order.indexOf(from)<index)),
      onLoadPair:load,
      onSavePair:anchor=>openSavePairPopup({anchor,nested:true,promptNode:n,group:draft,onSaved:()=>{
        commit();redraw();
      }}),
      onBrowseCount:browse,
      onBrowsePair:async(anchor,dir)=>{
        const {index,total,presets}=await browse();
        if(!tile.isConnected)return;
        if(!total)return load(anchor);
        use(presets[index<0?(dir>0?0:total-1):(index+dir+total)%total]);
      },
      onReloadLoaded:async anchor=>{
        const {index,presets}=await browse();
        if(tile.isConnected)index<0?load(anchor):use(presets[index]);
      },
      onCivitaiLoad:anchor=>openCivitaiLoadPopup({node:n,anchor,group:draft,
        getStacks:(node,inactive)=>sceneStacks(node,p,scope,inactive),
        onConnect:links.canLink(targetLoader(n))?()=>{commit();redraw();}:undefined,
        onApply:(value,mode)=>{
        draft.positive=applyTriggerText(draft.positive,value,mode,()=>{card.setLoadedTitle("");draft.positiveMuted=[];draft.linkedLoras=[];});
        commit();redraw();
      }})
    });
    card.setLinked(plan?.linked.has(g.id));
    sync();
    const footer=row(origin,text(""),reset);
    if(!global||p.scenes.some(s=>s.overrides[n.id]?.groups?.[g.id]))footer.append(button("Use in all scenes",()=>{
      const overrides=p.scenes.filter(s=>s.overrides[n.id]?.groups?.[g.id]);
      if(overrides.length&&!confirm("Make "+draft.title+" shared and remove "+overrides.length+" local edits?"))return;
      const base=p.overrides[n.id]??={type:kind(n),groups:{}};
      base.enabled=true;
      base.groups[g.id]=clone(draft);
      for(const item of overrides)delete item.overrides[n.id].groups[g.id];
      redraw();
    }));
    tile.append(card.el,footer);
    grid.append(tile);
  }
}
function parameters(box,n,spec,redraw,dirty,base) {
  const locked=n.properties?.szParameterLayout?.locked??[];
  const fields=n.szpFields?.()??[];
  const layout=makeLayout(n.properties?.szParameterLayout);
  const extraLocks=()=>spec.groupLocks??base?.groupLocks??[];
  const skip=f=>locked.includes(f.id)||extraLocks().includes(f.id);
  const toolbar=row(button("Load parameter preset",event=>parameterLibrary(event.currentTarget,
    ()=>fields.filter(f=>!skip(f)),(build,i)=>{
      for(const f of build.states[i].fields) if(fields.some(x=>x.id===f.id&&x.type===f.type)&&!skip(f))
        spec.fields[f.id]={value:f.value,mode:f.mode};
      redraw();
    },()=>{},true)));
  box.append(toolbar);
  const groups=clone(spec.custom??base?.custom??layout.custom??initialGroups(fields));
  const values=fields.map(f=>({...f,...(locked.includes(f.id)?{}:spec.fields[f.id]??base?.fields?.[f.id]??{})}));
  groupEditor(box,{
    fields:values,groups,locked:skip,fixed:f=>locked.includes(f.id),
    toggleLock:f=>{
      const ids=extraLocks();
      spec.groupLocks=ids.includes(f.id)?ids.filter(id=>id!==f.id):[...ids,f.id];
      dirty();
    },
    origin:f=>locked.includes(f.id)?"Locked":spec.fields[f.id]?"Edited":base?.fields?.[f.id]?"Shared":"Workflow",
    change:f=>{spec.fields[f.id]={value:f.value,mode:f.mode};dirty();},
    reset:f=>{delete spec.fields[f.id];redraw();},
    refresh:(render=true)=>{spec.custom=groups;if(render)redraw();else dirty();},
  });
}

function linkedRow(entry,priority){
  const display={...entry};
  seedEntryDisplay(display);
  return makeRow(display,{readOnly:true,onInfoToolkit:openLoraDetails,showClipStrength:true,currentPriority:priority});
}

function loras(box,spec,redraw,dirty,base,global,p,n,resolved) {
  let drag=-1;
  const {entries:stack,save,inherited}=sceneLoras(base,spec);
  const commit=()=>{save();redraw();};
  if(global)box.append(note("Enabled LoRAs apply to all controlled scenes, including Assistant shots. Scene exceptions keep their own settings."));
  if(global){
    const paths=new Map();
    for(const scope of [p,...p.scenes]){
      for(const entry of scope.overrides[n.id]?.entries??[]){
        const key=normLoraPath(entry.lora);
        if(!key)continue;
        if(!paths.has(key))paths.set(key,{entry,count:0});
        if(scope!==p)paths.get(key).count++;
      }
    }
    if(paths.size){
      const options=[...paths.values()];
      let current=options[0];
      const picker=select("LoRA to replace",options.map((_,i)=>i),0,i=>current=options[i]);
      options.forEach(({entry,count},i)=>{
        picker.options[i].text=(entry.civitaiName||entry.lora)+" · "+count+" local stacks";
        picker.options[i].title=entry.lora;
      });
      box.append(row(picker,button("Replace across scenes",e=>{
        const rect=e.currentTarget.getBoundingClientRect();
        const from=current.entry.lora;
        openLoraBrowser(rect.left,rect.bottom,to=>{
          if(normLoraPath(from)===normLoraPath(to)||!box.isConnected)return;
          if(!confirm("Replace "+from+" with "+to+" in Shared and all local stacks on #"+n.id+"? Existing duplicate rows will merge."))return;
          replaceProductionLora(p,n.id,from,to);
          redraw();
        });
      })));
    }
  }
  if(spec.replacements?.length)box.append(button("Reset linked LoRA redirects",()=>{delete spec.replacements;redraw();}));
  const source=note("");
  const reset=button("Reset LoRA exceptions",()=>{delete spec.loraExceptions;redraw();});
  function labels(){
    const names=[...inherited].filter(([key])=>!spec.loraExceptions?.includes(key))
      .map(([,l])=>l.civitaiName||l.lora.split(/[\\/]/).pop());
    source.hidden=!names.length;
    source.textContent="Shared · "+names.join(", ");
    reset.hidden=!spec.loraExceptions?.length;
  }
  if(base){box.append(source,reset);labels();}
  const list=el("div","production-loras");
  const add=button("+ LoRA",e=>{
    const rect=e.currentTarget.getBoundingClientRect();
    openLoraBrowser(rect.left,rect.bottom,lora=>{
      addOrBumpEntry(stack,{lora,enabled:true,strengthModel:1,strengthClip:1});commit();
    });
  });
  const importStack=button("Import workflow stack",()=>{
    const entries=parseLorasData(widget(n,"loras_data")?.value).entries;
    if(spec.entries.length&&!confirm("Replace this stack with a copy of the workflow rows?"))return;
    spec.entries=entries.map(({szLink,...row})=>row);
    delete spec.loraExceptions;
    redraw();
  });
  box.append(row(add,importStack,button("Load stack",()=>openLoadPresetDialog({currentEntries:stack,nested:true,
    onLoad:entries=>{spec.entries=entries;delete spec.loraExceptions;redraw();}})),text(""),note((resolved??stack).length+" LoRA")),list);
  const move=(from,to)=>{
    if(from<0||from>=stack.length)return;
    const item=stack.splice(from,1)[0];
    stack.splice(Math.max(0,Math.min(stack.length,to)),0,item);
    save(item);redraw();
  };
  function render(){
    list.replaceChildren();
    (resolved??stack).forEach((entry,position)=>{
      const i=stack.findIndex(r=>r.lora===entry.lora);
      if(i<0||entry.szLink&&!entry.szLink.manual||entry.szLink?.paused){
        list.append(linkedRow(entry,position+1));
        return;
      }
      const l=stack[i];
      l.enabled??=true;
      l.strengthModel??=l.strength??1;
      l.strengthClip??=l.strength??l.strengthModel;
      seedEntryDisplay(l);
      const display=resolved?{...l,...entry,szLink:entry.szLink}:l;
      const wasEnabled=display.enabled;
      list.append(makeRow(display,{onChange:()=>{
        if(display!==l){
          Object.assign(l,{enabled:display.enabled,strengthModel:display.strengthModel,strengthClip:display.strengthClip});
          delete l.szLink;
        }
        save(l);if(base)labels();dirty();
        if(entry.szLink&&wasEnabled!==l.enabled)redraw();
      },onInfoToolkit:openLoraDetails,showClipStrength:true,currentPriority:position+1,
        onRemove:()=>{stack.splice(i,1);commit();},onReplace:path=>{
          if(!replaceEntryAt(stack,i,path))return;
          redirectLora(spec,l.lora,path);
          commit();
        },
        onPriorityChange:priority=>move(i,priority-1),onDragStart:()=>drag=i,onDragEnd:()=>drag=-1,
        onDrop:()=>move(drag,i)}));
    });
  }
  render();
  prefetchCivitaiMeta().then(()=>{if(list.isConnected&&!list.matches(":focus-within"))render();}).catch(()=>{});
}
export function editor(node,s,main,side,redraw,dirty,p,global) {
  const links=sceneLinks(node,controls(node,p,global?{overrides:{}}:s));
  const candidates=graphNodes(node).filter(n=>Object.hasOwn(keys,kind(n))&&wiredTo(n,node));
  const shared=global?{}:Object.fromEntries(Object.entries(p.overrides).filter(([,v])=>v.enabled!==false));
  side.append(label("Connected nodes"),note(global?"Control across all scenes.":"Switch control on or off for this scene."));
  const ids=new Set();
  for(const n of candidates) {
    const type=kind(n), w=widget(n,keys[type]), own=s.overrides[n.id], base=shared[n.id];
    const current=own??base;
    const match=!current||current.type===type;
    const active=!!current&&match&&current.enabled!==false;
    if(active)ids.add(String(n.id));
    const toggle=button("",()=>{
      if(own?.inherit)delete s.overrides[n.id];
      else if(own)own.enabled=!active;
      else if(base)s.overrides[n.id]={type,enabled:false,inherit:true};
      if(!active&&!s.overrides[n.id]&&!base){
        s.overrides[n.id]={type,...(type==="SZPromptManager"?{groups:{}}:type==="SZValuePresets"?{fields:{}}:
          type==="SZLoRALoader"?{entries:[]}:{value:w.value})};
      }
      redraw();
    },"node-pick");
    toggle.setAttribute("role","switch");
    toggle.setAttribute("aria-checked",String(active));
    toggle.append(el("span",""),text(title(n)+(type==="SZLoRALoader"&&!active?" · No LoRAs":"")));
    toggle.disabled=!match||!w;
    toggle.title=match?"Toggle control without losing edits":"Saved settings belong to a different node type";
    side.append(toggle);
  }
  side.append(note("Wire Producer.producer to the producer input on each SZ manager or loader."));
  if(candidates.some(n=>kind(n)==="SZLoRALoader"))
    side.append(note("Wired LoRA loaders start empty. Enable a loader to link pairs or import its workflow stack."));
  const detached=Object.keys({...shared,...s.overrides}).filter(id=>!candidates.some(n=>String(n.id)===id));
  if(detached.length)side.append(note("Inactive settings for disconnected nodes: #"+detached.join(", #")));
  if(!ids.size) {
    const empty=el("div","tile stack empty-plan");
    empty.append(el("h2","",global?"What stays the same?":"What changes in this scene?"),
      note(global?"Choose Prompt Manager on the right, then set the character or style once.":"Keep the workflow as is or choose a node on the right. Edit only the pose, camera or other groups that change."));
    main.append(empty);
  }
  const managers=el("div","manager-grid");
  for(const id of ids) {
    const spec=s.overrides[id], base=shared[id], type=(spec??base)?.type??"SZPromptManager";
    const n=candidates.find(v=>String(v.id)===id&&kind(v)===type);
    const box=el("div","tile stack");
    const head=row(el("strong","grow",n?title(n):"Missing "+type+" #"+id),badge(!spec?(base?"Shared":"Workflow"):global?"Shared":"Scene"));
    box.append(head);
    if(type==="SZValuePresets"){
      if(!managers.parentNode)main.append(managers);
      managers.append(box);
    }else main.append(box);
    if(!spec&&n&&type==="SZPromptManager"){
      prompts(box,n,{groups:{}},redraw,dirty,p,global,s,links);
      continue;
    }
    if(!spec) {
      if(n)head.append(button("Customize",()=>{
        s.overrides[id]=type==="SZPromptManager"?{type,groups:{}}:type==="SZValuePresets"?{type,fields:{}}:clone(base);
        redraw();
      }));
      if(base.groups) for(const g of Object.values(base.groups))box.append(row(text(g.title),note(g.loadedTitle||g.positive?.slice(0,80)||"Empty")));
      else if(base.fields) for(const [key,f] of Object.entries(base.fields))box.append(row(text(n?.szpFields?.().find(v=>v.id===key)?.name??"Parameter"),note(String(f.value))));
      else if(links.stacks.has(n)){
        const list=el("div","production-loras");
        links.stacks.get(n).forEach((entry,i)=>list.append(linkedRow(entry,i+1)));
        box.append(list);
      }else box.append(note(base.entries?base.entries.length+" LoRAs":base.value));
      continue;
    }
    if(type==="SZValuePresets"&&n){
      const reset=button("Reset values",()=>{spec.fields={};redraw();});
      reset.title=base?"Revert to shared and workflow values, keeping this manager":"Revert to workflow values, keeping this manager";
      head.append(reset);
    }
    const revert=type==="SZPromptManager"&&n;
    const remove=button(revert?"Reset overrides":base?"Remove override":"Disable control",()=>{
      if(revert&&!base)s.overrides[id]={type,groups:{}};
      else if(base)delete s.overrides[id];
      else spec.enabled=false;
      redraw();
    });
    remove.title=revert?"Clear edits to prompt pairs":base?"Use shared settings for this scene":"Stop controlling this node here. The workflow node stays connected.";
    head.append(remove);
    if(!n)continue;
    if(type==="SZPromptManager") prompts(box,n,spec,redraw,dirty,p,global,s,links);
    else if(type==="SZLoRALoader") loras(box,spec,redraw,dirty,base,global,p,n,links.stacks.get(n));
    else if(type==="SZValuePresets") parameters(box,n,spec,redraw,dirty,base);
    else {
      box.append(modelCard(n,type,spec,filename=>{spec.value=filename;redraw();}).panel);
    }
  }
}
