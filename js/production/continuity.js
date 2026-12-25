// A change replaces one subject/category from its shot onwards. No global memory.
const key=v=>v.trim().toLowerCase().replace(/[_\s]+/g," ");
const slot=e=>JSON.stringify([key(e.subject),key(e.category)]);
const tags=v=>v.split(",").map(t=>t.trim()).filter(Boolean);
const text=v=>typeof v==="string"?v.trim():"";
export const continuitySchema={type:"array",items:{type:"object",additionalProperties:false,
  properties:{shot:{type:"integer"},subject:{type:"string"},category:{type:"string"},
    show:{type:"string"},avoid:{type:"string"}},required:["shot","subject","category","show","avoid"]}};

export function changes(raw,count,strict=false){
  const events=new Map();
  for(const entry of Array.isArray(raw)?raw:[]){
    const e={shot:entry?.shot,subject:text(entry?.subject),category:text(entry?.category),
      show:text(entry?.show),avoid:text(entry?.avoid)};
    const id=e.shot+slot(e);
    if(!Number.isInteger(e.shot)||e.shot<1||e.shot>count||!e.subject||!e.category||
        /<\||tool_call|call:add_scene/i.test(JSON.stringify(e))){
      if(strict)throw Error("Check shot number, subject and category on each memory row.");
      continue;
    }
    if(strict&&events.has(id))throw Error("Duplicate change at shot "+e.shot+" · "+e.subject+" / "+e.category);
    events.set(id,e);
  }
  return [...events.values()].sort((a,b)=>a.shot-b.shot);
}

export function stateAt(events,shot){
  const state=new Map();
  for(const e of events??[]){
    if(e.shot>shot)continue;
    if(e.show||e.avoid)state.set(slot(e),e);
    else state.delete(slot(e));
  }
  return [...state.values()];
}

export function removeShot(events,shot,count){
  // Carry the deleted shot's state forward unless the next shot overrides it.
  return changes((events??[]).map(e=>({...e,shot:e.shot>shot?e.shot-1:e.shot})),count);
}

export function memoryPair(state,positive="",negative=""){
  const present=new Set(tags(positive).map(key)),excluded=new Set(tags(negative).map(key));
  const add=(list,seen)=>list.filter(t=>{
    if(seen.has(key(t)))return false;
    seen.add(key(t));return true;
  }).join(", ");
  const show=add(state.flatMap(e=>tags(e.show)),present);
  // Negative prompts apply to the entire frame, even when tracking one subject.
  const avoid=add(state.flatMap(e=>tags(e.avoid)).filter(t=>!present.has(key(t))),excluded);
  return {positive:show,negative:avoid};
}

export function contradicts(state,positive){
  const wanted=new Set(state.flatMap(e=>tags(e.show)).map(key));
  const blocked=new Set(state.flatMap(e=>tags(e.avoid)).map(key).filter(k=>!wanted.has(k)));
  return tags(positive).find(t=>blocked.has(key(t)));
}
