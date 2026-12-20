import {el,button} from "./ui.js";
import {makeField} from "../prompt/pc/pair_field.js";
import {listPresets} from "../prompt/pc/api.js";
import {presetPreviewUrl} from "../prompt/pc/pair_preview.js";
import {isExternalGroup} from "../prompt/pc/external.js";
import {parseLorasData} from "../lora/ullc/presets_data.js";
import {openLoraBrowser} from "../lora/ullc/lora_browser.js";
import {modes} from "../tools/vp/controls.js";
import {keys,kind,graphNodes,widget,groups} from "./runner.js";

export function row(...children) {
  const box=el("div","row");
  box.append(...children);
  return box;
}
export const text=v=>el("span","grow",v);
export const note=v=>el("small","",v);
export const label=v=>el("div","caption",v);
export function input(title,value,onchange,type="text") {
  const box=el("input","grow");
  box.type=type;
  box.placeholder=title;
  box.setAttribute("aria-label",title);
  box.value=value??"";
  box.oninput=()=>{if(type!=="number"||Number.isFinite(box.valueAsNumber)) onchange(type==="number"?box.valueAsNumber:box.value);};
  return box;
}
export function check(title,value,change) {
  const box=el("input","");
  box.type="checkbox";
  box.checked=value;
  box.onchange=()=>change(box.checked);
  const wrap=el("label","row");
  wrap.append(box,title);
  return wrap;
}
export function select(title,options,value,change) {
  const box=el("select","grow");
  box.setAttribute("aria-label",title);
  for(const item of options) box.add(new Option(String(item),String(item),false,item===value));
  box.onchange=()=>change(options[box.selectedIndex]);
  return box;
}
const title=n=>(n.title||kind(n))+" #"+n.id;
function prompts(box,n,spec,redraw,dirty) {
  const all=groups(widget(n,"blocks_data")?.value);
  const library=listPresets().catch(()=>null);
  for(const g of all) {
    if(isExternalGroup(g)) continue;
    const draft=spec.groups[g.id];
    const head=row(text(g.title),button(draft?"Inherit":"Edit",()=>{
      if(draft) delete spec.groups[g.id];
      else spec.groups[g.id]=JSON.parse(JSON.stringify(g));
      redraw();
    }));
    box.append(head);
    if(!draft) {box.append(note(g.loadedTitle||g.positive?.slice(0,100)||"Inherit from workflow"));continue;}
    const pick=el("select","grow");
    pick.add(new Option(draft.loadedTitle||"Load prompt pair…",""));
    library.then(result=>{
      if(!result?.ok){pick.options[0].text="Library unavailable";return;}
      const pairs=result.presets??[];
      for(const pair of pairs) pick.add(new Option([pair.category,pair.title].filter(Boolean).join(" / "),pair.id));
      pick.onchange=()=>{
        const pair=pairs[pick.selectedIndex-1];
        if(!pair)return;
        Object.assign(draft,{positive:pair.positive,negative:pair.negative,positiveMuted:[],negativeMuted:[],
          loadedTitle:pair.title,loadedCategory:pair.category,linkedLoras:pair.linkedLoras??[],loadedPresetId:pair.id,
          hasPreview:pair.hasPreview});
        redraw();
      };
    });
    if(draft.hasPreview||draft.loadedPreviewKey) {
      const img=el("img","pair-cover");
      img.src=presetPreviewUrl({title:draft.loadedTitle,category:draft.loadedCategory});
      img.onerror=()=>img.remove();
      head.prepend(img);
    }
    box.append(row(check("Enabled",draft.enabled!==false,v=>{draft.enabled=v;dirty();}),pick));
    for(const key of ["positive","negative"]) box.append(makeField(draft,key,key,{onChange:dirty,foldable:true}).wrap);
  }
}
function parameters(box,n,spec,redraw,dirty) {
  const locked=n.properties?.szParameterLayout?.locked??[];
  const fields=n.szpFields?.()??[];
  const states=n.properties?.szParameterPreset?.build?.states??[];
  if(states.length) box.append(row(select("Parameter state",["Load state…",...states.map(s=>s.name)],"Load state…",name=>{
    for(const f of states.find(s=>s.name===name)?.fields??[]) if(fields.some(x=>x.id===f.id)&&!locked.includes(f.id))
      spec.fields[f.id]={value:f.value,mode:f.mode};
    redraw();
  })));
  for(const f of fields) {
    if(locked.includes(f.id)){box.append(row(text(f.name),note("Locked · "+f.value+" "+(f.mode??""))));continue;}
    const value=spec.fields[f.id]??{value:f.value,mode:f.mode};
    const save=v=>{value.value=v;spec.fields[f.id]=value;dirty();};
    const r=row(text(f.name));
    if(f.type==="BOOLEAN") r.append(check("Enabled",value.value,save));
    else if(f.choices) r.append(select(f.name,f.choices,value.value,save));
    else r.append(input(f.name,value.value,save,f.type==="STRING"?"text":"number"));
    if(f.mode) r.append(select("After queue",modes,value.mode??f.mode,v=>{value.mode=v;save(value.value);}));
    r.append(button("↺",()=>{delete spec.fields[f.id];redraw();}));
    box.append(r);
  }
  if(!fields.length) box.append(note("Connect parameters on the graph first."));
}
function loras(box,spec,redraw,dirty) {
  for(const [index,l] of spec.entries.entries()) {
    const line=row(check(l.lora,l.enabled!==false,v=>{l.enabled=v;dirty();}));
    for(const k of ["Model","Clip"]) {
      const prop="strength"+k;
      const weight=input(k,l[prop]??l.strength??1,v=>{l[prop]=v;dirty();},"number");
      weight.step="0.1";
      line.append(note(k),weight);
    }
    line.append(button("×",()=>{spec.entries.splice(index,1);redraw();}));
    box.append(line);
  }
  box.append(button("+ LoRA",e=>{
    const rect=e.currentTarget.getBoundingClientRect();
    openLoraBrowser(rect.left,rect.bottom,lora=>{
      spec.entries.push({lora,enabled:true,strengthModel:1,strengthClip:1});redraw();
    });
  }));
}
export function editor(node,s,main,side,redraw,dirty) {
  const candidates=graphNodes(node).filter(n=>Object.hasOwn(keys,kind(n)));
  side.append(label("Workflow nodes"),note("Add a node to override it for this scene. Other values follow the workflow."));
  for(const n of candidates) {
    const type=kind(n), key=keys[type], w=widget(n,key);
    const add=button("+  "+title(n),()=>{
      s.overrides[n.id]={type,...(type==="SZPromptManager"?{groups:{}}:type==="SZValuePresets"?{fields:{}}:
        type==="SZLoRALoader"?{entries:parseLorasData(w.value).entries}:{value:w.value})};
      redraw();
    });
    add.disabled=!!s.overrides[n.id]||!w;
    side.append(row(add));
  }
  if(!candidates.length) side.append(note("Add SZ Prompt Manager, LoRA Loader, Parameter Manager or an SZ model loader to the workflow."));
  if(!Object.keys(s.overrides).length) main.append(el("div","tile","Using current workflow settings. Choose a node on the right to edit this scene."));
  for(const [id,spec] of Object.entries(s.overrides)) {
    const n=candidates.find(v=>String(v.id)===id&&kind(v)===spec.type);
    const box=el("div","tile stack");
    box.append(row(text(n?title(n):"Missing "+spec.type+" #"+id),button("Remove override",()=>{delete s.overrides[id];redraw();})));
    main.append(box);
    if(!n)continue;
    if(spec.type==="SZPromptManager") prompts(box,n,spec,redraw,dirty);
    else if(spec.type==="SZLoRALoader") loras(box,spec,redraw,dirty);
    else if(spec.type==="SZValuePresets") parameters(box,n,spec,redraw,dirty);
    else {
      const values=widget(n,keys[spec.type])?.options?.values;
      box.append(row(Array.isArray(values)?select(title(n),values,spec.value,v=>{spec.value=v;dirty();}):
        input(title(n),spec.value,v=>{spec.value=v;dirty();})));
    }
  }
}
