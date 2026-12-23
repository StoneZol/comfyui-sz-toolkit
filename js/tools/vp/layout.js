import { linksAt } from "./bindings.js";

// Capture targets once while slot indices still correspond to the current wiring.
export function destinations(node,i) {
  return linksAt(node,i).map(link=>{
    const target=node.graph.getNodeById(link.target_id);
    const input=target?.inputs?.[link.target_slot];
    const title=target?.title || target?.comfyClass || target?.type || "Node";
    const name=input?.widget?.name || input?.name || "?";
    const label=title+" #"+link.target_id;
    return {link:link.id,id:link.target_id,slot:link.target_slot,label,name,detail:label+" · "+name};
  });
}

function byOrder(items,order) {
  const ranks=new Map((order || []).map((id,i)=>[id,i]));
  return [...items].sort((a,b)=>(ranks.get(a.id)??Infinity)-(ranks.get(b.id)??Infinity));
}

export function makeLayout(stored={}) {
  return {custom:Array.isArray(stored?.custom)?stored.custom:undefined,
    customActive:!!stored?.customActive&&Array.isArray(stored?.custom),grouped:!!stored?.grouped,flat:stored?.flat || [],groups:stored?.groups || [],
    locked:Array.isArray(stored?.locked)?[...stored.locked]:[],inner:{...stored?.inner}};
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

export function sections(fields,layout) {
  const pairs=sizePairs(fields);
  const buckets=new Map();
  for (const field of fields) {
    const pair=pairs.get(field);
    const shared=!pair && field.targets.length>1;
    const dest=pair?.dest ?? field.targets[0];
    const id=!layout.grouped?"flat":shared?"shared":"node:"+dest.id;
    if (!buckets.has(id)) buckets.set(id,{id,label:shared?"Shared parameters":dest.label,items:[]});
    buckets.get(id).items.push(field);
  }
  const groups=byOrder([...buckets.values()],layout.groups);
  for (const group of groups) {
    const arranged=byOrder(group.items,layout.grouped?layout.inner[group.id]:layout.flat);
    const used=new Set();
    group.blocks=[];
    for (const f of arranged) {
      if (used.has(f)) continue;
      const pair=pairs.get(f);
      const members=pair?[pair.width,pair.height]:[f];
      members.forEach(m=>used.add(m));
      group.blocks.push({id:members[0].id,members});
    }
  }
  return groups;
}

export const flatten=groups=>groups.flatMap(g=>g.blocks.flatMap(b=>b.members));

export function remember(layout,groups) {
  // Retain disconnected IDs so plugging a field back in also restores its place.
  const merge=(old,items)=>{
    const ids=items.map(x=>x.id);
    const present=new Set(ids);
    const all=[...(old || [])];
    let i=0;
    for(let n=0;n<all.length;n++) if(present.has(all[n])) all[n]=ids[i++];
    return all.concat(ids.slice(i));
  };
  if (!layout.grouped) layout.flat=merge(layout.flat,flatten(groups));
  else {
    layout.groups=merge(layout.groups,groups);
    for(const g of groups) layout.inner[g.id]=merge(layout.inner[g.id],flatten([g]));
  }
}
