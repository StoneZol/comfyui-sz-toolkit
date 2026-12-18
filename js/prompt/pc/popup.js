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

.szpc-civitai-overlay,
.szpc-civitai-info-overlay {
  position: fixed;
  inset: 0;
  /* Above blocking dialogs (12000) and nested edit popups (12100). */
  z-index: 12200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.72);
  backdrop-filter: blur(3px);
}

.szpc-civitai-info-overlay {
  z-index: 12220;
}

.szpc-civitai-modal,
.szpc-civitai-info-panel {
  width: min(640px, 100%);
  max-height: min(88vh, 760px);
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--border-color, #444);
  background: var(--comfy-menu-bg, #1e1e1e);
  color: var(--input-text, #ddd);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.5);
  box-sizing: border-box;
}

.szpc-civitai-info-panel {
  width: min(560px, 100%);
  max-height: min(88vh, 780px);
}

.szpc-civitai-info-footer {
  flex: 0 0 auto;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--border-color, #444);
}

.szpc-civitai-modal-top {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-color, #444);
  background: var(--comfy-menu-bg, #1e1e1e);
  z-index: 1;
}

.szpc-civitai-modal-head {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.szpc-civitai-modal-title {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szpc-civitai-modal-close {
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--descrip-text, #999);
  cursor: pointer;
}

.szpc-civitai-modal-close:hover {
  color: #f88;
  border-color: var(--border-color, #555);
  background: rgba(255, 80, 80, 0.08);
}

.szpc-civitai-modal-close svg {
  width: 14px;
  height: 14px;
  display: block;
}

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

.szpc-civitai-search {
  width: 100%;
  box-sizing: border-box;
}

.szpc-civitai-status {
  margin: 0;
  min-height: 1.2em;
  flex: 0 0 auto;
}

.szpc-civitai-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 2px 2px 0;
}

.szpc-civitai-search-group {
  flex: 0 0 auto;
  display: block;
  width: 100%;
  margin: 4px 0 0;
  padding: 6px 8px 4px;
  border: none;
  border-bottom: 1px solid var(--border-color, #38383c);
  border-radius: 4px 4px 0 0;
  background: transparent;
  color: #a78bfa;
  font-family: inherit;
  font-size: 11px;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: default;
  box-sizing: border-box;
}

.szpc-civitai-search-group.clickable {
  cursor: pointer;
}

.szpc-civitai-search-group.clickable:hover {
  background: rgba(167, 139, 250, 0.1);
}

.szpc-civitai-folder {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 36px;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #444);
  background: rgba(255, 255, 255, 0.03);
  color: var(--input-text, #ddd);
  font-family: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  box-sizing: border-box;
}

.szpc-civitai-folder:hover {
  border-color: #6d5aa8;
  background: rgba(109, 90, 168, 0.12);
}

.szpc-civitai-folder-icon {
  flex: 0 0 auto;
}

.szpc-civitai-folder-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szpc-civitai-folder-arrow {
  flex: 0 0 auto;
  color: var(--descrip-text, #888);
}

.szpc-civitai-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 4px;
  border-top: 1px solid var(--border-color, #444);
}

.szpc-civitai-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #444);
  background: rgba(255, 255, 255, 0.03);
  box-sizing: border-box;
  min-width: 0;
  cursor: pointer;
}

.szpc-civitai-row:hover {
  border-color: #6d5aa8;
  background: rgba(109, 90, 168, 0.1);
}

.szpc-civitai-titles {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.szpc-civitai-title-btn {
  display: block;
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 0;
  border: none;
  background: transparent;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  color: #c5d4ff;
  line-height: 1.35;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}

.szpc-civitai-title-btn:hover {
  color: #e8eeff;
  text-decoration: underline;
}

.szpc-civitai-file {
  font-size: 11px;
  color: var(--descrip-text, #888);
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szpc-civitai-base {
  flex: 0 0 auto;
  max-width: 110px;
  font-size: 10px;
  color: var(--descrip-text, #888);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.szpc-civitai-preview-btn {
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--descrip-text, #777);
  cursor: pointer;
}

.szpc-civitai-preview-btn svg {
  width: 15px;
  height: 15px;
  display: block;
}

.szpc-civitai-preview-btn.has-preview {
  color: #9fd4f0;
}

.szpc-civitai-preview-btn.has-preview:hover {
  color: var(--input-text, #ddd);
  background: var(--comfy-input-bg, #2a2a2e);
  border-color: var(--border-color, #444);
}

.szpc-civitai-info-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
  padding: 2px 0;
}

.szpc-civitai-tag {
  flex: 0 1 auto;
  max-width: 100%;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid var(--border-color, #4a4a50);
  background: rgba(0, 0, 0, 0.22);
  color: var(--descrip-text, #bbb);
  font-size: 10px;
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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

.szpc-pair-preview-thumb img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

/* .szpc-popup-btn / thumb img set display and would otherwise beat [hidden]. */
.szpc-pair-preview-edit [hidden] {
  display: none !important;
}

.szpc-pair-preview-edit-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.szpc-pair-preview-edit-status {
  min-height: 1.2em;
  font-size: 11px;
  color: var(--descrip-text, #888);
}

.szpc-pair-preview-edit-status:empty {
  display: none;
}

.szpc-civitai-groups {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.szpc-civitai-empty-groups {
  font-size: 11px;
  color: var(--descrip-text, #777);
  font-style: italic;
  padding: 2px 0;
}

.szpc-civitai-more-groups {
  align-self: flex-start;
  height: 24px;
  margin-top: 2px;
  padding: 0 8px;
  border: 1px dashed var(--border-color, #555);
  border-radius: 6px;
  background: transparent;
  color: var(--descrip-text, #aaa);
  font-family: inherit;
  font-size: 11px;
  cursor: pointer;
}

.szpc-civitai-more-groups:hover {
  color: var(--input-text, #ddd);
  border-color: #6d5aa8;
  background: rgba(109, 90, 168, 0.12);
}

.szpc-civitai-group {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 7px 8px;
  border-radius: 6px;
  border: 1px solid var(--border-color, #555);
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--input-text, #ddd);
  cursor: pointer;
  text-align: left;
  font-family: inherit;
  font-size: 11px;
  line-height: 1.4;
}

.szpc-civitai-group:hover {
  border-color: #6d5aa8;
}

.szpc-civitai-group.selected {
  border-color: #9b87d8;
  background: #2f2b3d;
  color: #e8e4f5;
  box-shadow: inset 0 0 0 1px rgba(155, 135, 216, 0.35);
}

.szpc-civitai-group-text {
  flex: 1 1 auto;
  min-width: 0;
  max-height: 3.9em;
  overflow: hidden;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.szpc-civitai-group-text.is-expanded {
  max-height: none;
  overflow: visible;
}

.szpc-civitai-expand {
  flex: 0 0 auto;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin: -2px -2px 0 0;
  padding: 0;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--descrip-text, #999);
  cursor: pointer;
}

.szpc-civitai-expand:hover {
  color: var(--input-text, #ddd);
  background: rgba(255, 255, 255, 0.06);
}

.szpc-civitai-expand svg {
  width: 14px;
  height: 14px;
  display: block;
  transition: transform 0.12s ease;
}

.szpc-civitai-expand.open svg {
  transform: rotate(180deg);
}

.szpc-civitai-info-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.szpc-civitai-info-hero {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: 148px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}

.szpc-civitai-info-cover {
  width: 148px;
  height: 148px;
  flex: 0 0 auto;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--border-color, #444);
  background: #111;
  display: flex;
  align-items: center;
  justify-content: center;
}

.szpc-civitai-info-cover.is-empty {
  font-size: 11px;
  color: var(--descrip-text, #777);
}

.szpc-civitai-info-cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.szpc-civitai-info-meta {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 2px;
}

.szpc-civitai-info-name {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--input-text, #eee);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  word-break: break-word;
}

.szpc-civitai-info-line {
  font-size: 11px;
  line-height: 1.35;
  color: var(--descrip-text, #888);
  word-break: break-word;
}

.szpc-civitai-info-path {
  word-break: break-all;
}

.szpc-civitai-info-link {
  color: #9ab4ff;
  text-decoration: none;
}

.szpc-civitai-info-link:hover {
  text-decoration: underline;
  color: #c2d0ff;
}

.szpc-civitai-info-section {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.szpc-civitai-info-notes-slot:empty {
  display: none;
}

.szpc-civitai-info-section-head {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.szpc-civitai-info-label {
  flex: 1 1 auto;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--descrip-text, #aaa);
}

.szpc-civitai-copy-btn {
  flex: 0 0 auto;
  height: 24px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  border: 1px solid var(--border-color, #555);
  border-radius: 6px;
  background: var(--comfy-input-bg, #2a2a2e);
  color: var(--input-text, #ddd);
  font-family: inherit;
  font-size: 11px;
  cursor: pointer;
}

.szpc-civitai-copy-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.szpc-civitai-copy-btn:not(:disabled):hover {
  border-color: #6d5aa8;
  color: #e8e4f5;
}

.szpc-civitai-copy-btn.copied {
  border-color: #5f9;
  color: #5f9;
}

.szpc-civitai-copy-btn svg {
  width: 12px;
  height: 12px;
  display: block;
}

.szpc-civitai-info-text {
  font-size: 12px;
  line-height: 1.45;
  color: var(--input-text, #ddd);
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
  padding: 8px 10px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid var(--border-color, #3a3a3e);
  box-sizing: border-box;
}

.szpc-civitai-desc-more {
  align-self: flex-start;
  height: 24px;
  margin-top: 2px;
  padding: 0 8px;
  border: 1px dashed var(--border-color, #555);
  border-radius: 6px;
  background: transparent;
  color: var(--descrip-text, #aaa);
  font-family: inherit;
  font-size: 11px;
  cursor: pointer;
}

.szpc-civitai-desc-more:hover {
  color: var(--input-text, #ddd);
  border-color: #6d5aa8;
  background: rgba(109, 90, 168, 0.12);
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
    return openDialog({ module: "Prompts", ...opts });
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
