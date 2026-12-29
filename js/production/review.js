import {browseOutput} from "./folders.js";
import {executions} from "./stages.js";
import {openNamingManager} from "../saver/naming.js";
import {revealOutput} from "../saver/output.js";
import {api} from "../../../scripts/api.js";
import {openDialog} from "../dialog.js";
import {el,button} from "./ui.js";
import {row,text,label,note,input,check,select} from "./editor.js";
import {frameCount,plannedSlots,assignCover,images,flag,markScene,storyboard,moveShot,resetStory,productionFolder} from "./project.js";
import {defaults,operation,discard,exportFiles,clearSession,blocked} from "./files.js";

const stageTitle=f=>(f.stage?.name??"Image")+(f.batchSize>1?" · "+(f.batchIndex+1)+"/"+f.batchSize:"");

export function imageURL(f,small=false){
  if(f.type==="sz-cover"||f.subfolder===".sz-production-covers")
    return api.apiURL("/sz_toolkit/production/cover/"+encodeURIComponent(f.filename.replace(/\.png$/, ".webp")));
  return api.apiURL("/view?"+new URLSearchParams({
  filename:f.filename,subfolder:f.subfolder,type:"output",...(small?{preview:"webp;80"}:{})
}));
}
function thumb(item,p) {
  const {file}=item;
  const img=el("img","szp-art");
  img.alt=file.filename;
  img.loading="lazy";
  img.onerror=()=>{img.onerror=null;img.src=imageURL(file,true);};
  img.src=api.apiURL("/sz_toolkit/production/thumb?"+new URLSearchParams({
    session:p.id,scene:item.scene.id,slot:item.slot.id,filename:file.filename
  }));
  return img;
}
function actions(item,update) {
  const line=row();
  const b=button(item.approved?"✓ Approved":"Approve",()=>{flag(item,"approve");update();},"grow approve");
  b.title=item.approved?"Undo approval":"Keep this image";
  b.setAttribute("aria-pressed",String(!!item.approved));
  line.append(b);
  return line;
}

export function previewCovers(scenes,start=0){
  const items=scenes.filter(s=>s.cover).map(scene=>{
    const original=(scene.slots??[]).flatMap(slot=>slot.takes??[]).find(f=>f.filename===scene.coverSource);
    return {scene,file:original??scene.cover};
  });
  if(items.length)gallery(items,start);
}

function gallery(items,index,update,dirty,story=false) {
  const covers=!update;
  const abort=new AbortController();
  openDialog({module:"Production",nested:true,title:"Gallery",onClose(){abort.abort();update?.();},render(body,dialog){
    dialog.root.classList.add("szp-window");
    body.classList.add("szp","szm-detail");
    const viewport=el("div","viewer"),img=el("img","");
    const bar=el("div","row bar");
    viewport.append(img);body.append(viewport,bar);
    let scale=0;
    function zoom(value){
      scale=Math.max(0,Math.min(5,value));
      img.style.width=scale?Math.round(img.naturalWidth*scale)+"px":"";
      img.classList.toggle("zoomed",!!scale);
    }
    function step(delta){
      index=(index+delta+items.length)%items.length;
      const item=items[index];
      img.onerror=()=>{
        img.onerror=null;
        if(covers&&item.file!==item.scene.cover)img.src=imageURL(item.scene.cover);
      };
      img.src=imageURL(item.file);img.alt=item.scene.name||item.file.filename;zoom(0);
      dialog.setTitle(covers?item.scene.name:item.scene.name+" · Pass "+item.pass+" · Frame "+(item.frame+1)+" · "+stageTitle(item.file));
      paint();
    }
    function toggle(){
      flag(items[index],"approve");
      dirty();
      if(story){
        items.splice(index,1);
        if(items.length)step(0);else dialog.close();
      }else paint();
    }
    function paint(){
      bar.replaceChildren(button("‹",()=>step(-1)),note((index+1)+" / "+items.length),button("›",()=>step(1)),
        button("−",()=>zoom((scale||1)-.25)),button("Fit",()=>zoom(0)),button("+",()=>zoom(scale?scale+.25:1)),
        ...(covers?[]:[text(""),note("A · Toggle approval"),story?button("Unapprove",toggle):actions(items[index],()=>{dirty();paint();})]));
    }
    viewport.title="Close preview";viewport.onclick=()=>dialog.close();
    document.addEventListener("keydown",event=>{
      if(event.altKey||event.metaKey||event.ctrlKey||event.isComposing)return;
      if(!covers&&event.code==="KeyA"){
        event.preventDefault();event.stopPropagation();
        if(!event.repeat)toggle();
        return;
      }
      if(!["ArrowLeft","ArrowRight"].includes(event.key))return;
      event.stopPropagation();event.preventDefault();step(event.key==="ArrowLeft"?-1:1);
    },{signal:abort.signal,capture:true});
    step(0);
  }});
}

export async function begin(q,failedOnly,redraw) {
  if(q.filesBusy||q.active)return;
  q.start(failedOnly);
}

function showStory({p,main,view,groups,approved,act,pick,edit,redraw,dirty,resize}){
  const reader=view.reader;
  // Reader uses full-resolution originals. Drop off-screen sources, keeping
  // their measured ratios so the scroll position survives unloading.
  if(reader&&typeof IntersectionObserver!=="undefined"){
    view.readerObserver=new IntersectionObserver(entries=>{
      for(const {target:img,isIntersecting} of entries){
        if(!img.isConnected)continue;
        if(isIntersecting)img.src=img.dataset.original;
        else img.removeAttribute("src");
      }
    },{root:main,rootMargin:"650px 0px"});
  }
  const open=i=>gallery(approved.slice(),i,redraw,dirty,true);
  const empty=[...groups.values()].filter(group=>!group.length).length;
  const galleryButton=button("Gallery",()=>open(0));
  galleryButton.disabled=!approved.length;
  const nav=row(label("Storyboard"),text(approved.length+" approved · "+empty+" empty scenes"),
    pick("Grid",()=>view.reader=false,!reader),pick("Reader",()=>view.reader=true,!!reader),
    ...(!reader?[act("−",()=>resize(-40),"",view.zoom===minSize),act("+",()=>resize(40),"",view.zoom===maxSize)]:[]),
    galleryButton,act("Reset order",()=>{
      if(confirm("Restore scene and frame order for the whole storyboard?"))resetStory(p);
    }));
  nav.classList.add("story-nav");
  main.append(nav);
  if(!reader)main.append(note("Drag to reorder or drop on a scene heading to append. Source opens the original scene. Save approved follows this order."));
  let dragging=null,number=0,highlight;
  function clear(){
    if(highlight)delete highlight.dataset.drop;
    highlight=null;
  }
  function dropZone(node,scene,item){
    const edge=e=>!item?"end":e.clientX<node.getBoundingClientRect().left+node.offsetWidth/2?"before":"after";
    node.ondragover=e=>{
      if(!dragging)return;
      e.preventDefault();e.stopPropagation();
      clear();highlight=node;
      node.dataset.drop=edge(e);
      e.dataTransfer.dropEffect="move";
    };
    node.ondragleave=e=>{if(highlight===node&&!node.contains(e.relatedTarget))clear();};
    node.ondrop=e=>{
      if(!dragging)return;
      e.preventDefault();e.stopPropagation();
      clear();
      const list=groups.get(scene.id);
      const before=item&&edge(e)==="after"?list[list.indexOf(item)+1]:item;
      if(dragging!==item)moveShot(p,dragging,scene.id,before?.file);
      dragging=null;
      redraw();
    };
  }
  for(const [i,scene] of p.scenes.entries()){
    const list=groups.get(scene.id);
    const section=el("div","story-group"+(list.length?"":" empty"));
    const heading=row(label(String(i+1).padStart(2,"0")),el("strong","grow",scene.name),
      note(list.length?list.length+" shots":"No shots"),act("Edit scene →",()=>edit(scene)));
    heading.classList.add("story-heading");
    section.append(heading);
    if(!reader)dropZone(section,scene);
    const grid=el("div",reader?"story-reader":"grid");
    grid.style.setProperty("--thumb",view.zoom+"px");
    section.append(grid);
    main.append(section);
    for(const item of list){
      const index=number++;
      const card=el("div","review-card story-card");
      const preview=button("",()=>open(index),"open-image");
      const img=reader?el("img","szp-art"):thumb(item,p);
      if(reader){
        img.alt=item.scene.name;
        img.decoding="async";
        img.style.aspectRatio="auto 1 / 1";
        img.onload=()=>{if(img.naturalHeight)img.style.aspectRatio=img.naturalWidth+" / "+img.naturalHeight;};
        img.dataset.original=imageURL(item.file);
        if(view.readerObserver)view.readerObserver.observe(img);
        else{img.loading="lazy";img.src=img.dataset.original;}
      }
      img.draggable=false;
      preview.append(img);
      preview.title="Open gallery";
      const source=act("Source",()=>edit(item.scene));
      source.title=item.scene.name+" · Frame "+(item.frame+1)+" · Pass "+item.pass;
      card.append(preview,row(el("span","story-number",String(index+1).padStart(3,"0")),
        text("Frame "+(item.frame+1)+(item.file.stage?" · "+stageTitle(item.file):"")),source,act("Unapprove",()=>flag(item,"approve"))));
      if(!reader){
        card.draggable=true;
        card.ondragstart=e=>{
          dragging=item;
          e.dataTransfer.effectAllowed="move";
          e.dataTransfer.setData("text/plain",item.file.filename);
        };
        card.ondragend=()=>{dragging=null;clear();};
        dropZone(card,scene,item);
      }
      grid.append(card);
    }
  }
}

const thumbKey="SZToolkit.BatchSaver.thumbnailSize";
const minSize=135,maxSize=440;
export function repeatControl(q,s,redraw){
  const next=check("Generate another batch",!!s.nextBatch,()=>{markScene(s);redraw();});
  next.classList.add("next-batch");
  next.querySelector("input").disabled=!!blocked(q)||!canRepeat(s);
  return next;
}

function canRepeat(s){
  return s.enabled!==false&&!plannedSlots(s).some(v=>["Pending","Failed"].includes(v.status)||v.request||v.remaining);
}

export function batchActions({q,bar,redraw,dirty},all){
  const p=q.p;
  async function prune(items,scope){
    if(blocked(q))return;
    const drop=items.filter(i=>!i.approved);
    if(!drop.length)return;
    const keep=items.length-drop.length;
    const msg=keep?"Keep "+keep+" approved images.":"No approvals. This removes every working image in the scope above.";
    const checked=drop.filter(i=>i.file.selected).length;
    if(!confirm(scope+"\nDelete "+drop.length+" unapproved working images and thumbnails, including hidden results?\n"+
      msg+(checked?"\n"+checked+" selected for export will also be removed.":"")+"\nExported copies stay on disk."))return;
    q.filesBusy=true;
    q.fileStatus="Cleaning "+scope;
    redraw();
    try{
      await discard(p,drop,dirty);
      q.fileStatus=scope+" · Removed "+drop.length+" · Kept "+keep;
    }catch(e){q.fileStatus="Cleanup stopped. Remaining files kept. "+e.message;alert(q.fileStatus);}
    finally{q.filesBusy=false;redraw();dirty();}
  }

  const count=all.filter(i=>!i.approved).length;
  const cleanup=button("Delete all unapproved ("+count+")",()=>prune(all,p.name+" · ALL scenes and passes"),"delete-preset");
  cleanup.disabled=!!blocked(q)||!count;
  cleanup.title="Delete unapproved working images across this production, including hidden and selected images.";
  const ready=p.scenes.filter(canRepeat);
  const clear=ready.length>0&&ready.every(scene=>scene.nextBatch);
  const repeat=button((clear?"Unmark all":"Mark all for rerun")+" ("+ready.length+")",()=>{
    if(blocked(q))return;
    for(const scene of ready){
      if(canRepeat(scene)&&!!scene.nextBatch===clear)markScene(scene);
    }
    redraw();
  });
  repeat.title=clear?"Clear all repeat marks.":"Mark every completed, enabled scene for another batch. Press Run to start.";
  repeat.disabled=!!blocked(q)||!ready.length;
  bar.append(repeat,cleanup);
  return prune;
}

export function review({q,s,bar,main,side,act,pick,redraw,dirty,edit,reset,view}) {
  main.inert=side.inert=false;
  if(view.zoom==null){
    let saved;
    try{saved=Number(localStorage.getItem(thumbKey));}catch{}
    view.zoom=saved>=minSize&&saved<=maxSize?saved:210;
  }
  function resize(delta){
    view.zoom=Math.min(maxSize,Math.max(minSize,view.zoom+delta));
    try{localStorage.setItem(thumbKey,String(view.zoom));}catch{}
  }
  const p=q.p, all=images(p), local=all.filter(item=>item.scene===s);
  const groups=storyboard(p,all);
  const approved=[...groups.values()].flat();
  const selected=all.filter(i=>i.file.selected);
  const rejects=all.filter(i=>!i.approved);
  const prune=batchActions({q,bar,redraw,dirty},all);
  main.append(row(pick("Review",()=>view.story=false,!view.story),
    pick("Storyboard",()=>view.story=true,!!view.story)));
  if(view.story)showStory({p,main,view,groups,approved,act,pick,edit,redraw,dirty,resize});
  else {
  const kept=local.filter(i=>i.approved).length;
  const counts={All:local.length,Review:local.length-kept,Approved:kept};
  if(!Object.hasOwn(counts,view.filter))view.filter="All";
  const passes=new Map();
  for(const item of local){
    if(!passes.has(item.pass))passes.set(item.pass,[]);
    passes.get(item.pass).push(item);
  }
  view.folded??=new Set();
  const keyOf=pass=>s.id+"/"+pass;
  const folded=[...passes.keys()].every(pass=>view.folded.has(keyOf(pass)));
  const fold=act(folded?"Expand all":"Collapse all",()=>{
    for(const pass of passes.keys())folded?view.folded.delete(keyOf(pass)):view.folded.add(keyOf(pass));
  },"",!passes.size);
  const next=repeatControl(q,s,redraw);
  const stageNames=new Map(local.map(({file})=>[file.stage?.id??"legacy",file.stage?.name??"Image"]));
  if(!stageNames.has(view.stage))view.stage=null;
  main.append(row(el("h2","grow",s.name),act("Edit scene →",edit)),
    row(next,note(s.enabled===false?"Scene disabled":frameCount(s)+" frame"+(frameCount(s)===1?"":"s"))),
    row(...Object.entries(counts).map(([f,n])=>pick(f+" ("+n+")",()=>view.filter=f,view.filter===f)),
      text(""),fold,act("−",()=>resize(-40),"",view.zoom===minSize),act("+",()=>resize(40),"",view.zoom===maxSize)));
  if(stageNames.size>1)main.append(row(pick("All stages",()=>view.stage=null,!view.stage),
    ...[...stageNames].map(([id,name])=>pick(name,()=>view.stage=id,view.stage===id))));
  if(!local.length)main.append(note("Run this scene in Producer to see the first batch."));
  for(const [pass,items] of [...passes].sort(([a],[b])=>b-a)){
    const runs=executions(items);
    const visible=i=>(!view.stage||(i.file.stage?.id??"legacy")===view.stage)&&
      (view.filter==="All"||i.approved===(view.filter==="Approved"));
    const order=runs.flat().filter(visible);
    const kept=items.filter(i=>i.approved).length;
    const summary=el("summary","","Pass "+pass+" · "+kept+" / "+items.length+" approved");
    const group=el("details","pass");
    const key=keyOf(pass);
    group.open=!view.folded.has(key);
    group.ontoggle=()=>{
      if(!group.isConnected)return;
      group.open?view.folded.delete(key):view.folded.add(key);
      fold.textContent=[...passes.keys()].every(n=>view.folded.has(keyOf(n)))?"Expand all":"Collapse all";
    };
    const cleanup=button("Delete unapproved ("+(items.length-kept)+")",()=>prune(items,s.name+" · Pass "+pass),"delete-preset");
    cleanup.disabled=!!blocked(q)||items.length===kept;
    const browsePass=button("Gallery ("+order.length+")",()=>gallery(order,0,redraw,dirty));
    browsePass.disabled=!order.length;
    group.append(summary,row(note(order.length+" visible · Cleanup covers the entire pass"),text(""),browsePass,cleanup));
    main.append(group);
    if(!order.length)group.append(note("No matches in this pass."));
    let position=0;
    for(const [runIndex,run] of runs.entries()){
      const shown=run.filter(visible);
      if(!shown.length)continue;
      const grid=el("div","grid");
      grid.style.setProperty("--thumb",view.zoom+"px");
      const section=el("details","pass");
      const runKey=key+"/"+(run[0].file.run??run[0].slot.id);
      section.open=!view.folded.has(runKey);
      section.ontoggle=()=>{
        if(section.isConnected)section.open?view.folded.delete(runKey):view.folded.add(runKey);
      };
      section.append(el("summary","","Run "+(runIndex+1)+" · Frame "+(run[0].frame+1)+" · "+shown.length+" / "+run.length+" visible"),grid);
      group.append(section);
      for(const item of shown)grid.append(reviewCard(item,position++));
    }
    function reviewCard(item,index){
      const {file}=item;
      const card=el("div","review-card"+(item.approved?" approved":""));
      const open=button("",()=>gallery(order,index,redraw,dirty),"open-image");
      open.title="Open gallery";open.append(thumb(item,p));
      const selectFile=check(stageTitle(file),!!file.selected,v=>{file.selected=v;redraw();});
      selectFile.title="Select for export only. Approve to keep.";
      const cover=button(s.coverSource===file.filename?"✓ Cover":"Cover",async()=>{
        if(q.filesBusy)return;
        q.filesBusy=true;
        redraw();
        try{
          const copy=await operation(p,item,"cover");
          assignCover(p,s,copy,file.filename);
          q.fileStatus=p.coverBinding?.sceneIds.includes(s.id)?"Cover saved to the production template.":"Cover set. Save or update the production to keep this scene in the library.";
        }catch(e){alert("Could not save cover. "+e.message);}
        finally{q.filesBusy=false;redraw();}
      });
      cover.disabled=q.filesBusy||s.coverSource===file.filename;
      const original=el("a","","PNG ↗");
      original.href=imageURL(file);original.target="_blank";original.rel="noopener";
      card.append(open,actions(item,redraw),row(selectFile,text(""),original,cover));
      return card;
    }
  }

  }
  const settings=p.exportSettings??={...defaults};
  const destination=()=>productionFolder(settings.folder,p.name);
  const preview=note("");
  preview.className="destination-preview";
  const token="{production}";
  const appendName=button("+ "+token,()=>{
    settings.folder=[settings.folder.trim().replace(/[\\/]+$/,""),token].filter(Boolean).join("/");
    redraw();
  });
  const updatePreview=()=>{
    preview.textContent="output/"+destination();
    appendName.disabled=settings.folder.includes(token);
  };
  view.updateDestination=updatePreview;
  updatePreview();
  const paths=button("Load path preset",()=>openDialog({
    module:"Production",title:"Path presets",width:560,nested:true,
    render(host,dialog){
      host.append(note("Shared with Image Saver. New starts with the current folder and filename pattern. Patterns without a fixed folder keep the current destination."));
      openNamingManager(null,{host,close:()=>dialog.close(),
        value:[settings.folder.trim(),settings.pattern.trim()].filter(Boolean).join("/"),
        apply:value=>{
          const parts=value.replaceAll("\\","/").split("/");
          const prefix=[];
          while(parts.length>1&&parts[0]&&(!/[{%]/.test(parts[0])||[token,"{stage}"].includes(parts[0])))prefix.push(parts.shift());
          if(prefix.length)settings.folder=prefix.join("/");
          settings.pattern=parts.join("/");
          redraw();
        }
      });
    }
  }),"grow");
  const browse=button("Browse",()=>{
    const parts=settings.folder.trim().replaceAll("\\","/").split("/");
    const i=parts.findIndex(v=>v.includes(token)||v.includes("{stage}"));
    const suffix=i<0?"":parts.splice(i).join("/");
    browseOutput(parts.join("/"),folder=>{
      settings.folder=[folder,suffix].filter(Boolean).join("/");redraw();
    });
  });
  const reveal=button("Open Output Folder",async()=>{
    const parts=destination().split("/");
    const dynamic=parts.findIndex(v=>v.includes("{stage}"));
    const folder=dynamic<0?destination():parts.slice(0,dynamic).join("/");
    if(folder&&(folder.toLowerCase().startsWith(".sz-production")||
      folder.split("/").some(part=>!part||part==="."||part===".."||/[{}%:*?"<>|]/.test(part))))
      return alert("Choose a relative folder inside output, for example Approved/Portraits.");
    try{await revealOutput({filename_pattern:folder?folder+"/image":"image",format:settings.format});}
    catch(e){alert(e.message);}
  },"grow");
  const info=button("Info",()=>openDialog({module:"Production",title:"SZ Batch Saver",nested:true,width:610,render(host){
    host.classList.add("szm-detail");
    for(const [title,description] of [
      ["Review each pass","Open a preview to browse with the arrow keys. Approve keeps an image for export. Press A in the gallery to toggle approval. Delete unapproved cleans the entire pass, including filtered images. Selection alone does not protect a file."],
      ["Export","Save approved exports all approved images in Storyboard order. Save selected exports your selection. Both keep the working originals."],
      ["Output folder","Browse opens the folder picker under ComfyUI output. Click a folder to enter it, use New folder to create a subfolder, then Select folder. An empty destination means output itself. Put dynamic subfolders in the filename pattern."],
      ["Production folder","Use Approved/{production} in Folder to create a subfolder named after the current production. Browse changes the base folder. Remove {production} for a fixed path."],
      ["Stages","Use {stage} in the folder or filename. Matching batch positions in the same run share a counter across stages. Existing files are never overwritten."],
      ["Filename pattern","Try {date:%Y-%m-%d}/{seed}_{counter:04d}. A sequence number is added when the pattern omits {counter}. Existing files are never overwritten."],
      ["Numbering","{counter} starts at 00001. Use {counter:03d} for 001. The file extension is added automatically."],
      ["Export batch","{batch_index} or {batch_num} counts from 1. {batch_size} is the number of images in this export. {batch} gives 1-of-4, 2-of-4, etc. and is empty for one image."],
      ["Image","{width} or {w}, {height} or {h} use the saved image dimensions. {format}, {fmt} and {ext} give the output format without a dot."],
      ["Date and time","{date} YYYY-MM-DD · {time} HHMMSS · {datetime} YYYYMMDD-HHMMSS. These use export time. Try {date:%Y-%m}/{time:%H-%M-%S}."],
      ["Generation settings","{seed} {steps} {cfg} {sampler} {scheduler} {denoise} {model} {checkpoint}. Numeric examples include {seed:05d} and {cfg:.1f}."],
      ["Other inputs","Use a simple input name such as {noise_seed}. The first matching scalar value in the saved prompt is used. Missing values become unknown."],
      ["Format and metadata","PNG compression affects size and speed. For lossy formats, higher quality usually means larger files. Turn off Keep prompt and workflow before sharing if you want to omit these details."],
      ["Finalize and clear","Export and verify approved images, then remove all working images across every scene and reset the production. With no approvals, nothing is exported."]
    ]){
      const paragraph=el("p","");
      for(const part of description.split(/(\{[^}]+\})/g))
        paragraph.append(part.startsWith("{")?el("code","szp-token",part):part);
      host.append(label(title),paragraph);
    }
  }}));
  side.append(label("Batch export"),note(approved.length+" approved · "+selected.length+" selected · "+rejects.length+" unapproved"),
    el("div","caption","Destination in output/"),row(input("Folder",settings.folder,v=>{settings.folder=v;updatePreview();dirty();}),browse),row(appendName,button("+ {stage}",()=>{
      if(!settings.folder.includes("{stage}"))settings.folder=[settings.folder.trim(),"{stage}"].filter(Boolean).join("/");
      redraw();
    })),preview,row(reveal,info),row(paths),
    el("div","caption","Filename pattern"),row(input("Pattern",settings.pattern,v=>{settings.pattern=v;dirty();})),
    row(text("Format"),select("Format",["png","jpg","webp","avif","tiff"],settings.format,v=>{settings.format=v;redraw();})));
  for(const [key,name] of settings.format==="png"?[["compression","Compression"]]:[["quality","Quality"],["effort","Effort"]]){
    const ctrl=input(name,settings[key],v=>{settings[key]=v;dirty();},"number");
    ctrl.min=key==="quality"?1:0;ctrl.max=key==="quality"?100:9;
    side.append(row(text(name),ctrl));
  }
  if(["webp","avif"].includes(settings.format))side.append(check("Lossless",settings.lossless,v=>{settings.lossless=v;dirty();}));
  side.append(check("Keep prompt and workflow",settings.metadata,v=>{settings.metadata=v;dirty();}));
  const status=el("div","notice",q.fileStatus??"");
  async function save(items,final=false) {
    if(blocked(q))return;
    const folder=destination();
    const msg="Save "+items.length+" images to output/"+folder+"?";
    const finalMessage=(items.length?msg+" Verify exports before removing working originals.":"No approvals. No images will be exported.")+
      "\nDelete "+rejects.length+" unapproved working images across ALL scenes and passes, including selected files. Clear this production?";
    if(!confirm(final?finalMessage:msg))return;
    q.filesBusy=true;
    const report=v=>{status.textContent=q.fileStatus=v;};
    redraw();
    try{
      const progress=v=>{report(v);side.querySelector(".notice")?.replaceChildren(v);};
      await exportFiles(p,items,{...settings,folder},progress,dirty,final);
      if(final){
        await discard(p,[...approved,...rejects],dirty,true);
        reset();
        clearSession(q);
        report("Production cleared. Exported files are safe.");
      } else report("Saved "+items.length+" to output/"+folder);
    }catch(e){report(e.message);alert(e.message);}
    finally{q.filesBusy=false;q.render?.();dirty();}
  }
  for(const [name,items] of [["Save approved",approved],["Save selected",selected]]){
    const b=button(name+" ("+items.length+")",()=>save(items),"grow primary");
    b.disabled=!items.length||!!blocked(q);
    side.append(row(b));
  }
  side.append(status,label("Finish production"),note(rejects.length+" unapproved will be deleted across all scenes. Only approved images are exported."));
  const finish=button("Finalize and clear",()=>save(approved,true),"grow");
  finish.disabled=!!blocked(q);
  side.append(row(finish));
}
