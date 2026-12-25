// Run with Node 24. No real ComfyUI server or browser.
import {registerHooks} from "node:module";
import assert from "node:assert/strict";
import {setImmediate as flush} from "node:timers/promises";
registerHooks({resolve(id,context,next) {
  if(id.endsWith("/scripts/app.js")) return {shortCircuit:true,url:"data:text/javascript,export const app=globalThis.app"};
  if(id.endsWith("/scripts/api.js")) return {shortCircuit:true,url:"data:text/javascript,export const api=globalThis.api"};
  return next(id,context);
}});
class El extends EventTarget {
  children=[];
  style={};
  value="";
  append(...args) {this.children.push(...args);}
  replaceChildren(...args) {this.children=args;}
  setAttribute(key,value){this[key]=value;}
  appendChild(el){this.append(el);}
  add(o){if(!this.children.length)this.value=o.value; this.append(o);}
}
globalThis.document={createElement:()=>new El(),createDocumentFragment:()=>new El(),
  head:new El(), getElementById:()=>null};
globalThis.Option=class {constructor(label,value){this.value=value;}};
let tab, tokenSetting, verifySetting;
globalThis.app={extensionManager:{registerSidebarTab(t){tab=t;}},registerExtension(ext){[tokenSetting,verifySetting]=ext.settings;ext.setup();}};
const rows=[{filename:"a\\b\\local.pt",hash:"abc",model_type:"loras",base_model:"Anima",
  trained_words:["green hair"],tags:["character"],civitai_model_name:"Example",notes:"custom"},
  {filename:"ab/other.pt",model_type:"loras"}];
const calls=[];
globalThis.api={async fetchApi(url,opts){
  calls.push([url,opts]);
  if(url.endsWith("/token"))return Response.json({supported:true,saved:Boolean(opts.body && !JSON.parse(opts.body).remove)});
  if(url.endsWith("/open_folder"))return Response.json({ok:true});
  if(url.endsWith("/sync"))return Response.json({running:true});
  if(url.endsWith("/status"))return Response.json({running:false});
  if(url.startsWith("/sz_toolkit/models/list")) return Response.json({ready:false,models:rows});
  throw Error(url);
}};
const {match,folderLevel,run,bindManagerWheel,request}=await import("../js/models/library.js");
const {progress}=await import("../js/models/sidebar.js");
assert.equal(tab.title,"SZ Models");
assert.deepEqual(tokenSetting.category,["SZ Toolkit","Connections","Civitai API token"]);
const form=tokenSetting.type("token",()=>assert.fail("secret sent to Comfy settings"));
await flush();
const [input,save,remove]=form.children[0].children;
assert.equal(input.type,"password");
input.value="dummy-setting-value";
input.dispatchEvent(new Event("input"));
assert.equal(save.disabled,false);
save.dispatchEvent(new Event("click"));
await flush();
assert.deepEqual(JSON.parse(calls.at(-1)[1].body),{token:"dummy-setting-value"});
assert.equal(input.value,"");
assert.equal(remove.disabled,false);
globalThis.window={confirm:()=>true};
remove.dispatchEvent(new Event("click"));
await flush();
assert.deepEqual(JSON.parse(calls.at(-1)[1].body),{remove:true});
assert.equal(remove.disabled,true);
const storage=new Map();
globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
const host=new El();
tab.render(host);
await flush();
assert.ok(calls.some(([url])=>url.includes("kind=loras&live=1")));
assert.equal(host.children[0].children.at(-1).className,"szm-grid");
assert.deepEqual(folderLevel(rows,"","","").children,[["a",1],["ab",1]]);
assert.deepEqual(folderLevel(rows,"a","","").children,[["b",1]]);
assert.deepEqual(folderLevel(rows,"a/b","","").files,[rows[0]]);
assert.deepEqual(folderLevel(rows,"a","local","").files,[rows[0]]);
assert.deepEqual(folderLevel(rows,"","","Anima").children,[["a",1]]);
const root=host.children[0];
const grid=root.children.at(-1);
function wheel(node, deltaY, opts={}) {
  const event=Object.assign(new Event("wheel",{cancelable:true}),{deltaY,...opts});
  node.dispatchEvent(event);
  return event.defaultPrevented;
}
Object.assign(grid,{scrollHeight:500,clientHeight:100,scrollTop:0});
Object.assign(root,{scrollHeight:250,clientHeight:200,scrollTop:0});
assert(wheel(root,2,{deltaMode:1}));
assert.equal(grid.scrollTop,32);
assert(!wheel(root,-10,{ctrlKey:true}));
assert.equal(grid.scrollTop,32);
wheel(root,-10);
assert.equal(grid.scrollTop,22);
wheel(root,5,{deltaMode:2});
assert.equal(grid.scrollTop,400);
wheel(root,80);
assert.equal(root.scrollTop,0);
const field={scrollHeight:130,clientHeight:100,scrollTop:0};
const detail=Object.assign(new El(),{scrollHeight:600,clientHeight:200,scrollTop:0,closest:()=>field});
bindManagerWheel(detail);
wheel(detail,50);
assert.equal(field.scrollTop,30);
assert.equal(detail.scrollTop,0);
wheel(detail,50);
assert.equal(detail.scrollTop,50);
const click=node=>node.dispatchEvent(new Event("click"));
const byClass=name=>root.children.find(c=>c.className===name);
click(grid.children[0]);
click(grid.children[0]);
assert.equal(byClass("szm-path").children.at(-1).textContent,"b");
click(byClass("szm-path").children[0]);
await flush();
assert.deepEqual(JSON.parse(calls.at(-1)[1].body),{kind:"loras",folder:"a/b"});
assert.equal(grid.children[0].children[0].children[1].className,"szm-move-icon");
const jobMenu=root.children[1].children[0];
assert.equal(jobMenu["aria-label"],"Operation");
assert.equal(jobMenu.value,"smart");
assert.deepEqual(jobMenu.children.map(o=>o.value),["smart","import"]);
assert.equal(root.children[1].children.at(-1).title,"Refresh files from ComfyUI");
assert.equal(root.children.at(-3),byClass("szm-path"));
const modes=root.children.at(-2).children;
assert.equal(modes.length,3);
assert.equal(grid["data-view"],"two");
click(modes[0]);
assert.equal(grid["data-view"],"one");
click(modes[2]);
assert.equal(grid["data-view"],"list");
const [search,base]=byClass("szm-filters").children;
search.value="local";
base.value="Anima";
base.onchange();
grid.scrollTop=94;
grid.dispatchEvent(new Event("scroll"));
click(byClass("szm-types").children[1]);
await flush();
click(byClass("szm-types").children[0]);
await flush();
assert.equal(grid.scrollTop,94);
assert.equal(base.value,"Anima");
assert.equal(search.value,"local");
assert.equal(byClass("szm-path").children.at(-1).textContent,"b");
click(byClass("szm-path").children[1]);
assert.equal(grid.children[0].className,"szm-dir");
click(byClass("szm-types").children[1]);
await flush();
assert(calls.at(-1)[0].includes("kind=checkpoints"));
tab.render(host);
await flush();
const restored=host.children[0];
assert.equal(restored.children.at(-1)["data-view"],"list");
assert.equal(restored.children.find(c=>c.className==="szm-types").children[1]["aria-pressed"],"true");
assert(match(rows[0],"CHAR hair example","a","Anima"));
assert(!match(rows[1],"","a",""));
assert(!match(rows[0],"","a","SDXL"));
assert.match(progress({done:1,total:2,phase:"Scanning",hashed:1}),/1\/2/);
globalThis.window=Object.assign(new EventTarget(),{confirm:()=>false});
await run("smart","loras");
await run("online","loras");
assert(!calls.some(([url])=>url.endsWith("/sync")));
let confirmation;
window.confirm=msg=>{confirmation=msg;return true;};
const jobs=restored.children[1];
click(jobs.children[1]);
await flush();
assert.match(confirmation,/all model types and folders/);
assert.deepEqual(JSON.parse(calls.findLast(([url])=>url.endsWith("/sync"))[1].body),{action:"smart",kind:"all"});
jobs.children[0].value="import";
click(jobs.children[1]);
await flush();
assert.deepEqual(JSON.parse(calls.findLast(([url])=>url.endsWith("/sync"))[1].body),{action:"import",kind:"all"});
const checkDuplicates=restored.children[0].children.find(c=>c.textContent==="Duplicates");
click(checkDuplicates);
await flush();
assert.deepEqual(JSON.parse(calls.findLast(([url])=>url.endsWith("/sync"))[1].body),{action:"scan",kind:"all"});
const maintenance=verifySetting.type();
click(maintenance.children[0]);
await flush();
assert.deepEqual(JSON.parse(calls.findLast(([url])=>url.endsWith("/sync"))[1].body),{action:"verify",kind:"all"});
const {fetchCivitaiLoras}=await import("../js/prompt/pc/civitai_toolkit.js");
assert.equal((await fetchCivitaiLoras()).models[0].notes,"custom");
const {fetchCivitaiLocalModels,getCachedLoraMeta}=await import("../js/lora/ullc/civitai_toolkit_info.js");
await fetchCivitaiLocalModels();
assert.equal(getCachedLoraMeta("a/b/local.pt").hash,"abc");
assert(calls.every(([url])=>url.startsWith("/sz_toolkit/models/")));
const originalFetch=api.fetchApi, originalError=console.error;
const messages=[];
try {
  console.error=(...args)=>messages.push(args);
  api.fetchApi=async()=>new Response("private response",{status:403});
  await assert.rejects(request("token?private-query",{token:"private value"}));
  assert.deepEqual(messages,[["[SZ Models] Request failed","token",403]]);
} finally {
  api.fetchApi=originalFetch;
  console.error=originalError;
}
const {movePicker,duplicateReport}=await import("../js/models/organization.js");
{
  const area=new El();
  area.classList={add(){}};
  const source={...rows[0],filename:"a\\local.pt"};
  let moved,closed=false,submitted;
  const original=api.fetchApi;
  api.fetchApi=async(url,opts)=>{
    if(url.endsWith("/move_folders")){
      const {folder="a"}=JSON.parse(opts.body);
      return Response.json({folder,root:"/models/loras",folders:folder?[]:["empty"]});
    }
    if(url.endsWith("/move")){
      submitted=JSON.parse(opts.body);
      return Response.json({filename:"empty/people/local.pt"});
    }
    if(url.endsWith("/duplicates"))return Response.json({groups:[
      {hash:"abc",size:2048,files:[source,{...source,filename:"second/file.pt"}]}]});
    return original(url,opts);
  };
  movePicker(area,{close(){closed=true;}},source,file=>moved=file);
  await flush();
  const [,,crumbs,dirs,extra,dest,,,actions]=area.children;
  assert.ok(actions.children[1].disabled);
  click(crumbs.children[0]);await flush();
  click(dirs.children[0]);await flush();
  extra.value="people";extra.oninput();
  assert.match(dest.textContent,/empty\/people\/local.pt/);
  click(actions.children[1]);await flush();
  assert.ok(closed);
  assert.equal(moved,"empty/people/local.pt");
  assert.deepEqual(submitted,{kind:"loras",sha:"abc",filename:source.filename,folder:"empty",new_folder:"people"});
  area.replaceChildren();
  let selected;
  const dispose=duplicateReport(area,m=>selected=m);
  await flush();
  const [summary,,search,,groups]=area.children;
  assert.match(summary.textContent,/1 group.*1 extra copy.*2.00 KiB/);
  click(groups.children[0].children[3].children[0]);
  assert.equal(selected.filename,"second/file.pt");
  search.value="unknown";search.oninput();
  assert.match(summary.textContent,/0 groups/);
  dispose();
  api.fetchApi=original;
}
const {tagPicker,formattedDescription,triggerGroups,compatibilityBlock,rescanFile,readTrainingTags}=await import("../js/models/details.js");
assert.equal(compatibilityBlock({}),null);
assert.equal(compatibilityBlock({compatibility:{architecture:"SDXL"}}),null);
const compat=compatibilityBlock({model_type:"loras",compatibility:{architecture:"Anima",blocks:28,native:28,targets:[40,52]}});
assert.equal(compat.children[0].textContent,"Anima Adapter");
assert.equal(compat.children[1].children.length,2);
assert.equal(compat.children[1].children[0].children[1].textContent,"28");
assert.equal(compat.children[1].children.at(-1).children[1].textContent,"40, 52");
const picker=new El();
picker.classList={add(name){picker.className=name;}};
let copied;
Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{copied=text;}}});
tagPicker(picker,[["blue eyes",8],["coat",3],["hat",1]]);
const [filter,controls,cloud]=picker.children;
assert.equal(picker.className,"szm-training");
Object.assign(cloud,{scrollTop:0,scrollHeight:400,clientHeight:100});
Object.assign(picker,{scrollTop:0,scrollHeight:600,clientHeight:200});
assert(wheel(picker,60));
assert.equal(cloud.scrollTop,60);
wheel(picker,400);
wheel(picker,40);
assert.equal(cloud.scrollTop,300);
assert.equal(picker.scrollTop,0);
wheel(picker,-20);
assert.equal(cloud.scrollTop,280);
assert(controls.children[1].disabled);
click(cloud.children[1]);
filter.value="eyes";
filter.oninput();
assert.equal(cloud.scrollTop,0);
assert.equal(cloud.children.length,1);
click(cloud.children[0]);
click(controls.children[1]);
assert.equal(copied,"coat, blue eyes");
click(controls.children[2]);
assert.equal(copied,"blue eyes, coat, hat");
click(controls.children[3]);
assert(controls.children[1].disabled);
assert(match({filename:"a", user_groups:["green hair, golden eyes"]}, "golden eyes"));
const [header,first,second]=triggerGroups(["one, red","two, blue"]).children;
const [,number,allGroups,selectedGroups]=header.children;
assert(selectedGroups.disabled);
click(second.children[0]);
click(first.children[0]);
assert.equal(number.textContent,"2 / 2");
click(selectedGroups);
assert.equal(copied,"two, blue, one, red");
click(first.children[0]);
click(selectedGroups);
assert.equal(copied,"two, blue");
click(allGroups);
assert.equal(copied,"one, red, two, blue");
click(second.children[0]);
assert(selectedGroups.disabled);
const create=document.createElement;
const textNode={nodeType:3,data:"safe"};
document.createElement=tag=>tag==="template"?{content:{childNodes:[
  {localName:"script",childNodes:[textNode]},
  {localName:"strong",childNodes:[textNode]},
  {localName:"a",getAttribute:()=>"javascript:alert(1)",childNodes:[textNode]}
]}}:create(tag);
{
  const prev=api.fetchApi, seen=[], filename="custom/retrained.safetensors";
  try{
    api.fetchApi=async(url,opts)=>{
      const path=new URL(url,"http://localhost");
      if(url.endsWith("/sync")){
        assert.deepEqual(JSON.parse(opts.body),{action:"verify",filename,kind:"loras"});
        seen.push("verify");
        return Response.json({running:true});
      }
      if(url.endsWith("/status"))return Response.json({phase:"Complete",hashed:1,errors:0,running:false});
      if(path.pathname.endsWith("/list"))return Response.json({models:[{filename,hash:"new"}]});
      assert.ok(path.pathname.endsWith("/training_tags"));
      assert.equal(path.searchParams.get("filename"),filename);
      const sha=path.searchParams.get("sha");
      seen.push(sha);
      return sha==="new"?Response.json({tags:[["fresh",4]]}):new Response("File changed. Scan its folder again.",{status:400});
    };
    const result=await readTrainingTags("loras","old",filename,()=>rescanFile("loras",filename));
    assert.deepEqual(result.tags,[["fresh",4]]);
    assert.deepEqual(seen,["old","verify","new"]);
    await assert.rejects(readTrainingTags("loras","old",filename,async()=>({hash:"old"})),/File changed/);
    assert.deepEqual(seen.slice(3),["old","old"]);
    api.fetchApi=async()=>new Response("Cannot read training tag metadata.",{status:400});
    await assert.rejects(readTrainingTags("loras","old",filename,()=>assert.fail()),/Cannot read/);
  }finally{api.fetchApi=prev;}
}
const safe=formattedDescription("test");
assert.equal(safe.children.length,2);
assert.equal(safe.children[0].children[0],"safe");
assert.equal(safe.children[1].href,undefined);
document.createElement=create;
console.log("Sidebar, local filters, metadata-only scope and offline node integration passed");
