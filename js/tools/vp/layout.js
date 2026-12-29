import { linksAt } from "./bindings.js";

// Capture targets once while slot indices still correspond to the current wiring.
export function destinations(node,i,links=linksAt(node,i)) {
  return links.map(link=>{
    const target=node.graph.getNodeById(link.target_id);
    const input=target?.inputs?.[link.target_slot];
    const title=target?.title || target?.comfyClass || target?.type || "Node";
    const name=input?.widget?.name || input?.name || "?";
    const label=title+" #"+link.target_id;
    return {link:link.id,id:link.target_id,slot:link.target_slot,label,name,detail:label+" · "+name};
  });
}

export function makeLayout(stored={}) {
  return {loraMode:stored?.loraMode,custom:Array.isArray(stored?.custom)?stored.custom:undefined,
    locked:Array.isArray(stored?.locked)?[...stored.locked]:[]};
}

// Resolve pairs before grouping. A shared output can belong to only one block.
export function sizePairs(fields) {
  const candidates=new Map();
  for (const f of fields) {
    if (f.type!=="INT" || f.unresolved) continue;
    for (const t of f.targets) {
      if (t.name!=="width" && t.name!=="height") continue;
      if (!candidates.has(t.id)) candidates.set(t.id,{dest:t});
      candidates.get(t.id)[t.name]=f;
    }
  }
  const pairs=new Map();
  // Prefer a complete pair on the original node when both wires fan out.
  const priority=p=>Number(p.width?.targets[0].id===p.dest.id)+Number(p.height?.targets[0].id===p.dest.id);
  for (const pair of [...candidates.values()].sort((a,b)=>priority(b)-priority(a))) {
    const {width,height}=pair;
    if (!width || !height || width===height || pairs.has(width) || pairs.has(height)) continue;
    pairs.set(width,pair);
    pairs.set(height,pair);
  }
  return pairs;
}

export function blocksFor(fields){
  const pairs=sizePairs(fields),used=new Set(),blocks=[];
  for(const field of fields){
    if(used.has(field))continue;
    const pair=pairs.get(field);
    const members=pair?[pair.width,pair.height]:[field];
    members.forEach(f=>used.add(f));
    const dest=pair?.dest??field.targets[0];
    const shared=!pair&&field.targets.length>1;
    blocks.push({id:members[0].id,members,target:shared?"shared":dest.id,label:shared?"Shared parameters":dest.label});
  }
  return blocks;
}
