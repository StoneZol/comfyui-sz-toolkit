import {openDialog} from "../dialog.js";
import {bindManagerWheel, el, button, copy, folderButton, request, changed, list, run} from "./library.js";
import {styles} from "./styles.js";
import {moveButton} from "./organization.js";

// Parse in an inert template. Never insert remote nodes or their attributes into the live DOM.
const allowed=new Set("p br strong em b i u s del hr blockquote pre code ul ol li h1 h2 h3 h4 h5 h6 table thead tbody tr th td a".split(" "));
export function formattedDescription(html) {
  const box=el("div","szm-description");
  const template=document.createElement("template");
  template.innerHTML=html;
  function append(parent,node,depth) {
    if(node.nodeType===3) return parent.append(node.data);
    const tag=node.localName;
    if(!tag || depth>60 || ["script","style","iframe","object","svg","math"].includes(tag)) return;
    let target=parent;
    if(allowed.has(tag)) {
      target=el(tag,"");
      if(tag==="a") {
        const href=node.getAttribute("href") || "";
        if(/^https?:\/\//i.test(href)) {
          target.href=href;
          target.target="_blank";
          target.rel="noopener noreferrer";
        }
      }
      parent.append(target);
    }
    for(const child of node.childNodes) append(target,child,depth+1);
  }
  for(const node of template.content.childNodes) append(box,node,0);
  return box;
}

function descriptions(body,sections) {
  const entries=Object.entries(sections || {}).filter(([,html])=>html);
  if(!entries.length) return;
  const tabs=el("div","szm-tools");
  const pane=el("div","");
  function select(index) {
    entries.forEach((_,i)=>tabs.children[i].setAttribute("aria-pressed",String(index===i)));
    pane.replaceChildren(formattedDescription(entries[index][1]));
  }
  entries.forEach(([key],i)=>tabs.append(button(key==="model"?"Model description":"Version notes",()=>select(i))));
  body.append(tabs,pane);
  select(0);
}

export function tagPicker(body,tags,createTrigger) {
  if(!tags.length) {
    body.append(el("div","szm-muted","No training tag frequencies in this file."));
    return;
  }
  const picked=new Set();
  const search=el("input","");
  search.type="search";
  search.placeholder="Filter training tags…";
  const cloud=el("div","szm-tags");
  const actions=el("div","szm-tools");
  const count=el("span","szm-pill");
  const selected=copy(()=>[...picked].join(", "),"Copy selected");
  const clear=button("Clear",()=>{picked.clear(); paint();});
  actions.append(count,selected,copy(()=>tags.map(([word])=>word).join(", "),"Copy all"),clear);
  const create=createTrigger && button("+ My trigger",()=>createTrigger([...picked].join(", ")));
  if(create) actions.append(create);
  function update() {
    if(create) create.disabled=!picked.size;
    count.textContent=picked.size+" / "+tags.length;
    clear.disabled=selected.disabled=!picked.size;
  }
  function paint() {
    cloud.replaceChildren();
    cloud.scrollTop=0;
    const q=search.value.trim().toLowerCase();
    const matches=tags.filter(([word])=>word.toLowerCase().includes(q));
    if(!matches.length) cloud.append(el("span","szm-muted","No matches"));
    function page(offset) {
      for(const [word,n] of matches.slice(offset,offset+200)) {
        const chip=button(word,()=>{
          if(picked.has(word)) picked.delete(word);
          else picked.add(word);
          chip.setAttribute("aria-pressed",String(picked.has(word)));
          update();
        },"szm-tag");
        chip.append(el("span","",String(n)));
        chip.setAttribute("aria-pressed",String(picked.has(word)));
        cloud.append(chip);
      }
      if(matches.length>offset+200) {
        const more=button("Show more",()=>{more.remove();page(offset+200);});
        cloud.append(more);
      }
    }
    page(0);
    update();
  }
  search.oninput=paint;
  body.classList.add("szm-training");
  body.append(search,actions,cloud);
  bindManagerWheel(body,cloud);
  paint();
}

export async function rescanFile(kind,filename) {
  if(!filename)throw Error("Missing file name.");
  const state=await run("verify",kind,{filename});
  if(state.error||state.errors||state.phase!=="Complete"||state.hashed!==1)
    throw Error(state.error||"Could not verify this file. Check that it exists and training has finished.");
  const fresh=(await list(kind)).models.find(m=>m.filename===filename);
  if(!fresh?.hash)throw Error("File not found after local rescan.");
  return fresh;
}

export async function readTrainingTags(kind,sha,filename,rescan) {
  const read=hash=>request("training_tags?"+new URLSearchParams({kind,sha:hash,filename}));
  try{return await read(sha);}
  catch(e){
    if(!/^File (changed|not indexed)\./.test(e.message))throw e;
    const fresh=await rescan();
    return read(fresh.hash);
  }
}

export function showTriggerTags(model) {
  styles();
  const rescan = async () => {
    Object.assign(model, await rescanFile("loras",model.filename));
    changed();
    return model;
  };
  showTags("loras",model.hash,model.filename,rescan,
    text => editUserGroups(model, undefined, text));
}

function showTags(kind,sha,filename,rescan,createTrigger) {
  openDialog({module:"Models",title:"Training tags",width:720,nested:true,
    render(body,dialog) {
      body.classList.add("szm-detail");
      const status=el("div","szm-muted","Reading training metadata…");
      body.append(status);
      const load = async () => readTrainingTags(kind,sha || (await rescan()).hash,filename,()=>{
        status.textContent="File changed. Rescanning locally…";
        return rescan();
      });
      load().then(({tags})=>{
        body.replaceChildren();
        tagPicker(body,tags,createTrigger && (text=>{
          dialog.close();
          createTrigger(text);
        }));
      }).catch(e=>{status.textContent=e.message;});
    }
  });
}

export function editUserGroups(model, onSaved, initial = "") {
  styles();
  const previous = model.user_groups || [];
  openDialog({module:"Models", title:"My triggers", width:510, nested:true,
    render(body, dialog) {
      body.classList.add("szm-detail");
      bindManagerWheel(body);
      const input = el("textarea","");
      input.rows = Math.min(12, Math.max(5, previous.length + 2));
      input.value = previous.join("\n") + (previous.length ? "\n" : "") + initial;
      input.placeholder = "green hair, golden eyes\nmaid dress, white apron";
      input.setAttribute("aria-label","My trigger groups");
      import("../prompt/pc/autocomplete.js").then(({bindPromptAutocomplete}) => {
        if (input.isConnected) bindPromptAutocomplete(input,"positive");
      });
      const status = el("div","szm-status");
      const bar = el("div","szm-bar");
      const save = button("Save triggers",async()=>{
        const groups = input.value.split("\n").map(line=>line.trim()).filter(Boolean);
        if (groups.length>256 || groups.some(s=>Array.from(s).length>1200)) {
          status.textContent="Use up to 256 groups of 1200 characters each.";
          return;
        }
        save.disabled = input.readOnly = true;
        try {
          const result = await request("user_groups",{sha:model.hash, previous, groups});
          model.user_groups = result.groups;
          dialog.close();
          onSaved?.();
          changed();
        } catch (error) {
          status.textContent = error.message;
          save.disabled = input.readOnly = false;
        }
      },"primary");
      bar.append(save,button("Cancel",()=>dialog.close()));
      body.append(el("strong","",model.civitai_model_name || model.filename),
        el("div","szm-muted","One group per line. Commas stay together. Delete a line to remove a group."),
        input,status,bar);
      requestAnimationFrame(()=>{
        if (!input.isConnected) return;
        input.focus();
        input.setSelectionRange(input.value.length,input.value.length);
      });
    }
  });
}

export function triggerGroups(phrases,title="Author triggers") {
  const box=el("div","szm-groups");
  if(!phrases?.length) return box;
  const chosen=new Set();
  const header=el("div","szm-tools");
  const selected=copy(()=>[...chosen].map(i=>phrases[i]).join(", "),"Copy selected");
  selected.disabled=true;
  const count=el("span","szm-pill","0 / "+phrases.length);
  header.append(el("strong","",title),count,copy(()=>phrases.join(", "),"Copy all"),selected);
  box.append(header);
  phrases.forEach((phrase,i)=>{
    const line=el("div","szm-group");
    const toggle=button(phrase,()=>{
      if(chosen.has(i)) chosen.delete(i);
      else chosen.add(i);
      toggle.setAttribute("aria-pressed",String(chosen.has(i)));
      selected.disabled=!chosen.size;
      count.textContent=chosen.size+" / "+phrases.length;
    },"szm-phrase");
    toggle.setAttribute("aria-pressed","false");
    line.append(toggle,copy(phrase));
    box.append(line);
  });
  return box;
}

function confirmRemoval(model,card) {
  openDialog({module:"Models",title:"Delete model file?",width:490,nested:true,
    render(body,dialog) {
      body.classList.add("szm-detail");
      bindManagerWheel(body);
      const status=el("div","szm-muted","Checking indexed file…");
      const path=el("code","");
      const actions=el("div","szm-bar");
      const cancel=button("Cancel",()=>dialog.close());
      const target={kind:model.model_type,filename:model.filename,sha:model.hash};
      let ticket;
      const remove=button("Delete permanently",async()=>{
        if(!ticket || remove.disabled) return;
        remove.disabled=cancel.disabled=true;
        status.textContent="Verifying file and deleting…";
        try {
          await request("delete",{...target,ticket});
          card.close();
          changed();
        } catch(e) {
          status.textContent=e.message;
          cancel.disabled=false;
        }
      },"szm-danger");
      remove.disabled=true;
      actions.append(cancel,remove);
      body.append(path,el("strong","","This permanently deletes the file without using the Recycle Bin."),
        el("div","","The catalog entry, notes and preview are removed unless shared with another indexed copy. Other files in the folder stay on disk."),
        status,actions);
      request("delete_preview",target).then(data=>{
        path.textContent=data.path;
        status.textContent=(data.size/1048576).toFixed(1)+" MiB · "+model.hash;
        ticket=data.ticket;
        remove.disabled=false;
      }).catch(e=>status.textContent=e.message);
    }
  });
}

export function compatibilityBlock(model) {
  const info=model.compatibility;
  if(info?.architecture!=="Anima") return null;
  const isLora=model.model_type==="loras";
  const box=el("section","szm-compat");
  box.append(el("strong","","Anima Adapter"));
  const grid=el("dl","");
  function add(label,value) {
    const cell=el("div","");
    cell.append(el("dt","",label),el("dd","",String(value)));
    grid.append(cell);
  }
  add("Native blocks",info.blocks??"Unknown");
  const routes=isLora?info.targets:info.sources;
  add(isLora?"Remap to":"LoRA input blocks",info.native ? (routes.length?routes.join(", "):"—") : "Unavailable");
  box.append(grid);
  return box;
}

export async function openFileDetails(row) {
  if(row.hash) return showDetails(row);
  const {model_type:kind,filename}=row;
  const result=await run("scan",kind,{filename});
  if(result?.error) throw Error(result.error);
  const indexed=(await list(kind,null,true)).models.find(m=>m.filename===filename);
  if(!indexed?.hash) throw Error("File not indexed. Run Smart Sync in SZ Models.");
  return showDetails(indexed);
}

export function showDetails(row) {
  styles();
  openDialog({module:"Models", title:"Model details", width:690, nested:true,
    render(body,card) {
      body.classList.add("szm-detail");
      bindManagerWheel(body);
      const kind=row.model_type, filename=row.filename;
      async function load(sha,allowScan=true,message="") {
        const status = el("div","szm-status","Reading local metadata…");
        body.onpaste=null;
        body.replaceChildren(status);
        try {
          const {models}=await list(kind,sha);
          if(!status.isConnected)return;
          const m=models.find(x=>x.filename===filename);
          if(!m||m.file_changed){
            if(!allowScan)throw Error("File changed during scan. Wait for training to finish and reopen details.");
            status.textContent="File changed. Rescanning locally…";
            const fresh=await rescanFile(kind,filename);
            if(status.isConnected)return load(fresh.hash,false);
            return;
          }
          renderModel(m,sha,status);
          status.textContent=message;
        }catch(e){status.textContent=e.message;}
      }
      load(row.hash);
      function renderModel(m,sha,status){
        const hero = el("div","szm-hero");
        const img = el("img","szm-thumb");
        img.alt = "No cover";
        if (m.local_cover_path) img.src=m.local_cover_path;
        const meta = el("div","szm-info");
        const path=el("div","szm-filepath");
        path.append(el("span","szm-muted",m.filename),
          folderButton(()=>({kind,filename:m.filename}),status,"Open containing folder"),moveButton(m,()=>card.close(),false,()=>{
            if(notes.value===(m.notes??"")&&!reset.checked&&!save.disabled)return true;
            status.textContent="Save your changes before moving this file.";
            return false;
          }));
        const heading=el("div","szm-tools");
        heading.append(el("strong","",m.civitai_model_name || m.filename.split(/[\\/]/).pop()),
          el("span","szm-pill szm-model-base",m.base_model || "Unknown base"));
        meta.append(heading,path,
          el("div","",[m.version_name,(m.size/1048576).toFixed(1)+" MiB"].filter(Boolean).join(" · ")));
        const hash=el("div","szm-hash");
        const digest=el("code","szm-muted",sha);
        digest.title=sha;
        hash.append(el("span","szm-muted","SHA-256"),digest,copy(sha));
        meta.append(hash);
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
        body.onpaste=e=>{
          const file=Array.from(e.clipboardData?.files || []).find(f=>f.type.startsWith("image/"));
          if(!file) return;
          e.preventDefault();
          e.stopPropagation();
          replaceCover(()=>file);
        };
        async function rescan(online=false){
          if(!status.isConnected)throw Error("Model details closed.");
          if((notes.value!==(m.notes??"")||reset.checked)&&!confirm("Discard unsaved edits and reload this file?"))
            throw Error("Rescan cancelled. Save your changes before retrying.");
          status.textContent="Checking file locally…";
          body.inert=true;
          try{
            const fresh=await rescanFile(kind,filename);
            let message="Local metadata refreshed.";
            if(online&&status.isConnected){
              status.textContent=message+" Checking Civitai…";
              try{
                const state=await run("refresh",kind,{filename});
                if(state){
                  message+=" "+(state.error||(state.missing?"No match on Civitai.":
                    state.errors||!state.matched?"Civitai refresh incomplete.":"Civitai metadata refreshed."));
                }
              }catch(e){message+=" "+e.message;}
            }
            if(status.isConnected)await load(fresh.hash,false,message);
            return fresh;
          }catch(e){status.textContent=e.message;throw e;}
          finally{body.inert=false;}
        }
        const descriptionArea=el("div","");
        const sync=button("Refresh info",()=>rescan(true).catch(e=>{status.textContent=e.message;}));
        sync.title="Rescan this file locally, then optionally refresh metadata from Civitai.";
        const tools=el("div","szm-bar");
        tools.append(change,paste,upload,sync);
        meta.append(tools);
        hero.append(img,meta);
        if(/\.safetensors$/i.test(m.filename))
          tools.append(button("Training tags",()=>showTags(kind,sha,m.filename,rescan)));
        const groups=triggerGroups(m.author_groups);
        const local=el("div","szm-groups");
        const reset=el("input","");
        reset.type="checkbox";
        if(m.custom) {
          const inherit=el("label","szm-tools");
          inherit.append(reset,"Use synced triggers on save");
          local.append(m.trained_words.length ? triggerGroups(m.trained_words,"Local override") :
            el("div","szm-muted","Local override disables triggers."),inherit);
        } else if(!m.author_groups?.length && m.trained_words.length) {
          local.append(triggerGroups(m.trained_words,"File triggers"));
        }
        const mine=el("div","szm-groups");
        function renderMine() {
          const edit=button(m.user_groups?.length ? "Edit" : "+ My triggers",()=>editUserGroups(m,renderMine));
          if (!m.user_groups?.length) {
            mine.replaceChildren(edit);
            return;
          }
          const section=triggerGroups(m.user_groups,"My triggers");
          section.firstElementChild.append(edit);
          mine.replaceChildren(section);
        }
        if(kind==="loras") renderMine();
        const notes=el("textarea","");
        notes.rows=3;
        notes.value=m.notes;
        notes.placeholder="Local notes for this file";
        const save=button("Save changes",async()=>{
          save.disabled=true;
          try {
            const payload={sha,notes:notes.value};
            if(reset.checked) payload.words=null;
            await request("edit",payload);
            changed();
            m.notes=payload.notes;
            status.textContent="Saved locally";
            if(payload.words===null) {
              reset.checked=false;
              local.replaceChildren();
              if(!m.author_groups?.length) {
                const restored=(await list(kind,sha)).models[0];
                if(restored?.trained_words.length) local.append(triggerGroups(restored.trained_words,"File triggers"));
              }
            }
          } catch(e) {status.textContent=e.message;}
          finally {save.disabled=false;}
        },"primary");
        const bar=el("div","szm-bar");
        bar.append(save,button("Delete file…",()=>confirmRemoval(m,card),"szm-danger"));
        const compatibility=compatibilityBlock(m);
        body.replaceChildren(hero,status,...(compatibility?[compatibility]:[]),groups,local,...(kind==="loras"?[mine]:[]),el("strong","","Notes"),notes,bar);
        status.textContent="";
        if(m.tags.length) body.append(el("div","szm-muted",m.tags.join(" · ")));
        descriptions(descriptionArea,m.descriptions);
        body.append(descriptionArea);
      }
    }
  });
}
