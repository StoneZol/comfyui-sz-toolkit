import {clearView} from "./monitor.js";
import {stages,syncSockets} from "./stages.js";
import {registerNode} from "../ui.js";
import {workspace} from "./workspace.js";
import {stylesForDemo,el,button} from "./ui.js";
import {project,sourceFor,stats,Queue} from "./project.js";
import {submit,graphNodes} from "./runner.js";

const sessions=new WeakMap();
function resolve(node) {
  const producer=sourceFor(node);
  if(!producer) return null;
  producer.properties??={};
  const p=producer.properties.szProduction??=project();
  p.overrides??={};
  let q=sessions.get(producer);
  if(q?.p!==p) {
    q?.pause();
    q=new Queue(p,job=>submit(producer,p,job),()=>{
      producer.setDirtyCanvas(true,true);
      producer.graph?.change?.();
      for(const peer of graphNodes(producer)) if(peer.szpRefresh && sourceFor(peer)===producer) peer.szpRefresh();
      q.render?.();
    });
    sessions.set(producer,q);
  }
  return q;
}

function install(node,batch) {
  stylesForDemo();
  const panel=el("div","szp-node szm-detail");
  const count=el("div",""), status=el("small",""),name=el("strong","");
  const progress=el("progress","");
  function refresh() {
    if(batch)syncSockets(node);
    const q=resolve(node);
    const outputs=batch?stages(node,q?.p):[];
    const summary=outputs.filter(s=>s.enabled).length+" / "+outputs.length+" stages enabled by default";
    launch.disabled=!q;
    if(!q) {
      count.textContent="Connect SZ Producer";
      status.textContent=summary;
      name.textContent="Batch Saver";
      progress.hidden=true;
      return;
    }
    const a=stats(q.p);
    name.textContent=q.p.name+" · "+q.state;
    progress.hidden=false;
    progress.max=batch?Math.max(1,a.files):a.total;
    progress.value=batch?a.approved:a.total-a.pending-a.retake-a.failed;
    count.textContent=batch?a.approved+" approved · "+a.review+" to review":q.p.scenes.length+" scenes · "+a.total+" slots";
    status.textContent=a.pending+" pending · "+a.retake+" queued frames · "+a.failed+" skipped";
    if(batch)status.textContent=summary;
    pause.hidden=!q.busy;
    pause.disabled=q.state!=="Running";
  }
  const launch=button(batch?"Open Batch Saver":"Open Producer",()=>{
    const q=resolve(node);
    if(q){clearView(sourceFor(node));}
    if(q) workspace(sourceFor(node),q,batch);
  },"primary");
  const pause=button("Pause after current job",()=>resolve(node)?.pause());
  pause.hidden=true;
  panel.append(name,count,progress,status,launch,pause);
  panel.addEventListener("pointerdown",e=>e.stopPropagation());
  node.szpRefresh=refresh;
  if(!batch){
    node.szpOpen=()=>launch.click();
    node.szpClearView=()=>clearView(node);
  }
  const widget=node.addDOMWidget("sz_production_ui","div",panel,{serialize:false,hideOnZoom:false});
  widget.computeSize=w=>[w||260,190];
  widget.computeLayoutSize=()=>({minWidth:245,minHeight:190});
  node.setSize([Math.max(265,node.size[0]),Math.max(265,node.size[1])]);
  refresh();
}
for(const id of ["SZProducer","SZBatchSaver"]) registerNode(id,{
  name:"SZToolkit."+id,
  beforeRegisterNodeDef(type) {
    const proto=type.prototype, create=proto.onNodeCreated;
    proto.onNodeCreated=function(...args) {
      const result=create?.apply(this,args);
      install(this,id==="SZBatchSaver");
      return result;
    };
    const removed=proto.onRemoved;
    proto.onRemoved=function(...args) {
      sessions.get(this)?.pause();
      clearView(this);
      return removed?.apply(this,args);
    };
    for(const key of ["onConnectionsChange","onConfigure","onAdded"]) {
      const old=proto[key];
      proto[key]=function(...args) {
        const result=old?.apply(this,args);
        queueMicrotask(()=>{
          this.szpRefresh?.();
          // A reroute can acquire or lose its source without an input event downstream.
          for(const peer of graphNodes(this))peer.szpRefreshOwnership?.();
        });
        return result;
      };
    }
  }
});
