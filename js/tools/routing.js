import {registerNode} from "../ui.js";
import {linksAt,notifyParameterSources} from "./vp/bindings.js";
import {installRoutingHints} from "./routing_hints.js";

const limit=128;
const kind=n=>n?.comfyClass??n?.type;
const link=(n,id)=>n.graph?.getLink?.(id)??n.graph?.links?.get?.(id)??n.graph?.links?.[id];
const channel=s=>Number(/^(?:in|true|false)_(\d+)$/.exec(s.name)?.[1]??0);
const concrete=t=>t&&t!=="*"&&t!=="0";
const upstream=(node,input)=>{
  if(input?.link==null)return;
  const wire=link(node,input.link);
  return node.graph?.getNodeById(wire?.origin_id)?.outputs?.[wire?.origin_slot];
};

function control(node){
  const input=node.inputs.find(s=>s.name==="enabled");
  if(input?.link!=null){
    const wire=link(node,input.link);
    const source=node.graph?.getNodeById(wire?.origin_id);
    // Only mirror the visible toggle at the other end of the explicit control wire.
    if(kind(source)!=="SZSwitch"||wire.origin_slot!==0||
        source.inputs.some(s=>s.name==="enabled"&&s.link!=null))return null;
    node=source;
  }
  return node.widgets?.find(w=>w.name==="enabled")?.value??null;
}

function color(slot,state){
  slot.color_on=slot.color_off=state==null?"#9d90cd":state?"#42d392":"#747680";
}

export function mountRouting(node,id){
  installRoutingHints();
  const split=id==="SZSwitch",merge=id==="SZMerge";
  const sides=merge?["true","false"]:["in"];
  const stride=split?2:1,offset=Number(split);
  const output=i=>offset+(i-1)*stride;
  const inputs=i=>node.inputs.filter(s=>channel(s)===i);
  const destinations=i=>Array.from({length:stride},(_,k)=>linksAt(node,output(i)+k)).flat();
  const names=()=>node.properties.szChannels??={};
  node.properties??={};
  let queued=false;
  function schedule(){
    if(queued)return;
    queued=true;
    queueMicrotask(()=>{try{sync();}finally{queued=false;}});
  }
  node.szSyncRouting=schedule;
  function sync(){
    // Keep occupied outputs during rewiring. Compact empty rows together
    // with both ends of each wire so backend channel indexes still match.
    const active=new Set();
    for(const s of node.inputs)if(s.link!=null&&channel(s))active.add(channel(s));
    for(let j=offset;j<node.outputs.length;j++)if(node.outputs[j].links?.length)
      active.add(1+Math.floor((j-offset)/stride));
    const end=Math.max(0,...active);
    for(let i=1;i<=end;i++)for(let k=0;k<stride;k++){
      if(!node.outputs[output(i)+k])node.addOutput((split?(k?"false_":"true_"):"out_")+i,"*");
    }
    let last=0;
    for(let i=1;i<=end;i++)if(active.has(i)){
      last++;
      if(last!==i)swap(last,i);
    }
    const count=Math.min(last+1,limit);
    const total=output(last+1);
    while(node.outputs.length>total)node.removeOutput(node.outputs.length-1);
    for(let j=node.inputs.length-1;j>=0;j--)if(channel(node.inputs[j])>count)node.removeInput(j);
    const enabled=control(node);
    if(split){
      color(node.outputs[0],enabled);
      for(const w of linksAt(node,0)){
        const target=node.graph.getNodeById(w.target_id);
        if(kind(target)==="SZMerge")target.szSyncRouting?.();
      }
    }
    for(let i=1;i<=count;i++){
      for(const side of sides){
        const name=side+"_"+i;
        if(!node.inputs.some(s=>s.name===name))node.addInput(name,"*",{shape:7});
      }
      const ins=inputs(i);
      const sources=ins.map(s=>upstream(node,s)).filter(Boolean);
      const wires=destinations(i);
      const targetTypes=wires.map(w=>node.graph.getNodeById(w.target_id)?.inputs?.[w.target_slot]?.type);
      const type=sources.map(s=>s.type).find(concrete)??targetTypes.find(concrete)??"*";
      const title=names()[i]||(!merge&&(sources[0]?.label||sources[0]?.name)?.slice(0,64))||
        (type==="*"?"Channel "+i:type+" "+i);
      for(const s of ins){
        s.type=type;
        const yes=s.name.startsWith("true_");
        s.label=merge?(yes?"True":"False")+" · "+i:i>last?"+":title;
        if(merge)color(s,enabled==null?null:enabled===yes);
      }
      if(i>last)continue;
      for(let k=0;k<stride;k++){
        const j=output(i)+k;
        const s=node.outputs[j],label=split?title+(k?" · False":" · True"):title;
        const changed=s.type!==type||s.label!==label;
        s.type=type;
        s.label=label;
        if(split)color(s,enabled==null?null:enabled===(k===0));
        if(changed)for(const w of linksAt(node,j))node.graph.getNodeById(w.target_id)?.szSyncRouting?.();
      }
    }
    const min=node.computeSize();
    if(node.size[1]<min[1])node.setSize([Math.max(node.size[0],min[0]),min[1]]);
    node.setDirtyCanvas(true,true);
  }

  function edit(fn){
    node.graph?.beforeChange?.(node);
    try{fn();sync();}finally{node.graph?.afterChange?.(node);}
  }
  function swap(i,j){
    // Snapshot both ends before changing any slot index, including fan-out.
    const moves=[];
    for(const [a,b] of [[i,j],[j,i]]){
      inputs(a).forEach((s,k)=>{
        const wire=s.link==null?null:link(node,s.link);
        const next=node.inputs.indexOf(inputs(b)[k]);
        if(wire)moves.push(()=>{wire.target_slot=next;});
      });
      for(const w of destinations(a)){
        const next=w.origin_slot+output(b)-output(a);
        moves.push(()=>{w.origin_slot=next;});
      }
    }
    // Keep slot objects with their wires. Some LiteGraph versions derive
    // links from the graph and expose read-only slot link collections.
    const exchange=(slots,a,b)=>{
      [slots[a],slots[b]]=[slots[b],slots[a]];
      [slots[a].name,slots[b].name]=[slots[b].name,slots[a].name];
    };
    const left=inputs(i),right=inputs(j);
    left.forEach((s,k)=>exchange(node.inputs,node.inputs.indexOf(s),node.inputs.indexOf(right[k])));
    for(let k=0;k<stride;k++)exchange(node.outputs,output(i)+k,output(j)+k);
    for(const move of moves)move();
    const labels=names();
    [labels[i],labels[j]]=[labels[j],labels[i]];
  }
  const menu=node.getExtraMenuOptions;
  node.getExtraMenuOptions=function(canvas,options){
    const result=menu?.call(this,canvas,options);
    const count=(node.outputs.length-offset)/stride;
    const entries=[];
    for(let i=1;i<=count;i++){
      entries.push({content:"Channel "+i,submenu:{options:[
        {content:"Rename",callback:()=>{
          const title=window.prompt("Channel name (blank for automatic)",names()[i]??"");
          if(title!=null)edit(()=>{names()[i]=title.trim().slice(0,64);});
        }},
        {content:"Move up",disabled:i===1,callback:()=>{if(i>1)edit(()=>swap(i,i-1));}},
        {content:"Move down",disabled:i===count,callback:()=>{if(i<count)edit(()=>swap(i,i+1));}},
      ]}});
    }
    if(entries.length)options.unshift({content:"Channels",submenu:{options:entries}});
    return result;
  };
  const toggle=node.widgets?.find(w=>w.name==="enabled");
  if(toggle){
    const previous=toggle.callback;
    toggle.callback=function(...args){const result=previous?.apply(this,args);schedule();return result;};
  }
  for(const key of ["onConfigure","onAdded","onConnectionsChange"]){
    const previous=node[key];
    node[key]=function(...args){
      const result=previous?.apply(this,args);
      schedule();
      if(key==="onConnectionsChange"&&!merge)notifyParameterSources(node);
      return result;
    };
  }
  sync();
  node.setSize([Math.max(230,node.computeSize()[0]),node.computeSize()[1]]);
}

for(const id of ["SZRelay","SZSwitch","SZMerge"])registerNode(id,{
  name:"sz.toolkit.tools."+id,
  async beforeRegisterNodeDef(type){
    const created=type.prototype.onNodeCreated;
    type.prototype.onNodeCreated=function(...args){
      const result=created?.apply(this,args);
      mountRouting(this,id);
      return result;
    };
  },
});

