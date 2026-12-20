import { bindNumberDrag } from "./number_drag.js";

const STRENGTH_STEP = 0.1;

export function makeStrengthStepper(getValue, setValue, label) {
  const wrap = document.createElement("div");
  wrap.className = "szfll-strength-wrap";
  const input = document.createElement("input");
  input.type = "number";
  input.className = "szfll-strength";
  input.setAttribute("aria-label", label);
  function refresh() {
    input.value = String(Number(getValue()));
  }
  function commit(value) {
    if (!Number.isFinite(value) || value === getValue()) return;
    setValue(value);
  }
  refresh();
  input.oninput = () => commit(input.valueAsNumber);
  input.onblur = refresh;
  input.onkeydown = e => {
    e.stopPropagation();
    if (e.key === "Enter") input.blur();
  };
  const adjust = bindNumberDrag(input, STRENGTH_STEP, getValue, value => {
    commit(value);
    refresh();
  });
  function button(text, direction) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "szfll-strength-arrow";
    btn.textContent = text;
    btn.setAttribute("aria-label", (direction < 0 ? "Decrease " : "Increase ") + label);
    btn.onclick = () => adjust(direction);
    return btn;
  }
  wrap.append(button("◀", -1), input, button("▶", 1));
  return wrap;
}
