import {controllerFor} from "./project.js";

// Keep DOM measurements, socket order and serialization intact. This is a
// reversible view over the live editor, never a copy of a shot's values.
export function bindOwnership(node){
  const host=node.szpHost;
  let current=null, release, pending=false, removed=false;
  function refresh(){
    pending=false;
    const owner=removed?null:controllerFor(node);
    if(current===owner)return;
    current?.szpClearView?.();
    release?.();
    release=null;
    current=owner;
    node.szpOnOwnershipChange?.(!!owner);
    node.szRefreshMetadata?.();
    if(owner){
      const lock=document.createElement("button");
      lock.type="button";
      lock.className="szp-owner";
      lock.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
      lock.append("Controlled by SZ Producer #"+owner.id+" ↗");
      lock.title="Open Producer to edit. Disconnect the producer wire to restore this editor.";
      lock.onclick=()=>controllerFor(node)?.szpOpen?.();
      const scroll=host.scrollTop;
      host.scrollTop=0;
      const children=[...host.children].filter(c=>!c.inert&&!c.classList.contains("szp-monitor"));
      for(const child of children)child.inert=true;
      const undo=[];
      for(const field of node.szpNativeFields??[]){
        const {hidden,disabled,options}=field;
        field.hidden=field.disabled=true;
        field.options={...options,hidden:true,hideInPanel:true};
        undo.push(()=>Object.assign(field,{hidden,disabled,options}));
      }
      host.classList.add("szp-owned");
      host.append(lock);
      release=()=>{
        lock.remove();
        host.classList.remove("szp-owned");
        host.scrollTop=scroll;
        for(const child of children)child.inert=false;
        for(const restore of undo)restore();
      };
    }
    node.setDirtyCanvas?.(true,true);
  }
  node.szpRefreshOwnership=()=>{
    if(!pending){pending=true;queueMicrotask(refresh);}
  };
  for(const key of ["onAdded","onConfigure","onConnectionsChange","onRemoved"]){
    const previous=node[key];
    node[key]=function(...args){
      if(key==="onAdded")removed=false;
      if(key==="onRemoved"){removed=true;refresh();}
      const result=previous?.apply(this,args);
      node.szpRefreshOwnership();
      return result;
    };
  }
  node.szpRefreshOwnership();
}
