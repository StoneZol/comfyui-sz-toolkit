import {parseLorasData,serializeLorasData} from "../lora/ullc/presets_data.js";
import {targetLoader} from "../core/connections.js";
import {pathKey} from "../core/lora_links.js";

// The workflow passed here is the private graphToPrompt copy. Keep the API
// graph intact for execution, but make the embedded workflow a standalone shot.
export function snapshot(workflow,output,nodes,keys){
  const live=new Map(nodes.map(n=>[String(n.id),n]));
  // Only prompt bindings survive as editable owners. Parameter snapshots
  // are fixed, so rows owned solely by a parameter preset become manual.
  const bindings=new Map();
  for(const n of nodes){
    const data=output[n.id];
    if(data?.class_type!=="SZPromptManager")continue;
    const loader=targetLoader(n);
    if(!loader||typeof data.inputs.blocks_data!=="string")continue;
    const payload=JSON.parse(data.inputs.blocks_data||"[]");
    const paths=bindings.get(loader)??new Set();
    for(const pair of payload.groups??payload){
      for(const link of pair.linkedLoras??[])paths.add(pathKey(link.lora));
    }
    bindings.set(loader,paths);
  }
  const removed=new Set(), savers=new Map();
  workflow.nodes=workflow.nodes.filter(n=>{
    if(n.type==="SZProducer"){removed.add(String(n.id));return false;}
    if(n.type==="SZBatchSaver"){
      const image=n.inputs?.find(i=>i.name==="images");
      const source=output[n.id]?.inputs?.images;
      const existing=Array.isArray(source)&&source[1]===0&&output[source[0]]?.class_type==="SZImageSaver";
      if(image?.link==null||existing){removed.add(String(n.id));return false;}
      savers.set(String(n.id),image.link);
      // Use the installed saver's default widgets and the user's filename pattern.
      Object.assign(n,{
        type:"SZImageSaver",title:"SZ Image Saver",
        size:[Math.max(420,n.size?.[0]??0),Math.max(520,n.size?.[1]??0)],
        inputs:[{name:"images",type:"IMAGE",link:image.link}],
        outputs:[{name:"images",type:"IMAGE",links:null}],
        widgets_values:[],properties:{"Node name for S&R":"SZImageSaver"}
      });
      return true;
    }
    const inputs=output[n.id]?.inputs, source=live.get(String(n.id));
    if(!inputs||!source)return true;
    const key=keys[n.type];
    for(const name of key?[key]:["seed","noise_seed"]){
      let value=inputs[name];
      if(value==null||Array.isArray(value))continue;
      const i=source.widgets?.findIndex(w=>w.name===name)??-1;
      if(i<0)continue;
      if(name==="loras_data"){
        const paths=bindings.get(source);
        const {entries}=parseLorasData(value);
        for(const entry of entries)if(!paths?.has(pathKey(entry.lora)))delete entry.szLink;
        value=serializeLorasData(entries);
      }else if(name==="fields_json"){
        const data=JSON.parse(value);
        for(const f of data.fields)if(f.mode)f.mode="fixed";
        value=JSON.stringify(data);
        const layout=(n.properties??={}).szParameterLayout??={};
        layout.loraMode="off";
        for(const group of layout.custom??[])group.loraMode="off";
        delete n.properties.szParameterPreset;
        n.properties.szParameterValues=value;
        n.widgets_values_named={...n.widgets_values_named,fields_json:value};
      }
      const values=n.widgets_values??=[];
      values[["blocks_data","fields_json"].includes(name)?0:i]=value;
      if(!key&&source.widgets[i+1]?.name==="control_after_generate")values[i+1]="fixed";
    }
    return true;
  });
  const dropped=new Set();
  workflow.links=(workflow.links??[]).filter(link=>{
    const id=link.id??link[0], from=String(link.origin_id??link[1]), to=String(link.target_id??link[3]);
    if(removed.has(from)||removed.has(to)||(savers.has(to)&&savers.get(to)!==id)){
      dropped.add(id);return false;
    }
    if(savers.has(to))link[Array.isArray(link)?4:"target_slot"]=0;
    return true;
  });
  for(const n of workflow.nodes){
    for(const input of n.inputs??[])if(dropped.has(input.link))input.link=null;
    for(const output of n.outputs??[])if(output.links)output.links=output.links.filter(id=>!dropped.has(id));
  }
}
