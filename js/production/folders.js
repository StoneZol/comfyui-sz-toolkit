import {api} from "../../../scripts/api.js";
import {openDialog} from "../dialog.js";
import {el,button} from "./ui.js";
import {row,text,input,note} from "./editor.js";

export function browseOutput(initial,choose){
  openDialog({module:"Production",title:"Choose output folder",nested:true,width:590,render(host,dialog){
    host.classList.add("szm-detail","szp","szp-folders");
    const crumbs=el("div","row"),list=el("div","folder-list"),status=el("div","folder-message");
    status.setAttribute("role","status");
    let current="",children=[],busy=false;
    const search=input("Filter folders","",paint,"search");
    const name=input("Folder name","",()=>{});
    const add=button("+ New folder",()=>{form.hidden=false;name.focus();});
    const form=row(name,button("Create",()=>load(current,name.value),"primary"),
      button("Cancel",()=>{form.hidden=true;name.value="";status.textContent="";}));
    form.hidden=true;
    name.onkeydown=e=>{
      if(e.key==="Enter"&&!e.isComposing){e.preventDefault();load(current,name.value);}
    };
    const up=button("↑",()=>load(current.split("/").slice(0,-1).join("/")));
    up.title="Parent folder";
    const select=button("Select folder",()=>{choose(current);dialog.close();},"primary");
    const selected=text("");
    const refresh=button("Refresh",()=>load(current));
    host.append(crumbs,row(up,search,refresh,add),form,status,list,row(selected,button("Cancel",()=>dialog.close()),select));
    function paint(){
      const query=search.value.trim().toLocaleLowerCase();
      list.replaceChildren();
      for(const folder of children){
        if(!folder.toLocaleLowerCase().includes(query))continue;
        const dest=current?current+"/"+folder:folder;
        const entry=button("",()=>load(dest),"folder-entry");
        entry.append(el("span","folder-symbol"),text(folder),el("span","","›"));
        list.append(entry);
      }
      if(!list.childElementCount)list.append(note(query?"No matching folders":"No subfolders here. Select this folder or create a new one."));
    }
    async function load(folder,create,initialLoad=false){
      if(busy)return;
      if(create!==undefined&&!create.trim()){status.textContent="Enter a folder name.";name.focus();return;}
      busy=true;host.inert=true;status.textContent="Loading…";
      try{
        const res=await api.fetchApi("/sz_toolkit/production/folders",{
          method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({folder,create})
        });
        if(res.status===404)throw Error("Restart ComfyUI to enable the folder browser.");
        const data=await res.json();
        if(!res.ok||!Array.isArray(data.children))throw Error(data.error||"Cannot list folders.");
        current=data.folder;children=data.children;
        status.textContent="";
        selected.textContent="output/"+current;
        up.disabled=!current;select.disabled=false;
        crumbs.replaceChildren(button("output",()=>load("")));
        const parts=current?current.split("/"):[];
        parts.forEach((part,i)=>crumbs.append(note("/"),button(part,()=>load(parts.slice(0,i+1).join("/")))));
        search.value="";name.value="";form.hidden=true;
        paint();list.scrollTop=0;
      }catch(e){
        if(initialLoad&&folder){
          busy=false;await load("");
          if(!select.disabled){
            status.textContent="Could not open the saved destination. Showing output instead.";
            if(!folder.includes("/")){form.hidden=false;name.value=folder;}
          }
        }else status.textContent=e.message;
      }finally{busy=false;host.inert=false;}
    }
    select.disabled=true;
    load(initial.trim().replaceAll("\\","/"),undefined,true);
  }});
}
