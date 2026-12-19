import { connectedStacks, targetLoader } from "../../core/connections.js";
import { indexModels, pathKey, resolveLink } from "../../core/lora_links.js";
import { activeMetadata, openActiveLoras, openLoraBrowser, modelIdentity } from "../../lora/ullc/lora_browser.js";
import { hidePreviewTip } from "../../lora/ullc/preview_tip.js";
import { getCachedCivitaiModels, prefetchCivitaiMeta } from "../../lora/ullc/civitai_toolkit_info.js";
import { button, el } from "../../models/library.js";

export function linkEditor(node, initial = []) {
  const root = el("section", "szpc-links");
  const bar = el("div", "szpc-links-bar");
  const rows = el("div", "szpc-links-rows");
  const title = el("strong", "", "Linked LoRAs");
  let links = initial.map(link => ({...link}));
  let edited = false;
  const ready = prefetchCivitaiMeta();

  function snapshot() {
    const models = getCachedCivitaiModels();
    const index = models && indexModels(models);
    return links.map(link => {
      const match = index && resolveLink(link, index);
      return {...link, hash:link.hash || match?.hash || "", lora:match?.filename || link.lora};
    });
  }
  rows.addEventListener("scroll", hidePreviewTip, {passive:true});
  function lookup(entry) {
    const models = getCachedCivitaiModels();
    return models && resolveLink(entry, indexModels(models));
  }
  function same(a, b) {
    return pathKey(a.lora) === pathKey(b.lora) || !!(a.hash && a.hash === b.hash);
  }
  function add(entry) {
    const next = {lora:entry.lora, strengthModel:entry.strengthModel ?? entry.strength ?? 1,
      strengthClip:entry.strengthClip ?? entry.strength ?? 1};
    next.hash = lookup(next)?.hash || "";
    const i = snapshot().findIndex(l => same(l, next));
    if (i < 0) links.push(next);
    else links[i] = {...next, hash:next.hash || links[i].hash};
    edited = true;
    paint();
    rows.children[i < 0 ? links.length : i+1]?.scrollIntoView({block:"nearest"});

  }
  function weight(link,key,label) {
    const input = el("input", "szpc-popup-input");
    input.type = "number";
    input.step = "0.05";
    input.title = label;
    input.setAttribute("aria-label", label);
    input.value = link[key] ?? 1;
    input.oninput = () => {
      if (!Number.isFinite(input.valueAsNumber)) return;
      edited = true;
      link[key] = input.valueAsNumber;
    };
    input.onblur = () => { input.value = link[key]; };
    return input;
  }
  function identity(link, active) {
    const model = lookup(link);
    const file = model?.filename || link.lora;
    const entry = active.find(item => pathKey(item.lora) === pathKey(file));
    return {file, meta:activeMetadata(model, entry)};
  }
  async function covers() {
    await ready;
    const active = connectedStacks(node).flatMap(stack => stack.entries);
    return links.map(link => identity(link, active))
      .filter(({meta}) => meta?.local_cover_path)
      .map(({file, meta}) => ({
        file, name:meta.civitai_model_name || file.split(/[\\/]/).pop(), url:meta.local_cover_path,
      }));
  }
  function paint() {
    hidePreviewTip();
    rows.replaceChildren();
    if (!links.length) return;
    const head = el("div","szpc-link-row szpc-link-head");
    for (const text of ["LoRA", "MODEL", "CLIP", ""]) head.append(el("small","",text));
    rows.append(head);
    const active = connectedStacks(node).flatMap(stack => stack.entries);
    links.forEach((link,i) => {
      const row = el("div","szpc-link-row szpc-link-file");
      const name = el("div","szpc-link-identity");
      function updateIdentity() {
        const {file, meta} = identity(link, active);
        name.replaceChildren(...modelIdentity(file, meta));
      }
      updateIdentity();
      // A cold catalog can resolve after the saved links are already editable.
      if (!getCachedCivitaiModels()) ready.then(() => {
        if (row.isConnected) updateIdentity();
      });
      const remove = button("×", () => { edited = true; links.splice(i,1); paint(); }, "szpc-popup-btn");
      remove.title = "Unlink LoRA";
      row.append(name, weight(link,"strengthModel","MODEL"), weight(link,"strengthClip","CLIP"), remove);
      rows.append(row);
    });
  }
  const browse = button("+ Add", () => {
    const rect = browse.getBoundingClientRect();
    openLoraBrowser(rect.left, rect.bottom, lora => {
      const file = {lora, hash:lookup({lora})?.hash};
      const target = targetLoader(node);
      const stacks = connectedStacks(node);
      const ordered = [...stacks.filter(s => s.id === target?.id), ...stacks.filter(s => s.id !== target?.id)];
      const current = ordered.flatMap(s => s.entries).find(e => same(file, {...e,hash:lookup(e)?.hash}));
      if (current) add({...current,lora});
      else if (!snapshot().some(link => same(file,link))) add(file);
    });
  }, "szpc-popup-btn");

  const fromActive = button("Active LoRAs", () => {
    const rect = fromActive.getBoundingClientRect();
    openActiveLoras(rect.left, rect.bottom, connectedStacks(node), add);
  }, "szpc-popup-btn");
  if (connectedStacks(node).length) bar.append(fromActive);
  bar.append(browse);
  root.append(bar,rows);
  paint();
  return {root, snapshot, ready, covers, existing(items) {
    if (!edited && !initial.length) {
      links = (items || []).map(link => ({...link}));
      paint();
    }
  }};
}
