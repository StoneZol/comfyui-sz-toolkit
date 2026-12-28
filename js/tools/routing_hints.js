import {app} from "../../../scripts/app.js";
import {linksAt} from "./vp/bindings.js";

export function connectionHint(node,input,index){
  const graph=node.graph;
  const slot=(input?node.inputs:node.outputs)?.[index];
  if(!graph||!slot||(input&&slot.link==null))return "";
  const wires=input?[graph.getLink?.(slot.link)??graph.links?.get?.(slot.link)??graph.links?.[slot.link]]:linksAt(node,index);
  const rows=[];
  for(const wire of wires){
    if(!wire)continue;
    const id=input?wire.origin_id:wire.target_id;
    const peer=graph.getNodeById(id);
    if(!peer)continue;
    const port=input?peer.outputs?.[wire.origin_slot]:peer.inputs?.[wire.target_slot];
    const title=peer.title||peer.constructor?.title||peer.comfyClass||peer.type;
    const name=port?.label||port?.localized_name||port?.name;
    rows.push((input?"From ":"To ")+title+" #"+id+(name?" · "+name:""));
  }
  return rows.join("\n");
}

// Nodes 2.0 builds its tooltip from the shared node definition. Only update
// the visible tooltip owned by the hovered trigger, never shared definitions.
export function updateHint(trigger,text){
  const id=trigger.getAttribute("aria-describedby");
  const description=id&&document.getElementById(id);
  const content=description?.closest?.('[data-slot="tooltip-content"]');
  if(!content)return false;
  const body=content.querySelector(":scope > div")??content;
  const label=Array.from(body.childNodes).find(n=>n.nodeType===3&&n.data.trim());
  if(!label)return false;
  if(body!==content)body.style.whiteSpace="pre-line";
  label.data=text;
  description.textContent=text;
  return true;
}

let installed=false;
export function installRoutingHints(){
  if(installed||typeof document==="undefined")return;
  installed=true;
  let stop=()=>{};
  function clear(){stop();stop=()=>{};}
  document.addEventListener("pointerover",event=>{
    const trigger=event.target.closest?.(".lg-slot");
    if(!trigger||event.buttons||event.relatedTarget instanceof Node&&trigger.contains(event.relatedTarget))return;
    clear();
    const key=trigger.querySelector("[data-slot-key]")?.dataset.slotKey;
    const match=/^(.+)-(in|out)-(\d+)$/.exec(key);
    if(!match)return;
    const graph=app.canvas?.graph;
    const node=graph?.getNodeById(match[1])??graph?.getNodeById(Number(match[1]));
    if(!node?.szSyncRouting)return;
    const describe=()=>connectionHint(node,match[2]==="in",Number(match[3]));
    if(!describe())return;
    let frame;
    const observer=new MutationObserver(refresh);
    function refresh(){
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        const text=describe();
        if(text&&updateHint(trigger,text))clear();
      });
    }
    const timer=setTimeout(clear,10000);
    stop=()=>{
      observer.disconnect();
      trigger.removeEventListener("pointerleave",clear);
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
    trigger.addEventListener("pointerleave",clear);
    observer.observe(trigger,{attributes:true,attributeFilter:["aria-describedby"]});
    refresh();
  },true);

  // Classic canvas has no DOM triggers for ports.
  let timer,tip;
  function hide(){
    clearTimeout(timer);
    timer=null;
    tip?.remove();
    tip=null;
  }
  document.addEventListener("pointermove",e=>{
    if(timer||tip)hide();
    const canvas=app.canvas;
    if(e.buttons||e.target!==canvas?.canvas||!canvas.node_over?.szSyncRouting)return;
    timer=setTimeout(()=>{
      timer=null;
      const node=canvas.node_over;
      if(!node?.szSyncRouting||node.flags?.collapsed)return;
      const hit=node.getSlotInPosition(...canvas.graph_mouse);
      const text=hit&&connectionHint(node,!!hit.input,hit.slot);
      if(!text)return;
      tip=document.createElement("div");
      tip.textContent=text;
      tip.style.cssText="position:fixed;z-index:10000;pointer-events:none;white-space:pre-line;overflow-wrap:anywhere;max-width:min(420px,90vw);border:1px solid #625875;border-radius:6px;padding:8px 12px;color:#fff;background:#1a1920;font:13px/1.5 system-ui";
      document.body.append(tip);
      tip.style.left=Math.max(4,Math.min(e.clientX+12,innerWidth-tip.offsetWidth-6))+"px";
      tip.style.top=Math.max(4,e.clientY+tip.offsetHeight+20>innerHeight?e.clientY-tip.offsetHeight-12:e.clientY+14)+"px";
    },app.ui?.settings?.getSettingValue?.("LiteGraph.Node.TooltipDelay")??400);
  });
  for(const type of ["pointerdown","wheel","blur","keydown"])window.addEventListener(type,hide,true);
  document.addEventListener("pointerleave",hide);
}
