import {app} from "../../../scripts/app.js";
import {api} from "../../../scripts/api.js";
import {knowledge} from "./knowledge_client.js";

function panel(){
  const root=document.createElement("div");
  root.style.cssText="display:grid;gap:8px;min-width:260px;max-width:560px";
  root.addEventListener("keydown",e=>e.stopPropagation());
  function field(title,type="text"){
    const label=document.createElement("label");
    label.style.cssText="display:flex;align-items:center;gap:8px;justify-content:space-between";
    const input=document.createElement(type==="select"?"select":"input");
    if(type!=="select")input.type=type;
    input.style.cssText="min-width:0;max-width:65%;padding:5px";
    label.append(title,input);root.append(label);return input;
  }
  function actions(...items){
    const row=document.createElement("div");
    row.style.cssText="display:flex;gap:6px;flex-wrap:wrap";
    for(const [name,fn] of items){
      const b=document.createElement("button");b.type="button";b.textContent=name;
      b.className="comfy-btn";
      b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){note.textContent=e.message;}finally{b.disabled=false;updateButtons();}};
      row.append(b);
    }
    root.append(row);
  }
  const base=field("Local API URL"),key=field("API token","password"),mode=field("Tool calls","select");
  key.autocomplete="new-password";
  for(const v of ["auto","native","json"])mode.add(new Option(v,v));
  const help=document.createElement("small");
  help.textContent="Server plaintext storage. Blank keeps the token unless URL changes. Auto tries tools with JSON recovery. JSON skips native calls.";
  root.append(help);
  const limits=document.createElement("details");
  const caption=document.createElement("summary");
  caption.textContent="Agent token budgets";
  const grid=document.createElement("div");
  grid.style.cssText="display:grid;grid-template-columns:1.6fr 1fr 1fr;gap:6px;align-items:center;margin:8px 0";
  const budgets={};
  for(const name of ["Stage","Context","Max reply"]){
    const header=document.createElement("strong");header.textContent=name;grid.append(header);
  }
  for(const [stage,name] of Object.entries({interpreter:"Story translation",director:"Director / edits",
      writer:"Scene writer + LoRAs",reviewer:"Reviewer",catalog:"Catalog translation"})){
    const label=document.createElement("span");label.textContent=name;grid.append(label);
    budgets[stage]={};
    for(const key of ["context","output"]){
      const input=document.createElement("input");
      input.type="number";input.min=key==="context"?"0":"1";input.step="1";input.required=true;
      input.style.cssText="width:100%;min-width:0;padding:5px";
      input.setAttribute("aria-label",name+" "+key+" tokens");
      budgets[stage][key]=input;
      grid.append(input);
    }
  }
  const explanation=document.createElement("small");
  explanation.textContent="Context is a soft budget for input + reply. 0 disables estimation. Input includes tools, excludes image tokens. Max reply limits generated tokens. Set the actual context window in LM Studio. Changes apply to new requests and new catalog jobs.";
  limits.append(caption,grid,explanation);root.append(limits);
  const note=document.createElement("div"),status=document.createElement("small");
  const save=async(clear=false)=>{
    const values={};
    for(const [stage,inputs] of Object.entries(budgets)){
      values[stage]={};
      for(const [key,input] of Object.entries(inputs)){
        if(!input.reportValidity()||!Number.isSafeInteger(input.valueAsNumber))throw Error("Check "+stage+" "+key+" tokens.");
        values[stage][key]=input.valueAsNumber;
      }
    }
    show(await knowledge({action:"configure",budgets:values,base:base.value,key:clear?"":key.value.trim(),clear,
      mode:mode.value,enabled:enabled.checked,encoder:encoder.value,revision:revision.value,translator:translator.value}),true);
    note.textContent="Settings saved.";
  };
  async function connect(){
    await save();
    const res=await api.fetchApi("/sz_toolkit/production/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"models"})});
    const result=await res.json();
    if(!res.ok)throw Error(result.error||"Connection failed");
    note.textContent="Connected · "+result.models.length+" models";
    options.replaceChildren(...result.models.map(v=>new Option(v,v)));
  }
  actions(["Save",()=>save()],["Save & test",connect],["Clear token",async()=>{if(confirm("Clear this server's model API token?"))await save(true); }]);
  root.append(note);
  const enabled=field("Knowledge Base · semantic search","checkbox");
  const encoder=field("Embedding model"),translator=field("Translation model"),revision=field("Encoder revision");
  const options=document.createElement("datalist");options.id="sz-models-"+crypto.randomUUID();
  root.append(options);
  for(const f of [encoder,translator])f.setAttribute("list",options.id);
  translator.placeholder="Chat model ID";
  const hint=document.createElement("small");
  hint.textContent="Save & test lists local model IDs. Use a chat model for translation. Sync may load both models and take time. Change revision when replacing encoder weights.";
  root.append(hint);
  let timer;
  function show(c,fill=false){
    if(fill){
      for(const [k,f] of Object.entries({base,encoder,translator,revision,mode}))f.value=c[k];
      for(const [stage,inputs] of Object.entries(budgets)){
        inputs.context.value=c.budgets?.[stage]?.context??0;
        inputs.output.value=c.budgets?.[stage]?.output??24000;
      }
      key.value="";key.placeholder=c.saved?"Saved on server":"Optional";enabled.checked=c.enabled;
    }
    running=!!c.running;updateButtons();
    status.textContent=c.count+" indexed · "+(c.bytes/1048576).toFixed(2)+" MiB · "+(c.message||"Idle");
    clearTimeout(timer);
    if(c.running)timer=setTimeout(async()=>{
      if(root.isConnected)try{show(await knowledge());}catch(e){status.textContent=e.message;}
    },1200);
  }
  async function start(action){await save();show(await knowledge({action}));}
  actions(["Sync changes",()=>start("sync")],["Rebuild index",()=>start("rebuild")],["Stop",async()=>show(await knowledge({action:"stop"}))],["Refresh",async()=>show(await knowledge())]);
  const syncButtons=Array.from(root.lastElementChild.children).slice(0,3);
  const stopButton=syncButtons[2];
  let running=false;
  function updateButtons(){
    for(const button of syncButtons)button.disabled=button===stopButton?!running:running;
  }
  updateButtons();
  root.append(status);
  const prompts=document.createElement("details");
  const heading=document.createElement("summary");heading.textContent="Edit system prompts";
  const role=document.createElement("select"),body=document.createElement("textarea");
  body.rows=8;body.maxLength=4000;body.style.width="100%";
  const result=document.createElement("small");
  let roles;
  async function edit(action,reset=false){
    try{
      const data=await knowledge({action,reset,role:role.value,text:body.value});
      roles=data.roles;
      if(!role.options.length)for(const id of Object.keys(roles))role.add(new Option(id,id));
      body.value=roles[role.value];
      result.textContent="user/sz-toolkit/agents/"+role.value+".md"+(action==="save_prompt"?" · Saved":"");
    }catch(e){result.textContent=e.message;}
  }
  prompts.ontoggle=()=>{if(prompts.open&&!roles)edit("prompts");};
  role.onchange=()=>{body.value=roles[role.value];result.textContent="user/sz-toolkit/agents/"+role.value+".md";};
  prompts.append(heading,role,body);
  actions(["Save prompt",()=>edit("save_prompt")],["Restore default",()=>{if(confirm("Replace this agent's instructions?"))return edit("save_prompt",true);}]);
  prompts.append(root.lastElementChild,result);
  root.append(prompts);
  knowledge().then(c=>show(c,true)).catch(e=>note.textContent=e.message);
  return root;
}

app.registerExtension({name:"sz.toolkit.connections",settings:[{
  id:"SZToolkit.Connections.Assistant",name:"Models & Knowledge Base",
  category:["SZ Toolkit","Connections","Models & Knowledge Base"],defaultValue:"",type:panel
}]});
