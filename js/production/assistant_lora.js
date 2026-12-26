import {api} from "../../../scripts/api.js";
import {button,el} from "./ui.js";
import {row,note,input} from "./editor.js";
import {match} from "../models/library.js";
import {openLoraDetails} from "../lora/ullc/civitai_toolkit_info.js";
import {search as findLoras,recall} from "./assistant_core.js";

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
      const chip=button(hit.name+" ×",()=>{selected.delete(id);update();});
      chip.title=models[Number(id.slice(1))].filename;
      chips.append(chip);
    }
    chips.hidden=!selected.size;
    for(const [id,b] of buttons)b.setAttribute("aria-pressed",String(selected.has(id)));
  }
  const results=el("div","assistant-grid");
  const summary=note("");
  const more=button("Show more",()=>page());
  let list=[],offset=0;
  function page(){
    for(const hit of list.slice(offset,offset+24)){
      const m=models[Number(hit.id.slice(1))];
      const b=button("",()=>{
        if(selected.has(hit.id))selected.delete(hit.id);
        else selected.set(hit.id,hit);
        update();
      },"tile stack assistant-match");
      buttons.set(hit.id,b);
      if(m.local_cover_path){
        const img=el("img","assistant-reference");
        img.src=api.apiURL?.(m.local_cover_path)??m.local_cover_path;img.alt="";img.loading="lazy";
        b.append(img);
      }
      b.append(el("strong","",hit.name),note([hit.reason,hit.base,hit.version].filter(Boolean).join(" · ")),note(m.filename));
      if(hit.triggers.length)b.append(note(hit.triggers.join(", ")));
      const card=el("div","stack");
      card.append(b,button("Info",()=>openLoraDetails(m.filename)));
      results.append(card);
    }
    offset+=24;
    more.hidden=offset>=list.length;
    update();
  }
  function show(value){
    list=findLoras(models,value,match);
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
