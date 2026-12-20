function decimals(value) {
  const [base,exp="0"]=String(value).split("e");
  return Math.max(0,(base.split(".")[1]?.length || 0)-Number(exp));
}

// Pointer scrubbing and the two step buttons use the same rounding.
export function bindNumberDrag(input, step, read, apply) {
  input.step=step;
  input.title="Drag left or right · Click to type · Step "+step;
  function adjust(start,ticks) {
    const precision=Math.min(100,Math.max(decimals(start),decimals(step)));
    apply(Number((start+ticks*step).toFixed(precision)));
  }

  let drag=null;
  input.onpointerdown=e=>{
    if (e.button!==0 || drag) return;
    e.preventDefault();
    e.stopPropagation();
    input.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,start:read(),moved:false,ticks:0};
  };
  input.onpointermove=e=>{
    if (drag?.id!==e.pointerId) return;
    const dx=e.clientX-drag.x;
    if (!drag.moved && Math.abs(dx)<4) return;
    drag.moved=true;
    const ticks=Math.round(dx/6);
    if (ticks===drag.ticks) return;
    drag.ticks=ticks;
    adjust(drag.start,ticks);
  };
  input.onpointerup=e=>{
    if (drag?.id!==e.pointerId) return;
    const click=!drag.moved;
    drag=null;
    input.releasePointerCapture(e.pointerId);
    if (click) {
      input.focus({preventScroll:true});
      input.select();
    }
  };
  input.onpointercancel=input.onlostpointercapture=e=>{
    if (drag?.id===e.pointerId) drag=null;
  };
  return direction=>adjust(read(),direction);
}
