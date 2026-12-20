import {api} from "../../../scripts/api.js";
import {openDialog} from "../dialog.js";
import {el,button,stylesForDemo} from "./ui.js";
import {scene,slot,stats,project} from "./project.js";
import {editor,row,text,note,label,input,check} from "./editor.js";

const number=i=>String(i+1).padStart(2,"0");
const imageURL=(file,preview=false)=>api.apiURL("/view?"+new URLSearchParams({
  filename:file.filename,subfolder:file.subfolder,type:"output",...(preview?{preview:"webp;80"}:{})
}));
function thumb(file) {
  if(!file)return el("div","szp-art","No image");
  const img=el("img","szp-art");
  img.alt=file.filename;
  img.loading="lazy";
  img.src=imageURL(file,true);
  return img;
}
const libraryKey="SZToolkit.Production.presets.v1";
function preset(s) {
  return {name:s.name,cover:s.cover,overrides:s.overrides,slots:s.slots.map(()=>({}))};
}
function loadPresets(){
  try{return JSON.parse(localStorage.getItem(libraryKey))??[];}catch{return [];}
}

export function workspace(node,q,batch) {
  stylesForDemo();
  const p=q.p;
  let index=Math.min(q.index??0,p.scenes.length-1), selected=0, filter="All",zoom=210;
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
        viewKey=batch+"-"+index;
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
      function jump(i){index=q.index=i;selected=0;filter="All";}
      function draw() {
        const s=p.scenes[index], a=stats(p);
        const planLocked=!!q.active;
        selected=Math.min(selected,s.slots.length-1);
        const name=input("Production name",p.name,v=>{p.name=v;dirty();});
        bar.replaceChildren(pick("Producer",()=>batch=false,!batch),pick("Batch Saver",()=>batch=true,batch),name,
          check("Auto-skip failed scenes",p.autoSkip,v=>{p.autoSkip=v;dirty();}));
        rail.replaceChildren(row(label("Scenes"),note(String(p.scenes.length))));
        p.scenes.forEach((item,i)=>{
          const b=pick("",()=>jump(i),i===index,"scene");
          const approved=item.slots.filter(v=>v.status==="Approved").length;
          const title=el("div","grow");
          const head=el("strong","",number(i)+"  "+item.name);
          if(i===index)head.className="current-name";
          title.append(head,el("div","szm-muted",approved+" / "+item.slots.length+" approved"));
          if(q.active?.scene===item) title.append(el("small","notice",q.state));
          if(item.slots.some(v=>v.status==="Failed")) title.append(el("small","Retake","Skipped"));
          if(item.cover)b.append(thumb(item.cover));
          b.append(title);rail.append(b);
        });
        main.replaceChildren();side.replaceChildren();
        if(batch) review(s);else {
          rail.append(act("+ New scene",()=>{p.scenes.push(scene("Scene "+number(p.scenes.length)));jump(p.scenes.length-1);},"",planLocked));
          produce(s,planLocked);
        }
        transport(a);
      }
      function transport(a) {
        const job=q.active, remaining=a.pending+a.retake+a.failed;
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
            if(a.failed)foot.append(act("Retry skipped",()=>q.start(true)));
            foot.append(act("▶ Run ("+remaining+")",()=>q.start(),"primary",!remaining));
          }
          if(q.state!=="Idle")foot.append(act("Reset queue",()=>{
            if(confirm("Clear run progress and errors? Scenes, images and approvals will stay."))q.reset();
          }));
        }
      }
      function produce(s,locked) {
        const rename=input("Scene name",s.name,v=>{s.name=v;rail.querySelector(".current-name").textContent=number(index)+"  "+v;dirty();});
        const move=d=>{p.scenes.splice(index,1);p.scenes.splice(index+d,0,s);jump(index+d);};
        main.append(row(label("Scene "+number(index)),text(""),act("View results →",()=>batch=true)),
          row(rename,act("↑",()=>move(-1),"",locked||!index),act("↓",()=>move(1),"",locked||index===p.scenes.length-1),
          act("Clone",()=>{p.scenes.splice(index+1,0,scene(s.name+" copy",s));jump(index+1);},"",locked),
          act("Remove",()=>{
            if(confirm("Remove scene from the plan? Files stay on disk.")){p.scenes.splice(index,1);jump(Math.max(0,index-1));}
          },"",locked||p.scenes.length===1)));
        const amount=input("Jobs",s.slots.length,()=>{},"number");
        amount.min=1;amount.max=999;amount.disabled=locked;
        amount.onchange=()=>{
          const count=Math.max(1,Math.min(999,Math.floor(+amount.value)||1));
          if(s.slots.slice(count).some(v=>v.takes.length||v.request)){amount.value=s.slots.length;return;}
          s.slots.splice(count);
          while(s.slots.length<count)s.slots.push(slot());
          redraw();
        };
        main.append(row(text("Queue jobs"),amount),note("Each job runs the image branch once. All images in its batch appear as takes in one slot."));
        if(q.busy) main.append(el("div","notice","Pause to edit the plan. The submitted job will finish first."));
        editor(node,s,main,side,redraw,dirty);
        main.inert=q.busy;
        side.inert=q.busy;
        const presets=loadPresets().sort((x,y)=>x.category.localeCompare(y.category)||x.name.localeCompare(y.name));
        const category=input("Category",q.category??"",v=>q.category=v);
        function save(full){
          const entry={category:category.value,full,name:full?p.name:s.name,scenes:(full?p.scenes:[s]).map(preset)};
          const old=presets.findIndex(v=>v.category===entry.category&&v.name===entry.name&&v.full===full);
          if(old>=0&&!confirm("Overwrite "+entry.name+"?"))return;
          if(old>=0)presets.splice(old,1);
          presets.push(entry);
          try{localStorage.setItem(libraryKey,JSON.stringify(presets));}catch{alert("Cannot save preset in this browser.");}
        }
        side.append(label("Local presets"),category,row(act("Save scene",()=>save(false)),act("Save production",()=>save(true))),
          note("Clone into this workflow. Bindings use existing node IDs."));
        for(const entry of presets) {
          const clone=act((entry.category?entry.category+" / ":"")+entry.name+" · "+(entry.full?"Production":"Scene"),()=>{
            const first=p.scenes.length;
            p.scenes.push(...entry.scenes.map(v=>scene(v.name,v)));jump(first);
          },"scene",locked);
          if(entry.scenes[0].cover)clone.prepend(thumb(entry.scenes[0].cover));
          side.append(clone);
        }
        if(!locked) side.append(act("New session from plan",()=>{
          if(!confirm("Start a fresh session? Save this workflow first to retain the current review history. PNGs stay on disk."))return;
          const scenes=p.scenes.map(v=>scene(v.name,v));
          Object.assign(p,project(),{name:p.name,autoSkip:p.autoSkip,scenes});jump(0);q.reset();
        }));
      }
      function review(s) {
        main.inert=side.inert=false;
        const v=s.slots[selected], file=v.takes[v.index];
        const grid=el("div","grid");
        grid.style.setProperty("--thumb",zoom+"px");
        main.append(row(text(s.name),act("Smaller",()=>zoom=Math.max(140,zoom-40)),act("Larger",()=>zoom=Math.min(440,zoom+40)),act("Edit scene →",()=>batch=false)),
          row(...["All","Review","Approved","Retake","Pending","Failed"].map(f=>pick(f,()=>filter=f,filter===f))));
        s.slots.forEach((item,i)=>{
          if(filter!=="All"&&item.status!==filter)return;
          const b=pick("",()=>selected=i,selected===i);
          b.append(thumb(item.takes[item.index]),row(text("#"+number(i)),el("span",item.status,item.status)));
          grid.append(b);
        });
        main.append(grid.children.length?grid:note("No matching slots."));
        side.append(row(label("Slot "+number(selected)),text(""),el("span",v.status,v.status)),thumb(file));
        if(!file)return;
        const locked=v.status==="Approved", queued=q.jobs.some(job=>job.slot===v);
        side.append(row(act("‹",()=>v.index--,"",locked||queued||!v.index),text("Take "+(v.index+1)+" / "+v.takes.length),
          act("›",()=>v.index++,"",locked||queued||v.index===v.takes.length-1)));
        if(!queued) {
          const actions=row(act(locked?"Reopen":"✓ Approve",()=>v.status=locked?"Review":"Approved","primary grow"));
          if(!locked)actions.append(act(v.status==="Retake"?"Cancel retake":"↻ Retake",()=>v.status=v.status==="Retake"?"Review":"Retake","grow"));
          side.append(actions);
        }
        const link=el("a","","Open original PNG ↗");
        link.href=imageURL(file);link.target="_blank";link.rel="noopener";
        side.append(row(act("Use as scene cover",()=>s.cover=file)),row(link),note(file.subfolder+"/"+file.filename));
      }
      q.render=redraw;
      redraw();
    }});
}
