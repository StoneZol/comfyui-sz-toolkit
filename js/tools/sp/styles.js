const CSS = `
.szsp-root {
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 0;
}

.szsp-header-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.szsp-size-toolbar {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr)) 28px;
}

.szsp-size-toolbar > .sz-toolbar-library {
  width: 28px;
  min-width: 28px;
  height: 28px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #67558e;
  border-radius: 6px;
  background: #302940;
  color: #decfff;
}

.szsp-size-toolbar > .sz-toolbar-library svg {
  flex: none;
  width: 16px;
  height: 16px;
}

.szsp-size-toolbar > :is(.szsp-load-btn, .szsp-save-btn) {
  min-width: 0;
  padding-inline: 4px;
}

.szsp-size-toolbar > button span {
  overflow: hidden;
  text-overflow: ellipsis;
}

.szsp-save-btn,
.szsp-load-btn {
  flex: 1 1 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
  font-family: inherit;
  white-space: nowrap;
  box-sizing: border-box;
  line-height: 1;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--input-text, #ddd);
}

.szsp-switch-btn {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
  height: 26px;
  min-height: 26px;
  padding: 0 10px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
  font-family: inherit;
  white-space: nowrap;
  box-sizing: border-box;
  line-height: 1;
}

.szsp-switch-btn {
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #252528);
  color: var(--descrip-text, #bbb);
}

.szsp-save-btn:hover,
.szsp-load-btn:hover,
.szsp-switch-btn:hover {
  filter: brightness(1.15);
}

/*
 * Scale row — disabled until polished (see size_presets.js).
 *
 * .szsp-scale-row { ... }
 * .szsp-scale-btn { ... }
 * .szsp-scale-coef-wrap { ... }
 * .szsp-scale-coef { ... }
 * .szsp-scale-pick { ... }
 */

.szsp-save-btn svg,
.szsp-load-btn svg,
.szsp-switch-btn svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szsp-size-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.szsp-size-row label {
  flex: 0 0 52px;
  font-size: 11px;
  color: var(--descrip-text, #aaa);
}

.szsp-size-row input {
  flex: 1 1 auto;
  min-width: 0;
}

.szsp-aspect-preview {
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.szsp-aspect-box {
  border: 1px solid var(--border-color, #555);
  border-radius: 2px;
  background: color-mix(in srgb, var(--comfy-input-bg, #222) 70%, #6d5aa8);
  max-width: 32px;
  max-height: 32px;
}

.szvp-parameters .szsp-load-btn {
  flex: 1 1 100px;
  min-width: 0;
  display: block;
  text-overflow: ellipsis;
  overflow: hidden;
}
.szvp-parameters .szvp-field-name {flex:1 1 120px}
.szvp-state-line {flex-shrink:0}
.szvp-state-line, .szvp-state-actions {
  display:flex;
  align-items:center;
  gap:5px;
  min-width:0;
}
.szvp-state-line[hidden], .szvp-state-actions[hidden] {display:none}
.szvp-state-line > :first-child:not(button), .szvp-state-line > .szsp-pick-item,
.szvp-state-line > select {min-width:0; flex:1; overflow-wrap:anywhere}
.szvp-state-line > button, .szvp-state-actions > button {
  background:var(--comfy-input-bg,#2a2a2e); color:inherit; border:1px solid var(--border-color,#555);
  padding:4px 8px; border-radius:6px; cursor:pointer;
}
.szvp-state-line > button:hover {border-color:#9c85cd}
.szvp-state-actions {flex-wrap:wrap}
.szvp-parameters .szvp-field-value {flex:1.5 1 110px; appearance:auto}
.szvp-parameters .szvp-field-value[type=checkbox] {height:18px; accent-color:#a78bfa}
.szvp-parameters .szvp-field-row.invalid .szvp-field-value {border-color:#ed817f}
.szvp-target-id {
  flex:0 0 52px; box-sizing:border-box; padding:3px 4px; border-radius:6px;
  background:#243744; color:#b5def7; border:1px solid #406074;
  font:600 11px/1.35 system-ui; font-variant-numeric:tabular-nums;
  text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
}
.szvp-number {
  display:flex; flex:1.5 1 124px; min-width:106px; height:28px; box-sizing:border-box;
  overflow:hidden; border-radius:6px; border:1px solid var(--border-color,#444);
  background:var(--comfy-input-bg,#222);
}
.szvp-number:focus-within {border-color:var(--sz-focus,#73b3ff)}
.szvp-parameters .szvp-number input.szvp-field-value {
  flex:1; min-width:0; height:100%; border:0; padding:0 2px; border-radius:0;
  text-align:center; font-variant-numeric:tabular-nums; appearance:textfield;
  touch-action:none; cursor:ew-resize;
}
.szvp-number .szvp-number-step {
  flex:none; width:25px; padding:0; border:0; border-radius:0;
  color:var(--input-text,#ddd); background:rgba(255,255,255,.055);
  cursor:pointer; font:16px/1 system-ui; user-select:none;
}
.szvp-number .szvp-number-step:hover {background:#49405e; color:white}
.szvp-number .szvp-number-step:active {background:#68548b}
.szvp-parameters .szvp-field-row.invalid .szvp-number {border-color:#ed817f}
.szvp-parameters select {background:var(--comfy-input-bg,#222);color:var(--input-text,#ddd);border-radius:5px;height:28px}
.szvp-notice {font-size:11px;opacity:.85;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.szvp-parameters .szvp-view,.szvp-parameters .szvp-unlink,.szvp-special button:not(.sz-toolbar-button) {
  padding:0 7px; height:28px; border-radius:6px; border:1px solid var(--border-color,#484951);
  background:var(--comfy-input-bg,#29292e); color:inherit; font-size:12px; cursor:pointer;
}
.szvp-parameters .szvp-view {min-width:72px}
.szvp-parameters .szvp-view[aria-pressed=true] {background:#302940; border-color:#67558e;color:#decfff}
.szvp-parameters .szvp-unlink {width:24px;padding:0;flex:none;color:#b1aab8;font-size:16px;background:transparent;border-color:transparent}
.szvp-parameters .szvp-unlink:hover {color:#ffb6b6;background:#512e37}
.szvp-parameters .szvp-shared {
  border-radius:6px; outline:1px solid #d5983d; outline-offset:1px; background:#423321;
}
.szvp-shared .szvp-target-id {background:#684421; color:#ffdd91; border-color:#d5983d; cursor:pointer; padding:3px 1px}
.szvp-parameters .szvp-lock {
  display:flex; align-items:center; justify-content:center; flex:0 0 24px; height:26px;
  padding:0; border-radius:5px; background:transparent; color:#96949e; cursor:pointer;
  border:1px solid transparent;
}
.szvp-lock svg {width:15px; height:15px; pointer-events:none}
.szvp-parameters .szvp-lock:hover {color:#e1d6fa; background:#393241}
.szvp-parameters .szvp-lock[aria-pressed=true] {color:#ffd988; border-color:#896838; background:#483820}
.szvp-group {display:flex; flex-direction:column; gap:6px; min-width:0; border-radius:6px}
.szvp-group.dragging,.szvp-block.dragging {opacity:.45}
.szvp-group.drop-above,.szvp-group.drop-below {outline:1px solid #9777ce;outline-offset:1px}
.szvp-group.drop-above {box-shadow:0 -3px #be9bff}
.szvp-group.drop-below {box-shadow:0 3px #be9bff}
.szvp-parameters.szsp-root,.szvp-parameters :is(.szvp-fields,.szvp-group,.szvp-block) {gap:4px}
.szvp-parameters .szvp-block {padding:2px 0}
.szvp-parameters .szvp-section strong:first-child {padding-left:6px}
.szvp-parameters .szvp-field-row,
.szvp-parameters .szvp-field-row > :is(.szvp-field-pos,.szvp-drag-handle,.szvp-field-name,.szvp-field-value:not([type=checkbox]),.szvp-number,.szvp-unlink,.szvp-lock),
.szvp-parameters .szvp-special,.szvp-parameters .szvp-special :is(button,select) {
  height:24px; min-height:0; box-sizing:border-box;
}
.szvp-section {height:28px; border-radius:6px; background:#2d293a; color:#d5c6fd}
.szvp-section strong {overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:12px}
.szvp-block {display:flex;flex-direction:column;gap:6px; padding:4px 0; border-radius:6px; background:#ffffff06}
.szvp-grip-space {flex:0 0 48px}
.szvp-special {display:flex;align-items:center;gap:5px;height:28px;justify-content:flex-end}
.szvp-special strong {margin-right:auto; padding-left:8px; color:#b5def7;font-size:12px}
.szvp-special select {flex:0 1 152px; min-width:0}
.szvp-special button:hover,.szvp-parameters .szvp-view:hover {border-color:#ad9ee3}
.szvp-block.drop-above {box-shadow:inset 0 2px #ad9ee3}
.szvp-block.drop-below {box-shadow:inset 0 -2px #ad9ee3}
.szvp-fields {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.szvp-field-row {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.szvp-field-name {
  flex: 1 1 72px;
  min-width: 0;
  height: 28px;
  padding: 0 6px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #222);
  color: var(--input-text, #ddd);
  font-family: inherit;
  font-size: 12px;
  box-sizing: border-box;
}

.szvp-field-type {
  flex: 0 0 52px;
  height: 28px;
  padding: 0;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #252528);
  color: var(--descrip-text, #bbb);
  font-family: inherit;
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.03em;
  cursor: default;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  user-select: none;
}

.szvp-field-type.is-int {
  border-color: #5a5080;
  background: #2f2b3d;
  color: #e0dce8;
}

.szvp-field-type.is-bool {
  flex: 0 0 58px;
  border-color: #3d5a4a;
  background: #24332c;
  color: #c8e0d4;
}

.szvp-field-type.is-string {
  flex: 0 0 52px;
  border-color: #5a4a3d;
  background: #332c24;
  color: #e0d4c8;
}

button.szvp-field-type {
  cursor: pointer;
}

.szvp-field-value {
  flex: 0 0 76px;
  min-width: 0;
  height: 28px;
  padding: 0 6px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #222);
  color: var(--input-text, #ddd);
  font-family: inherit;
  font-size: 12px;
  box-sizing: border-box;
  /* Native spinner arrows fight with node selection / pointer routing. */
  -moz-appearance: textfield;
  appearance: textfield;
}

.szvp-field-value-string {
  flex: 1 1 120px;
  min-width: 80px;
}

.szvp-field-bool {
  flex: 0 0 30px;
  margin: 0 4px;
}

.szsp-toggle-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 2px;
  color: var(--descrip-text, #aaa);
  font-size: 11px;
  user-select: none;
}

.szsp-toggle {
  position: relative;
  flex: 0 0 30px;
  width: 30px;
  height: 16px;
  border-radius: 999px;
  background: #46464c;
  cursor: pointer;
  transition: background 0.15s ease;
}

.szsp-toggle.on {
  background: #6a9b7a;
}

.szsp-toggle-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #e8e8ea;
  transition: left 0.15s ease;
  pointer-events: none;
}

.szsp-toggle.on .szsp-toggle-knob {
  left: 16px;
}

.szvp-field-value::-webkit-outer-spin-button,
.szvp-field-value::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.szvp-field-remove {
  flex: 0 0 28px;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--descrip-text, #888);
  cursor: pointer;
  font-size: 16px;
  line-height: 1;
  padding: 0;
}

.szvp-drag-handle {
  flex: 0 0 16px;
  width: 16px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #777;
  cursor: grab;
  user-select: none;
}

.szvp-drag-handle:active {
  cursor: grabbing;
}

.szvp-drag-handle svg {
  width: 10px;
  height: 14px;
  fill: currentColor;
}

.szvp-field-pos {
  flex: 0 0 28px;
  width: 28px;
  height: 28px;
  box-sizing: border-box;
  padding: 0;
  border: 1px solid var(--border-color, #444);
  border-radius: 4px;
  background: var(--comfy-input-bg, #1c1c1f);
  color: #999;
  font-family: inherit;
  font-size: 11px;
  text-align: center;
  outline: none;
  -moz-appearance: textfield;
  appearance: textfield;
}

.szvp-field-pos:focus {
  border-color: #6d5aa8;
  color: var(--input-text, #ddd);
}

.szvp-field-pos::-webkit-outer-spin-button,
.szvp-field-pos::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.szvp-field-row.dragging {
  opacity: 0.4;
}

.szvp-field-row.drop-above {
  box-shadow: inset 0 2px 0 #a78bfa;
}

.szvp-field-row.drop-below {
  box-shadow: inset 0 -2px 0 #a78bfa;
}

.szvp-field-config {
  flex: 0 0 28px;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--descrip-text, #888);
  cursor: pointer;
  padding: 0;
}

.szvp-field-config svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szvp-field-config:hover {
  color: var(--input-text, #ddd);
  border-color: var(--border-color, #444);
  background: var(--comfy-menu-bg, #1e1e1e);
}

.szvp-field-remove:hover {
  color: #e07070;
  border-color: #7a3a3a;
}

.szvp-add-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
  height: 26px;
  border-radius: 6px;
  border: 1px dashed var(--border-color, #555);
  background: transparent;
  color: var(--descrip-text, #aaa);
  cursor: pointer;
  font-family: inherit;
  font-size: 12px;
}

.szvp-add-btn:hover {
  color: var(--input-text, #ddd);
  border-color: #6d5aa8;
}

.szvp-add-btn svg {
  width: 12px;
  height: 12px;
  display: block;
}

.szvp-add-btn:disabled {
  opacity: 0.45;
  cursor: default;
}

.szvp-field-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.szvp-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 2px 6px;
  border-radius: 999px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-menu-bg, #1e1e1e);
  font-size: 11px;
  line-height: 1.3;
  color: var(--input-text, #ddd);
}

.szvp-chip-type {
  color: var(--descrip-text, #888);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

[data-testid="node-widget"]:has(.szsp-root),
.lg-node-widget:has(.szsp-root),
.comfy-widget-row:has(.szsp-root) {
  margin: 0 !important;
  padding-left: 0 !important;
  padding-right: 0 !important;
}
`;

export function injectStyles(styleId) {
  if (document.getElementById(styleId)) return;
  const style = document.createElement("style");
  style.id = styleId;
  style.textContent = CSS;
  document.head.appendChild(style);
}

export function makeAspectPreview(width, height) {
  const wrap = document.createElement("div");
  wrap.className = "szsp-aspect-preview";
  const box = document.createElement("div");
  box.className = "szsp-aspect-box";
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const scale = 32 / Math.max(w, h);
  box.style.width = `${Math.max(4, Math.round(w * scale))}px`;
  box.style.height = `${Math.max(4, Math.round(h * scale))}px`;
  wrap.appendChild(box);
  return wrap;
}
