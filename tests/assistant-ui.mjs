import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {setImmediate as flush} from "node:timers/promises";
import {project} from "../js/production/project.js";
registerHooks({resolve(id,c,next){
  if(id.endsWith("/dialog.js"))return {shortCircuit:true,url:"data:text/javascript,export const openDialog=opts=>globalThis.openTestDialog(opts)"};
  if(id.endsWith("/scripts/app.js"))return {shortCircuit:true,url:"data:text/javascript,export const app=globalThis.app"};
  if(id.endsWith("/scripts/api.js"))return {shortCircuit:true,url:"data:text/javascript,export const api=globalThis.api"};
  return next(id,c);
}});
class El extends EventTarget{
  classList={toggle(){}};
  focus(){}
  children=[];style={};value="";dataset={};
  constructor(tag){super();this.tag=tag;}
  click(){if(!this.disabled)this.dispatchEvent(new Event('click'));}
  setAttribute(k,v){this[k]=v;}
  prepend(x){this.children.unshift(x);}
  appendChild(x){this.append(x);}
  append(...items){this.children.push(...items);}
  add(item){if(!this.children.length)this.value=item.value;this.append(item);}
  replaceChildren(...items){this.children=items;}
  removeAttribute(k){delete this[k];}
  querySelector(k){return this.children.find(x=>x.tag===k);}
  all(){return [this,...this.children.flatMap(x=>x?.all?.()??[])];}
}
globalThis.document={createElement:tag=>new El(tag),addEventListener(){},getElementById:()=>null,head:new El("head")};
globalThis.window=globalThis;
globalThis.app={registerExtension(){}};
globalThis.Option=class{constructor(name,value){this.value=value;}};
globalThis.confirm=()=>true;
const storage=new Map(),temperatures=[];
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
let popup;
globalThis.requestAnimationFrame=fn=>fn();
globalThis.openTestDialog=opts=>{
  assert.ok(opts.nested);
  popup=new El("div");
  opts.render(popup,{close(){popup=null;}});
};
globalThis.fetch=async url=>Response.json(url.endsWith("/categories")?
  {ok:true,categories:[{name:"Clothes/Coast",count:1},{name:"Weather/Rain",count:2}]}:
  {presets:[{title:"Keeper",category:"Clothes/Coast",positive:"navy coat",negative:"red"}]});
const byId=new Map();
let working,planned=0;
globalThis.api={addEventListener(){},async fetchApi(url,opts){
  if(url.includes("/models/list"))return Response.json({models:[]});
  const payload=JSON.parse(opts.body);
  if(url.endsWith("/knowledge"))return Response.json({mode:"auto",enabled:false});
  if(payload.working){
    if(payload.state)byId.set(payload.working,working=payload.state);
    return Response.json({state:byId.get(payload.working)??null});
  }
  if(payload.tools?.[0]?.function.name==="plan_prompt"){
    planned++;
    return Response.json({tool_calls:[{function:{name:"plan_prompt",arguments:JSON.stringify({write:["p3"],presets:["P1"],beats:["Walk to pier"],continuity:[{shot:1,subject:"Pier",category:"Weather",show:"drizzle",avoid:"snow"}]})}}]});
  }
  if(payload.action==="models")return Response.json({models:["gemma"]});
  if(payload.action==="tokens")return Response.json({counts:payload.texts.map(()=>420)});
  if(payload.messages?.[0]?.content?.startsWith("Map the user's edit"))return Response.json({content:JSON.stringify({edits:[{shot:1,direction:"Add a boat"}]})});
  assert.match(JSON.stringify(payload.messages),/Walk to pier/);
  temperatures.push(payload.temperature);
  return Response.json({content:JSON.stringify({title:"Pier",notes:"Morning",p2:"coat",p3:JSON.stringify(payload.messages).includes("Add a boat")?"boat":"mist"})});
}};
const {assistant}=await import("../js/production/assistant.js");
const node={id:17,type:"SZProducer",graph:{id:"workflow-17"}};
node.graph.nodes=[{id:12,type:"SZPromptManager",graph:node.graph,inputs:[{name:"producer",type:"SZ_PROJECT",link:0}],getInputNode:()=>node,
  widgets:[{name:"blocks_data",value:JSON.stringify(["Master","Clothes","Scene"].map((title,i)=>({id:"g"+i,title,positive:"initial"})))}]}];
const sizes=["width","height"].map((name,i)=>({id:"f"+i,type:"INT",name,value:512,min:64,max:4096,targets:[{id:7,name,label:"Latent #7"}]}));
node.graph.nodes.push({...node.graph.nodes[0],id:33,type:"SZValuePresets",szpFields:()=>sizes,widgets:[]});
const rail=new El(),main=new El(),side=new El(),foot=new El(),p=project();
let done=false;
const dispose=assistant({node,q:{p},rail,main,side,foot,finish:()=>done=true});
await flush();await flush();
const find=txt=>[rail,main,side,foot].flatMap(x=>x.all()).find(v=>v.textContent===txt);
const click=async txt=>{find(txt).dispatchEvent(new Event("click"));await flush();await flush();};
await click("Connect");
assert.ok(find("Model instructions"));
const temp=rail.all().find(x=>x.placeholder==="Temperature");
assert.equal(+temp.value,0.55);
temp.valueAsNumber=0;temp.onchange();
const count=main.all().find(x=>x.type==="number");
count.value="1";count.onchange();
const story=main.all().find(x=>x.tag==="textarea");story.value="A keeper at the pier 1024x1536";story.oninput();
await click("Create storyboard");
await click("#33 → Latent #7 · 512×512 → 1024×1536");
assert.ok(main.all().includes(find("Start drafting")));
assert.equal(temperatures.length,0);
assert.equal(planned,1);
assert.ok(find("Suggested · Clothes/Coast / Keeper"));
assert.ok(find("🔒 Locked"));
await click("+ Pair");
assert.ok(!popup.all().some(x=>x.textContent==="Clothes"));
popup.all().find(x=>x.textContent==="Weather").click();
assert.ok(main.all().some(x=>x.placeholder==="Pair name"&&x.value==="Weather"));
await click("+ Pair");
assert.ok(!popup.all().some(x=>x.textContent==="Weather"));
popup.all().find(x=>x.tag==="input").value="Camera";
popup.all().find(x=>x.textContent==="Add").click();
assert.ok(main.all().some(x=>x.placeholder==="Pair name"&&x.value==="Camera"));
await click("Back");
await click("Create storyboard");
await click("#33 → Latent #7 · 512×512 → 1024×1536");
const coat=main.all().find(x=>x.value==="navy coat");
coat.value="dark blue coat";coat.oninput();
const weather=main.all().find(x=>x.value==="drizzle");
weather.value="rain";weather.oninput();
await click("Start drafting");
assert.ok(find("Scene · positive · text"));
assert.ok(!find("Clothes · positive · text"));
assert.equal(working.scenes.length,1);
assert.deepEqual(working.beats,["Walk to pier"]);
assert.equal(working.continuity[0].show,"rain");
assert.equal(working.scenes[0].continuity[0].avoid,"snow");
assert.ok(find("Qwen · 420 / 420 tokens (+ / −) · Above target"));
await click("Add scenes to Producer");
await click("Confirm changes");
assert.ok(done);
assert.deepEqual(p.scenes[0].overrides[33].fields,{f0:{value:1024},f1:{value:1536}});
assert.equal(p.scenes[0].overrides[12].groups.g2.positive,"mist");
assert.equal(Object.values(p.scenes[0].overrides[12].groups).find(g=>g.title==="Continuity").negative,"snow");
assert.equal(p.scenes[0].overrides[12].groups.g1.positive,"dark blue coat");
assert.equal(p.scenes[0].overrides[12].groups.g1.negative,"red");
dispose();
const {drafts,saveDraft,loadDraft,cloneDraft,recover}=await import("../js/production/assistant_state.js");
const {templatePlan,fromPlan}=await import("../js/production/project.js");
const draft=drafts.get(p.scenes);
assert.ok(byId.has(p.id));
assert.ok(!JSON.stringify(p).includes(story.value));
const rebooted=structuredClone(p);
storage.delete("SZToolkit.Assistant.recovery");
const mount=prod=>assistant({node,q:{p:prod},rail,main,side,foot,finish:()=>{}});
const closeReboot=mount(rebooted);
await flush();
assert.equal(drafts.get(rebooted.scenes).story,story.value);
assert.ok(find("Apply changes (0)").disabled);
const revised=main.all().find(x=>x.tag==="textarea");
revised.value="Changed before closing";revised.oninput();
closeReboot();
const reloaded=structuredClone(p);
const closeReload=mount(reloaded);
await flush();
assert.equal(drafts.get(reloaded.scenes).story,revised.value);
closeReload();
assert.equal((await recover(p)).scenes[0].applied,draft.scenes[0].applied);
draft.memory=[{query:"Alice",filename:"alya.safetensors"}];
draft.token="secret";
let stored;
const original=api.fetchApi;
api.fetchApi=async(url,opts)=>{
  const data=JSON.parse(opts.body);
  if(data.state){stored=data.state;return Response.json({id:"test"});}
  assert.equal(data.id,"test");
  return Response.json({state:stored});
};
const entry=templatePlan(p);
await saveDraft(p,entry);
const copy=fromPlan(entry);
cloneDraft(p,copy);
drafts.get(copy.scenes).memory.length=0;
assert.equal(draft.memory.length,1);
const restored=fromPlan(entry);
const saved=await loadDraft(restored);
assert.equal(saved.story,story.value);
assert.equal(saved.continuity[0].show,"rain");
assert.equal(saved.scenes[0].continuity[0].avoid,"snow");
assert.deepEqual(saved.memory,draft.memory);
assert.ok(!JSON.stringify(stored).includes("secret"));
assert.equal(saved.scenes[0].applied,restored.scenes[0].assistantShot);
drafts.set(restored.scenes,saved);
api.fetchApi=original;
const slot=restored.scenes[0].slots[0];
slot.takes.push({id:"keep"});
const closeAgain=assistant({node,q:{p:restored},rail,main,side,foot,finish:()=>{}});
assert.ok(find("Apply changes (0)").disabled);
let release;
const waiting=new Promise(resolve=>release=resolve);
api.fetchApi=async(url,opts)=>{
  if(JSON.parse(opts.body).messages)await waiting;
  return original(url,opts);
};
await click("Regenerate");
assert.ok(find("Regenerating shot… Stop to keep the previous version."));
assert.ok(!main.all().some(x=>x.value==="mist"));
await click("Stop");
release();await flush();await flush();
assert.ok(main.all().some(x=>x.value==="mist"));
assert.ok(!find("Regenerating shot… Stop to keep the previous version."));
temperatures.length=1;
api.fetchApi=original;
await click("Regenerate");
await click("Apply changes (1)");
await click("Confirm changes");
assert.deepEqual(temperatures,[0,0]);
assert.equal(restored.scenes.length,1);
assert.equal(restored.scenes[0].overrides[12].groups.g1.positive,"dark blue coat");
assert.deepEqual(restored.scenes[0].slots[0].takes,[{id:"keep"}]);
assert.equal(saved.scenes[0].changed,false);
const command=main.all().find(x=>x.placeholder?.includes("Ask Director"));
command.value="Put a boat in shot 1";
await click("Preview edit");
await click("Draft edits");
assert.equal(saved.scenes[0].values.p3,"boat");
await click("Undo");assert.equal(saved.scenes[0].values.p3,"mist");
await click("Redo");assert.equal(saved.scenes[0].values.p3,"boat");
closeAgain();
node.graph.nodes.push({...node.graph.nodes[0],id:15,type:"SZLoRALoader",widgets:[{name:"loras_data",value:JSON.stringify([{lora:"style/turbo.safetensors",civitaiName:"Turbo Style",coverPath:"/sz_toolkit/models/cover/turbo"}])}]});
const other=project();
const end=assistant({node,q:{p:other},rail,main,side,foot,finish:()=>{}});
await flush();await flush();
assert.equal(drafts.get(other.scenes).story,"");
assert.ok(!rail.all().some(x=>x.textContent==="Turbo Style"||x.className==="lora-pin"));
assert.equal(find("Ask me")["aria-pressed"],"true");
await click("Auto");
assert.equal(drafts.get(other.scenes).loraMode,"auto");
await click("Ask me");
const amountOther=main.all().find(x=>x.type==="number");
amountOther.value="1";amountOther.onchange();
const input=main.all().find(x=>x.tag==="textarea");
input.value="A keeper 1024x1536";input.oninput();
api.fetchApi=async(url,opts)=>{
  if(url.includes("/models/list"))return Response.json({models:Array.from({length:35},(_,i)=>({
    filename:"keeper"+i+".safetensors",notes:i===18?"Harbor lights":"",
    ...(i===32?{civitai_model_name:"Pier at sunset",local_cover_path:"/cover/sunset.webp"}:{})
  }))});
  const payload=JSON.parse(opts.body);
  if(payload.messages){
    if(JSON.stringify(payload.messages).includes("Local search data:"))
      return Response.json({content:JSON.stringify({title:"Pier",notes:"Morning",p2:"coat",p3:"mist",loras:[]})});
    return Response.json({content:'{"query":"keeper"}'});
  }
  return original(url,opts);
};
await click("Create storyboard");
await click("#33 → Latent #7 · 512×512 → 1024×1536");
await click("Start drafting");
assert.ok(main.all().includes(find("Skip this search")));
const chooseFile=name=>main.all().find(x=>x.className==="tile stack assistant-match"&&x.children.some(c=>c.textContent===name)).click();
chooseFile("keeper0.safetensors");
assert.ok(find("35 matches"));
await click("Browse all");
const firstMatch=main.all().find(x=>x.className==="tile stack assistant-match");
assert.equal(firstMatch.title,"keeper32.safetensors");
assert.ok(firstMatch.children.some(c=>c.textContent==="Pier at sunset"));
assert.ok(firstMatch.all().some(c=>c.tag==="img"&&c.src?.endsWith("/cover/sunset.webp")));
firstMatch.click();
assert.ok(find("Pier at sunset ×"));
firstMatch.click();
const filter=main.all().find(x=>x.placeholder?.startsWith("Search names"));
filter.value="bor lig";filter.oninput();
assert.ok(find("1 matches"));
assert.ok(find("keeper18.safetensors"));
chooseFile("keeper18.safetensors");
await click("Use selected");
const state=drafts.get(other.scenes);
assert.deepEqual(state.scenes[0].loras.map(v=>v.filename),["keeper0.safetensors","keeper18.safetensors"]);
assert.equal(state.memory.length,2);
await click("Edit shot LoRAs");
chooseFile("keeper1.safetensors");
await click("Use selected");
assert.equal(state.scenes[0].loras.length,3);
await click("+ LoRAs for all shots");
chooseFile("keeper2.safetensors");
chooseFile("keeper3.safetensors");
await click("Use selected");
assert.equal(working.pins["15"].length,2);
await click("Edit shot LoRAs");
await click("Stop");
assert.equal(find("Skip this search"),undefined);
end();
console.log("Assistant UI connect, template fields, draft and commit passed");
const {blend,interpret}=await import("../js/production/knowledge_client.js");
const ru={story:"Алиса у маяка"};
const brief=await interpret(ru,async()=>({content:"Russian\nАлиса at the lighthouse"}),()=>{},new AbortController().signal);
assert.equal(brief.language,"Russian");
assert.equal((await interpret(ru,()=>assert.fail(),()=>{})).story,brief.story);
const found=blend("silver hair",[{filename:"alya",hash:"a"}],[],[{file:"alya",hash:"a"},{file:"stale"}]);
assert.equal(found.length,1);assert.equal(found[0].name,"alya");
const {dimensions,assignSize}=await import("../js/production/assistant_actions.js");
const targets=[node.graph.nodes[1]];
const selected=dimensions("1024×1536",targets,p)[0];
targets[0].properties={szParameterLayout:{locked:["f0"]}};
assert.throws(()=>assignSize([{}],selected,dimensions("1024×1536",targets,p)),/locked/);

api.fetchApi=original;
delete targets[0].properties;
const {parkedSessions}=await import("../js/production/project.js");
const next=project(),qid=next.id;
next.scenes[0].name="Keep old";
const q={p:next,reset(){}};
const closeNew=assistant({node,q,rail,main,side,foot,finish:()=>{}});
await flush();await flush();
const toggle=foot.all().find(x=>x.children?.includes("Decide for me")).querySelector("input");
toggle.checked=true;toggle.onchange();
const newStory=main.all().find(x=>x.tag==="textarea");
newStory.value="A keeper at the pier";newStory.oninput();
const n=main.all().find(x=>x.type==="number");
n.value="1";n.onchange();
await click("Create storyboard");
await new Promise(r=>setTimeout(r,20));
await click("Replace storyboard");
assert.notEqual(next.id,qid);
assert.equal(next.scenes.length,1);
assert.equal(next.scenes[0].name,"Pier");
assert.equal(parkedSessions()[0].plan.scenes[0].name,"Keep old");
assert.equal(parkedSessions()[0].plan.id,qid);
closeNew();
console.log("Director edits, translation, LoRA retrieval, size binding and parked replacement passed");
const {withFixed}=await import("../js/production/assistant_plan.js");
const {promptLayout,shotEdits}=await import("../js/production/assistant_core.js");
const layout=withFixed(promptLayout([{id:"a",title:"Character",positive:"Old"}],null),
  {prompt:"12",picks:new Map(),fixed:{prompt:"12",disabled:["a"],values:{}}});
assert.ok(!layout.fields.some(f=>f.selected));
assert.equal(shotEdits(layout,{values:{}}).a.enabled,false);
{
  const producer=project(), close=mount(producer);
  await flush();await flush();
  const draft=drafts.get(producer.scenes);
  const initial=JSON.stringify(producer);
  const input=main.all().find(x=>x.placeholder?.startsWith("Describe the story"));
  input.value="Walk along the coast";input.oninput();
  let published;
  api.fetchApi=async(url,opts)=>{
    if(!url.endsWith("/mcp/control"))return original(url,opts);
    const msg=JSON.parse(opts.body);
    assert.equal(msg.production,producer.id);
    assert.equal(msg.workflowId,"workflow-17");
    assert.equal(msg.producerId,"17");
    if(msg.action==="status")return Response.json(published?
      {active:true,same:true,session:"test",name:"Live",count:1,requested:18,frames_per_scene:3,
       expires:1000,activity:{tool:"put_scene",at:100,ok:true}}:{active:false});
    if(msg.action==="share"){
      published=msg;
      return Response.json({active:true,same:true,session:"test",count:0,requested:4,expires:1000,config:{}});
    }
    assert.equal(msg.action,"read");
    return Response.json({revision:"one",requested:18,frames_per_scene:3,binding:published.binding,
      size:{width:1024,height:1536,target:"33/7"},memory:[{shot:1,subject:"Sky",category:"weather",show:"mist",avoid:"rain"}],
      scenes:[{title:"Harbour",notes:"At dawn",values:{p2:"",p3:"boats"},inherit:["p2"],loras:[]}]});
  };
  await click("MCP");
  await click("Share production");
  const hint=main.all().find(x=>x.placeholder==="Optional agent hint for this pair");
  hint.value="Lens and lighting";hint.oninput();
  await click("Start sharing");
  assert.equal(published.context.fields[0].hint,hint.value);
  assert.equal(published.context.story,input.value);
  assert.deepEqual(published.context.fields.filter(f=>f.selected).map(f=>f.key),["p2","p3"]);
  assert.ok(!JSON.stringify(published.context).includes("safetensors"));
  assert.deepEqual(published.context.targets,["33/7"]);
  assert.equal(find("Review draft").hidden,true);
  await new Promise(resolve=>setTimeout(resolve,2200));
  assert.equal(find("Review draft").hidden,false);
  assert(main.all().some(e=>e.textContent?.includes("1 / 18 shots × 3 frames")));
  assert(main.all().some(e=>e.textContent?.includes("put_scene")));
  await click("Review draft");
  assert.equal(draft.scenes.length,0);
  assert.ok(find("Import draft"),draft.status);
  await click("Import draft");
  assert.equal(draft.count,18);
  assert.equal(draft.scenes[0].title,"Harbour");
  assert.equal(draft.scenes[0].continuity[0].show,"mist");
  assert.equal(JSON.stringify(producer),initial);
  await click("Add scenes to Producer");
  await click("Confirm changes");
  assert.equal(producer.scenes[0].slots.length,3);
  assert.equal(producer.scenes[0].overrides[12].groups.g1,undefined);
  assert.equal(producer.scenes[0].overrides[12].groups.g2.positive,"boats");
  assert.deepEqual(producer.scenes[0].overrides[33].fields,{f0:{value:1024},f1:{value:1536}});
  assert.ok(!JSON.stringify(producer).includes("Walk along the coast"));
  close();
  api.fetchApi=original;
  console.log("MCP field review, import, isolation and Apply passed");
}
