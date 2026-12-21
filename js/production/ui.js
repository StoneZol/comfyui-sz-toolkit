import {styles} from "../models/styles.js";
import {theme} from "./styles.js";
import {button as baseButton} from "../models/library.js";
import * as icons from "../prompt/pc/icons.js";
export {el} from "../models/library.js";

const glyph=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="'+path+'"/></svg>';
const custom={
  FOLDER:glyph("M3 19V5h6l2 2h10v4M3 19l3-8h17l-3 8z"),
  FILM:glyph("M3 4h18v16H3z M7 4v16 M17 4v16 M3 9h4 M3 15h4 M17 9h4 M17 15h4"),
  CONTROLS:glyph("M3 7h5m4 0h9M3 17h10m4 0h4M8 5h4v4H8z M13 15h4v4h-4z")
};
const actions=[
  [/^Browse|^Open Output|^Library|^Load production/,"FOLDER"],[/^Producer|^New production/,"FILM"],[/^Shared|^Nodes/,"CONTROLS"],
  [/^Load/,"LOAD"],[/^Save|^Update|^Finalize/,"SAVE"],
  [/^Clone|^Open copy/,"COPY"],[/^Edit|^Customize|^Use in/,"EDIT"],
  [/^Reset|^Retry|^Restore/,"RESET"],[/^Remove|^Delete/,"TRASH"],
  [/^View results|^Batch Saver|^Cover|^Choose file/,"IMAGE"],[/^Paste/,"COPY"]
];
export function button(label,fn,cls=""){
  const b=baseButton(label,fn,cls);
  const key=actions.find(([re])=>re.test(label))?.[1];
  if(key||label==="Info"||label==="Approve"){
    const icon=document.createElement("span");
    icon.className="szp-icon";
    icon.setAttribute("aria-hidden","true");
    icon.innerHTML=key?custom[key]??icons[key+"_ICON_SVG"]:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="'+
      (label==="Info"?"M12 11v6 M12 7v2":"M7 12l3 3 7-7")+'"/></svg>';
    b.prepend(icon);
  }
  return b;
}

export function stylesForDemo() {
  styles();
  theme();
}
