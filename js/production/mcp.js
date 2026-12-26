import {api} from "../../../scripts/api.js";
import {el,button} from "./ui.js";
import {row,label,note,text} from "./editor.js";
import {images,sharedFrames,uid} from "./project.js";
import {reviewLayout} from "./assistant_plan.js";
import {draft,recall} from "./assistant_core.js";
import {changes,stateAt} from "./continuity.js";
import {list} from "../models/library.js";

async function control(production,action,signal,options={}){
  const res=await api.fetchApi("/sz_toolkit/production/mcp/control",{
    method:"POST",headers:{"Content-Type":"application/json"},signal,
    body:JSON.stringify({production,action,...options})
  });
  if(res.status===404)throw Error("Restart ComfyUI to enable MCP.");
  if(res.status===403)throw Error("Open Assistant on localhost to manage MCP.");
  const data=await res.json();
  if(!res.ok)throw Error(data.error||"MCP connection failed.");
  return data;
}

const targetId=t=>t.node+"/"+t.dest;
const shape=layout=>layout?.fields.map(({key,id,side,format,title,selected,enabled,value})=>
  ({key,id,side,format,title,selected,enabled,value:selected||!enabled?"":value}))??[];

export function contextFor(p,d,layout,review,pins,targets){
  const counts=new Map();
  for(const item of images(p)){
    const c=counts.get(item.scene)??{images:0,approved:0};
    c.images++;if(item.approved)c.approved++;
    counts.set(item.scene,c);
  }
  const shared=p.overrides[d.loader];
  return {name:p.name,story:d.story,count:d.count,sharedFrames:sharedFrames(p),memory:review.continuity,
    fields:layout?shape(layout).map(f=>({...f,hint:review.hints?.[f.id]||""})):["positive","negative"].map(key=>({key,selected:true,format:"text"})),
    allowLoras:!!d.loader&&d.loraMode!=="manual",
    pinned:pins.map(m=>m.filename),
    shared:shared?.enabled!==false?shared?.entries?.filter(m=>m.enabled!==false).map(m=>m.lora)??[]:[],
    targets:targets.map(targetId),
    sizes:targets.map(t=>({target:targetId(t),label:t.label,width:t.ranges[0],height:t.ranges[1]})),
    existing:p.scenes.map(s=>({name:s.name,enabled:s.enabled!==false,...(counts.get(s)??{images:0,approved:0})}))};
}

export function prepareImport(data,layout,models,pins,targets){
  const continuity=changes(data.memory,data.requested,true);
  const size=data.size?targets.find(t=>!t.invalid&&targetId(t)===data.size.target):undefined;
  if(data.size&&!size)throw Error("Requested size is unavailable or locked. Check Parameter Manager.");
  const scenes=data.scenes.map((s,i)=>{
    const files=[...pins,...s.loras].map(m=>{
      const hit=recall(models,m);
      if(!hit)throw Error("LoRA unavailable · "+m.filename);
      return models[Number(hit.id.slice(1))];
    });
    const shot=draft({...s.values,title:s.title,notes:s.notes},new Map(),layout);
    shot.inherit=s.inherit??[];
    shot.loras=[...new Map(files.map(m=>[m.filename,m])).values()];
    shot.continuity=stateAt(continuity,i+1);
    return shot;
  });
  const mcpFrames=data.frames_per_scene??null;
  if(mcpFrames!==null&&(!Number.isInteger(mcpFrames)||mcpFrames<1||mcpFrames>100))throw Error("Invalid MCP frame count.");
  return {scenes,size,continuity,count:data.requested,mcpFrames};
}

// Graphs without a serialized id only share a session for this graph instance.
const workflowIds=new WeakMap();
export function mcpTarget(node){
  const graph=node.graph;
  if(!graph)throw Error("Open a workflow before sharing.");
  if(!graph.id&&!workflowIds.has(graph))workflowIds.set(graph,"local-"+uid());
  return {workflowId:String(graph.id||workflowIds.get(graph)),producerId:String(node.id)};
}

function progressText(s){
  const frames=s.frames_per_scene?" × "+s.frames_per_scene+" frames":"";
  return s.name+" · "+s.count+" / "+s.requested+" shots"+frames+" · until "+new Date(s.expires*1000).toLocaleTimeString();
}

function activityText(s){
  const a=s.activity;
  if(!a)return "Waiting for the first MCP tool call.";
  return new Date(a.at*1000).toLocaleTimeString()+" · "+a.tool+" · "+
    (a.ok?(s.count?"Draft updated or read":"No shots written yet"):"Failed · "+a.error);
}

export async function mcpPanel({node,p,d,decision,chooser,signal,current,pins,sizes,confirmAction,accept}){
  const id=p.id;
  const target=mcpTarget(node);
  const call=(action,args)=>control(id,action,signal,{...target,...args});
  let status=await call("status");
  for(;;){
    signal.throwIfAborted();
    let timer,closed=false;
    const action=await decision(signal,"External agent · MCP",select=>{
      chooser.append(note("Workflow "+target.workflowId+" · Producer #"+target.producerId+" · Production "+id));
      chooser.append(note("Share one snapshot for two hours. Connected clients can search your local model and prompt libraries, read the story, prompt fields, shot memory and result counts, and write a separate draft. Images, credentials, rendering and file actions stay private. Only connect trusted clients."));
      const actions=row(button("Back",()=>select("back")),button("Refresh",()=>select("refresh")));
      if(status.active){
        const progress=label(progressText(status));
        const activity=note(activityText(status));
        chooser.append(progress,activity);
        if(!status.same)chooser.append(note("Another project is shared · Workflow "+status.workflowId+
          " · Producer #"+status.producerId+" · Production "+status.production+". Switch back to review its draft."));
        const config=el("textarea","");
        config.readOnly=true;config.rows=8;config.value=JSON.stringify(status.config,null,2);
        const copy=button("Copy MCP config",async()=>{
          try{await navigator.clipboard.writeText(config.value);copy.textContent="Copied";}
          catch{config.focus();config.select();}
        });
        chooser.append(note("Call get_production to check the workflow ID. Progress updates automatically. Review and import the external draft to see it in Assistant."),config);
        const review=button("Review draft",()=>select("read"),"primary");
        review.hidden=!status.count;
        if(status.same)actions.append(copy,button("Disconnect",()=>select("stop")),review);
        async function poll(){
          if(closed||signal.aborted)return;
          try{
            const next=await call("status");
            if(closed||signal.aborted)return;
            if(!next.active||next.session!==status.session||next.same!==status.same)return select("refresh");
            status=next;
            progress.textContent=progressText(next);
            activity.textContent=activityText(next);
            review.hidden=!next.count;
          }catch(e){
            if(closed||signal.aborted)return;
            activity.textContent="Status unavailable · "+e.message;
          }
          timer=setTimeout(poll,2000);
        }
        timer=setTimeout(poll,2000);
      }
      actions.append(button(status.active?"Share again":"Share production",()=>select("share"),status.active?"":"primary"));
      chooser.append(actions);
    }).finally(()=>{closed=true;clearTimeout(timer);});
    if(action==="back")return;
    if(action==="refresh"){status=await call("status");continue;}
    if(action==="stop"){
      if(await confirmAction(signal,"Disconnect MCP?","The external draft will be discarded. Imported shots stay in Assistant.","Disconnect"))
        status=await call("stop",{session:status.session});
      continue;
    }
    const {pm,layout}=current();
    if(!pm)throw Error("Connect a Prompt Manager first.");
    const binding={prompt:d.prompt,loader:d.loader,story:d.story,count:d.count,pins:pins(),mode:d.loraMode};
    if(action==="share"){
      if(status.active&&!await confirmAction(signal,"Replace MCP session?","This discards the previous external draft for "+status.name+".","Replace session"))continue;
      const review=await decision(signal,"Choose fields to share with MCP",select=>
        reviewLayout({layout:layout??{groups:[],fields:[]},d:{prompt:d.prompt,count:d.count,fixed:structuredClone(d.fixed)},chooser,select,signal,
          plan:{chosen:[],write:layout?.fields.filter(f=>f.selected).map(f=>f.key)??[],continuity:d.continuity},
          sharing:true,startLabel:"Start sharing"}));
      if(!review)continue;
      const next=current(review).layout;
      const context=contextFor(p,d,next,review,pins(),sizes(null));
      status=await call("share",{replace:status.session,context,binding:{...binding,review,shape:shape(next)}});
      continue;
    }
    const data=await call("read",{session:status.session});
    const {review,shape:original,...prior}=data.binding;
    const next=current(review).layout;
    if(JSON.stringify(prior)!==JSON.stringify(binding)||JSON.stringify(original)!==JSON.stringify(shape(next)))
      throw Error("Story, fields or connections changed. Restore the shared settings or share again.");
    const models=pins().length||data.scenes.some(s=>s.loras.length)?(await list("loras",null,true)).models:[];
    const prepared=prepareImport(data,next,models,pins(),data.size?sizes(data.size.width+"x"+data.size.height):[]);
    const ok=await decision(signal,"Review MCP draft",select=>{
      chooser.append(note("Import replaces the Assistant draft. Your Producer scenes and images stay intact until Apply."),
        row(button("Back",()=>select(false)),button("Import draft",()=>select(true),"primary")));
      const frames=prepared.mcpFrames??sharedFrames(p);
      chooser.append(label(prepared.scenes.length+" / "+prepared.count+" shots · "+frames+" frames each · "+prepared.scenes.length*frames+" workflow runs"));
      if(prepared.size)chooser.append(label(prepared.size.label));
      for(const [i,s] of prepared.scenes.entries()){
        const card=el("div","tile stack");
        card.append(label((i+1)+" · "+s.title),note(s.notes),text(s.positive),note(s.negative));
        const inherited=next?.fields.filter(f=>s.inherit.includes(f.key)).map(f=>f.title+" "+f.side);
        if(inherited?.length)card.append(note("Inherit · "+inherited.join(", ")));
        for(const e of s.continuity)card.append(note(e.subject+" · "+e.category+" · + "+e.show+" / − "+e.avoid));
        for(const m of s.loras)card.append(note(m.civitai_model_name||m.filename));
        chooser.append(card);
      }
    });
    if(!ok)continue;
    signal.throwIfAborted();
    if(p.id!==id||JSON.stringify(shape(current(review).layout))!==JSON.stringify(original))throw Error("Production changed. Retry.");
    await accept(review,next,prepared);
    return;
  }
}
