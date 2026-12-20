import {GRIP_ICON_SVG} from "../prompt/pc/icons.js";
import {begin,review,previewCovers,imageURL} from "./review.js";
import {openDialog} from "../dialog.js";
import {el,button,stylesForDemo} from "./ui.js";
import {previewScene} from "./runner.js";
import {scene,slot,stats,images,runCount,templatePlan,fromPlan,effective} from "./project.js";
import {editor,row,text,note,label,input,check} from "./editor.js";

const quantity=(n,unit)=>n+" "+unit+(n===1?"":"s");
const number=i=>String(i+1).padStart(2,"0");
function thumb(file) {
  if(!file)return el("div","szp-art","No image");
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
const libraryKey="SZToolkit.Production.presets.v1";
function preset(s) {
  return {name:s.name,cover:s.cover,repeats:s.repeats??1,overrides:s.overrides,slots:s.slots.map(()=>({}))};
}
function loadPresets(){
  try{return JSON.parse(localStorage.getItem(libraryKey))??[];}catch{return [];}
}

export function workspace(node,q,batch) {
  stylesForDemo();
  const p=q.p;
  let index=Math.min(q.index??0,p.scenes.length-1);
  const view={filter:"All",zoom:210};
  let global=false, library=false;
  const positions=new Map();
  const dirty=()=>{node.setDirtyCanvas(true,true);node.graph?.change?.();node.szpRefresh?.();};
  openDialog({module:"Production",badge:"SZ",title:"Production",onClose(){q.render=null;},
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
      let viewKey="";
      function redraw(){
        positions.set(viewKey,panels.map(panel=>panel.scrollTop));
        viewKey=batch+':'+global+':'+library+"-"+p.scenes[index].id;
        draw();
        panels.forEach((panel,i)=>panel.scrollTop=positions.get(viewKey)?.[i]??0);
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
        const s=p.scenes[index], a=stats(p);
        const planLocked=!!q.active;
        body.inert=!!q.filesBusy;
        const name=input("Production name",p.name,v=>{p.name=v;dirty();});
        bar.replaceChildren(pick("Producer",()=>batch=false,!batch),pick("Batch Saver",()=>{batch=true;global=false;},batch),name,
          ...(p.scenes.some(s=>s.cover)?[coverButton(p.scenes,"production-cover")]:[]),
          el("span","szm-pill",quantity(a.total,"frame")+" · "+quantity(runCount(p),"run")+" left"),
          check("Auto-skip failed scenes",p.autoSkip,v=>{p.autoSkip=v;dirty();}));
        rail.replaceChildren();
        if(!batch) rail.append(act("Load production",()=>library="productions","primary",planLocked||q.busy),pick("Shared settings",()=>global=true,global,"shared-pick"));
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
          const b=pick("",()=>jump(i),!global&&i===index,"scene");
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
            quantity(item.slots.length,"frame")+" × "+quantity(item.repeats??1,"run")));
          if(q.active?.scene===item) title.append(el("small","notice",q.state));
          if(item.slots.some(v=>v.status==="Failed")) title.append(el("small","Retake","Skipped"));
          if(item.cover){
            const image=thumb(item.cover);
            image.draggable=false;
            image.title="Preview "+item.name;
            image.onclick=e=>{e.stopPropagation();previewCovers(p.scenes,p.scenes.filter(s=>s.cover).indexOf(item));};
            b.append(image);
          }
          b.append(title);rail.append(b);
        });
        main.replaceChildren();side.replaceChildren();
        if(batch) review({q,s,main,side,act,pick,redraw,dirty,view,edit:()=>batch=false,
          reset:()=>{q.editing=null;jump(0);library=false;batch=false;}});else {
          rail.append(act("+ New scene",()=>{p.scenes.push(scene("Scene "+number(p.scenes.length)));jump(p.scenes.length-1);},"",planLocked));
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
      function produce(s,locked) {
        if(global) {
          main.append(row(label("All scenes"),text(""),note("Workflow → Shared → Scene")),
            el("h2","","Shared settings"),note("Set the character, style or output parameters once. Scene edits have priority."));
        } else {
        const rename=input("Scene name",s.name,v=>{s.name=v;rail.querySelector(".current-name").textContent=number(index)+"  "+v;dirty();});
        main.append(row(label("Scene "+number(index)),text(""),act("View results →",()=>batch=true)));
        const header=el("div","scene-header"), controls=el("div","stack");
        header.append(controls);
        main.append(header);
        if(s.cover){
          const cover=el("div","scene-art");
          const remove=button("Remove preview",()=>{
            delete s.cover;
            delete s.coverSource;
            redraw();
          },"remove-preview");
          remove.title="Detach preview from this scene only";
          cover.append(coverButton(p.scenes,"scene-cover",p.scenes.filter(v=>v.cover).indexOf(s)),remove);
          header.prepend(cover);
        }
        controls.append(row(rename,
          act("Clone",()=>{p.scenes.splice(index+1,0,scene(s.name+" copy",s));jump(index+1);},"",locked),
          act("Remove",()=>{
            if(confirm("Remove scene from the plan? Files stay on disk.")){p.scenes.splice(index,1);jump(Math.max(0,index-1));}
          },"",locked||p.scenes.length===1)));
        const fields=el("div","run-fields");
        const summary=el("div","run-summary");
        function countField(title,value,change){
          const box=el("div","count-field");
          const amount=input(title,value,()=>{},"number");
          amount.min=1;amount.max=999;
          const apply=v=>{
            const count=Math.max(1,Math.min(999,Math.floor(+v)||1));
            if(count!==value)change(count);
            redraw();
          };
          amount.disabled=locked;
          amount.onchange=()=>apply(amount.value);
          const minus=button("−",()=>apply(value-1)),plus=button("+",()=>apply(value+1));
          minus.disabled=locked||value<=1;plus.disabled=locked||value>=999;
          box.append(note(title),row(minus,amount,plus));
          fields.append(box);
        }
        countField("Frames",s.slots.length,count=>{
          if(s.slots.slice(count).some(v=>v.takes.length||v.request)){
            alert("These frames already have results. Clone the scene first.");return;
          }
          s.slots.splice(count);
          while(s.slots.length<count)s.slots.push(slot());
        });
        countField("Generations per frame",s.repeats??1,count=>s.repeats=count);
        summary.append(note("Planned runs"),el("strong","",String(s.slots.length*(s.repeats??1))));
        fields.append(summary);
        controls.append(fields);
        main.append(note("Each generation runs the workflow once. Batch images are kept as takes of the same frame. Completed frames stay unchanged."));
        const preview=button("Preview on graph ↗",async()=>{
          preview.disabled=true;
          try{await previewScene(node,p,s);dialog.close();}
          catch(e){alert(e.message);preview.disabled=false;}
        });
        main.append(row(label("Scene settings"),text(""),preview));
        }
        if(q.busy) main.append(el("div","notice","Pause to edit the plan. The submitted job will finish first."));
        side.append(row(pick("Nodes",()=>library=false,!library,"grow"),pick("Library",()=>library=true,library,"grow")));
        editor(node,s,main,library?el("div",""):side,redraw,dirty,p,global);
        main.inert=q.busy;
        side.inert=q.busy;
        function save(full,update=false){
          if(update){
            const presets=loadPresets();
            const i=presets.findIndex(v=>v.full&&v.name===q.editing.name&&v.category===q.editing.category);
            if(i<0)return alert("Original missing. Use Save production to create a preset.");
            if(!confirm("Update "+q.editing.name+" with the current shared settings and scenes?"))return;
            presets[i]={...templatePlan(p),...q.editing,full:true};
            try{localStorage.setItem(libraryKey,JSON.stringify(presets));}
            catch{return alert("Cannot save preset in this browser.");}
            p.name=q.editing.name;
            library="productions";
            return;
          }
          openDialog({module:"Production",title:full?"Save production":"Save scene",nested:true,width:430,render(host,modal){
            host.classList.add("szm-detail","szp-save");
            const nameField=input("Name",full?p.name:s.name,()=>{});
            const category=input("Category",q.category??"",()=>{});
            const saveButton=button("Save",()=>{
              const name=nameField.value.trim();
              if(!name){nameField.focus();return;}
              q.category=category.value.trim();
          const presets=loadPresets();
          const entry={...(full?templatePlan(p):{scenes:[preset({...s,overrides:effective(p,s)})]}),name,category:q.category,full};
          const old=presets.findIndex(v=>v.category===entry.category&&v.name===entry.name&&v.full===full);
          if(old>=0&&!confirm("Overwrite "+entry.name+"?"))return;
          if(old>=0)presets.splice(old,1);
          presets.push(entry);
          try{localStorage.setItem(libraryKey,JSON.stringify(presets));}
              catch{alert("Cannot save preset in this browser.");return;}
              if(full){p.name=name;q.editing={name,category:q.category};}
              library=true;
              modal.close();redraw();
            },"primary");
            host.append(note("Name"),nameField,note("Category"),category,
              note(full?"Includes shared settings and all scenes. Takes stay in the current session.":"Includes inherited production settings."),saveButton);
            nameField.focus();nameField.select();
          }});
        }
        rail.append(el("div","divider"),act("Save production",()=>save(true),"primary",q.busy));
        if(q.editing)rail.append(act("Update production",()=>save(true,true),"",q.busy),note("Editing "+[q.editing.category,q.editing.name].filter(Boolean).join(" / ")));
        if(!global)rail.append(act("Save scene",()=>save(false),"",q.busy));
        if(!locked) rail.append(act("Clone production",()=>{
          if(!confirm("Start a fresh copy with shared settings and all scenes? Save your workflow first to retain the old review history. PNGs stay on disk."))return;
          const copy=fromPlan(templatePlan(p));
          copy.name+=" copy";q.editing=null;
          Object.assign(p,copy);jump(0);global=true;q.reset();
        }));
        if(!library)return;
        side.append(label(library==="productions"?"Load production":"Saved on this browser"),note("Edit to update a preset, or open a separate copy. Changes stay local until saved."));
        const presets=loadPresets().filter(v=>library!=="productions"||v.full).sort((x,y)=>x.category.localeCompare(y.category)||x.name.localeCompare(y.name));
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
          card.append(row(text(entry.name),note(entry.full?quantity(entry.scenes.length,"scene"):"Scene")));
          if(entry.full){
            function open(copy){
              if(!confirm("Replace the current plan and review history? Save your work first. PNGs stay on disk."))return;
              q.category=entry.category;
              q.editing=copy?null:{name:entry.name,category:entry.category};
              Object.assign(p,fromPlan(entry));
              if(copy)p.name+=" copy";
              jump(0);global=true;q.reset();
            }
            card.append(row(act("Edit",()=>open(false),"primary",locked),act("Open copy",()=>open(true),"",locked)));
          }
          else card.append(act("+ Add scene",()=>{p.scenes.push(scene(entry.name,entry.scenes[0]));jump(p.scenes.length-1);},"",locked));
          section.append(card);
        }
        if(!presets.length)side.append(note("Save a production or scene to see it here."));
      }
      q.render=redraw;
      redraw();
    }});
}
