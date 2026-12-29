import { openPopup, openConfirmPopup } from "../sp/popup.js";
import { accepts, stateFor, resolveState } from "./bindings.js";

const endpoint = "/sz_toolkit/tools/values/builds";

export function element(tag,cls="",text="") {
  const item=document.createElement(tag);
  item.className=cls;
  if (text) item.textContent=text;
  return item;
}

export function button(text,action,cls="szsp-popup-btn") {
  const item=element("button",cls,text);
  item.type="button";
  item.onclick=action;
  return item;
}

async function request(method="GET",payload,group=false) {
  const response=await fetch(group?"/sz_toolkit/tools/values/groups":endpoint,{method, cache:"no-store",
    headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload)});
  const result=await response.json();
  if (!response.ok || result.error) throw Error(result.error || "Preset request failed");
  return result;
}

export function saveState(anchor,build,current,getFields,load,group=false,node=null) {
  openPopup({anchor,title:group?"Save group state":"Save parameter state",width:370,render(body,{close}) {
    const name=element("input","szsp-popup-input");
    const state=element("input","szsp-popup-input");
    name.placeholder="Preset name";
    state.placeholder="State name";
    name.maxLength=state.maxLength=120;
    name.value=build?.name || "";
    state.value=current?.name || "Default";
    const choices=element("div","szvp-state-actions");
    for (const item of build?.states || []) {
      choices.append(button(item.name,()=>{state.value=item.name;update();}));
    }
    const error=element("div","szsp-popup-error");
    const info=element("div","szsp-popup-message");
    const same=(a,b)=>a.toLowerCase()===b.toLowerCase();
    const target=()=>build && same(name.value.trim(),build.name) ? build : null;
    const existing=()=>target()?.states.find(s=>same(s.name,state.value.trim()));
    let editedLinks;
    const links=button("",async()=>{
      try{
        const [{linkEditor},{injectPopupStyles}]=await Promise.all([
          import("../../prompt/pc/linked_loras.js"),import("../../prompt/pc/popup.js")]);
        if(!links.isConnected)return;
        injectPopupStyles();
        openPopup({anchor:links,nested:true,title:"Linked LoRAs",width:590,render(panel,dialog){
          const editor=linkEditor(node,editedLinks??existing()?.linkedLoras??[]);
          panel.append(editor.root,button("Use selection",()=>{
            editedLinks=editor.snapshot();
            dialog.close();
            update();
          },"szsp-popup-btn primary"));
        }});
      }catch(e){error.textContent=e.message;}
    });
    function update() {
      const selected=editedLinks??existing()?.linkedLoras??[];
      links.textContent="Linked LoRAs · "+selected.length;
      links.title=selected.map(l=>l.lora).join("\n")||"Choose LoRAs for this state";
      error.textContent="";
      choices.hidden=!target();
      save.textContent=existing()?"Overwrite state":target()?"Add state":"Save new preset";
      info.textContent=target()?"Use a new state name to keep the current one.":"A new preset starts with the connected parameters.";
    }
    const save=button("",async()=>{
      const fields=getFields();
      if (!name.value.trim() || !state.value.trim()) {error.textContent="Enter both names.";return;}
      if (!fields.length || fields.some(f=>!accepts(f,f.value))) {error.textContent="Connect parameters and check their values.";return;}
      const old=existing(), base=target();
      const entry=stateFor(state.value.trim(),fields,old);
      const selected=editedLinks??old?.linkedLoras;
      if(selected?.length)entry.linkedLoras=selected;
      const states=old?base.states.map(s=>s===old?entry:s):[...(base?.states||[]),entry];
      const next={name:name.value.trim(),states,id:base?.id,revision:base?.revision};
      save.disabled=true;
      try {
        // A routing choice belongs to the current graph, never the shared library.
        const result=await request("POST",{...next,states:states.map(({routes,...state})=>state)},group);
        close();
        load({...next,...result},states.indexOf(entry));
      } catch(e) {error.textContent=e.message;save.disabled=false;}
    },"szsp-popup-btn primary");
    name.oninput=state.oninput=update;
    update();
    body.append(element("strong","","Preset"),name,element("strong","","State"),state,choices,...(node?[links]:[]),info,error,save);
    (build?state:name).focus();
    if (build) state.select();
  }});
}

export function library(anchor,getFields,load,detach,nested=false,group=false,locked=()=>false) {
  openPopup({anchor,nested,title:group?"Group presets":"Parameter presets",width:430,render(body,{close}) {
    const search=element("input","szsp-popup-input");
    search.placeholder="Find preset or state…";
    const list=element("div","szsp-pick-list szvp-library");
    const status=element("div","szsp-popup-message","Reading library…");
    body.append(search,status,list);
    let presets=[];
    function remove(item,index,owner) {
      openConfirmPopup({anchor:owner,nested:true,title:index<0?"Delete preset?":"Delete state?",
        message:index<0?"Delete “"+item.name+"” and all its states?":"Delete “"+item.states[index].name+"”?",
        async onConfirm() {
          try {
            if (index<0) await request("DELETE",{id:item.id,revision:item.revision},group);
            else {
              const next={...item,states:item.states.filter((_,i)=>i!==index)};
              Object.assign(next,await request("POST",next,group));
              detach(item.id,next);
            }
            if (index<0) detach(item.id);
            await refresh();
          } catch(e) {status.textContent=e.message;}
        },
      });
    }
    function chooseTargets(preset,i){
      const state=preset.states[i];
      const {pairs,ambiguous}=resolveState(getFields(),state,locked);
      if(!ambiguous.size){close();load(preset,i);return;}
      list.replaceChildren();
      status.textContent="Choose destinations for "+state.name+". Each input can be used once.";
      const picks=new Map();
      for(const [item,options] of ambiguous){
        const row=element("label","szvp-state-line");
        const select=element("select","szsp-popup-input");
        select.add(new Option("Skip",""));
        for(const f of options)select.add(new Option(f.targets?.[0]?.detail||f.id,f.id));
        row.append(element("span","",item.name+" = "+item.value),select);
        list.append(row);
        picks.set(item.id,select);
      }
      const apply=button("Apply",()=>{
        const routes=Object.fromEntries([...picks].map(([key,select])=>[key,select.value]));
        const selected=Object.values(routes).filter(Boolean);
        if(!selected.length&&!pairs.size){status.textContent="Select at least one input.";return;}
        if(new Set(selected).size!==selected.length){status.textContent="Choose different inputs.";return;}
        close();
        load({...preset,states:preset.states.map(s=>({...s,routes}))},i);
      },"szsp-popup-btn primary");
      list.append(button("Back",paint),apply);
    }
    function paint() {
      list.replaceChildren();
      const q=search.value.toLowerCase().trim();
      for (const preset of presets) {
        if (![preset.name,...preset.states.map(s=>s.name)].some(v=>v.toLowerCase().includes(q))) continue;
        const head=element("div","szvp-state-line");
        head.append(element("strong","",preset.name)); if (!nested||group) head.append(button("Delete",e=>remove(preset,-1,e.currentTarget)));
        list.append(head);
        preset.states.forEach((state,i)=>{
          const line=element("div","szvp-state-line");
          const {pairs,ambiguous}=resolveState(getFields(),state,locked);
          const choose=button(state.name+" · "+pairs.size+"/"+state.fields.length+(ambiguous.size?" · Choose targets":"")+(state.linkedLoras?.length?" · LoRA ×"+state.linkedLoras.length:""),()=>chooseTargets(preset,i),"szsp-pick-item");
          choose.disabled=!pairs.size&&!ambiguous.size&&(group||!state.linkedLoras?.length);
          choose.title=state.fields.map(f=>f.name+" = "+f.value).join("\n");
          line.append(choose);
          if ((!nested||group) && preset.states.length>1) line.append(button("×",e=>remove(preset,i,e.currentTarget)));
          list.append(line);
        });
      }
      status.textContent=list.childElementCount?"":"No matching presets";
    }
    async function refresh() {
      presets=(await request("GET",undefined,group)).presets;
      paint();
    }
    search.oninput=paint;
    refresh().catch(e=>{status.textContent=e.message;});
    search.focus();
  }});
}
