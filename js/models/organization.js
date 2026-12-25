import {openDialog} from "../dialog.js";
import {bindManagerWheel,button,changed,el,events,folderButton,list,modelFrame,request,run} from "./library.js";

const slash=path=>path.replaceAll("\\","/");
const join=(...parts)=>parts.filter(Boolean).join("/");

export function moveButton(model,onMoved,compact=false,canOpen=()=>true) {
  const b=button("",()=>canOpen()&&openDialog({module:"Models",title:"Move model",width:590,nested:true,
    render:(body,dialog)=>movePicker(body,dialog,model,onMoved)
  }),compact?"szm-move-icon":"szm-move");
  b.title="Move model to another folder";
  b.setAttribute("aria-label",b.title);
  const icon=el("span","");
  icon.setAttribute("aria-hidden","true");
  icon.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="display:block"><path d="M20 10V7a1 1 0 0 0-1-1h-8L9 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7M12 16h10m-4-4 4 4-4 4"/></svg>';
  b.append(icon);
  if(!compact)b.append(el("span","","Move"));
  return b;
}

export function movePicker(body,dialog,model,onMoved) {
  body.classList.add("szm-detail","szm-organize");
  const kind=model.model_type,filename=model.filename;
  const target={kind,filename,sha:model.hash};
  const source=slash(filename),basename=source.split("/").pop();
  const root=el("small","szm-muted"),crumbs=el("nav","szm-path");
  const folders=el("div","szm-folders");
  bindManagerWheel(body,folders);
  const destination=el("strong","");
  const status=el("div","szm-status");
  const extra=el("input","");
  extra.placeholder="New subfolder (optional)";
  extra.setAttribute("aria-label",extra.placeholder);
  const actions=el("div","szm-bar");
  const cancel=button("Cancel",()=>dialog.close());
  let folder,loading=false;
  function refresh(){
    const path=join(folder,extra.value.trim(),basename);
    destination.textContent="To  /"+path;
    move.disabled=loading||folder===undefined||source===path;
    extra.disabled=loading||folder===undefined;
  }
  extra.oninput=refresh;
  const move=button("Move here",async()=>{
    if(move.disabled)return;
    loading=cancel.disabled=true;
    folders.inert=crumbs.inert=true;
    refresh();
    status.textContent="Moving…";
    let result;
    try{
      result=await request("move",{...target,folder,new_folder:extra.value.trim()});
    }catch(e){
      status.textContent=e.message;
      loading=cancel.disabled=folders.inert=crumbs.inert=false;
      refresh();
      return;
    }
    dialog.close();
    changed();
    onMoved?.(result.filename);
  },"primary");
  actions.append(cancel,move);
  body.append(el("strong","","From  /"+source),root,crumbs,folders,extra,destination,
    el("small","szm-muted","Only this model file moves. Notes and the catalog preview follow it. Sidecar files stay in place. Reselect the new path in workflows and presets."),
    status,actions);
  async function browse(path){
    if(loading)return;
    loading=true;
    refresh();
    status.textContent=target.sha?"Reading folders…":"Indexing file locally…";
    try{
      if(!target.sha){
        const job=await run("scan",kind,{filename});
        if(job.phase!=="Complete"||job.errors)throw Error(job.error||"Could not index this file.");
        target.sha=(await list(kind)).models.find(m=>m.filename===filename)?.hash;
        if(!target.sha)throw Error("Model no longer available.");
      }
      const data=await request("move_folders",{...target,folder:path});
      root.textContent=data.root;
      folder=data.folder;
      extra.value="";
      crumbs.replaceChildren(button("Root",()=>browse("")));
      const parts=folder?folder.split("/"):[];
      parts.forEach((name,i)=>crumbs.append(el("span","","›"),button(name,()=>browse(parts.slice(0,i+1).join("/")))));
      folders.replaceChildren();
      for(const name of data.folders){
        const dir=button("",()=>browse(join(folder,name)),"szm-dir");
        dir.append(el("i","pi pi-folder"),el("span","",name),el("i","pi pi-angle-right"));
        folders.append(dir);
      }
      if(!data.folders.length)folders.append(el("small","szm-muted","No subfolders"));
      folders.scrollTop=0;
      status.textContent="";
    }catch(e){status.textContent=e.message;}
    finally{loading=false;refresh();}
  }
  browse();
}

function size(n){
  const level=Math.min(4,Math.floor(Math.log(Math.max(1,n))/Math.log(1024)));
  return (n/1024**level).toFixed(level?2:0)+" "+["B","KiB","MiB","GiB","TiB"][level];
}

export function duplicateReport(body,details,errors=0){
  body.classList.add("szm-detail","szm-organize");
  const summary=el("strong",""),status=el("div","szm-status");
  const filter=el("input","");
  filter.placeholder="Filter by model, folder, type or hash…";
  const results=el("div","szm-folders");
  body.append(summary,el("small","szm-muted","All model types · Identical SHA-256 · No automatic deletion. Open a file to review or delete it."),filter,status,results);
  bindManagerWheel(body,results);
  let groups=[],revision=0;
  function paint(){
    const q=filter.value.trim().toLowerCase();
    const matches=groups.filter(g=>[g.title,g.hash,...g.files.flatMap(m=>[m.model_type,slash(m.filename)])]
      .join(" ").toLowerCase().includes(slash(q)));
    const extras=matches.reduce((n,g)=>n+g.files.length-1,0);
    const bytes=matches.reduce((n,g)=>n+g.size*(g.files.length-1),0);
    summary.textContent=matches.length+(matches.length===1?" group":" groups")+" · "+
      extras+(extras===1?" extra copy":" extra copies")+" · "+size(bytes);
    results.replaceChildren();
    if(!matches.length)results.append(el("div","szm-empty",q?"No matching groups.":"No identical copies found."));
    for(const g of matches){
      const section=el("section","szm-dupe");
      const heading=el("div","szm-filepath");
      heading.append(modelFrame(g.cover,""),el("strong","",g.title||slash(g.files[0].filename).split("/").pop()),
        el("span","szm-pill",size(g.size)+" each"));
      section.append(heading,el("code","szm-muted",g.hash));
      for(const m of g.files){
        const row=el("div","szm-filepath");
        const path=button(m.model_type+" / "+slash(m.filename),()=>details(m),"szm-copy-path");
        row.append(path,folderButton(()=>({kind:m.model_type,filename:m.filename}),status),moveButton(m));
        section.append(row);
      }
      results.append(section);
    }
  }
  filter.oninput=()=>{paint();results.scrollTop=0;};
  async function load(){
    const id=++revision;
    status.textContent="Reading catalog…";
    try{
      const data=await request("duplicates");
      if(id!==revision)return;
      groups=data.groups;
      status.textContent=errors?errors+" scan errors. Some files could not be checked.":"";
      const top=results.scrollTop;
      paint();results.scrollTop=top;
    }catch(e){if(id===revision)status.textContent=e.message;}
  }
  events.addEventListener("change",load);
  load();
  return ()=>{revision++;events.removeEventListener("change",load);};
}

export function showDuplicates(details,errors){
  let dispose;
  openDialog({module:"Models",title:"Duplicate files",width:730,nested:true,
    render(body){dispose=duplicateReport(body,details,errors);},onClose(){dispose?.();}});
}
