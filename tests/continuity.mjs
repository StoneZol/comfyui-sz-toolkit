import assert from "node:assert/strict";
import {changes,stateAt,removeShot,memoryPair,contradicts} from "../js/production/continuity.js";
import {direct,composed,promptLayout,buildScenes,readDraft} from "../js/production/assistant_core.js";
import {project,promptGroups} from "../js/production/project.js";

const coat={shot:1,subject:"Anna",category:"Outerwear",show:"red coat",avoid:""};
const rain={shot:1,subject:"Street",category:"Weather",show:"rain",avoid:"sunshine"};
const sweater={...coat,shot:3,show:"navy sweater",avoid:"red coat, jeans"};
const events=changes([{...coat,shot:5},sweater,rain,coat],5,true);
assert.deepEqual(stateAt(events,4),[rain,sweater]);
assert.deepEqual(stateAt(events,5),[rain,{...coat,shot:5}]);
assert.equal(stateAt([...events,{...coat,shot:6,show:""}],6).length,1);
assert.deepEqual(stateAt([],1),[]);
assert.throws(()=>changes([coat,coat],5,true),/Duplicate/);
assert.throws(()=>changes([coat],0,true),/shot number/);
assert.equal(stateAt(removeShot(events,3,4),3)[1].show,"navy sweater");
assert.equal(stateAt(removeShot(events,2,4),2)[1].show,"navy sweater");
assert.equal(contradicts([sweater],"jeans, rain"),"jeans");
assert.equal(memoryPair([sweater,{...coat,subject:"Bob"}]).negative,"jeans");
assert.equal(memoryPair([sweater],"navy_sweater","jeans").positive,"");
const base=[{id:"a",title:"Master",positive:"quality",negative:"bad"},{id:"b",title:"Action"}];
const layout=promptLayout(base,null);
const scenes=[];
const requests=[];
const options={layout,story:"Anna walks in the rain.",continuity:events,count:5,scenes,
  models:[],native:false,signal:new AbortController().signal,progress(){},
  ask:async({messages})=>{
    requests.push(messages.at(-1).content);
    return {content:JSON.stringify({title:"Walk",p2:"walking "+scenes.length})};
  }};
await direct({...options,oneShot:true});
assert.equal(scenes.length,1);
await direct(options);
assert.equal(scenes.length,5);
assert.ok(!requests[0].includes("navy sweater"));
assert.ok(requests[3].includes("navy sweater"));
assert.ok(!requests[4].includes("navy sweater"));
assert.deepEqual(composed(layout,scenes[3]),["quality, walking 3, rain, navy sweater","bad, sunshine, red coat, jeans"]);
const [scene]=buildScenes(project(),[scenes[3]],1,null,[],layout);
const groups=promptGroups(base,scene.overrides[1]);
assert.equal(groups.at(-1).title,"Continuity");
assert.equal(groups.at(-1).negative,"sunshine, red coat, jeans");
assert.deepEqual(groups[0],base[0]);
const retake=scenes.slice(0,1);
const long="word ".repeat(1000).trim();
await direct({...options,scenes:retake,redo:{index:1,original:scenes[1],following:scenes.slice(2),direction:"close-up"},
  ask:async()=>({content:JSON.stringify({title:"Second",p2:long})})});
assert.equal(retake[1].values.p2,long);
assert.equal(retake[1].continuity[1].show,"red coat");
assert.equal(readDraft("Plan: "+JSON.stringify({continuity:Array(45).fill(coat)})).continuity.length,45);
console.log("Shot memory, exclusions, single-step drafting, retakes and long prompts passed");
