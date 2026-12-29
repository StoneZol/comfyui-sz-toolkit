import { button, element } from "./build_library.js";
import { accepts,linksAt,parameterLinks } from "./bindings.js";
import { openPopup } from "../sp/popup.js";
import { openLoadPresetPopup } from "../sp/load_dialog.js";
import { openSavePresetPopup } from "../sp/save_dialog.js";
import { openManagerPopup } from "../sp/manager_dialog.js";
import { toolbarButton } from "../../ui.js";

export function stateLock(isLocked,toggle) {
  const lock=button("",()=>{toggle();refresh();},"szvp-lock");
  function refresh() {
    const active=isLocked();
    lock.title=active?"Unlock for state changes":"Keep this value when switching states";
    lock.setAttribute("aria-label",lock.title);
    lock.setAttribute("aria-pressed",String(active));
    lock.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">'+
      '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M12 14v3"/>'+
      (active?'<path d="M8 10V7a4 4 0 0 1 8 0v3"/>':'<path d="M8 10V7a4 4 0 0 1 8 0"/>')+'</svg>';
  }
  refresh();
  return lock;
}

export function disconnect(node,field,index,anchor) {
  function remove(dest) {
    const wires=parameterLinks(node,index);
    const link=(wires.length?wires:linksAt(node,index)).find(l=>l.id===dest.link && l.target_id===dest.id && l.target_slot===dest.slot);
    if (link) node.graph.removeLink(link.id);
  }
  if (field.targets.length===1) return remove(field.targets[0]);
  openPopup({anchor,title:"Shared output · "+field.name,width:370,render(body,{close}) {
    body.append(element("small","","Disconnect one destination"));
    for (const dest of field.targets) {
      const line=element("div","szvp-state-line");
      const unlink=button("×",()=>{close();remove(dest);});
      unlink.title="Disconnect "+dest.detail;
      line.append(element("span","",dest.detail),unlink);
      body.append(line);
    }
  }});
}

export const modes=["fixed","increment","decrement","randomize"];
export function isSeed(field) {
  return field.type==="INT" && !field.unresolved && field.targets.some(t=>["seed","noise_seed"].includes(t.name));
}
export function nextSeed(field,mode) {
  const lo=Math.max(0,Math.ceil(field.min)), hi=Math.min(Number.MAX_SAFE_INTEGER,Math.floor(field.max));
  if (hi<lo) return field.value;
  if (mode==="increment") return field.value>=hi?lo:field.value+1;
  if (mode==="decrement") return field.value<=lo?hi:field.value-1;
  if (mode==="randomize") return Math.min(hi,lo+Math.floor(Math.random()*(hi-lo+1)));
  return field.value;
}

export function seedBar(field,change) {
  const bar=element("div","szvp-special");
  const select=element("select","");
  select.setAttribute("aria-label","Seed after queue");
  for(const mode of modes) select.add(new Option(mode,mode,false,mode===field.mode));
  select.onchange=()=>{field.mode=select.value;change();};
  const random=button("⚄",()=>{field.value=nextSeed(field,"randomize");change();});
  random.title="Random seed now";
  bar.append(element("small","","After queue"),select,random);
  return bar;
}

export function sizeBar(width,height,change) {
  const bar=element("div","szvp-special");
  const ratio=element("strong","");
  function refresh() {
    let a=width.value,b=height.value;
    if (!(a>0 && b>0)) {ratio.textContent="—";return;}
    while (b) [a,b]=[b,a%b];
    ratio.textContent=width.value/a+":"+height.value/a;
  }
  function apply(w,h) {
    if (!bar.isConnected) return;
    if (!accepts(width,w) || !accepts(height,h)) {
      ratio.textContent="Out of range";
      return;
    }
    width.value=w;
    height.value=h;
    change();
  }
  const swap=button("⇄",()=>apply(height.value,width.value));
  swap.title="Swap width and height";
  const load=button("Sizes",()=>openLoadPresetPopup({anchor:load,width:width.value,height:height.value,
    allowed:p=>accepts(width,p.width)&&accepts(height,p.height),onPick:p=>apply(p.width,p.height)}));
  const save=button("Save size",()=>openSavePresetPopup({anchor:save,width:width.value,height:height.value}));
  const manage=toolbarButton("library","Manage size presets");
  manage.onclick=()=>openManagerPopup({anchor:manage});
  bar.append(ratio,swap,load,save,manage);
  refresh();
  return {bar,refresh};
}
