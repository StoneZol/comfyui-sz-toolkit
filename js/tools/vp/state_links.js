import {connectedStacks,subscribe,targetLoader} from "../../core/connections.js";
import {registerLinks,loaderModels} from "../../core/dependencies.js";
import {indexModels,pathKey,resolveLink} from "../../core/lora_links.js";
import {distribute,matching} from "./group_editor.js";
import {element} from "./build_library.js";

export function stateMatch(states,active,index){
  const files=states.map(s=>new Set((s.linkedLoras??[]).map(l=>
    pathKey((index&&resolveLink(l,index))?.filename||l.lora))));
  const watched=new Set(files.flatMap(s=>[...s]));
  const present=[...watched].filter(file=>active.has(file)).sort();
  const matches=files.flatMap((set,i)=>set.size===present.length&&present.every(f=>set.has(f))?[i]:[]);
  return {signature:JSON.stringify(present),index:matches.length===1?matches[0]:-1};
}

export function linkModeControl(owner,build,index,refresh){
  const line=element("div","szvp-custom-line szvp-state-line");
  const links=build.states[index]?.linkedLoras??[];
  const label=element("small","","LoRAs · "+links.length);
  label.title=links.map(l=>l.lora).join("\n");
  const select=element("select","szvp-grow szsp-popup-input");
  select.setAttribute("aria-label","LoRA synchronization");
  for(const [value,title] of [["send","Preset → LoRA"],["follow","LoRA → Preset"],["both","Bidirectional"],["off","Off"]])
    select.add(new Option(title,value));
  select.value=owner.loraMode??"send";
  select.onchange=()=>{owner.loraMode=select.value;refresh();};
  line.append(label,select);
  return line;
}

export function bindParameterLinks(node,get,changed,warn){
  const seen=new WeakMap();
  function controls(){
    const {layout,build,index,fields}=get();
    const list=[{owner:layout,build,index,members:fields}];
    for(const {group,blocks} of distribute(fields,layout.custom??[])){
      if(group?.build)list.push({owner:group,build:group.build,index:group.index??0,members:blocks.flatMap(b=>b.members)});
    }
    return list.filter(c=>c.members.length&&c.owner.loraMode!=="off"&&c.build?.states.some(s=>s.linkedLoras?.length));
  }
  function follow(importing){
    if(!node.graph||node.mode===2||node.mode===4)return;
    const target=targetLoader(node);
    if(!target)return;
    const sets=controls().filter(c=>["follow","both"].includes(c.owner.loraMode));
    if(!sets.length)return;
    const models=loaderModels(target);
    const index=models&&indexModels(models);
    const entries=connectedStacks(node).find(s=>s.id===target.id)?.entries??[];
    const active=new Set(entries.map(e=>pathKey(e.lora)));
    const {layout}=get();
    let dirty=false;
    for(const c of sets){
      const match=stateMatch(c.build.states,active,index);
      const old=seen.get(c.owner);
      seen.set(c.owner,{target,build:c.build,mode:c.owner.loraMode,signature:match.signature});
      if(importing)continue;
      const initial=!old||old.target!==target||old.build!==c.build||old.mode!==c.owner.loraMode;
      // On restore a two-way binding starts from its saved state. Only changes
      // to the watched files can switch it, never unrelated weight edits.
      if(initial?c.owner.loraMode==="both":old.signature===match.signature)continue;
      if(match.index<0||match.index===c.index)continue;
      const edits=matching(c.members,c.build.states[match.index],f=>layout.locked.includes(f.id));
      if(!edits.length)continue;
      for(const {field,value,mode} of edits){
        field.value=value;
        if(mode)field.mode=mode;
      }
      if(c.owner===layout)get().select(match.index);
      else c.owner.index=match.index;
      dirty=true;
    }
    if(dirty)changed();
  }
  const snapshotGroups=()=>controls().filter(c=>c.owner.loraMode!=="follow").map(c=>{
    const state=c.build.states[c.index];
    return {loadedTitle:c.build.name+" · "+state.name,linkedLoras:state.linkedLoras};
  });
  const refresh=registerLinks(node,{
    enabled:()=>true,warn,
    groups(importing){follow(importing);return snapshotGroups();}
  });
  subscribe(node,()=>{if(controls().length)refresh();});
  return refresh;
}
