import { openDialog } from "../../dialog.js";
const STYLE_ID = "szpc-popup-styles";

const CSS = `
/* List / editor dialogs: stable shell height so tabs don't jump. */
.sz-dialog-backdrop > .sz-dialog-root:has(.szpc-mgr-list),
.sz-dialog-backdrop > .sz-dialog-root:has(.szpc-preset-list),
.sz-dialog-backdrop > .sz-dialog-root:has(.szpc-popup-scroll),
.sz-dialog-backdrop > .sz-dialog-root:has(.szpc-shelf-pick-list) {
  height: min(88vh, 720px);
  max-height: min(88vh, 720px);
}

/* Editors / manager: outer body does not scroll — inner list/scroll does. */
.sz-dialog-backdrop .sz-dialog-body:has(> .szpc-popup-fixed),
.sz-dialog-backdrop .sz-dialog-body:has(.szpc-mgr-list),
.sz-dialog-backdrop .sz-dialog-body:has(.szpc-preset-list),
.sz-dialog-backdrop .sz-dialog-body:has(.szpc-whats-new),
.sz-dialog-backdrop .sz-dialog-body:has(.szpc-shelf-pick-list) {
  overflow: hidden;
}

.sz-dialog-backdrop .sz-dialog-body:has(> .szpc-popup-fixed) {
  gap: 0;
}

.szpc-popup-fixed {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 8px;
}

.szpc-popup-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 2px;
}

/* Floating centered editors (non-blocking): cap scroll height. */
.sz-dialog-centered .szpc-popup-scroll {
  flex: 0 1 auto;
  max-height: min(72vh, 640px);
}

.sz-dialog-backdrop .szpc-popup-scroll {
  flex: 1 1 auto;
  min-height: 0;
  max-height: none;
}

.sz-dialog-backdrop .szpc-mgr-tabs,
.sz-dialog-backdrop .szpc-toggle-row,
.sz-dialog-backdrop .sz-dialog-body > .szpc-popup-input,
.sz-dialog-backdrop .sz-dialog-body > .szpc-popup-message {
  flex: 0 0 auto;
}

.sz-dialog-backdrop .szpc-mgr-list,
.sz-dialog-backdrop .szpc-preset-list,
.sz-dialog-backdrop .szpc-shelf-pick-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
}

.sz-dialog-backdrop .szpc-mgr-list-suggest.szpc-ac-mgr-panel {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.szpc-popup-footer {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 8px;
  margin-top: 8px;
  border-top: 1px solid var(--border-color, #444);
}

.szpc-popup-footer .szpc-popup-error:empty {
  display: none;
}

.szpc-popup-footer .szpc-popup-actions {
  align-self: flex-end;
}

.szpc-popup-error {
  min-height: 14px;
  padding: 0 2px;
  color: #ff8a80;
  font-size: 11px;
}

.szpc-popup-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}



.szpc-whats-new {
  flex: 1 1 auto;
  min-height: 0;
  max-height: min(62vh, 520px);
  overflow-x: hidden;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-right: 2px;
}

.szpc-whats-new-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.szpc-whats-new-heading {
  font-size: 12px;
  font-weight: 600;
  color: var(--input-text, #ddd);
}

.szpc-whats-new-list {
  margin: 0;
  padding: 0 0 0 1.15em;
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--descrip-text, #aaa);
  line-height: 1.4;
}

.szpc-whats-new-list li::marker {
  color: var(--descrip-text, #777);
}

.szpc-whats-new-figure {
  margin: 2px 0 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.szpc-whats-new-img {
  display: block;
  width: 100%;
  max-width: 100%;
  height: auto;
  border-radius: 8px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
}

.szpc-whats-new-cap {
  font-size: 11px;
  color: var(--descrip-text, #888);
  line-height: 1.35;
}

.szpc-whats-new-note {
  font-size: 11px;
  color: var(--descrip-text, #888);
  line-height: 1.4;
  padding: 8px 10px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
}

.szpc-whats-new-actions {
  flex: 0 0 auto;
  margin-top: 4px;
}

.szpc-popup-message {
  padding: 2px 4px 0;
  line-height: 1.4;
  color: var(--input-text, #ddd);
  white-space: pre-wrap;
}

.szpc-save-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #3a3a3a);
}

.szpc-save-cat {
  font-size: 11px;
  letter-spacing: 0.02em;
  color: var(--descrip-text, #aaa);
  user-select: none;
}

.szpc-popup-textarea {
  box-sizing: border-box;
  width: 100%;
  min-height: 44px;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #222);
  color: var(--input-text, #ddd);
  font-family: inherit;
  font-size: 12px;
  line-height: 1.35;
  resize: vertical;
  outline: none;
}

.szpc-popup-textarea:focus {
  border-color: var(--descrip-text, #888);
}

.szpc-save-slots {
  padding: 2px 4px 0;
  color: var(--descrip-text, #aaa);
  line-height: 1.4;
}

.szpc-toggle-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 2px;
  color: var(--descrip-text, #aaa);
  font-size: 11px;
  user-select: none;
}

.szpc-busy {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 6px 2px 0;
  padding: 8px 10px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--input-text, #ddd);
  font-size: 12px;
  line-height: 1.35;
}

.szpc-busy[hidden] {
  display: none !important;
}

.szpc-busy-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.szpc-busy-text {
  flex: 1 1 auto;
  min-width: 0;
}

.szpc-busy-spinner {
  flex: 0 0 14px;
  width: 14px;
  height: 14px;
  border: 2px solid var(--descrip-text, #666);
  border-top-color: #c4b5fd;
  border-radius: 50%;
  animation: szpc-busy-spin 0.7s linear infinite;
}

.szpc-busy-track {
  height: 4px;
  border-radius: 999px;
  background: #1a1a1e;
  overflow: hidden;
}

.szpc-busy-fill {
  height: 100%;
  width: 0%;
  border-radius: inherit;
  background: #8b7ec8;
  transition: width 0.12s linear;
}

.szpc-busy-detail {
  font-size: 11px;
  color: var(--descrip-text, #888);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szpc-busy.is-done {
  border-color: #3d5a40;
  background: #243028;
  color: #b8d4be;
}

.szpc-busy.is-done .szpc-busy-fill {
  background: #6a9b72;
}

.szpc-busy.is-error {
  border-color: #6a3030;
  background: #2e2222;
  color: #e0a0a0;
}

@keyframes szpc-busy-spin {
  to {
    transform: rotate(360deg);
  }
}

.szpc-ac-mgr-list.is-busy {
  position: relative;
  min-height: 140px;
  opacity: 0.45;
  pointer-events: none;
}

.szpc-ac-mgr-busy-overlay {
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 4px 0 8px;
}

.szpc-links {flex:none; min-width:0; border:1px solid var(--border-color,#555); border-radius:8px; padding:7px}
.szpc-links-bar {display:flex; align-items:center; gap:6px; font-size:12px}
.szpc-links-bar strong {margin-right:auto; color:#87dbac}
.szpc-save-pair .szpc-popup-scroll > * {flex:none; min-width:0}
.szpc-save-pair .szpc-textarea {
  width:100%; box-sizing:border-box; min-height:72px;
  font-family:inherit; font-size:13px; line-height:1.5; background:var(--comfy-input-bg,#222); color:var(--input-text,#eee);
  border:1px solid var(--border-color,#555); border-radius:6px; padding:8px;
}
.szpc-save-pair .szpc-field-label {font-size:12px; font-weight:600; margin-bottom:2px}
.szpc-preview-notes {
  display:flex;
  flex-wrap:wrap;
  align-items:stretch;
  gap:12px;
}
.szpc-preview-notes > div {flex:0 1 182px; min-width:0}
.szpc-preview-notes .szpc-pair-preview-thumb {box-sizing:border-box; max-width:100%}
.szpc-preview-notes .szpc-popup-textarea {
  flex:1 1 210px;
  min-width:0;
  min-height:96px;
  width:auto;
  resize:none;
  field-sizing:content;
  overflow-wrap:anywhere;
}
.szpc-links-rows {
  max-height:190px; overflow:auto; overscroll-behavior:contain;
  container-type:inline-size;
}
.szpc-link-row {
  display:grid; grid-template-columns:minmax(0,1fr) 74px 74px 26px;
  gap:6px; align-items:center; padding:6px 8px; font-size:12px;
}
.szpc-link-head {
  color:var(--descrip-text,#aaa); font-weight:600; padding-block:8px 4px;
}
.szpc-link-file {border-radius:5px; background:#232326; color:#ddd}
.szpc-link-file + .szpc-link-file {margin-top:3px}
.szpc-link-file:hover,.szpc-link-file:focus-within {background:#34343a}
.szpc-link-identity {display:flex; min-width:0; align-items:center; gap:6px}
.szpc-link-row .szfll-strength-wrap {width:100%; min-width:0}
.szpc-link-head small:nth-child(2),.szpc-link-head small:nth-child(3) {text-align:center}
.szpc-link-row .szpc-popup-btn {padding:3px; min-width:0; width:26px}
@container (max-width:430px) {
  .szpc-link-row .szfll-strength-arrow {flex-basis:14px; width:14px}
  .szpc-link-identity .szfll-base-model {display:none}
  .szpc-link-row {grid-template-columns:minmax(0,1fr) 64px 64px 24px; padding-inline:3px; gap:4px}
}
.sz-dialog-body.szpc-triggers {
  display:flex; flex-direction:column; gap:8px; overflow:hidden; min-height:0;
}
.szpc-triggers :is(small,strong) {display:block; padding:4px; overflow-wrap:anywhere}
.szpc-triggers :is(small,.szpc-tr-panel,.szpc-tr-line):empty {display:none}
.szpc-tr-line,.szpc-tr-chips {display:flex; align-items:center; gap:5px}
.szpc-tr-chips {flex-wrap:wrap}
.szpc-triggers button {
  background:var(--comfy-input-bg,#292929); color:inherit; border:1px solid var(--border-color,#555);
  padding:5px 9px; border-radius:6px; cursor:pointer; font:inherit; overflow-wrap:anywhere;
}
.szpc-triggers button:hover:not(:disabled) {border-color:#79addb}
.szpc-triggers button:disabled {opacity:.45;cursor:default}
.szpc-triggers [aria-pressed=true],.szpc-triggers .chosen .szpc-tr-name {
  background:#24483f; border-color:#579c89; color:#c8f9e7;
}
.szpc-tr-list,.szpc-tr-panel {overflow:auto; overscroll-behavior:contain; min-height:0}
.szpc-tr-list {height:min(240px,32vh); display:flex; flex-direction:column; gap:4px}
.szpc-tr-list > * {flex:none; text-align:left}
.szpc-tr-panel {max-height:22vh; border-top:1px solid var(--border-color,#555)}
.szpc-tr-name {flex:1; text-align:left; overflow:hidden; white-space:nowrap; text-overflow:ellipsis}
.szpc-triggers > .szpc-tr-line button {flex:1}
.szpc-civitai-crumbs {
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 4px;
  min-width: 0;
  max-height: none;
  overflow: visible;
}

.szpc-civitai-crumb {
  flex: 0 1 auto;
  max-width: 180px;
  height: 24px;
  padding: 0 6px;
  border: 1px solid transparent;
  border-radius: 5px;
  background: transparent;
  color: #9ab4ff;
  font-family: inherit;
  font-size: 12px;
  line-height: 22px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}

.szpc-civitai-crumb.is-current {
  color: var(--input-text, #ddd);
  cursor: default;
}

.szpc-civitai-crumb:not(.is-current):hover {
  background: rgba(154, 180, 255, 0.12);
  border-color: rgba(154, 180, 255, 0.35);
  text-decoration: underline;
}

.szpc-civitai-crumb-sep {
  flex: 0 0 auto;
  color: var(--descrip-text, #666);
  font-size: 12px;
  user-select: none;
}

.szpc-civitai-cover-tip,
.szpc-pair-preview-tip {
  position: fixed;
  z-index: 12250;
  width: 220px;
  padding: 6px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #555);
  background: var(--comfy-menu-bg, #1e1e1e);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.5);
  pointer-events: none;
}

.szpc-civitai-cover-tip img,
.szpc-pair-preview-tip img {
  display: block;
  width: 100%;
  height: auto;
  max-height: 280px;
  object-fit: contain;
  border-radius: 4px;
  background: #111;
}

.szpc-pair-preview-edit {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.szpc-pair-preview-edit.capped {
  max-width: 100%;
}

.szpc-pair-preview-thumb {
  position: relative;
  width: 180px;
  height: 220px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #444);
  background: #111;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  color: var(--descrip-text, #888);
  font-size: 11px;
}

.szpc-pair-preview-thumb.is-empty {
  border-style: dashed;
  background: var(--comfy-input-bg, #2a2a2e);
}

.szpc-pair-preview-thumb > img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

/* .szpc-popup-btn / thumb img set display and would otherwise beat [hidden]. */
.szpc-pair-preview-edit [hidden] {
  display: none !important;
}

.szpc-pair-preview-thumb .szpc-preview-trigger {
  position:absolute;
  bottom:8px;
  inset-inline:8px;
  background:#202025ed;
  color:#eee;
  min-height:30px;
}
.szpc-pair-preview-thumb:not(.is-empty,:hover,:focus-within) .szpc-preview-trigger {
  opacity:0;
}
.szpc-pair-preview-edit-actions {
  position:absolute;
  inset:0 0 40px;
  padding:8px;
  background:#17171bf2;
  display:flex;
  flex-direction:column;
  gap:5px;
  overflow:auto;
  overscroll-behavior:contain;
}
.szpc-pair-preview-edit-actions .szpc-popup-btn {
  flex:none;
  min-height:30px;
  justify-content:center;
}
.szpc-pair-preview-edit-actions .szpc-preview-source {
  justify-content:flex-start;
  gap:6px;
  text-align:left;
}
.szpc-preview-source img { width:32px; height:40px; object-fit:cover; border-radius:4px; }
.szpc-preview-source span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }

.szpc-pair-preview-edit-status {
  min-height: 1.2em;
  font-size: 11px;
  color: var(--descrip-text, #888);
}

.szpc-pair-preview-edit-status:empty {
  display: none;
}

.szpc-mgr-list-suggest {
  min-height: 0;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
}

.szpc-ac-mgr-panel {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  width: 100%;
}

.szpc-ac-mgr-panel > .szpc-ac-mgr-toolbar,
.szpc-ac-mgr-panel > .szpc-ac-mgr-search,
.szpc-ac-mgr-panel > .szpc-ac-mgr-add,
.szpc-ac-mgr-panel > .szpc-ac-mgr-footer {
  flex: 0 0 auto;
  flex-shrink: 0;
}

.szpc-ac-mgr-search {
  height: 30px;
  min-height: 30px;
  box-sizing: border-box;
}

/* Side switcher — not a second row of main mgr tabs */
.szpc-ac-mgr-tabs {
  flex: 0 0 auto;
  display: inline-flex;
  align-self: flex-start;
  gap: 0;
  margin: 0 0 2px;
  padding: 2px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #222);
}

.szpc-ac-mgr-tab {
  height: 24px;
  padding: 0 10px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--descrip-text, #aaa);
  cursor: pointer;
  font: inherit;
  font-size: 11px;
}

.szpc-ac-mgr-tab.active {
  background: #3a3450;
  color: var(--input-text, #ddd);
}

.szpc-ac-mgr-add {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 2px 0 6px;
}

.szpc-ac-mgr-add .szpc-popup-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 30px;
  min-height: 30px;
}

.szpc-ac-mgr-list {
  flex: 1 1 auto;
  min-height: 0;
  max-height: none;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 4px 0;
}

.szpc-ac-mgr-footer {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--border-color, #444);
}

.szpc-ac-mgr-footer .szpc-popup-actions {
  align-self: stretch;
  justify-content: flex-end;
}

.szpc-ac-mgr-footer .szpc-popup-message {
  margin: 0;
}

.szpc-ac-mgr-bucket-body {
  gap: 4px;
  padding-left: 4px;
}

.szpc-ac-mgr-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 0;
}

.szpc-ac-mgr-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--input-text, #ddd);
}

.szpc-search-hit,
.szpc-ac-mgr-hit {
  background: color-mix(in srgb, var(--p-primary-color, #7c5cbf) 35%, transparent);
  color: inherit;
  border-radius: 2px;
  padding: 0 1px;
  font-weight: 600;
}

.szpc-ac-mgr-row .szpc-popup-btn {
  flex: 0 0 auto;
  min-width: 28px;
  padding: 0 8px;
  height: 26px;
}

.szpc-ac-mgr-row .szpc-ac-mgr-icon-btn {
  width: 28px;
  min-width: 28px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.szpc-ac-mgr-row .szpc-ac-mgr-icon-btn svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szpc-ac-replace-list {
  max-height: 220px;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 8px 0 4px;
  padding: 2px;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

.szpc-ac-replace-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
}

.szpc-ac-replace-shelf {
  font-size: 10px;
  color: var(--descrip-text, #888);
  letter-spacing: 0.02em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szpc-ac-replace-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.szpc-ac-replace-name {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 12px;
  color: var(--input-text, #ddd);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szpc-info-tip {
  max-width: min(380px, calc(100vw - 16px));
}

.szpc-preset-head .szpc-pair-preview-btn {
  flex: 0 0 28px;
  width: 28px;
  height: 28px;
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

.szpc-preset-head .szpc-pair-preview-btn svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szpc-preset-head .szpc-pair-preview-btn:hover {
  color: var(--input-text, #ddd);
  background: var(--comfy-menu-bg, #1e1e1e);
  border-color: var(--border-color, #444);
}

.szpc-preset-head .szpc-pair-preview-btn[hidden] {
  display: none !important;
}

.szpc-preset-peek {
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

.szpc-preset-peek:hover {
  color: var(--input-text, #ddd);
  background: var(--comfy-menu-bg, #1e1e1e);
  border-color: var(--border-color, #444);
}

.szpc-preset-peek svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szpc-prompt-tip {
  position: fixed;
  z-index: 12000;
  max-width: min(360px, calc(100vw - 16px));
  max-height: min(50vh, 360px);
  overflow: auto;
  box-sizing: border-box;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #555);
  background: #1c1c1f;
  color: var(--input-text, #ddd);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
  font-family: inherit;
  font-size: 12px;
  line-height: 1.4;
  pointer-events: auto;
}

.szpc-prompt-tip-label {
  font-size: 10px;
  letter-spacing: 0.02em;
  margin-top: 6px;
}

.szpc-prompt-tip-label:first-child {
  margin-top: 0;
}

.szpc-prompt-tip-pos {
  color: #6bbf7a;
}

.szpc-prompt-tip-neg {
  color: #e07070;
}

.szpc-prompt-tip-text {
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--input-text, #ddd);
}

.szpc-prompt-tip-link-row {
  margin-top: 8px;
}

.szpc-prompt-tip-link {
  color: #6ea8fe;
  text-decoration: underline;
  word-break: break-all;
}

.szpc-prompt-tip-link:hover {
  color: #9bc1ff;
}

.szpc-save-folder-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.szpc-save-folder-row .szpc-popup-input {
  flex: 1 1 auto;
  min-width: 0;
  width: auto;
}

.szpc-save-folder-row .szpc-popup-btn {
  flex: 0 0 auto;
}

.szpc-pick-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 240px;
  overflow-y: auto;
}

.szpc-shelf-pick-list {
  flex: 1 1 auto;
  min-height: 0;
  height: auto;
  max-height: none;
}

.sz-dialog-backdrop .sz-dialog-body:has(> .szpc-existing-list) {
  min-height: 0;
  overflow: hidden;
}

.szpc-pick-list.szpc-existing-list {
  display: block;
  flex: 1 1 auto;
  min-height: 0;
  max-height: min(60vh, 480px);
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  padding-right: 4px;
}

.szpc-existing-list .szpc-preset-folder {
  min-width: 0;
  flex: none;
  margin-bottom: 6px;
}

.szpc-existing-list .szpc-preset-folder-head,
.szpc-existing-list .szpc-preset-folder-body {
  flex: none;
  min-width: 0;
  box-sizing: border-box;
}

.szpc-existing-list .szpc-preset-folder-body {
  gap: 4px;
}

.szpc-existing-list .szpc-pick-item {
  display: block;
  flex: none;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  height: auto;
  min-height: 28px;
  padding: 4px 8px;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
  text-align: left;
  line-height: 1.35;
}

.szpc-existing-list .szpc-preset-folder-body > .szpc-pick-item {
  margin-left: 0;
}

.szpc-existing-list .szpc-preset-folder-name {
  white-space: normal;
  overflow: visible;
  text-overflow: unset;
  overflow-wrap: anywhere;
  word-break: break-word;
  line-height: 1.35;
}

.szpc-existing-list .szpc-preset-folder-head {
  height: auto;
  align-items: flex-start;
  padding: 4px;
}

.szpc-add-group-error:empty {
  display: none;
  min-height: 0;
  padding: 0;
  margin: 0;
}

.szpc-add-group-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: -2px;
}

.szpc-add-group-hint {
  font-size: 10px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--descrip-text, #999);
  line-height: 1;
  user-select: none;
}

.szpc-add-group-list {
  max-height: 180px;
}

.szpc-pick-item {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 28px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--input-text, #ddd);
  cursor: pointer;
  font-family: inherit;
  font-size: 12px;
  text-align: left;
}

.szpc-pick-item:hover {
  filter: brightness(1.12);
}

.szpc-pick-group {
  font-size: 10px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--descrip-text, #999);
  padding: 6px 2px 2px;
}

.szpc-pick-group:first-child {
  padding-top: 0;
}

.szpc-shelf-folder-row {
  gap: 6px;
}

.szpc-shelf-folder-icon {
  flex: 0 0 auto;
  display: inline-flex;
  color: var(--descrip-text, #999);
}

.szpc-shelf-folder-icon svg {
  width: 11px;
  height: 11px;
  transform: rotate(-90deg);
}

.szpc-shelf-folder-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
}

.szpc-shelf-folder-count {
  flex: 0 0 auto;
  color: var(--descrip-text, #888);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.szpc-shelf-new-btn {
  gap: 4px;
  margin-right: auto;
}

.szpc-shelf-new-btn svg {
  width: 11px;
  height: 11px;
}

.szpc-save-folder-row[hidden] {
  display: none !important;
}

.szpc-shelf-input-wrap {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
}

.szpc-shelf-input-wrap .szpc-popup-input {
  flex: 1 1 auto;
  min-width: 0;
  width: 100%;
}

.szpc-shelf-hints {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% + 2px);
  z-index: 5;
  display: flex;
  flex-direction: column;
  padding: 3px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-menu-bg, #1f1f23);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
}

.szpc-shelf-hints[hidden] {
  display: none !important;
}

.szpc-shelf-hint {
  text-align: left;
  height: 24px;
  padding: 0 8px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--input-text, #ddd);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.szpc-shelf-hint.active,
.szpc-shelf-hint:hover {
  background: #2f2b3d;
  color: #e8e4f5;
}

.szpc-load-shelf-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.szpc-load-shelf-nav:empty {
  display: none;
}

.szpc-pick-item.selected {
  background: #2f2b3d;
  border-color: #6d5aa8;
  color: #e8e4f5;
}

.szpc-preset-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.szpc-preset-folder {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.szpc-preset-folder-head {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 28px;
  padding: 0 4px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--input-text, #ddd);
  cursor: pointer;
  font-family: inherit;
  font-size: 12px;
  text-align: left;
}

.szpc-preset-folder-head:hover {
  background: var(--comfy-input-bg, #2a2a2e);
}

.szpc-preset-folder-chevron {
  flex: 0 0 14px;
  width: 14px;
  height: 14px;
  color: var(--descrip-text, #888);
}

.szpc-preset-folder-chevron svg {
  width: 14px;
  height: 14px;
  display: block;
  transition: transform 0.15s ease;
}

.szpc-preset-folder.collapsed .szpc-preset-folder-chevron svg {
  transform: rotate(-90deg);
}

.szpc-preset-folder-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szpc-preset-folder-count {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--descrip-text, #888);
}

.szpc-preset-folder-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.szpc-preset-folder.collapsed .szpc-preset-folder-body {
  display: none;
}

.szpc-preset-folder-body > .szpc-preset-folder {
  margin-left: 10px;
  padding-left: 8px;
  border-left: 1px solid rgba(255, 255, 255, 0.08);
}

.szpc-mgr-tabs {
  display: flex;
  flex-wrap: nowrap;
  gap: 4px;
}

.szpc-mgr-tab {
  flex: 1 1 0;
  min-width: 0;
  height: 28px;
  border: 1px solid var(--border-color, #444);
  border-radius: 6px;
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--descrip-text, #aaa);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 0 6px;
}

.szpc-mgr-tab.active {
  color: var(--input-text, #ddd);
  border-color: #6d5aa8;
  background: #2f2b3d;
}

.szpc-mgr-list {
  min-height: 120px;
}

.szpc-mgr-folder-head {
  cursor: default;
}

.szpc-mgr-folder-head:hover {
  background: transparent;
}

.szpc-mgr-folder-toggle {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  min-height: 28px;
  padding: 0 4px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.szpc-mgr-folder-toggle:hover {
  background: var(--comfy-input-bg, #2a2a2e);
}

.szpc-mgr-folder-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 4px;
}

.szpc-mgr-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
}

.szpc-mgr-item-info {
  flex: 1 1 auto;
  min-width: 0;
}

.szpc-mgr-item-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.szpc-mgr-item-name {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 12px;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szpc-mgr-item-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--descrip-text, #888);
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szpc-mgr-item-actions {
  flex: 0 0 auto;
  display: flex;
  gap: 4px;
}

.szpc-mgr-icon-btn {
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

.szpc-mgr-icon-btn:hover {
  color: var(--input-text, #ddd);
  background: var(--comfy-menu-bg, #1e1e1e);
  border-color: var(--border-color, #444);
}

.szpc-mgr-icon-btn.danger:hover {
  color: #e07070;
  border-color: #7a3a3a;
}

.szpc-mgr-icon-btn svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szpc-mgr-prompt-tools {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  margin-bottom: 4px;
}

.szpc-mgr-civitai-btn {
  height: 26px;
  padding: 0 10px;
  color: #9fd4f0;
  border-color: #3a5a6c;
  background: #1e2a32;
}

.szpc-mgr-civitai-btn:hover {
  color: #c5e8f8;
  border-color: #4a7a90;
  background: #243440;
}

.szpc-mgr-prompt-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.szpc-mgr-prompt-label {
  font-size: 11px;
  letter-spacing: 0.02em;
}

.szpc-mgr-prompt-label.positive {
  color: #6bbf7a;
}

.szpc-mgr-prompt-label.negative {
  color: #e07070;
}

.szpc-mgr-prompt-area {
  min-height: 64px;
  max-height: min(25vh, 240px);
  resize: vertical;
}

.szpc-preset-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: 8px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--input-text, #ddd);
  box-sizing: border-box;
}

.szpc-preset-item.szpc-linked,
.szpc-mgr-item.szpc-linked,
.szpc-existing-list .szpc-pick-item.szpc-linked:not(.selected):not(:hover) {
  background: #203a32;
  border-color: #51bb89;
}
.szpc-linked .szpc-preset-name, .szpc-linked .szpc-mgr-item-name {color:#a7e9c5}

.szpc-preset-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
}

.szpc-preset-name {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 12px;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szpc-preset-slots {
  font-size: 11px;
  color: var(--descrip-text, #aaa);
  line-height: 1.35;
}

.szpc-preset-desc-row {
  display: flex;
  align-items: flex-start;
  gap: 4px;
}

.szpc-preset-desc {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 11px;
  color: var(--descrip-text, #888);
  line-height: 1.35;
  white-space: pre-wrap;
}

.szpc-preset-load,
.szpc-preset-append,
.szpc-preset-collapse {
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

.szpc-preset-load:hover,
.szpc-preset-append:hover,
.szpc-preset-collapse:hover {
  color: var(--input-text, #ddd);
  background: var(--comfy-menu-bg, #1e1e1e);
  border-color: var(--border-color, #444);
}

.szpc-preset-load svg,
.szpc-preset-append svg,
.szpc-preset-collapse svg {
  width: 14px;
  height: 14px;
  display: block;
}

.szpc-preset-collapse svg {
  transition: transform 0.15s ease;
}

.szpc-preset-item.desc-collapsed .szpc-preset-collapse svg {
  transform: rotate(-90deg);
}
`;

export function injectPopupStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
}

export function openPopup(opts) {
    injectPopupStyles();
    return openDialog({ module: "Prompts", ...opts, nested: opts.nested || !!opts.anchor?.closest?.(".szp-window") });
}

export function openInputPopup({
    anchor,
    position,
    title = "Name",
    placeholder = "",
    confirmLabel = "Add",
    initialValue = "",
    validate,
    onSubmit,
    nested = false,
} = {}) {
    return openPopup({
        anchor,
        position,
        title,
        width: 280,
        nested,
        render(body, { close }) {
            const input = document.createElement("input");
            input.className = "szpc-popup-input";
            input.type = "text";
            input.placeholder = placeholder;
            input.value = initialValue;

            const errorEl = document.createElement("div");
            errorEl.className = "szpc-popup-error";

            const actions = document.createElement("div");
            actions.className = "szpc-popup-actions";

            const confirm =
                document.createElement("button");
            confirm.type = "button";
            confirm.className = "szpc-popup-btn primary";
            confirm.textContent = confirmLabel;

            function showError(message) {
                errorEl.textContent = message || "";
                input.classList.toggle(
                    "invalid",
                    !!message,
                );
            }

            function submit() {
                const value = input.value.trim();
                const error = validate?.(value);
                if (error) {
                    showError(error);
                    input.focus();
                    return;
                }
                close();
                onSubmit?.(value);
            }

            confirm.addEventListener("click", (e) => {
                e.stopPropagation();
                submit();
            });
            input.addEventListener("input", () => {
                if (errorEl.textContent) showError("");
            });
            input.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    submit();
                }
            });

            actions.appendChild(confirm);
            body.append(input, errorEl, actions);
            requestAnimationFrame(() => input.focus());
        },
    });
}

/**
 * Confirm / cancel prompt built on openPopup.
 */
export function openConfirmPopup({
    anchor,
    position,
    title = "Confirm",
    message = "",
    confirmLabel = "Delete",
    cancelLabel = "Cancel",
    showCancel = true,
    danger = true,
    onConfirm,
    nested = false,
} = {}) {
    return openPopup({
        anchor,
        position,
        title,
        width: 280,
        nested,
        render(body, { close }) {
            const text = document.createElement("div");
            text.className = "szpc-popup-message";
            text.textContent = message;

            const actions = document.createElement("div");
            actions.className = "szpc-popup-actions";

            const cancel = document.createElement("button");
            cancel.type = "button";
            cancel.className = "szpc-popup-btn";
            cancel.textContent = cancelLabel;
            cancel.addEventListener("click", (e) => {
                e.stopPropagation();
                close();
            });

            const confirm =
                document.createElement("button");
            confirm.type = "button";
            confirm.className = `szpc-popup-btn ${danger ? "danger" : "primary"}`;
            confirm.textContent = confirmLabel;
            confirm.addEventListener("click", (e) => {
                e.stopPropagation();
                close();
                onConfirm?.();
            });

            if (showCancel) actions.appendChild(cancel);
            actions.appendChild(confirm);
            body.append(text, actions);
            requestAnimationFrame(() => confirm.focus());
        },
    });
}
