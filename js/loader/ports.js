import {controllerFor} from "../production/project.js";

export const typeOf=n=>n?.comfyClass??n?.type;
export const receiving=n=>n.properties?.sz_receive_metadata===true&&!controllerFor(n)&&![2,4].includes(n.mode);

export function sourceOf(node){
  const seen=new Set();
  for(let slot=node.inputs?.findIndex(i=>i.name==="metadata"&&i.type==="DICT");slot>=0;slot=0){
    if(node.inputs[slot]?.link==null||seen.has(node))return null;
    seen.add(node);
    const prev=node.getInputNode?.(slot);
    if(typeOf(prev)==="SZImageLoader")return prev;
    if(typeOf(prev)!=="Reroute")return null;
    node=prev;
  }
  return null;
}

export function paintPort(node,output,on){
  const port=(output?node.outputs:node.inputs)?.find(s=>s.name==="metadata");
  if(!port)return;
  // Classic LiteGraph reads both colors. The label also covers Vue sockets
  // where Comfy themes can replace the type color.
  port.color_on=port.color_off=on?"#42d392":"#f36b76";
  port.label=(on?"🟢":"🔴")+" metadata";
  port.tooltip=output?(on?"Auto apply on upload":"Manual apply only"):
    controllerFor(node)?"Controlled by Producer":on?"Receive image settings":"Metadata blocked";
  node.setDirtyCanvas?.(true,true);
}

export function property(node,key,value){
  node.graph?.beforeChange?.(node);
  try{
    if(node.setProperty)node.setProperty(key,value);
    else node.properties[key]=value;
    node.szRefreshMetadata?.();
  }finally{node.graph?.afterChange?.(node);}
}

export function bindReceiver(node){
  if(!["SZPromptManager","SZLoRALoader"].includes(typeOf(node))){
    const menu=node.getExtraMenuOptions;
    node.getExtraMenuOptions=function(canvas,options){
      const extra=menu?.call(this,canvas,options);
      const enabled=this.properties.sz_receive_metadata===true;
      options.unshift({
        content:"Receive metadata · "+(enabled?"On":"Off"),
        disabled:!!controllerFor(this),
        callback:()=>property(this,"sz_receive_metadata",!enabled),
      });
      return extra;
    };
  }
  function refresh(){
    if(!node.inputs?.some(i=>i.name==="metadata"))node.addInput("metadata","DICT",{shape:7});
    const on=receiving(node);
    paintPort(node,false,on);
  }
  node.szRefreshMetadata=refresh;
  for(const key of ["onConfigure","onAdded","onConnectionsChange","onModeChange","onPropertyChanged"]){
    const previous=node[key];
    node[key]=function(...args){
      const result=previous?.apply(this,args);
      if(key!=="onPropertyChanged"||args[0]==="sz_receive_metadata")queueMicrotask(refresh);
      return result;
    };
  }
  refresh();
}
