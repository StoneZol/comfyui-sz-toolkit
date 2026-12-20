import {element,button,library,saveState} from "./build_library.js";
import {accepts} from "./bindings.js";
import {sections} from "./layout.js";
import {valueWidget} from "./value_widget.js";
import {stateLock,seedBar,sizeBar} from "./controls.js";
import {GRIP_ICON_SVG,LOAD_ICON_SVG,SAVE_ICON_SVG} from "../sp/icons.js";

export function initialGroups(fields){
  return sections(fields,{grouped:true,inner:{}}).map(g=>({
    name:g.label,ids:g.blocks.flatMap(b=>b.members.map(f=>f.id))
  }));
}

// A width/height block travels as one. Keep disconnected IDs for reconnection.
export function distribute(fields,groups){
  const blocks=sections(fields,{grouped:false,inner:{}}).flatMap(g=>g.blocks);
  const remaining=new Set(blocks);
  const result=groups.map(group=>{
    const assigned=[];
    for(const id of group.ids){
      const block=blocks.find(b=>b.members.some(f=>f.id===id));
      if(block&&remaining.delete(block))assigned.push(block);
    }
    return {group,blocks:assigned};
  });
  if(remaining.size)result.push({group:null,blocks:[...remaining]});
  return result;
}

export function moveBlock(groups,block,target,before){
  const ids=block.members.map(f=>f.id);
  for(const g of groups)g.ids=g.ids.filter(id=>!ids.includes(id));
  const at=target.ids.indexOf(before);
  target.ids.splice(at<0?target.ids.length:at,0,...ids);
  target.folded=false;
}

export function matching(fields,state,locked){
  return fields.flatMap(f=>{
    const record=state.fields.find(r=>r.id===f.id&&r.type===f.type);
    if(locked(f)||!record||!accepts(f,record.value))return [];
    return [{field:f,value:record.value,mode:f.mode?(record.mode??f.mode):undefined}];
  });
}

export function groupEditor(host,{fields,groups,locked,toggleLock,fixed=()=>false,
  change,refresh,reset,origin,exit}){
  const root=element("div","szvp-custom szvp-parameters");
  host.append(root);
  let dragged=null,height=42;
  const line=(...children)=>{
    const row=element("div","szvp-custom-line");
    row.append(...children);return row;
  };
  const add=button("+ Group",()=>{
    let n=groups.length+1;
    while(groups.some(g=>g.name==="Group "+n))n++;
    groups.push({name:"Group "+n,ids:[]});
    refresh();
  });
  root.append(line(add,element("small","szvp-grow","Drag parameters by the grip"),button("Exit groups",exit)));
  for(const {group,blocks} of distribute(fields,groups)){
    const card=element("div","szvp-custom-card");
    root.append(card);
    const members=blocks.flatMap(b=>b.members);
    const available=()=>members.filter(f=>!locked(f));
    let updatePreset=()=>{};
    function attach(build,index,apply=true){
      if(!root.isConnected)return;
      if(apply&&build){
        const edits=matching(members,build.states[index],locked);
        if(!edits.length){refresh();return alert("No compatible unlocked fields in this group.");}
        for(const {field,value,mode} of edits){
          field.value=value;
          if(mode)field.mode=mode;
          change(field);
        }
      }
      group.build=build;group.index=index;
      refresh();
    }
    function dropZone(el,before){
      el.ondragover=e=>{
        if(!dragged)return;
        e.preventDefault();e.stopPropagation();
        el.classList.add("szvp-drop");
      };
      el.ondragleave=e=>{if(!el.contains(e.relatedTarget))el.classList.remove("szvp-drop");};
      el.ondrop=e=>{
        if(!dragged)return;
        e.stopPropagation();e.preventDefault();
        if(dragged===before)return;
        moveBlock(groups,dragged,group,before?.id);
        dragged=null;refresh();
      };
    }
    height+=48;
    if(group){
      dropZone(card);
      const name=element("input","szvp-grow");
      name.value=group.name;name.maxLength=80;
      name.setAttribute("aria-label","Group name");
      name.onchange=()=>{group.name=name.value.trim()||group.name;name.value=group.name;refresh(false);};
      const fold=button(group.folded?"›":"⌄",()=>{group.folded=!group.folded;refresh();});
      fold.title=group.folded?"Expand group":"Collapse group";
      const remove=button("×",()=>{
        if(group.ids.length&&!confirm("Remove this group? Parameters stay connected and return to Unassigned."))return;
        groups.splice(groups.indexOf(group),1);refresh();
      });
      remove.title="Remove group";
      card.append(line(fold,name,element("small","",String(members.length)),remove));
      if(group.folded)continue;
      if(!members.length){
        card.append(element("small","","Drop parameters here"));height+=28;continue;
      }
      const build=group.build, index=group.index??0;
      const load=button("Load",()=>library(load,available,attach,(id,next)=>{
        if(group.build?.id===id){
          const selected=group.build.states[group.index]?.name;
          const at=next?.states.findIndex(s=>s.name===selected)??-1;
          attach(next??null,Math.max(at,0),false);
        }
      },true,true));
      const save=button("Save",()=>saveState(save,build,build?.states[index],()=>members,
        (next,i)=>attach(next,i,false),true));
      for(const [btn,icon] of [[load,LOAD_ICON_SVG],[save,SAVE_ICON_SVG]]){
        btn.innerHTML=icon+"<span>"+btn.textContent+"</span>";
        btn.classList.add("szvp-custom-action");
      }
      const tools=line(load,save);
      if(build){
        const detach=button("×",()=>attach(null,0,false));
        detach.title="Detach preset and keep values";
        const label=element("strong","szvp-grow");
        updatePreset=()=>{
          const saved=build.states[index].fields;
          const dirty=members.some(f=>!saved.some(v=>v.id===f.id&&v.type===f.type&&v.value===f.value&&(!f.mode||f.mode===v.mode)));
          label.textContent=build.name+(dirty?" *":"");
          label.title=label.textContent;
        };
        updatePreset();
        tools.append(label,detach);
      }
      card.append(tools);height+=36;
      if(build){
        const select=element("select","szvp-grow");
        select.setAttribute("aria-label",group.name+" state");
        build.states.forEach((state,i)=>select.add(new Option(state.name,String(i),false,i===index)));
        select.onchange=()=>attach(build,Number(select.value));
        const step=d=>attach(build,(index+d+build.states.length)%build.states.length);
        const revert=button("↺",()=>attach(build,index));
        revert.title="Restore group state";
        card.append(line(button("‹",()=>step(-1)),select,button("›",()=>step(1)),revert));
        height+=36;
      }
    }else card.append(element("strong","","Unassigned"));
    for(const block of blocks){
      const box=element("div","szvp-custom-block");
      if(group)dropZone(box,block);
      const grip=element("span","szvp-custom-grip");
      grip.innerHTML=GRIP_ICON_SVG;grip.draggable=true;grip.title="Drag to another group";
      grip.ondragstart=e=>{
        dragged=block;e.dataTransfer.setData("application/x-sz-field",block.id);e.dataTransfer.effectAllowed="move";
        e.stopPropagation();
      };
      grip.ondragend=()=>{dragged=null;root.querySelectorAll(".szvp-drop").forEach(el=>el.classList.remove("szvp-drop"));};
      const [first,second]=block.members;
      const commit=()=>{for(const f of block.members)change(f);refresh();};
      const sizes=second?sizeBar(first,second,commit):null;
      for(const f of block.members){
        const title=element("span","szvp-grow",f.name);
        title.title=f.targets.map(t=>t.detail||t.label).join("\n");
        const lock=stateLock(()=>locked(f),()=>toggleLock(f));
        lock.disabled=fixed(f);
        const badge=element("small","",origin?.(f)??("#"+f.targets[0].id));
        const control=valueWidget(f,v=>{f.value=v;change(f);updatePreset();sizes?.refresh();if(origin)badge.textContent=origin(f);});
        control.inert=fixed(f);
        const row=line(f===first?grip:element("span","szvp-custom-grip"),title,badge,lock,control);
        if(reset&&!fixed(f)){
          const undo=button("↺",()=>reset(f));undo.title="Reset "+f.name;row.append(undo);
        }
        box.append(row);height+=36;
      }
      const special=sizes?.bar??(first.mode?seedBar(first,commit):null);
      if(special){special.inert=block.members.some(fixed);box.append(special);height+=36;}
      card.append(box);
    }
  }
  return height;
}
