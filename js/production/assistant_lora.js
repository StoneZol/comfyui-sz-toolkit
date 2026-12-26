import {api} from "../../../scripts/api.js";
import {button,el} from "./ui.js";
import {row,note,input} from "./editor.js";
import {match,modelFrame} from "../models/library.js";
import {openLoraDetails} from "../lora/ullc/civitai_toolkit_info.js";
import {candidate,search as findLoras,recall} from "./assistant_core.js";

const basename=m=>m.filename.split(/[\\/]/).pop();
const title=m=>m.civitai_model_name?.trim()||basename(m);
const completeness=m=>Number(!!m.local_cover_path)*2+Number(!!m.civitai_model_name?.trim());

// Keep IDs bound to the original live registry, even when the display order changes.
function browse(models){
  const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:"base"});
  return models.map((m,i)=>({m,i})).sort((a,b)=>
    completeness(b.m)-completeness(a.m)||collator.compare(title(a.m),title(b.m))||
    collator.compare(a.m.filename,b.m.filename)).map(({m,i})=>candidate(m,i));
}

export function pickLoras(chooser,models,select,{query="",matches=[],initial=[],action="Use selected",skip="Back"}={}){
  const selected=new Map(),buttons=new Map();
  for(const record of initial){
    const hit=recall(models,record);
    if(hit)selected.set(hit.id,hit);
  }
  const chips=el("div","row lora-choices");
  const apply=button(action,()=>select([...selected.values()]),"primary");
  function update(){
    apply.disabled=!!query&&!selected.size;
    chips.replaceChildren();
    for(const [id,hit] of selected){
      const chip=button(title(models[Number(id.slice(1))])+" ×",()=>{selected.delete(id);update();});
      chip.title=models[Number(id.slice(1))].filename;
      chips.append(chip);
    }
    chips.hidden=!selected.size;
    for(const [id,b] of buttons)b.setAttribute("aria-pressed",String(selected.has(id)));
  }
  const results=el("div","assistant-grid");
  const summary=note("");
  const more=button("Show more",()=>page());
  let list=[],offset=0,all;
  function page(){
    for(const hit of list.slice(offset,offset+24)){
      const m=models[Number(hit.id.slice(1))];
      const b=button("",()=>{
        if(selected.has(hit.id))selected.delete(hit.id);
        else selected.set(hit.id,hit);
        update();
      },"tile stack assistant-match");
      buttons.set(hit.id,b);
      b.title=m.filename;
      const cover=m.local_cover_path;
      b.append(modelFrame(cover&&(api.apiURL?.(cover)??cover),m.hash?"No preview":"Not indexed"),
        el("strong","",title(m)));
      const details=[hit.reason,m.base_model,m.version_name].filter(Boolean).join(" · ");
      if(details)b.append(note(details));
      if(title(m)!==basename(m))b.append(note(basename(m)));
      if(hit.triggers.length)b.append(note(hit.triggers.join(", ")));
      const card=el("div","stack assistant-lora-card");
      card.append(b,button("Info",()=>openLoraDetails(m.filename)));
      results.append(card);
    }
    offset+=24;
    more.hidden=offset>=list.length;
    update();
  }
  function show(value){
    list=value.trim()?findLoras(models,value,match):(all??=browse(models));
    summary.textContent=list.length+" matches";
    if(value===query&&matches.some(m=>m.reason)){
      const combined=new Map([...matches,...list].map(m=>[m.id,m]));
      for(const m of matches)combined.set(m.id,m);
      list=[...combined.values()];
      summary.textContent=list.length+" matches · Hybrid search";
    }else if(!list.length&&value===query&&matches.length){
      list=matches;
      summary.textContent="No full match · Similar names";
    }
    offset=0;
    buttons.clear();results.replaceChildren();
    if(!list.length)results.append(note("No match. Shorten the search or clear it to browse all LoRAs."));
    page();
  }
  const filter=input("Search names, files, tags, triggers or notes",query,show);
  chooser.append(note(query?"Select one or more LoRAs for this shot. Confirmed matches are remembered for this production.":"Select multiple files across searches. Click a selection again to remove it."),
    row(filter,button("Browse all",()=>{filter.value="";show("");filter.focus?.();}),button(skip,()=>select(null)),apply),
    chips,summary,results,more);
  show(query);
  filter.focus?.({preventScroll:true});
  filter.select?.();
}
