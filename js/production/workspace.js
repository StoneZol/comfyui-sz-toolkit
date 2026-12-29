import {assistant} from "./assistant.js";
import {readClipboardImageBlob} from "../prompt/pc/pair_preview.js";
import {GRIP_ICON_SVG,IMAGE_ICON_SVG} from "../prompt/pc/icons.js";
import {begin,review,repeatControl,previewCovers,imageURL} from "./review.js";
import {openDialog} from "../dialog.js";
import {el,button,stylesForDemo} from "./ui.js";
import {previewScene,saverFor} from "./runner.js";
import {stages} from "./stages.js";
import {blocked,uploadPreview} from "./files.js";
import {saveDraft,cloneDraft} from "./assistant_state.js";
import {assignCover,libraryKey,uid,bindCovers,project,parkedSessions,forgetSession,switchProduction,scene,newScene,frameCount,sharedFrames,customFrames,setFrames,plannedSlots,stats,images,runCount,templatePlan,fromPlan} from "./project.js";
import {editor,row,text,note,label,input,check} from "./editor.js";

const quantity=(n,unit)=>n+" "+unit+(n===1?"":"s");
const number=i=>String(i+1).padStart(2,"0");
function emptyArt(){
  const icon=el("span","szp-art empty-art");
  icon.innerHTML=IMAGE_ICON_SVG;
  icon.setAttribute("aria-hidden","true");
  return icon;
}
function thumb(file) {
  if(!file)return emptyArt();
  const img=el("img","szp-art");
  img.alt=file.filename;
  img.loading="lazy";
  img.src=imageURL(file,true);
  return img;
}
function coverButton(scenes,cls,index=0){
  const covers=scenes.filter(s=>s.cover);
  const production=cls==="production-cover";
  const title=production?"Production previews":covers[index].name;
  const btn=button("",()=>previewCovers(covers,index),"cover-open "+cls);
  btn.title=title;
  btn.setAttribute("aria-label","Preview "+title);
  for(const s of production?covers.slice(0,4):[covers[index]])btn.append(thumb(s.cover));
  return btn;
}
function loadPresets(){
  try{return JSON.parse(localStorage.getItem(libraryKey))??[];}catch{return [];}
}

export function workspace(node,q,batch) {
  stylesForDemo();
  const p=q.p;
  let index=Math.min(q.index??0,p.scenes.length-1);
  const view={filter:"All"};
  let global=false, library=false, ai=false, disposeAssistant;
  const positions=new Map();
  const events=new AbortController();
  const dirty=()=>{node.setDirtyCanvas(true,true);node.graph?.change?.();node.szpRefresh?.();};
  openDialog({module:"Production",badge:"SZ",title:"Production",onClose(){view.readerObserver?.disconnect();disposeAssistant?.();events.abort();q.render=null;},
    render(body,dialog) {
      dialog.root.classList.add("szp-window");
      body.classList.add("szm-detail","szp");
      body.addEventListener("keydown",e=>{if(e.key!=="Escape") e.stopPropagation();});
      const rail=el("section","stack"), main=el("section","stack"), side=el("section","stack");
      const bar=el("div","row bar"),foot=el("div","row bar foot");
      const layout=el("div","layout");
      const panels=[rail,main,side];
      layout.append(...panels);
      body.append(bar,layout,foot);
      let viewKey="",railKey="";
      const railScroll=new Map();
      async function setPreview(scene,source){
        if(q.filesBusy||q.busy||!p.scenes.includes(scene))return;
        q.filesBusy=true;
        try{
          const pending=source();
          redraw();
          const cover=await uploadPreview(await pending);
          assignCover(p,scene,cover,undefined);
          dirty();
        }catch(e){alert(e.message||"Cannot save preview");}
        finally{q.filesBusy=false;q.render?.();}
      }
      document.addEventListener("paste",e=>{
        if(ai||batch||global||q.busy||q.filesBusy||e.defaultPrevented||
          [...document.querySelectorAll(".sz-dialog-root")].at(-1)!==dialog.root)return;
        if(e.target.closest?.("input,textarea,[contenteditable=true]")&&e.clipboardData?.getData("text/plain"))return;
        const image=Array.from(e.clipboardData?.files??[]).find(f=>f.type.startsWith("image/"));
        if(!image)return;
        e.preventDefault();e.stopPropagation();
        setPreview(p.scenes[index],()=>image);
      },{capture:true,signal:events.signal});
      function redraw(){
        railScroll.set(railKey,rail.scrollTop);
        railKey=p.id+":"+(ai?"assistant":batch?"batch":"producer");
        positions.set(viewKey,panels.map(panel=>panel.scrollTop));
        viewKey=ai?"assistant":batch+":"+(batch&&view.story?(view.reader?"reader":"story"):"edit")+":"+global+':'+library+"-"+p.scenes[index].id;
        draw();
        panels.forEach((panel,i)=>panel.scrollTop=positions.get(viewKey)?.[i]??0);
        rail.scrollTop=railScroll.get(railKey)??0;
        dirty();
      }
      function act(title,fn,cls="",disabled=false) {
        const b=button(title,()=>{fn();redraw();},cls);
        b.disabled=disabled;
        return b;
      }
      function pick(title,fn,active,cls="") {
        const b=act(title,fn,cls);
        b.setAttribute("aria-pressed",String(active));
        return b;
      }
      function jump(i){global=false;library=false;index=q.index=i;view.filter="All";}
      function draw() {
        view.readerObserver?.disconnect();
        view.readerObserver=null;
        disposeAssistant?.();
        disposeAssistant=null;
        const s=p.scenes[index], a=stats(p);
        const planLocked=!!q.active||p.scenes.some(scene=>scene.slots.some(slot=>slot.request));
        body.inert=!!q.filesBusy;
        const name=input("Production name",p.name,v=>{p.name=v;if(batch)view.updateDestination?.();dirty();});
        bar.replaceChildren(pick("Producer",()=>{ai=false;batch=false;},!ai&&!batch),
          pick("Batch Saver",()=>{ai=false;batch=true;global=false;},!ai&&batch),
          act("✦ Assistant",()=>ai=true,ai?"primary":"",planLocked||q.busy||ai),name,
          ...(p.scenes.some(s=>s.cover)?[coverButton(p.scenes,"production-cover")]:[]),
          el("span","szm-pill",quantity(a.total,"frame")+" · "+quantity(runCount(p),"run")+" left"),
          check("Auto-skip failed scenes",p.autoSkip,v=>{p.autoSkip=v;dirty();}));
        layout.classList.toggle("assistant-layout",ai);
        if(ai){
          disposeAssistant=assistant({node,q,rail,main,side,foot,finish:i=>{
            ai=batch=false;jump(i);redraw();
          }});
          return;
        }
        rail.replaceChildren();
        if(!batch) rail.append(pick("Shared settings",()=>global=true,global,"shared-pick"));
        rail.append(row(label("Scenes"),text(""),note(String(p.scenes.length))));
        let dragged=null;
        function clearDrop(){
          rail.querySelectorAll("[data-insert]").forEach(b=>delete b.dataset.insert);
        }
        function reorder(from,to){
          if(q.active||q.busy||q.filesBusy||from===to||from<0||to<0||to>=p.scenes.length)return;
          const [moved]=p.scenes.splice(from,1);
          p.scenes.splice(to,0,moved);
          index=q.index=p.scenes.indexOf(s);
          redraw();
        }
        p.scenes.forEach((item,i)=>{
          const b=pick("",()=>{if(batch)view.story=false;jump(i);},!global&&i===index&&!(batch&&view.story),"scene");
          if(!batch&&!planLocked&&!q.busy&&p.scenes.length>1){
            const grip=el("span","scene-grip");
            grip.innerHTML=GRIP_ICON_SVG;
            grip.title="Drag to reorder · Alt + ↑ / ↓";
            b.append(grip);
            b.draggable=true;
            b.ondragstart=e=>{
              dragged=item;
              e.dataTransfer.effectAllowed="move";
              e.dataTransfer.setData("application/x-sz-scene",item.id);
              b.classList.add("moving");
            };
            b.ondragend=()=>{dragged=null;clearDrop();b.classList.remove("moving");};
            const after=e=>e.clientY>b.getBoundingClientRect().top+b.offsetHeight/2;
            b.ondragover=e=>{
              if(!dragged)return;
              e.preventDefault();e.stopPropagation();
              e.dataTransfer.dropEffect="move";
              clearDrop();
              if(dragged!==item)b.dataset.insert=after(e)?"after":"before";
            };
            b.ondragleave=e=>{if(!b.contains(e.relatedTarget))delete b.dataset.insert;};
            b.ondrop=e=>{
              if(!dragged)return;
              e.preventDefault();e.stopPropagation();
              const from=p.scenes.indexOf(dragged);
              dragged=null;clearDrop();
              if(from!==i)reorder(from,i+Number(after(e))-Number(from<i));
            };
            b.onkeydown=e=>{
              if(!e.altKey||!["ArrowUp","ArrowDown"].includes(e.key))return;
              e.preventDefault();
              reorder(i,i+(e.key==="ArrowUp"?-1:1));
              rail.querySelectorAll(".scene")[p.scenes.indexOf(item)]?.focus();
            };
          }
          const frames=images({scenes:[item]});
          const approved=frames.filter(v=>v.approved).length;
          const title=el("div","grow");
          const head=el("strong","",number(i)+"  "+item.name);
          if(i===index)head.className="current-name";
          title.append(head,el("div","szm-muted",batch?approved+" / "+frames.length+" approved"+(item.nextBatch?" · Queued":""):
            quantity(frameCount(item),"frame")+" · "+(customFrames(p,item)?"Custom":"Shared")));
          if(item.enabled===false){
            title.append(el("small","Retake","Disabled"));
            b.classList.add("disabled-scene");
          }
          if(batch&&view.story&&!approved)title.append(el("small","Retake","No approvals"));
          if(q.active?.scene===item) title.append(el("small","notice",q.state));
          if(plannedSlots(item).some(v=>v.status==="Failed")) title.append(el("small","Retake","Skipped"));
          if(item.cover){
            const image=thumb(item.cover);
            image.draggable=false;
            image.title="Preview "+item.name;
            image.onclick=e=>{e.stopPropagation();previewCovers(p.scenes,p.scenes.filter(s=>s.cover).indexOf(item));};
            b.append(image);
          }else b.append(emptyArt());
          b.append(title);rail.append(b);
        });
        main.replaceChildren();side.replaceChildren();
        if(batch) review({q,s,bar,main,side,act,pick,redraw,dirty,view,edit:(target=s)=>{jump(p.scenes.indexOf(target));batch=false;view.story=false;},
          reset:()=>{view.story=false;q.editing=null;jump(0);library=false;batch=false;}});else {
          rail.append(act("+ New scene",()=>{p.scenes.push(newScene(p,"Scene "+number(p.scenes.length)));jump(p.scenes.length-1);},"",planLocked));
          produce(global?p:s,planLocked);
        }
        transport(a);
      }
      function transport(a) {
        const job=q.active, remaining=runCount(p);
        foot.replaceChildren();
        if(q.error)foot.append(el("div","problem",q.error));
        const loc=job?" · "+job.scene.name+" / "+number(job.scene.slots.indexOf(job.slot)):"";
        foot.append(el("strong","",q.state+loc),note(a.approved+" approved · "+a.review+" review · "+a.failed+" skipped"),
          text(q.total?q.done+" / "+q.total+" done":""));
        if(p.errors.length) foot.append(button("Errors ("+p.errors.length+")",()=>{
          openDialog({module:"Production",title:"Run errors",width:620,nested:true,render(host){
            for(const e of p.errors) host.append(el("p","",e.scene+" · "+e.slot+" — "+e.message));
          }});
        }));
        if(q.busy) foot.append(act("Pause after job",()=>q.pause(),"primary",q.state!=="Running"));
        else {
          if(job) {
            if(q.state==="Error")foot.append(act("Edit scene",()=>{batch=false;jump(p.scenes.indexOf(job.scene));}));
            foot.append(act(q.state==="Error"?"Retry":"Resume",()=>q.resume(),"primary"),
              act("Skip scene",()=>{q.skip();q.resume();}));
          } else {
            if(a.failed)foot.append(act("Retry skipped",()=>begin(q,true,redraw)));
            foot.append(act("▶ Run ("+remaining+")",()=>begin(q,false,redraw),"primary",!remaining||q.filesBusy));
          }
          if(q.state!=="Idle")foot.append(act("Reset queue",()=>{
            if(confirm("Clear run progress and errors? Scenes, images and approvals will stay."))q.reset();
          }));
        }
      }
      function runFields(s,locked){
        const fields=el("div","run-fields"+(global?" shared-runs":""));
        const value=global?sharedFrames(p):frameCount(s);
        const custom=!global&&customFrames(p,s);
        if(!global){
          const mode=row(pick("Shared",()=>setFrames(p,s,null),!custom,"grow"),
            pick("Custom",()=>setFrames(p,s,value),custom,"grow"));
          mode.inert=locked;
          fields.append(mode);
        }
        const box=el("div","count-field");
        const amount=input("Frames per scene",value,()=>{},"number");
        amount.min=1;amount.max=999;
        const apply=v=>{
          const count=Math.max(1,Math.min(999,Math.floor(+v)||1));
          if(count!==value)setFrames(p,global?null:s,count);
          redraw();
        };
        amount.disabled=locked||(!global&&!custom);
        amount.onchange=()=>apply(amount.value);
        const minus=button("−",()=>apply(value-1)),plus=button("+",()=>apply(value+1));
        minus.disabled=amount.disabled||value<=1;plus.disabled=amount.disabled||value>=999;
        box.append(note(global?"Frames per scene":"Frames"),row(minus,amount,plus));
        fields.append(box);
        return fields;
      }
      function outputStages(s,locked){
        let saver;
        try{saver=saverFor(node);}catch(e){main.append(note(e.message));return;}
        const list=stages(saver,p,global?null:s);
        const count=list.filter(item=>item.enabled).length;
        main.append(row(label("Output stages · "+count+" / "+list.length),
          note(global?"Names apply to the whole workflow.":"Inherits Shared settings until changed.")));
        if(!count)main.append(note(list.length?"Enable a stage before running.":"Connect images to Batch Saver."));
        const grid=el("div","assistant-grid");
        for(const stage of list){
          const box=el("div","tile");
          const change=()=>{saver.szpRefresh?.();redraw();};
          const toggle=check(global?"Save by default":stage.name,stage.enabled,value=>{
            (s.stages??={})[stage.id]=value;
            change();
          });
          toggle.querySelector("input").disabled=locked;
          if(global){
            const name=input("Stage name",stage.name,()=>{});
            name.maxLength=80;
            name.disabled=locked;
            name.onchange=()=>{
              const names=saver.properties.szStageNames??={};
              if(name.value.trim())names[stage.identity]=name.value.trim();
              else delete names[stage.identity];
              name.value=names[stage.identity]||stage.fallback;
              saver.szpRefresh?.();dirty();
            };
            box.append(row(toggle,note("#"+stage.source+" · "+stage.fallback)),row(name));
          }else{
            box.append(row(toggle,text(""),stage.local==null?note("Shared"):
              act("Reset",()=>delete s.stages[stage.id],"",locked)));
          }
          grid.append(box);
        }
        main.append(grid);
      }
      function produce(s,locked) {
        if(global) {
          main.append(row(label("All scenes"),text(""),note("Workflow → Shared → Scene")),
            el("h2","","Shared settings"),note("Set the character, style or output parameters once. Scene edits have priority."),
            label("Generation defaults"),runFields(s,locked),
            note("Applies to all scenes using Shared. Custom counts stay unchanged."));
        } else {
        const rename=input("Scene name",s.name,v=>{s.name=v;rail.querySelector(".current-name").textContent=number(index)+"  "+v;dirty();});
        const toggle=act("",()=>s.enabled=s.enabled===false,"node-pick scene-enabled",locked||s.slots.some(v=>v.request));
        toggle.setAttribute("role","switch");
        toggle.setAttribute("aria-checked",String(s.enabled!==false));
        toggle.append(el("span",""),el("span","",s.enabled===false?"Disabled":"Enabled"));
        toggle.title="Include this scene in generation";
        main.append(row(label("Scene "+number(index)),toggle,text(""),repeatControl(q,s,redraw),act("View results →",()=>{batch=true;view.story=false;})));
        const header=el("div","scene-header"), controls=el("div","stack scene-controls");
        header.append(controls);
        main.append(header);
        const cover=el("div","scene-art");
        const file=el("input","");
        file.type="file";file.accept="image/*";file.hidden=true;
        file.onchange=()=>{
          const image=file.files?.[0];
          file.value="";
          if(image)setPreview(s,()=>image);
        };
        const choose=()=>file.click();
        const art=s.cover?coverButton(p.scenes,"scene-cover",p.scenes.filter(v=>v.cover).indexOf(s)):
          button("",choose,"cover-open scene-cover empty-cover");
        if(!s.cover){
          art.title="Choose a scene preview or paste with Ctrl+V";
          art.setAttribute("aria-label",art.title);
          art.append(emptyArt());
        }
        const paste=button("Paste",()=>setPreview(s,readClipboardImageBlob),"grow");
        paste.title="Paste an image from clipboard (Ctrl+V)";
        const actions=row(paste,button("Choose file",choose,"grow"));
        if(s.cover){
          const remove=button("Remove",()=>{
            delete s.cover;
            delete s.coverSource;
            redraw();
          },"remove-preview");
          remove.title="Detach preview from this scene only";
          actions.append(remove);
        }
        cover.append(art,actions,file);
        header.prepend(cover);
        controls.append(row(rename,
          act("Clone",()=>{p.scenes.splice(index+1,0,scene(s.name+" copy",s));jump(index+1);},"",locked),
          act("Remove",()=>{
            if(confirm("Remove scene from the plan? Files stay on disk.")){p.scenes.splice(index,1);jump(Math.max(0,index-1));}
          },"",locked||p.scenes.length===1)));
        const fields=runFields(s,locked);
        const details=el("div","scene-details");
        const notes=el("label","scene-notes");
        const area=el("textarea","");
        area.placeholder="Describe the action, camera, lighting or continuity…";
        area.value=s.notes??"";
        area.oninput=()=>{s.notes=area.value;dirty();};
        notes.append(label("Scene notes"),area);
        const generations=el("div","scene-generations");
        generations.append(label("Generations"),fields);
        details.append(generations,notes);
        controls.append(details);
        main.append(note("Each frame runs the workflow once. Reducing the count keeps existing images. Use Generate another batch to repeat completed frames."));
        const preview=button("Preview on graph ↗",async()=>{
          preview.disabled=true;
          try{await previewScene(node,p,s);dialog.close();}
          catch(e){alert(e.message);preview.disabled=false;}
        });
        main.append(row(label("Scene settings"),text(""),preview));
        }
        outputStages(s,locked);
        if(q.busy) main.append(el("div","notice","Edits apply to future submissions. Pause to change the queue."));
        side.append(row(pick("Nodes",()=>library=false,!library,"grow"),pick("Library",()=>library=true,library,"grow")));
        editor(node,s,main,library?el("div",""):side,redraw,dirty,p,global);

        async function persist(presets,entry){
          if(q.filesBusy)return false;
          body.inert=q.filesBusy=true;
          try{
            const before=localStorage.getItem(libraryKey);
            const id=p.id;
            await saveDraft(p,entry);
            if(id!==p.id||before!==localStorage.getItem(libraryKey))throw Error("Production changed. Please retry.");
            localStorage.setItem(libraryKey,JSON.stringify(presets));
            p.assistantKey=entry.assistantKey;
            return true;
          }catch(e){alert("Cannot save production. "+e.message);return false;}
          finally{body.inert=q.filesBusy=false;}
        }
        async function save(update=false){
          if(update){
            const presets=loadPresets();
            const i=presets.findIndex(v=>v.full&&v.name===q.editing.name&&v.category===q.editing.category);
            if(i<0)return alert("Original missing. Use Save production to create a preset.");
            if(!confirm("Update "+q.editing.name+" with the current shared settings and scenes?"))return;
            presets[i]={...templatePlan(p),...q.editing,presetId:uid(),full:true};
            if(!await persist(presets,presets[i]))return;
            bindCovers(p,presets[i]);
            p.name=q.editing.name;
            library=true;redraw();
            return;
          }
          openDialog({module:"Production",title:"Save production",nested:true,width:430,render(host,modal){
            host.classList.add("szm-detail","szp-save");
            const nameField=input("Name",p.name,()=>{});
            const category=input("Category",q.category??"",()=>{});
            const saveButton=button("Save",async()=>{
              const name=nameField.value.trim();
              if(!name){nameField.focus();return;}
              q.category=category.value.trim();
              const presets=loadPresets();
              const entry={...templatePlan(p),name,category:q.category,presetId:uid(),full:true};
              const old=presets.findIndex(v=>v.category===entry.category&&v.name===entry.name&&v.full);
              if(old>=0&&!confirm("Overwrite "+entry.name+"?"))return;
              if(old>=0)presets.splice(old,1);
              presets.push(entry);
              saveButton.disabled=true;
              const saved=await persist(presets,entry);
              saveButton.disabled=false;
              if(!saved)return;
              bindCovers(p,entry);
              p.name=name;q.editing={name,category:q.category};
              library=true;
              modal.close();redraw();
            },"primary");
            host.append(note("Name"),nameField,note("Category"),category,
              note("Includes shared settings, scenes, notes and local assistant state. Takes stay in the current session."),saveButton);
            nameField.focus();nameField.select();
          }});
        }
        const unavailable=!!blocked(q);
        function change(next,action,shared=false){
          const message=images(p).length
            ?"Find the current session under Load production → Resume in this browser. Keep the working PNGs in output."
            :"Unsaved edits to this plan will be lost.";
          if(!confirm(action+" "+message))return;
          try{
            if(next.editing){
              const presets=loadPresets();
              const entry=presets.find(v=>v.full&&v.category===next.editing.category&&v.name===next.editing.name);
              if(!entry||JSON.stringify(entry)!==JSON.stringify(next.original))throw Error("Preset changed. Refresh the list.");
              if(!entry.presetId){
                entry.presetId=uid();
                localStorage.setItem(libraryKey,JSON.stringify(presets));
              }
              bindCovers(next.plan,entry);
            }
            switchProduction(q,next);
          }
          catch(e){alert("Could not switch productions. Current project kept. "+e.message);return;}
          positions.clear();
          view.story=false;
          view.folded?.clear();
          jump(q.index);
          global=shared;
          q.changed();
        }
        const actions=[
          act("New production",()=>change({plan:project()},"Start a blank production?"),"",unavailable),
          act("Load production",()=>library=true,"primary",locked||q.busy),
          act("Save production",()=>save(),"",q.busy)
        ];
        if(q.editing)actions.push(act("Update production",()=>save(true),"",q.busy));
        actions.push(act("Clone production",()=>{
          const copy=fromPlan(templatePlan(p));
          cloneDraft(p,copy);
          copy.name+=" copy";
          change({plan:copy},"Start a fresh copy of the scenes and shared settings?",true);
        },"",unavailable));
        if(q.editing)actions.push(note("Editing "+[q.editing.category,q.editing.name].filter(Boolean).join(" / ")));
        rail.prepend(...actions,el("div","divider"));
        if(!library)return;
        let sessions=[];
        try{sessions=parkedSessions().filter(item=>item.plan.id!==p.id);}
        catch{side.append(note("Cannot read saved sessions in this browser."));}
        if(sessions.length){
          side.append(label("Resume"),note("Working images stay in output/.sz-production. Keep these files until export."));
          for(const item of sessions){
            const card=el("div","tile stack");
            const a=stats(item.plan);
            card.append(text(item.plan.name),note(new Date(item.saved).toLocaleString()),
              note(a.files+" images · "+a.approved+" approved"),
              row(act("Resume",()=>change(item.plan.id,"Resume this session?"),"primary",unavailable),
                act("Forget",()=>{
                  if(!confirm("Remove this session from the list? PNGs stay on disk but the review history will be lost."))return;
                  try{forgetSession(item.plan.id);}catch(e){alert(e.message);}
                },"",unavailable)));
            side.append(card);
          }
        }
        side.append(label("Production presets"),note("Edit or open a copy to start with empty frames."));
        const presets=loadPresets().filter(v=>v.full).sort((x,y)=>x.category.localeCompare(y.category)||x.name.localeCompare(y.name));
        const search=input("Search folders and presets","",v=>{
          const query=v.trim().toLowerCase();
          for(const folder of side.querySelectorAll("details")){
            let count=0;
            for(const card of folder.querySelectorAll(".tile")){
              card.hidden=!(folder.dataset.name+" "+card.textContent).toLowerCase().includes(query);
              if(!card.hidden)count++;
            }
            folder.hidden=!count;
            if(query&&count)folder.open=true;
          }
        },"search");
        side.append(row(search));
        let folder,section;
        for(const entry of presets) {
          if(!section||folder!==entry.category){
            folder=entry.category;
            section=el("details","pass stack");
            section.dataset.name=folder||"Unsorted";
            section.open=true;
            section.append(el("summary","",section.dataset.name));
            side.append(section);
          }
          const card=el("div","tile stack");
          const covers=entry.scenes.filter(v=>v.cover).slice(0,4);
          if(covers.length){
            const strip=el("div","cover-strip");
            covers.forEach((_,i)=>strip.append(coverButton(entry.scenes,"library-cover",i)));
            card.append(strip);
          }
          card.append(row(text(entry.name),note(quantity(entry.scenes.length,"scene"))));
          function open(copy){
            const plan=fromPlan(entry);
            if(copy)plan.name+=" copy";
            change({plan,original:entry,category:entry.category,editing:copy?null:{name:entry.name,category:entry.category}},
              "Open this preset with empty frames?",true);
          }
          function removePreset(){
            const path=[entry.category,entry.name].filter(Boolean).join(" / ");
            if(!confirm("Delete “"+path+"” from the library? The current production, sessions and images will stay."))return;
            const matches=v=>v?.category===entry.category&&v.name===entry.name;
            const latest=loadPresets();
            const i=latest.findIndex(v=>v.full&&matches(v));
            if(i<0||JSON.stringify(latest[i])!==JSON.stringify(entry))
              return alert("This preset changed. Check the refreshed list and try again.");
            latest.splice(i,1);
            try{localStorage.setItem(libraryKey,JSON.stringify(latest));}
            catch{return alert("Could not delete the preset in this browser.");}
            if(matches(q.editing))q.editing=null;
            if(entry.presetId&&p.coverBinding?.id===entry.presetId)delete p.coverBinding;
          }
          card.append(row(act("Edit",()=>open(false),"primary",unavailable),
            act("Open copy",()=>open(true),"",unavailable),act("Delete",removePreset,"delete-preset",unavailable)));
          section.append(card);
        }
        if(!presets.length)side.append(note("Save a production to see it here."));
      }
      let running=q.busy;
      q.render=()=>{
        const keepEditor=running&&q.busy&&!batch&&!ai;
        running=q.busy;
        if(keepEditor)transport(stats(p));
        else redraw();
      };
      redraw();
    }});
}
