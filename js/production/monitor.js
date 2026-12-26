import {el,button} from "./ui.js";

const previews=new WeakMap();
export function clearView(owner) {
  previews.get(owner)?.();
  previews.delete(owner);
}

function lines(data) {
  const {class_type:type,inputs}=data;
  if(type==="SZPromptManager") {
    const d=JSON.parse(inputs.blocks_data||"[]");
    return (d.groups??d).map(g=>[g.title||"Group",g.enabled===false?"Off":
      [g.loadedTitle,g.positive,g.negative&&"− "+g.negative].filter(Boolean).join(" · ")||"—"]);
  }
  if(type==="SZValuePresets")return JSON.parse(inputs.fields_json).fields.map(f=>[f.name,String(f.value)]);
  if(type==="SZLoRALoader") {
    const d=JSON.parse(inputs.loras_data);
    return (d.entries instanceof Array?d.entries:d).map(l=>[l.civitaiName||l.lora.split(/[\\/]/).pop(),l.enabled===false?"Off":
      "Model "+(l.strengthModel??l.strength??1)+"   ·   CLIP "+(l.strengthClip??l.strength??1)]);
  }
  return null;
}

// Read-only DOM layers keep the editing state and API widgets independent.
export function displayView(owner,output,controls,caption) {
  clearView(owner);
  const undo=[];
  const close=()=>clearView(owner);
  previews.set(owner,()=>{for(const fn of undo)fn();owner.setDirtyCanvas(true,true);});
  for(const n of owner.graph?.nodes??owner.graph?._nodes??[]) {
    const host=n.szpHost, data=output[n.id];
    if(!controls[n.id]||!host||!data)continue;
    const panel=el("div","szp-monitor");
    const header=el("div","szp-monitor-top");
    header.append(el("strong","",caption),button("×",close));
    panel.append(header);
    let rows;
    try{rows=lines(data);}catch{continue;}
    if(!rows)continue;
    for(const [key,value] of rows) {
      const item=el("div","szp-monitor-item");
      item.append(el("strong","",key),el("div","",value));
      panel.append(item);
    }
    const position=host.style.position;
    if(getComputedStyle(host).position==="static")host.style.position="relative";
    host.append(panel);
    undo.push(()=>{panel.remove();if(!host.querySelector(".szp-monitor"))host.style.position=position;});
  }
  owner.setDirtyCanvas(true,true);
}
