import {openDialog} from "../dialog.js";
import {bindManagerWheel, el, button, copy, folderButton, request, changed, list, run} from "./library.js";
import {styles} from "./styles.js";

export function showDetails(row) {
  styles();
  openDialog({module:"Models", title:"Model details", width:690, nested:true,
    render(body) {
      body.classList.add("szm-detail");
      bindManagerWheel(body);
      const status = el("div","szm-status","Reading local metadata…");
      body.append(status);
      const kind = row.model_type, sha = row.hash;
      list(kind,sha).then(({models})=>{
        const m = models.find(x=>x.filename===row.filename);
        if (!m) throw Error("File no longer indexed. Scan its folder again.");
        const hero = el("div","szm-hero");
        const img = el("img","szm-thumb");
        img.alt = "No cover";
        if (m.local_cover_path) img.src=m.local_cover_path;
        const meta = el("div","szm-info");
        meta.append(el("strong","",m.civitai_model_name || m.filename.split(/[\\/]/).pop()),
          el("div","szm-muted",m.filename),
          el("div","",[m.version_name,m.base_model,(m.size/1048576).toFixed(1)+" MiB"].filter(Boolean).join(" · ")));
        if (m.model_id) {
          const link = el("a","","Open on Civitai ↗");
          link.href="https://civitai.com/models/"+m.model_id+"?modelVersionId="+m.version_id;
          link.target="_blank";
          link.rel="noopener noreferrer";
          meta.append(link);
        }
        const upload = el("input","");
        upload.type="file";
        upload.accept="image/png,image/jpeg,image/webp";
        upload.hidden=true;
        const change = button("Choose cover",()=>upload.click());
        const paste=button("Paste preview",()=>replaceCover(async()=>{
          const {readClipboardImageBlob}=await import("../prompt/pc/pair_preview.js");
          return readClipboardImageBlob();
        }));
        async function replaceCover(read) {
          if(change.disabled) return;
          change.disabled=paste.disabled=true;
          status.textContent="Reading preview…";
          try {
            const file=await read();
            if (!file) throw Error("No image in clipboard");
            await request("cover/"+sha,file);
            changed();
            img.src=(await list(kind,sha)).models[0].local_cover_path;
            status.textContent="Local cover saved";
          } catch(e) {status.textContent=e.message;}
          finally {change.disabled=paste.disabled=false; upload.value="";}
        }
        upload.onchange=()=>{
          if(upload.files[0]) replaceCover(()=>upload.files[0]);
        };
        body.addEventListener("paste",e=>{
          const file=Array.from(e.clipboardData?.files || []).find(f=>f.type.startsWith("image/"));
          if(!file) return;
          e.preventDefault();
          e.stopPropagation();
          replaceCover(()=>file);
        });
        const sync=button("Refresh info",async()=>{
          sync.disabled=true;
          try {
            const state=await run("refresh",kind,{filename:m.filename});
            if (state) status.textContent=state.error || (state.errors ? "Sync failed" : state.missing ? "No match on Civitai" : "Sync finished. Reopen for updated metadata.");
          } catch (e) {status.textContent=e.message;}
          finally {sync.disabled=false;}
        });
        const tools=el("div","szm-bar");
        tools.append(change,paste,upload,sync,folderButton(()=>({kind,filename:m.filename}),status,"Open containing folder"));
        meta.append(tools);
        hero.append(img,meta);
        const triggers=el("textarea","");
        triggers.rows=3;
        triggers.value=m.trained_words.join("\n");
        triggers.placeholder="One trigger or group per line";
        const notes=el("textarea","");
        notes.rows=3;
        notes.value=m.notes;
        notes.placeholder="Local notes for this file";
        const label=el("div","szm-bar");
        label.append(el("strong","","Trigger words"),copy(()=>triggers.value.split("\n").filter(Boolean).join(", ")));
        const reset=el("input","");
        reset.type="checkbox";
        const inherit=el("label","szm-bar");
        inherit.append(reset,"Use synced triggers");
        reset.checked=!m.custom;
        triggers.oninput=()=>{reset.checked=false;};
        const save=button("Save changes",async()=>{
          save.disabled=true;
          try {
            await request("edit",{sha,notes:notes.value,words:reset.checked?null:triggers.value.split("\n")});
            changed();
            status.textContent="Saved locally";
            if(reset.checked) triggers.value=(await list(kind,sha)).models[0].trained_words.join("\n");
          } catch(e) {status.textContent=e.message;}
          finally {save.disabled=false;}
        },"primary");
        const bar=el("div","szm-bar");
        bar.append(inherit,save);
        const hash=el("div","szm-bar");
        hash.append(el("code","szm-muted",sha),copy(sha));
        body.replaceChildren(hero,status,label,triggers,el("strong","","Notes"),notes,bar);
        status.textContent="";
        if(m.tags.length) body.append(el("div","szm-muted",m.tags.join(" · ")));
        const description=[m.version_description,m.model_description].filter(Boolean).join("\n\n");
        if(description) body.append(el("div","szm-description",description.replace(/<[^>]*>/g," ")));
        body.append(hash);
      }).catch(e=>status.textContent=e.message);
    }
  });
}
