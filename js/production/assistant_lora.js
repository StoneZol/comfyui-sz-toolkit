import {button,el} from "./ui.js";
import {modelFrame} from "../models/library.js";
import {displayFieldsFromEntry,displayFieldsFromMeta,getCachedLoraMeta,openLoraDetails} from "../lora/ullc/civitai_toolkit_info.js";

export function keepCard(entry,d,onChange) {
  const path=entry.lora;
  const id=JSON.stringify([d.loader,path]);
  const meta=getCachedLoraMeta(path);
  const saved=displayFieldsFromEntry(entry), live=displayFieldsFromMeta(meta);
  const name=live.civitaiName||saved.civitaiName||path.split(/[\\/]/).pop().replace(/\.(safetensors|ckpt|pt)$/i,"").replaceAll("_"," ");
  const base=live.baseModel||saved.baseModel;
  const card=el("div","assistant-lora");
  const open=()=>openLoraDetails(path);
  const details=button("",open,"lora-details");
  details.title=path;
  details.setAttribute("aria-label","View details for "+name);
  const frame=modelFrame(live.coverPath||saved.coverPath);
  const caption=el("span","lora-caption");
  caption.append(el("strong","",name));
  const subtitle=[base,meta?.version_name].filter(Boolean).join(" · ");
  if(subtitle)caption.append(el("small","",subtitle));
  details.append(frame,caption);
  const info=button("Info",open);
  info.title="Open SZ Models details";
  const toggle=button("",()=>{
    if(d.keep.has(id))d.keep.delete(id);else d.keep.add(id);
    paint();
    onChange?.();
  },"lora-pin");
  function paint(){
    const locked=d.keep.has(id);
    card.dataset.locked=String(locked);
    toggle.setAttribute("aria-pressed",String(locked));
    toggle.setAttribute("aria-label","Always use "+name);
    toggle.title=locked?"Use in every scene. Click to let the assistant decide.":"Let the assistant decide. Click to use in every scene.";
    const icon=el("span","szp-icon");
    icon.setAttribute("aria-hidden","true");
    icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0'+(locked?'v3':'')+'M12 14v4"/></svg>';
    toggle.replaceChildren(icon,locked?"Always use":"Auto");
  }
  paint();
  card.append(details,toggle,info);
  return card;
}
