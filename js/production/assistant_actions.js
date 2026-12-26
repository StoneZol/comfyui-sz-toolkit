import {sizePairs} from "../tools/vp/layout.js";
import {accepts} from "../tools/vp/bindings.js";
import {readDraft,queryKey} from "./assistant_core.js";

export function dimensions(story,nodes,p){
  const inspect=story===null;
  const found=[...(story??"").matchAll(/(?:^|[^\d])(\d{2,5})\s*[xх×*]\s*(\d{2,5})(?!\d)/gi)];
  if(!found.length&&!inspect)return [];
  const sizes=[...new Set(found.map(m=>m[1]+"×"+m[2]))];
  if(sizes.length>1)throw Error("Multiple sizes requested. Specify a single production size or set sizes per scene manually.");
  const [w,h]=inspect?[]:sizes[0].split("×").map(Number);
  const options=[];
  for(const node of nodes){
    const base=p.overrides[node.id];
    const locked=new Set([...(node.properties?.szParameterLayout?.locked??[]),...(base?.groupLocks??[])]);
    for(const {width,height,dest} of new Set(sizePairs(node.szpFields?.()??[]).values())){
      const fields=[width,height];
      const invalid=fields.some((f,i)=>locked.has(f.id)||(!inspect&&!accepts(f,i?h:w)));
      if(inspect){
        if(!invalid)options.push({node:node.id,dest:dest.id,label:dest.label,
          ranges:fields.map(f=>[f.min,f.max])});
        continue;
      }
      const prior=fields.map(f=>base?.fields?.[f.id]?.value??f.value).join("×");
      options.push({node:node.id,ids:fields.map(f=>f.id),dest:dest.id,w,h,invalid,
        label:"#"+node.id+" → "+(dest.label||dest.id)+" · "+prior+" → "+sizes[0]+(invalid?" · Locked or out of bounds":"")});
    }
  }
  return inspect||options.length?options:[{label:sizes[0]+" · No wired Parameter Manager size pair",invalid:true}];
}

export function assignSize(scenes,choice,current){
  if(!choice)return;
  const target=current.find(v=>!v.invalid&&v.node===choice.node&&v.dest===choice.dest&&
    v.w===choice.w&&v.h===choice.h&&v.ids.every((id,i)=>choice.ids[i]===id));
  if(!target)throw Error("Requested size target changed or is locked. Review dimensions before applying.");
  const [width,height]=target.ids;
  for(const scene of scenes)scene.overrides[target.node]={type:"SZValuePresets",fields:{
    [width]:{value:target.w},[height]:{value:target.h}
  }};
}

export function autoPick(query,hits){
  const exact=hits.filter(m=>queryKey(m.name)===queryKey(query));
  return exact.length===1?{...exact[0],automatic:true}:null;
}

export async function editPlan(d,direction,ask){
  const reply=await ask({stage:"director",temperature:0,messages:[
    {role:"system",content:"Map the user's edit to existing shot numbers. Use only requested shots. Do not insert or delete. For each requested change return English direction. Return one JSON object with edits like "+JSON.stringify({edits:[{shot:2,direction:"Use evening light"}]})},
    {role:"user",content:JSON.stringify({direction,shots:d.scenes.map((s,i)=>[i+1,s.title,s.notes.slice(0,120)])})}]});
  const edits=readDraft(reply.content).edits;
  if(!Array.isArray(edits)||!edits.length||edits.length>d.scenes.length||
    new Set(edits.map(e=>e.shot)).size!==edits.length||edits.some(e=>!Number.isInteger(e.shot)||
    e.shot<1||e.shot>d.scenes.length||typeof e.direction!=="string"||!e.direction.trim()))
    throw Error("No valid shot edits. Give specific shot numbers.");
  return edits.sort((a,b)=>a.shot-b.shot);
}

// Keep only draft text and references. Producer files and queue state never enter history.
export function record(d,before){
  (d.history??=[]).push(before);
  if(d.history.length>20)d.history.shift();
  d.future=[];
}
export function moveHistory(d,back){
  const from=back?d.history:d.future;
  if(!from?.length)return;
  const target=from.pop();
  (back?(d.future??=[]):(d.history??=[])).push(d.scenes);
  d.scenes=target.map((s,i)=>{
    const current=d.scenes[i];
    return {...s,applied:current?.applied,written:current?.written,
      changed:current?.changed||JSON.stringify(s)!==JSON.stringify(current)};
  });
}
