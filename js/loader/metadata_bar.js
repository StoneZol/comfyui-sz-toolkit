import {api} from "../../../scripts/api.js";
import {openDialog} from "../dialog.js";
import {paintPort} from "./ports.js";
import {transfer} from "./transfer.js";

export function metadataBar(node,ref){
  const toggle=node.widgets?.find(w=>w.name==="auto_metadata");
  const automatic=()=>toggle?.value===true;
  const apply=node.addWidget("button","Apply metadata",null,()=>void run(),{serialize:false});
  const summary=node.addWidget("button","Metadata report",null,showReport,{serialize:false});
  let pending=null,report=[],serial=0;
  const picks=new Map();
  function message(value){
    summary.label="Metadata · "+value;
    node.setDirtyCanvas?.(true,true);
    summary.disabled=!report.length;
  }
  function refresh(){
    paintPort(node,true,automatic());
    apply.disabled=!ref?.value||!!pending;
  }
  function reset(){
    ++serial;
    pending?.abort();
    pending=null;
    report=[];
    picks.clear();
    message(ref?.value?"Ready":"No image");
    refresh();
  }
  node.szRefreshMetadata=refresh;
  function showReport(){
    if(!report.length)return;
    const version=serial;
    openDialog({module:"Image Loader",title:"Metadata import",width:540,render(body,dialog){
      let choose=false;
      for(const row of report){
        const line=document.createElement("div"),title=document.createElement("strong");
        line.style.cssText="display:flex;gap:12px;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid #5556";
        title.textContent=row.label;
        line.append(title);
        if(row.options){
          choose=true;
          const select=document.createElement("select");
          select.style.maxWidth="55%";
          select.add(new Option("Skip",""));
          for(const s of row.options)select.add(new Option(s.label,s.id));
          select.onchange=()=>{if(version===serial)picks.set(row.node,select.value);};
          line.append(select);
        }else{
          const status=document.createElement("span");
          status.textContent=row.applied?"Applied":row.reason;
          status.style.color=row.applied?"#65dbac":"#ecba80";
          line.append(status);
        }
        body.append(line);
      }
      if(choose){
        const retry=document.createElement("button");
        retry.textContent="Apply selected";
        retry.onclick=()=>{dialog.close();if(version===serial)void run(false,true);};
        body.append(retry);
      }
    }});
  }
  async function run(auto=false,selected=false){
    if(!node.graph||!ref?.value||auto&&!automatic())return;
    const graph=node.graph,source=ref.value,version=++serial;
    pending?.abort();
    pending=new AbortController();
    const current=()=>version===serial&&graph===node.graph&&source===ref.value&&(!auto||automatic());
    message("Reading…");
    summary.disabled=true;
    refresh();
    try{
      const response=await api.fetchApi("/sz_toolkit/loader/settings?"+new URLSearchParams({ref:source}),{signal:pending.signal,cache:"no-store"});
      if(!response.ok)throw Error(response.status===404?"Restart ComfyUI":"Source unavailable");
      const data=await response.json();
      if(!current())return;
      const result=await transfer(node,data,picks,current,selected);
      if(!current()||!result)return;
      report=selected?report.map(row=>result.find(r=>r.node===row.node)??row):result;
      const count=report.filter(r=>r.applied).length;
      message(!report.length?"No receivers":report.some(r=>r.options)?"Choose source":count+" / "+report.length+" applied");
    }catch(error){
      if(current()){report=[];message(error.message||"Import failed");}
    }finally{
      if(version===serial){pending=null;refresh();}
    }
  }
  if(toggle){
    const previous=toggle.callback;
    toggle.callback=function(...args){
      const result=previous?.apply(this,args);
      if(pending)reset();
      else refresh();
      return result;
    };
  }
  reset();
  return {reset,run};
}
