// The first socket retains the original API name. Labels follow the graph or user edits.
const socket=i=>i===1?"images":"images_"+i;
export function stages(node,p,scene){
  const result=[];
  for(const [index,input] of (node.inputs??[]).entries()){
    if(input.type!=="IMAGE"||input.link==null)continue;
    const source=node.graph?node.getInputNode(index):null;
    const key=input.name,identity=node.properties?.szStageKeys?.[key]??key,id=node.id+"/"+identity;
    const fallback=source?.title||source?.comfyClass||source?.type||"Image";
    const name=node.properties?.szStageNames?.[identity]||fallback;
    const shared=p?.stages?.[id]??true;
    const local=scene?.stages?.[id];
    result.push({key,identity,id,name,fallback,source:source?.id,index,shared,local,enabled:local??shared});
  }
  const names=result.map(s=>s.name);
  for(const s of result)if(names.indexOf(s.name)!==names.lastIndexOf(s.name))
    s.name+=" #"+s.source+" · "+(s.identity.split("_")[1]??1);
  return result;
}

export function syncSockets(node){
  const inputs=node.inputs;
  if(!inputs?.some(i=>i.name==="images"))return;
  // Compact wires without renumbering their stage settings or changing the
  // serialized input schema. Keep the spare's identity for reconnects.
  let next=1;
  for(let i=1;i<inputs.length;i++){
    if(inputs[i].link==null)continue;
    if(i!==next){
      const link=inputs[i].link;
      const wire=node.graph?.getLink?.(link)??node.graph?.links?.get?.(link)??node.graph?.links?.[link];
      if(!wire)return;
      const keys=node.properties.szStageKeys??={};
      const a=inputs[next].name,b=inputs[i].name;
      [keys[a],keys[b]]=[keys[b]??b,keys[a]??a];
      [inputs[next],inputs[i]]=[inputs[i],inputs[next]];
      inputs[next].name=a;
      inputs[i].name=b;
      wire.target_slot=next;
    }
    next++;
  }
  while(inputs.length>2 && inputs.at(-1).link==null && inputs.at(-2).link==null)
    node.removeInput(inputs.length-1);
  if(inputs.at(-1).link!=null && inputs.length<=128){
    node.addInput(socket(inputs.length),"IMAGE");
    const height=node.computeSize?.()[1];
    if(height>node.size[1])node.setSize([node.size[0],height]);
  }
  for(const input of inputs)if(input.type==="IMAGE"&&input.link==null)input.label="+ Image";
  for(const stage of stages(node))inputs[stage.index].label=stage.name;
}

// Split just the terminal node in the private queued graph. A cached
// ExecutionBlocker on one input would otherwise cancel every stage.
export function stageTargets(saver,p,scene,slot,workflow,output){
  const active=stages(saver,p,scene).filter(s=>s.enabled);
  if(!active.length)throw Error("Enable at least one connected Batch Saver image in Output stages.");
  const original=workflow.nodes.find(n=>String(n.id)===String(saver.id));
  const data=output[saver.id], {producer}=data.inputs;
  let next=Math.max(Number(workflow.last_node_id)||0,...workflow.nodes.map(n=>Number(n.id)||0));
  const targets=[];
  for(const [i,stage] of active.entries()){
    const images=data.inputs[stage.key];
    const input=original.inputs.find(v=>v.name===stage.key);
    if(!Array.isArray(images)||input?.link==null)throw Error("Check Batch Saver input "+stage.name);
    let id=saver.id;
    if(i){
      do{id=++next;}while(output[id]);
      workflow.last_node_id=id;
    }
    const job={producer:String(producer[0]),session:p.id,scene:scene.id,slot:slot.id,
      stage:{id:stage.id,name:stage.name}};
    output[id]={...data,inputs:{producer,images},_meta:{...data._meta,sz_job:job}};
    const link=workflow.links.find(l=>(l.id??l[0])===input.link);
    if(!link)throw Error("Missing image wire for "+stage.name);
    link[Array.isArray(link)?3:"target_id"]=id;
    const copy={...original,id,inputs:[{...input,name:"images"}]};
    if(i)workflow.nodes.push(copy);
    else workflow.nodes[workflow.nodes.indexOf(original)]=copy;
    targets.push(String(id));
  }
  return targets;
}

export function results(outputs,targets,run){
  const files=[];
  for(const id of [targets].flat()){
    const batch=outputs?.[id]?.images??[];
    batch.forEach(({filename,subfolder,type,stage},batchIndex)=>{
      files.push({filename,subfolder,type,stage,run,batchIndex,batchSize:batch.length});
    });
  }
  return files.sort((a,b)=>a.batchIndex-b.batchIndex);
}

export function executions(items){
  const groups=new Map();
  for(const item of items){
    const key=item.file.run??item.slot.id;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(item);
  }
  return [...groups.values()];
}

export function frameNumbers(items){
  const numbers=new Map();
  return items.map(({file})=>{
    const key=file.run&&file.stage?JSON.stringify([file.run,file.batchIndex]):file;
    if(!numbers.has(key))numbers.set(key,numbers.size+1);
    return numbers.get(key);
  });
}
