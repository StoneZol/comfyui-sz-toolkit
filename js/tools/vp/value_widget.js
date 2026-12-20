import {bindNumberDrag} from "../../components/number_drag.js";
import {accepts} from "./bindings.js";
import {button,element} from "./build_library.js";

function numericControl(input,field,commit) {
  const wrap=element("div","szvp-number");
  const step=field.type==="INT"?Math.max(1,Math.round(field.step??1)):(field.step??0.1);
  const adjust=bindNumberDrag(input,step,()=>field.value,next=>{
    const value=Math.min(field.max,Math.max(field.min,next));
    if (!accepts(field,value)) return;
    input.value=value;
    if (value!==field.value) commit(value);
  });
  function arrow(label,direction) {
    const btn=button(label,()=>adjust(direction),"szvp-number-step");
    btn.setAttribute("aria-label",(direction<0?"Decrease ":"Increase ")+field.name);
    return btn;
  }
  wrap.append(arrow("−",-1),input,arrow("+",1));
  return wrap;
}

export function valueWidget(field,commit) {
  if (field.unresolved) return element("span","szvp-field-value","Unavailable");
  const numeric=field.type==="INT" || field.type==="FLOAT";
  const input=element(field.choices?"select":"input","szvp-field-value");
  if (field.choices) {
    if (!accepts(field,field.value)) input.add(new Option("Unavailable: "+field.value,"",true,true));
    field.choices.forEach((v,i)=>input.add(new Option(String(v),String(i),false,v===field.value)));
    input.onchange=()=>{if(input.value!=="") commit(field.choices[Number(input.value)]);};
  } else if (field.type==="BOOLEAN") {
    input.type="checkbox";
    input.checked=field.value;
    input.onchange=()=>commit(input.checked);
  } else {
    input.type=numeric?"number":"text";
    input.value=field.value;
    if (numeric) {
      input.min=field.min;
      input.max=field.max;
    }
    input.oninput=()=>{
      const v=numeric?input.valueAsNumber:input.value;
      if (accepts(field,v)) commit(v);
    };
    input.onchange=()=>{input.value=field.value;};
    input.onkeydown=e=>{if(e.key==="Enter") input.blur();};
  }
  input.setAttribute("aria-label",field.name);
  return numeric?numericControl(input,field,commit):input;
}
