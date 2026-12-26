import assert from "node:assert/strict";
import {direct,damagedShot,buildScenes,search,readDraft,promptLayout,composed} from "../js/production/assistant_core.js";
import {project,promptGroups,controls,setFrames,sceneLoras,fromPlan,templatePlan} from "../js/production/project.js";

const models=[{filename:"cast/keeper.safetensors",trained_words:["red coat"],base_model:"test"},
  {filename:"style.safetensors",trained_words:["light"]}];
assert.equal(search(models,"red_coat")[0].id,"L0");
assert.equal(readDraft('Draft:\n```json\n{"title":"Маяк"}\n```').title,"Маяк");
const cast=[{filename:"Malice.safetensors"},{filename:"Alice.safetensors"},
  {filename:"alisa_mikhailovna_kujou-roshidere.safetensors",hash:"alya",trained_words:["Alya"]}];
assert.equal(search(cast,"Алиса Михайловна")[0].id,"L2");
assert.equal(search(cast,"Alice Mikhailovna")[0].id,"L2");
assert.ok(!search(cast,"Alice").some(m=>m.id==="L0"));
const scenes=[],log=[];
const options={story:"A lighthouse keeper",count:2,scenes,native:true,models,
  signal:new AbortController().signal,progress:v=>log.push(v)};
const call=(name,args)=>({tool_calls:[{id:"id",type:"function",function:{name,arguments:JSON.stringify(args)}}]});
const shot={title:"Morning",notes:"At sea",positive:"fog, ship",loras:["L0"]};
const memory=[];
for(const i of [0,1]){
  const replies=[call("search_loras",{query:"Alice"}),call("add_scene",{...shot,loras:[i?"L0":"L2"]})];
  const replacement=[];
  await direct({...options,scenes:replacement,models:i?[...cast].reverse():cast,memory,
    redo:{index:0,original:shot,following:[{...shot,title:"Next scene"}],direction:"night"},
    choose:async(query,list)=>{assert.equal(i,0);return list.find(m=>m.id==="L2");},
    ask:async payload=>{
      assert.match(JSON.stringify(payload.messages),/Next scene/);
      return replies.shift();
    }});
  assert.equal(replacement.length,1);
  assert.equal(replacement[0].loras[0].hash,"alya");
  assert.equal(memory.length,1);
}
const responses=[call("search_loras",{query:"keeper"}),call("add_scene",shot),
  call("add_scene",{...shot,title:"Pier",positive:"dock, red coat"})];
await direct({...options,ask:async payload=>{
  if(responses.length===2){
    assert.match(JSON.stringify(payload.messages),/red coat/);
    assert.equal(payload.messages.at(-1).role,"tool");
    assert.equal(payload.messages.at(-1).tool_call_id,"id");
  }
  return responses.shift();
}});
assert.equal(scenes.length,2);
assert.equal(scenes[1].loras[0].filename,models[0].filename);
const p=project();
setFrames(p,null,3);
const stack=[{lora:"original",enabled:true,strengthModel:0.4}];
const added=buildScenes(p,scenes,11,12,stack);
assert.equal(p.scenes.length,1);
assert.equal(added[0].slots.length,3);
assert.equal(stack.length,1);
assert.deepEqual(added[0].overrides[12].entries.map(v=>v.lora),[models[0].filename]);
assert.equal(promptGroups([],added[0].overrides[11],true)[0].positive,"fog, ship");
const owner={type:"SZProducer",graph:{}};
owner.graph.nodes=[{id:11,type:"SZPromptManager",graph:owner.graph,inputs:[{name:"producer",type:"SZ_PROJECT",link:1}],getInputNode:()=>owner}];
assert.deepEqual(Object.keys(controls(owner,p,added[0])),["11"]);
assert.throws(()=>buildScenes(p,scenes,11,null),/Loader/);
{
  const plan=project(),type="SZLoRALoader";
  const wired={...owner.graph.nodes[0],id:12,type};
  owner.graph.nodes.push(wired);
  const turbo={lora:"Speed\\Turbo.safetensors",enabled:false,strengthModel:0.4,strengthClip:0.5};
  plan.scenes=buildScenes(plan,Array.from({length:15},(_,i)=>({...shot,loras:[{filename:"cast/"+i}]})),11,12,[turbo]);
  // Simulate saved Assistant shots from before the stack cleanup.
  for(const s of plan.scenes)s.overrides[12].entries.unshift({...turbo});
  const before=JSON.stringify(plan.scenes);
  const shared=plan.overrides[12]={type,entries:[{...turbo,lora:"speed/turbo.safetensors",enabled:true,strengthModel:0.75}]};
  const get=(prod,i)=>controls(owner,prod,prod.scenes[i])[12];
  for(let i=0;i<15;i++){
    const result=get(plan,i);
    assert.equal(result.explicitStack,true);
    assert.equal(result.entries.length,2);
    assert.deepEqual(result.entries[0],shared.entries[0]);
    assert.equal(result.entries[1].lora,"cast/"+i);
    assert.equal(result.entries[1].enabled,true);
  }
  assert.equal(JSON.stringify(plan.scenes),before);
  shared.entries.push({lora:"new",enabled:true,strengthModel:0.3});
  const local=plan.scenes[0].overrides[12];
  const edit=sceneLoras(shared,local);
  edit.entries[0].enabled=false;
  edit.save(edit.entries[0]);
  shared.entries[1].strengthModel=0.85;
  const restored=fromPlan(templatePlan(plan));
  assert.equal(get(restored,0).entries[0].enabled,false);
  assert.equal(get(restored,1).entries[0].enabled,true);
  assert.equal(get(restored,0).entries[2].strengthModel,0.85);
  shared.entries[0].enabled=false;
  assert.equal(get(plan,1).entries[0].enabled,false);
  shared.entries.pop();
  assert.equal(get(plan,1).entries.length,2);
  local.enabled=false;
  assert.equal(get(plan,0),undefined);
  owner.graph.nodes.pop();
}
{
  const fixed=[];
  await direct({...options,count:1,scenes:fixed,models:[],pinned:models,
    ask:async req=>{
      assert.match(req.messages[0].content,/red coat/);
      assert.ok(!req.tools.some(t=>t.function.name==="search_loras"));
      return call("add_scene",{...shot,loras:[]});
    }});
  assert.deepEqual(fixed[0].loras,models);
  const files=buildScenes(p,fixed,11,12,[...stack,{lora:models[0].filename,strengthModel:0.6}])[0].overrides[12].entries;
  assert.equal(files.length,2);
  assert.equal(files[0].strengthModel,0.6);
  assert.ok(files.every(m=>m.enabled));
}
const json=[];
await direct({...options,native:false,models:[],count:1,scenes:json,reference:"data:image/webp;base64,abc",
  ask:async req=>{
    assert.equal(req.tools,undefined);
    assert.equal(req.messages[1].content[1].type,"image_url");
    return {content:JSON.stringify({...shot,loras:[]})};
  }});
assert.equal(json[0].title,shot.title);
await assert.rejects(direct({...options,scenes:[],ask:async()=>call("add_scene",shot)}),/IDs from search/);
await assert.rejects(direct({...options,scenes:[],ask:async()=>call("delete_all",{})}),/Unsupported tool/);
{
  const base=[
    {id:"m",title:"Master",positive:"master",negative:"bad"},
    {id:"person",title:"Character",positive:"old",negative:"keep",loadedTitle:"old preset",linkedLoras:[{lora:"old"}]},
    {id:"clothes",title:"Одежда",positiveTagMode:true,positive:"dress",positiveMuted:["blue"]},
    {id:"set",title:"Scene",positive:"park"}
  ];
  const layout=promptLayout(base,{groups:{m:{positive:"shared master"}}});
  const scenes=[];
  await direct({...options,count:1,layout,scenes,models:[],profile:{system:"Use short phrases",limit:256},
    ask:async payload=>{
      assert.match(payload.messages[0].content,/shared master/);
      assert.match(payload.messages[0].content,/Use short phrases/);
      assert.equal(payload.tools[0].function.parameters.properties.p1,undefined);
      assert.match(payload.tools[0].function.parameters.properties.p3.description,/tags/);
      return call("add_scene",{title:"Shot",notes:"Test",p1:"ignore",p2:"keeper",p3:"coat",p4:"sea",n2:"ignore"});
    }});
  assert.deepEqual(composed(layout,scenes[0]),["shared master, keeper, coat, sea","bad, keep"]);
  const [s]=buildScenes(p,scenes,11,12,[...stack,{lora:"another",enabled:true,szLink:{}}],layout,["another"]);
  const edits=s.overrides[11].groups;
  assert.deepEqual(Object.keys(edits),["person","clothes","set"]);
  assert.deepEqual(edits.clothes.positiveMuted,[]);
  assert.equal(edits.person.negative,"keep");
  assert.deepEqual(edits.person.linkedLoras,[]);
  assert.equal(s.overrides[12].explicitStack,true);
  assert.deepEqual(s.overrides[12].entries.map(v=>v.lora),["another"]);
  assert.equal(stack[0].enabled,true);
  const only=promptLayout(base,null,{[JSON.stringify(["person","positive"])]:false});
  assert.equal(only.fields[2].selected,false);
}
{
  const layout=promptLayout([{id:"a",title:"Character"}],null,{'["a","negative"]':true});
  const scenes=[];
  assert.ok(damagedShot({title:"Old",values:{p1:",p4:"}}));
  assert.ok(damagedShot({title:"Old",values:{n1:'",'}}));
  assert.ok(!damagedShot({title:"Valid",values:{p1:'a sign reading "Welcome"',n1:""}}));
  const parsers=[
    {title:"}<tool_call> <|channel>thought call:add_scene{loras:[",p1:"keeper",n1:""},
    {title:"Pier",p1:",p4:",n1:'","n4:",n5:",notes:'},
    {title:"Pier",p1:'a sign reading "Welcome"',n1:'",'}
  ];
  await direct({...options,scenes,count:1,layout,ask:async()=>call("add_scene",parsers.shift())});
  assert.equal(parsers.length,0);
  assert.deepEqual(scenes[0].values,{p1:'a sign reading "Welcome"',n1:""});
  await assert.rejects(direct({...options,scenes:[],layout,ask:async()=>call("add_scene",
    {title:"Shot",p1:"sky",n1:'","n5:",p2:'})}),/Tool syntax/);
}
const abort=new AbortController();
await assert.rejects(direct({...options,scenes:[],signal:abort.signal,ask:async()=>{
  abort.abort();return call("add_scene",{...shot,loras:[]});
}}),{name:"AbortError"});
console.log("Assistant search, native tools, JSON, reference, draft isolation, wiring and cancellation passed");
{
  const kept=[];
  let failures=0,stored=0;
  await direct({...options,count:15,models:[],story:"Lighthouse ".repeat(1200),scenes:kept,
    checkpoint:async()=>stored++,
    ask:async payload=>{
      assert.ok(payload.messages.length<=5);
      assert.ok(payload.messages[1].content.length<4800);
      if(kept.length===13){
        if(failures++<4)return {content:'{"title":"broken'};
        assert.equal(payload.tools,undefined);
        assert.equal(payload.temperature,0.15);
      }
      return {content:JSON.stringify({title:"Pier "+kept.length,positive:"Framing "+kept.length})};
    }});
  assert.equal(kept.length,15);
  assert.equal(stored,15);
  assert.equal(kept[13].title,"Pier 13");
}
