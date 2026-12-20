import { CHEVRON_ICON_SVG } from "./icons.js";
import { formatSize, listSizePresets } from "./api.js";
import { makeAspectPreview } from "./styles.js";
import { openPopup } from "./popup.js";
import { matchesSizePreset, parseSearchQuery } from "./search.js";

const UNCATEGORISED = "Uncategorised";

function makePresetCard(preset, { onLoad }) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "szsp-preset-item";
  card.title = `Load ${formatSize(preset.width, preset.height)}`;

  const head = document.createElement("div");
  head.className = "szsp-preset-head";

  head.appendChild(makeAspectPreview(preset.width, preset.height));

  const name = document.createElement("div");
  name.className = "szsp-preset-name";
  name.textContent = formatSize(preset.width, preset.height);

  head.appendChild(name);
  const info=document.createElement("small");
  const {width:w,height:h}=preset;
  let a=w,b=h;
  while(b)[a,b]=[b,a%b];
  info.textContent=(w/a)+":"+(h/a)+" · "+(w*h/1e6).toFixed(2)+" MP";
  name.appendChild(info);
  if(preset.current)card.classList.add("current-size");
  if(preset.disabled){card.disabled=true;card.title="Outside the connected parameter range";}
  card.appendChild(head);

  card.addEventListener("click", (e) => {
    e.stopPropagation();
    onLoad?.(preset);
  });

  return card;
}

function groupPresets(presets) {
  const folders = new Map();
  const uncategorised = [];
  for (const preset of presets) {
    const folder = String(preset.category || "").trim();
    if (!folder) {
      uncategorised.push(preset);
      continue;
    }
    const list = folders.get(folder) || [];
    list.push(preset);
    folders.set(folder, list);
  }
  const named = [...folders.keys()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  return { uncategorised, named, folders };
}

function makeFolder({ title, presets, expanded, onLoad }) {
  const folder = document.createElement("div");
  folder.className = "szsp-preset-folder";
  if (!expanded) folder.classList.add("collapsed");

  const head = document.createElement("button");
  head.type = "button";
  head.className = "szsp-preset-folder-head";

  const chevron = document.createElement("span");
  chevron.className = "szsp-preset-folder-chevron";
  chevron.innerHTML = CHEVRON_ICON_SVG;

  const label = document.createElement("span");
  label.className = "szsp-preset-folder-name";
  label.textContent = title;

  const count = document.createElement("span");
  count.className = "szsp-preset-folder-count";
  count.textContent = String(presets.length);

  head.append(chevron, label, count);
  head.title = expanded ? "Collapse folder" : "Expand folder";
  head.setAttribute("aria-expanded", expanded ? "true" : "false");

  const body = document.createElement("div");
  body.className = "szsp-preset-folder-body";
  for (const preset of presets) {
    body.appendChild(makePresetCard(preset, { onLoad }));
  }

  head.addEventListener("click", (e) => {
    e.stopPropagation();
    const collapsed = folder.classList.toggle("collapsed");
    head.title = collapsed ? "Expand folder" : "Collapse folder";
    head.setAttribute("aria-expanded", collapsed ? "false" : "true");
  });

  folder.append(head, body);
  return folder;
}

function matchesPreset(preset, query) {
  return matchesSizePreset(preset, query, { emptyFolder: UNCATEGORISED });
}

function paintPresetList(list, presets, query, onLoad) {
  const raw = query || "";
  const { shelf, tokens, hasShelfFilter } = parseSearchQuery(raw);
  const searching = hasShelfFilter || tokens.length > 0;
  const ratio=raw.trim().match(/^(\d+)\s*:\s*(\d+)$/);
  const matched=presets.filter(p=>ratio
    ?Math.abs((p.width/p.height)/(Number(ratio[1])/Number(ratio[2]))-1)<0.02
    :matchesPreset(p,raw.replace(/(\d)\s*[x×]\s*(\d)/i,"$1 $2")));
  list.replaceChildren();
  if (!matched.length) {
    const empty = document.createElement("div");
    empty.className = "szsp-popup-message";
    empty.textContent = searching ? "No presets" : "No saved presets yet.";
    list.appendChild(empty);
    return;
  }

  const grouped = groupPresets(matched);

  if (grouped.uncategorised.length) {
    list.appendChild(
      makeFolder({
        title: UNCATEGORISED,
        presets: grouped.uncategorised,
        expanded: true,
        onLoad,
      }),
    );
  }
  for (const name of grouped.named) {
    list.appendChild(
      makeFolder({
        title: name,
        presets: grouped.folders.get(name) || [],
        expanded: searching || name==="Quick sizes · 1 MP" || grouped.folders.get(name).some(p=>p.current),
        onLoad,
      }),
    );
  }
}

export function openLoadPresetPopup({ anchor, onPick, width, height, allowed=()=>true }) {
  return openPopup({
    anchor,
    title: "Load preset",
    width: 520,
    render(body, { close, reposition }) {
      const status = document.createElement("div");
      status.className = "szsp-popup-message";
      status.textContent = "Loading…";
      body.appendChild(status);

      listSizePresets()
        .then((result) => {
          const presets = result.presets || [];
          if (!result.ok) {
            status.textContent = result.error || "Failed to load presets";
            reposition?.();
            return;
          }
          const sizes=[...presets];
          for(const [w,h] of [[1024,1024],[832,1216],[768,1344],[896,1152],[1216,832],[1344,768],[1152,896]]){
            if(!sizes.some(p=>p.width===w&&p.height===h))sizes.push({width:w,height:h,category:"Quick sizes · 1 MP"});
          }
          const options=sizes.map(p=>({...p,current:p.width===width&&p.height===height,disabled:!allowed(p)}));
          status.remove();

          const search = document.createElement("input");
          search.className = "szsp-popup-input";
          search.type = "text";
          search.placeholder = "Folder, 1024×1024 or ratio like 9:16";

          const list = document.createElement("div");
          list.className = "szsp-preset-list szsp-size-grid";

          const onLoad = (picked) => {
            close();
            onPick?.(picked);
          };

          const filters=document.createElement("div");
          filters.className="szsp-size-filters";
          let orientation="All";
          function paint(){
            const filtered=options.filter(({width:w,height:h})=>orientation==="All"||
              orientation===(w===h?"Square":w>h?"Landscape":"Portrait"));
            paintPresetList(list,filtered,search.value,onLoad);
            for(const btn of filters.children)btn.setAttribute("aria-pressed",String(btn.textContent===orientation));
            reposition?.();
          }
          for(const mode of ["All","Portrait","Square","Landscape"]){
            const btn=document.createElement("button");
            btn.className="szsp-popup-btn";
            btn.type="button";btn.textContent=mode;
            btn.onclick=()=>{orientation=mode;paint();};
            filters.append(btn);
          }
          search.addEventListener("input",paint);
          body.append(search,filters,list);
          paint();
          reposition?.();
          requestAnimationFrame(() => search.focus());
        })
        .catch((err) => {
          status.textContent = err?.message || "Failed to load presets";
          reposition?.();
        });
    },
  });
}
