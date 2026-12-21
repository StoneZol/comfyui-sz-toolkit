export function tagImportControl(){
  const box=document.createElement("div");
  const side=document.createElement("select");
  side.add(new Option("Positive","pos"));
  side.add(new Option("Negative","neg"));
  side.setAttribute("aria-label","Import dictionary");
  const file=document.createElement("input");
  file.type="file";file.accept=".zip,.txt,.csv";file.hidden=true;
  const pick=document.createElement("button");
  pick.type="button";pick.textContent="Import tags…";
  const status=document.createElement("div");
  status.setAttribute("role","status");
  status.style.cssText="font-size:12px;max-width:380px;margin-top:6px;white-space:normal";
  status.textContent="ZIP, TXT or CSV · UTF-8 · up to 32 MiB. TXT uses lines or commas. CSV uses the first column. Existing entries stay intact.";
  for(const el of [side,pick])el.style.cssText="padding:6px 10px;border:1px solid var(--border-color,#555);border-radius:6px;background:var(--comfy-input-bg,#222);color:inherit;margin-right:6px;cursor:pointer";
  pick.onclick=()=>file.click();
  file.onchange=async()=>{
    const source=file.files[0];
    if(!source)return;
    file.value="";
    if(source.size>32*1024**2){status.textContent="Upload exceeds 32 MiB";return;}
    const form=new FormData();
    form.append("file",source);
    side.disabled=pick.disabled=true;
    status.textContent="Importing "+source.name+"…";
    try{
      const response=await fetch("/sz_toolkit/prompt/autocomplete/import?side="+side.value,{method:"POST",body:form});
      if(response.status===404)throw Error("Restart ComfyUI to enable import.");
      const result=await response.json();
      if(!result.ok)throw Error(result.error||"Import failed");
      status.textContent=result.tags+" tags · "+result.added+" words and phrases added · "+result.skipped+" already present. Enable prompt autocomplete to see suggestions.";
    }catch(error){status.textContent=error.message;}
    finally{side.disabled=pick.disabled=false;}
  };
  box.append(side,pick,file,status);
  return box;
}
