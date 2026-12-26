const CSS = `
.szpc-root .szpc-preview-btn {position:relative; color:#baceff; overflow:visible}
.szpc-preview-count {
  position:absolute; top:-5px; right:-5px; min-width:16px; height:16px;
  padding:0 3px; box-sizing:border-box; border-radius:9px; background:#ffcf63;
  color:#302608; font:bold 10px/16px sans-serif; pointer-events:none;
}
.szpc-preview-count.conflict {background:#ff8383; color:#35151b}
.szpc-field .szpc-field-label[data-issues]::before {
  content:attr(data-issues); order:1; margin:0 auto 0 6px; color:#ffd06d;
}
.szpc-field .szpc-field-label .sz-tag-mode {order:2}
.szpc-preview-section {flex:none; min-width:0}
.szpc-preview-head,.szpc-preview-legend {
  display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin:6px 0; flex:none;
}
.szpc-preview-head strong {font-size:14px; color:#7fcb99}
.szpc-preview-section.negative strong {color:#ff9797}
.szpc-preview-head button {margin-left:auto; min-width:78px}
.szpc-preview-content {
  white-space:pre-wrap; overflow-wrap:anywhere; user-select:text; line-height:1.75;
  background:var(--comfy-input-bg,#222); border:1px solid var(--border-color,#444);
  border-radius:8px; padding:10px 12px; font-size:13px;
}
.szpc-preview-content:empty::before {content:"Empty"; opacity:.55}
.szpc-preview-note {color:#eabd75; line-height:1.5}
.szpc-preview mark {padding:1px 3px; border-radius:4px; color:inherit}
.szpc-root .szpc-field .sz-tag[data-issue=duplicate],.szpc-preview mark[data-issue=duplicate] {
  background:#52421a; border-color:#cca345; color:#ffe596;
}
.szpc-root .szpc-field .sz-tag[data-issue=weights],.szpc-preview mark[data-issue=weights] {
  background:#56301c; border-color:#e68749; color:#ffc592;
}
.szpc-root .szpc-field .sz-tag[data-issue=conflict],.szpc-preview mark[data-issue=conflict] {
  background:#54232e; border-color:#dc647d; color:#ffb6c6;
}
.szpc-field .szpc-field-label {display:flex; align-items:center; justify-content:space-between}
.szpc-field .sz-tag-mode {
  font:inherit; border:1px solid var(--border-color,#555); color:inherit;
  background:transparent; border-radius:5px; padding:2px 7px; cursor:pointer;
}
.szpc-field .sz-tag-mode:hover {background:#8882}
.szpc-field .szpc-field-toggle {
  display:flex; align-items:center; gap:4px; flex:1; min-width:0;
  color:inherit; font:inherit; letter-spacing:inherit; padding:0; border:0;
  background:transparent; cursor:pointer; text-align:left; min-height:18px;
}
.szpc-field-toggle svg {width:13px; height:13px; flex:none}
.szpc-field-toggle:hover {filter:brightness(1.25)}
.szpc-field-summary {
  white-space:nowrap; text-overflow:ellipsis; overflow:hidden; min-width:0;
  color:var(--descrip-text, #aaa); font-size:11px;
}
.szpc-field.szpc-folded .szpc-field-toggle svg {transform:rotate(-90deg)}
.szpc-field.szpc-folded > :is(.szpc-textarea, .sz-tag-panel),
.szpc-field.szpc-folded .sz-tag-mode {display:none}
.szpc-field .sz-tag-panel[hidden],.szpc-field .szpc-textarea[hidden] {display:none}
.szpc-field .sz-tag-panel {
  display:flex; flex-wrap:wrap; align-content:flex-start; align-items:center; gap:4px;
  min-height:72px; max-height:320px; overflow:auto; resize:vertical; box-sizing:border-box;
  background:var(--comfy-input-bg,#222); border:1px solid var(--border-color,#444);
  border-radius:6px; padding:6px; font-size:12px;
}
.szpc-field .sz-tag-panel:focus-within {border-color:#7296c2}
.szpc-field .sz-tag {
  display:inline-flex; min-width:0; max-width:100%; align-items:center; cursor:grab;
  background:#243e39; color:#c1f3e5; border:1px solid #40695f; border-radius:7px;
}
.szpc-field .sz-tag.weighted {background:#392e51; color:#eadbff; border-color:#695488}
.szpc-field .sz-tag.off {background:#33363b; color:#aaa; border-color:#53565b}
.szpc-field .sz-tag.off .sz-tag-text {text-decoration:line-through}
.szpc-field .sz-tag[data-drop=before] {box-shadow:-3px 0 #90c6ff}
.szpc-field .sz-tag[data-drop=after] {box-shadow:3px 0 #90c6ff}
.szpc-field .sz-tag button {
  background:transparent; border:0; border-radius:5px; color:inherit; cursor:pointer;
  font:inherit; padding:3px 5px; line-height:16px; flex:none;
}
.szpc-field .sz-tag button:hover {background:#ffffff18}
.szpc-field .sz-tag button:last-child:hover {background:#9e3243; color:white}
.szpc-field .sz-tag .sz-tag-text {
  padding-inline:1px; min-width:0; flex:1 1 auto; white-space:normal;
  overflow-wrap:anywhere; text-align:left; cursor:grab;
}
.szpc-field .sz-tag-input {
  font:inherit; flex:1 1 11em; width:11em; min-width:5em; max-width:100%; resize:none;
  padding:4px; background:transparent; color:var(--input-text,#eee); box-sizing:border-box;
  border:none; outline:none; line-height:16px; field-sizing:content; max-height:120px;
}
.szpc-root {
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-sizing: border-box;
  padding: 4px 2px 6px;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.szpc-header {
  flex: 0 0 auto;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.szpc-header-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.szpc-lib-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px 8px 7px;
  border: 1px solid var(--border-color, #444);
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.18);
}

.szpc-lib-section[hidden] {
  display: none !important;
}

.szpc-lib-section-preset {
  border-color: #4a5568;
  background: rgba(55, 65, 81, 0.28);
}

.szpc-lib-section-template {
  border-color: #5a5080;
  background: rgba(47, 43, 61, 0.45);
}

.szpc-lib-section-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.szpc-lib-section-label {
  flex: 1 1 50%;
  min-width: 0;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--descrip-text, #999);
  line-height: 1;
  user-select: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.szpc-lib-section-buttons {
  flex: 0 0 50%;
  width: 50%;
  max-width: 50%;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.szpc-lib-section-buttons > button {
  flex: 1 1 0;
  min-width: 0;
  padding: 0 6px;
}

.szpc-lib-section-preset .szpc-lib-section-label {
  color: #9aa4b2;
}

.szpc-lib-section-template .szpc-lib-section-label {
  color: #b7aee0;
}

.szpc-lib-section .szpc-loaded-row {
  margin-top: 2px;
  padding: 2px 0 0;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.szpc-title-input,
.szpc-textarea {
  box-sizing: border-box;
  width: 100%;
  color: var(--input-text, #ddd);
  background: var(--comfy-input-bg, #222);
  border: 1px solid var(--border-color, #444);
  border-radius: 6px;
  font-family: inherit;
  font-size: 12px;
}

.szpc-title-input {
  height: 28px;
  padding: 0 8px;
  outline: none;
}

.szpc-title-input:focus,
.szpc-textarea:focus {
  border-color: var(--descrip-text, #888);
}

.szpc-title-input.invalid {
  border-color: #c0392b;
}

.szpc-add-btn,
.szpc-save-btn,
.szpc-load-btn,
.szpc-template-save-btn,
.szpc-template-load-btn {
  flex: 1 1 0;
  flex-shrink: 0;
  width: auto;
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
}

.szpc-add-btn {
  height: 34px;
  min-height: 34px;
  border: 1px solid #6d5aa8;
  background: #2f2b3d;
  color: #e8e4f5;
}

.szpc-header-icon-btn {
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--descrip-text, #999);
  cursor: pointer;
  box-sizing: border-box;
}

.szpc-header-icon-btn:hover {
  color: var(--input-text, #ddd);
  filter: brightness(1.12);
}

.szpc-header-icon-btn.erase,
.szpc-root .szpc-pair-clear-btn {
  color: #f0cd83;
  background: #373020;
  border-color: #796235;
}
.szpc-header-icon-btn.erase:hover,
.szpc-root .szpc-pair-clear-btn:hover {
  color: #ffe3a2;
  background: #493c22;
  border-color: #bc9345;
}
.szpc-header-icon-btn.danger,
.szpc-root .szpc-remove-btn {
  color: #ff9999;
  background: #392327;
  border-color: #824247;
}
.szpc-root .szpc-remove-btn:hover,
.szpc-header-icon-btn.danger:hover {
  background: #522a30;
  color: #ffb4ae;
  border-color: #8a3a34;
}

.szpc-header-icon-btn svg {
  width: 15px;
  height: 15px;
  display: block;
}

.szpc-save-btn,
.szpc-load-btn,
.szpc-template-save-btn,
.szpc-template-load-btn {
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--input-text, #ddd);
}

.szpc-template-card-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
}

.szpc-template-card-actions .szpc-popup-btn {
  height: 24px;
  padding: 0 8px;
  font-size: 11px;
}

.szpc-tpl-slot {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--border-color, #444);
  border-radius: 8px;
  background: var(--comfy-input-bg, #1e1e22);
}

.szpc-tpl-slot.is-off {
  opacity: 0.55;
}

.szpc-tpl-slot.collapsed .szpc-tpl-slot-body {
  display: none;
}

.szpc-tpl-slot.dragging {
  opacity: 0.45;
}

.szpc-tpl-slot.drop-above {
  box-shadow: inset 0 2px 0 0 #7c6bb5;
}

.szpc-tpl-slot.drop-below {
  box-shadow: inset 0 -2px 0 0 #7c6bb5;
}

.szpc-tpl-slot-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.szpc-tpl-slot-head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.szpc-tpl-slot-head .szpc-popup-input {
  flex: 1 1 auto;
  min-width: 0;
}

.szpc-tpl-collapse-btn svg {
  width: 12px;
  height: 12px;
  display: block;
  transition: transform 0.15s ease;
}

.szpc-tpl-slot.collapsed .szpc-tpl-collapse-btn svg {
  transform: rotate(-90deg);
}

.szpc-tpl-slot-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
}

.szpc-tpl-slot-toolbar .szpc-popup-btn {
  flex: 1 1 0;
  height: 26px;
  gap: 4px;
  font-size: 11px;
}

.szpc-tpl-slot-toolbar .szpc-popup-btn svg,
.szpc-popup-fixed > .szpc-popup-btn svg {
  width: 12px;
  height: 12px;
  display: block;
  flex: 0 0 auto;
}

.szpc-popup-fixed > .szpc-popup-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
  height: 28px;
}

.szpc-add-btn:hover,
.szpc-save-btn:hover,
.szpc-load-btn:hover,
.szpc-template-save-btn:hover,
.szpc-template-load-btn:hover {
  filter: brightness(1.15);
}

.szpc-add-btn svg,
.szpc-save-btn svg,
.szpc-load-btn svg,
.szpc-template-save-btn svg,
.szpc-template-load-btn svg {
  width: 14px;
  height: 14px;
  display: block;
  flex: 0 0 auto;
}

/* WidgetGrid reserves explicit tracks even for hidden fields. Let only
   mounted, visible rows participate and let the editor fill the body. */
.lg-node [data-testid="node-widgets"]:has([data-widget-name="sz_prompt_ui"]) {
  flex: 1 1 0% !important;
  grid-template-rows: none !important;
  grid-auto-rows: auto;
  align-content: stretch;
}

/* Comfy may group multiple fields in a single subgrid. Hide the fields as
   well as their empty sections, and don't reserve their original row span. */
.lg-node [data-testid="node-widgets"]:has([data-widget-name="sz_prompt_ui"]) > div:has(> [data-widget-name="sz_prompt_ui"]) {
  grid-row: span 1 !important;
}
.lg-node [data-testid="node-widgets"]:has([data-widget-name="sz_prompt_ui"]) :is(
  [data-widget-name="blocks_data"], [data-widget-name$="_positive"], [data-widget-name$="_negative"]
),
.lg-node [data-testid="node-widgets"]:has([data-widget-name="sz_prompt_ui"]) > div:has(
  > [data-widget-name="blocks_data"], > [data-widget-name$="_positive"], > [data-widget-name$="_negative"]
):not(:has(> [data-widget-name="sz_prompt_ui"])) {
  display: none !important;
}

/* Nodes 2.0 mounts the widget after the initial canvas sizing pass.
   Ignore those inline dimensions even when the node is remounted. */
:is([data-testid="node-widget"], .lg-node-widget) .szpc-root {
  flex: 1 1 0px;
  height: auto !important;
  max-height: none !important;
  min-height: min-content !important;
}

:is([data-testid="node-widget"], .lg-node-widget) .szpc-root > .szpc-groups {
  /* Only the header and a short scroll viewport contribute to grid sizing. */
  contain: size;
  flex: 1 1 0px;
  min-height: 80px;
  max-height: none !important;
}

/* The entire pair scrolls as one unit, including long inline edits. */
:is([data-testid="node-widget"], .lg-node-widget, .szpc-save-pair, .szpc-auto-size) .szpc-field .sz-tag-panel {
  max-height: none;
  overflow: visible;
  resize: none;
}

@supports (field-sizing: content) {
  :is([data-testid="node-widget"], .lg-node-widget, .szpc-save-pair, .szpc-auto-size) .szpc-field :is(.szpc-textarea, .sz-tag-input) {
    field-sizing: content;
    height: auto !important;
    max-height: none;
    overflow: hidden;
    resize: none;
    overflow-wrap: anywhere;
  }
  :is([data-testid="node-widget"], .lg-node-widget, .szpc-save-pair, .szpc-auto-size) .szpc-field .szpc-textarea {
    box-sizing: border-box;
    width: 100%;
  }
}

.szpc-groups > .szpc-group {
  flex: 0 0 auto;
}

.szpc-groups {
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-sizing: border-box;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.szpc-groups::-webkit-scrollbar {
  width: 8px;
}

.szpc-groups::-webkit-scrollbar-thumb {
  background: #555;
  border-radius: 4px;
}

.szpc-empty {
  color: var(--descrip-text, #888);
  font-size: 11px;
  padding: 8px 2px;
}

.szpc-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #3a3a3a);
  background: color-mix(in srgb, var(--comfy-menu-bg, #1e1e1e) 88%, #000);
}

.szpc-group-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
}

.szpc-group-toolbar-spacer {
  flex: 1 1 auto;
  min-width: 0;
}

.szpc-group-external {
  border-color: #5a6a50;
  background: rgba(40, 55, 40, 0.35);
}

.szpc-external-hint {
  font-size: 11px;
  color: var(--descrip-text, #999);
  line-height: 1.3;
  padding: 2px 0;
}

.szpc-group-head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.szpc-group-head .szpc-title-input {
  flex: 1 1 auto;
  width: auto;
  min-width: 0;
}

.szpc-drag-handle {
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

.szpc-drag-handle:active {
  cursor: grabbing;
}

.szpc-drag-handle svg {
  width: 10px;
  height: 14px;
  fill: currentColor;
}

.szpc-priority {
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
}

.szpc-priority:focus {
  border-color: #6d5aa8;
  color: var(--input-text, #ddd);
}

.szpc-priority::-webkit-outer-spin-button,
.szpc-priority::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.szpc-priority[type="number"] {
  -moz-appearance: textfield;
}

.szpc-toggle {
  position: relative;
  flex: 0 0 30px;
  width: 30px;
  height: 16px;
  border-radius: 999px;
  background: #46464c;
  cursor: pointer;
  transition: background 0.15s ease;
}

.szpc-toggle.on {
  background: #a78bfa;
}

.szpc-toggle-knob {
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

.szpc-toggle.on .szpc-toggle-knob {
  left: 16px;
}

.szpc-group.szpc-linked {
  border-color: #51bb89;
  background: color-mix(in srgb, var(--comfy-menu-bg, #1e1e1e) 80%, #286c50);
}
.szpc-group.szpc-linked .szpc-loaded-label {color:#87dbac}

.szpc-group.is-off {
  opacity: 0.45;
}

.szpc-group.dragging {
  opacity: 0.4;
}

.szpc-group.drop-above {
  border-top: 2px solid #a78bfa;
}

.szpc-group.drop-below {
  border-bottom: 2px solid #a78bfa;
}

.szpc-group-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.szpc-group.collapsed .szpc-group-body {
  display: none;
}

.szpc-collapse-btn,
.szpc-copy-btn {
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

.szpc-collapse-btn:hover,
.szpc-copy-btn:hover {
  color: var(--input-text, #ddd);
  background: var(--comfy-input-bg, #2a2a2e);
  border-color: var(--border-color, #444);
}

.szpc-collapse-btn svg,
.szpc-copy-btn svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szpc-collapse-btn svg {
  transition: transform 0.15s ease;
}

.szpc-group.collapsed .szpc-collapse-btn svg {
  transform: rotate(-90deg);
}

.szpc-remove-btn {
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

.szpc-remove-btn:hover {
  color: #ff8a80;
  background: #3a2323;
  border-color: #c0392b;
}

.szpc-remove-btn svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szpc-pair-save-btn,
.szpc-pair-load-btn,
.szpc-pair-clear-btn,
.szpc-pair-civitai-btn {
  flex: 0 0 auto;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  font-family: inherit;
  font-size: 11px;
  white-space: nowrap;
  background: transparent;
  color: var(--descrip-text, #888);
  cursor: pointer;
}

.szpc-pair-save-btn:hover,
.szpc-pair-load-btn:hover,
.szpc-pair-clear-btn:hover,
.szpc-pair-civitai-btn:hover {
  color: var(--input-text, #ddd);
  background: var(--comfy-input-bg, #2a2a2e);
  border-color: var(--border-color, #444);
}

.szpc-pair-civitai-btn {
  color: #9fd4f0;
}

.szpc-pair-civitai-btn:hover {
  color: #c5e8f8;
  border-color: #3a5a6c;
  background: #1e2a32;
}

.szpc-pair-save-btn svg,
.szpc-pair-load-btn svg,
.szpc-pair-clear-btn svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szpc-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.szpc-field-label {
  font-size: 10px;
  letter-spacing: 0.02em;
  color: var(--descrip-text, #888);
  user-select: none;
}

.szpc-field-label-positive {
  color: #6bbf7a;
}

.szpc-field-label-negative {
  color: #e07070;
}

.szpc-loaded-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 22px;
  padding: 0 2px;
  color: var(--descrip-text, #aaa);
  font-size: 11px;
}

.szpc-loaded-row[hidden] {
  display: none !important;
}

.szpc-loaded-info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 4px;
}

.szpc-loaded-prefix {
  flex: 0 0 auto;
  color: var(--descrip-text, #777);
  white-space: nowrap;
}

.szpc-loaded-label {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szpc-loaded-count {
  flex: 0 0 auto;
  white-space: nowrap;
  color: var(--descrip-text, #777);
  font-variant-numeric: tabular-nums;
}

.szpc-loaded-count::before {
  content: " · ";
  white-space: pre;
}

.szpc-loaded-nav {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.szpc-loaded-preview,
.szpc-pair-preview-btn {
  flex: 0 0 22px;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--descrip-text, #888);
  cursor: pointer;
}

.szpc-loaded-preview svg,
.szpc-pair-preview-btn svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szpc-loaded-preview:hover,
.szpc-pair-preview-btn:hover {
  color: var(--input-text, #ddd);
  background: var(--comfy-input-bg, #2a2a2e);
}

.szpc-loaded-clear,
.szpc-loaded-notes,
.szpc-loaded-reset {
  flex: 0 0 22px;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--descrip-text, #888);
  cursor: pointer;
}

.szpc-loaded-notes[hidden],
.szpc-loaded-reset[hidden],
.szpc-loaded-clear[hidden],
.szpc-loaded-preview[hidden],
.szpc-pair-preview-btn[hidden],
.szpc-loaded-label[hidden],
.szpc-loaded-info[hidden],
.szpc-loaded-count[hidden],
.szpc-loaded-nav[hidden],
.szpc-loaded-browse[hidden],
.szpc-loaded-browse-start[hidden] {
  display: none !important;
}

.szpc-loaded-browse {
  flex: 0 0 22px;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid var(--border-color, #444);
  border-radius: 6px;
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--input-text, #ccc);
  cursor: pointer;
}

.szpc-loaded-browse:hover,
.szpc-loaded-browse-start:hover {
  color: #e8e4f5;
  border-color: #6d5aa8;
  background: #2f2b3d;
}

.szpc-loaded-browse svg {
  width: 12px;
  height: 12px;
  display: block;
}

.szpc-loaded-browse.prev svg {
  transform: rotate(90deg);
}

.szpc-loaded-browse.next svg {
  transform: rotate(-90deg);
}

.szpc-loaded-browse-start {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 8px 0 6px;
  border: 1px solid var(--border-color, #444);
  border-radius: 6px;
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--descrip-text, #aaa);
  font-family: inherit;
  font-size: 11px;
  cursor: pointer;
}

.szpc-loaded-browse-start svg {
  width: 11px;
  height: 11px;
  display: block;
  transform: rotate(-90deg);
}

.szpc-loaded-clear:hover,
.szpc-loaded-notes:hover,
.szpc-loaded-reset:hover {
  color: var(--input-text, #ddd);
  background: var(--comfy-input-bg, #2a2a2e);
  border-color: var(--border-color, #444);
}

.szpc-loaded-clear svg,
.szpc-loaded-notes svg,
.szpc-loaded-reset svg {
  width: 12px;
  height: 12px;
  display: block;
}

.szpc-textarea {
  min-height: 72px;
  padding: 6px 8px;
  resize: vertical;
  line-height: 1.35;
  outline: none;
}

.lg-node[data-node-type="SZPromptManager"] :is([data-testid="node-widget"], .lg-node-widget):has(
  [name="blocks_data"], [name$="_positive"], [name$="_negative"]
) {
  display: none !important;
  height: 0 !important;
  min-height: 0 !important;
  overflow: hidden !important;
  pointer-events: none !important;
}

.szpc-ac-popup {
  position: fixed;
  /* Above blocking dialogs (12000+) and nested confirms (12100). */
  z-index: 13000;
  box-sizing: border-box;
  max-height: 240px;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 4px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #555);
  background: var(--comfy-menu-bg, #1e1e22);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  display: flex;
  flex-direction: column;
  gap: 2px;
  scrollbar-width: thin;
}

.szpc-ac-item {
  display: block;
  flex: 0 0 auto;
  width: 100%;
  text-align: left;
  border: none;
  border-radius: 4px;
  padding: 6px 8px;
  background: transparent;
  color: var(--input-text, #ddd);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.szpc-ac-item:hover,
.szpc-ac-item.selected {
  background: #3a3450;
  color: #f0ecff;
}

.szpc-ac-result {
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
}
.szpc-ac-result .szpc-ac-item-hint {flex:none}
.szpc-ac-item-create {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  white-space: normal;
}

.szpc-ac-item-main {
  font-size: 12px;
  color: inherit;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.szpc-ac-item-hint {
  font-size: 10px;
  color: var(--descrip-text, #888);
  letter-spacing: 0.02em;
}

.szpc-ac-item-create.selected .szpc-ac-item-hint,
.szpc-ac-item-create:hover .szpc-ac-item-hint {
  color: #c8c0e0;
}

.szpc-ac-item-create.is-saved {
  background: #243028;
  color: #b8d4be;
}

.szpc-ac-item-hint.is-saved {
  color: #7dca8c;
  font-weight: 600;
}

.szpc-ac-item-create.is-saved:hover,
.szpc-ac-item-create.is-saved.selected {
  background: #243028;
  color: #b8d4be;
}

.szpc-ac-item-create.is-saved:hover .szpc-ac-item-hint,
.szpc-ac-item-create.is-saved.selected .szpc-ac-item-hint {
  color: #7dca8c;
}
`;

export function injectStyles(styleId) {
    if (document.getElementById(styleId)) return;
    const style = document.createElement("style");
    style.id = styleId;
    style.textContent = CSS;
    document.head.appendChild(style);
}
