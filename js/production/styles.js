export function theme(){
  if(document.getElementById("szp-style")) return;
  const sheet=document.createElement("style");
  sheet.id="szp-style";
  sheet.textContent=`
.sz-dialog-backdrop:has(>.szp-window){padding:0}
.sz-dialog-backdrop>.sz-dialog-root.szp-window{width:100%;height:100%;max-width:none;max-height:none;border:0;border-radius:0;padding:0;--sz-accent:#af97ff}
.szp-window .sz-dialog-head{padding:10px 16px;margin:0}
.szp-window .sz-dialog-body.szp{display:flex;flex-direction:column;flex:1;min-height:0;padding:0;overflow:hidden}
.szp,.szp-node{--accent:#bdaaff;--line:var(--border-color,#42424b);font:13px/1.45 system-ui}
.szp *,.szp-node *{box-sizing:border-box}
.szp .layout{display:grid;grid-template-columns:clamp(195px,20vw,320px) minmax(0,1fr) clamp(245px,23vw,370px);min-height:0;flex:1}
.szp section{overflow:auto;min-width:0;padding:16px;overscroll-behavior:contain}
.szp section+section{border-left:1px solid var(--line)}
.szp section:nth-child(2){background:#0002;padding:20px}
.szp .row,.szp-node .row{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.szp .row+.row,.szp .stack>*+*,.szp-node>*+*{margin-top:10px}
.szp .grow,.szp-node .grow{flex:1;min-width:0}
.szp .bar{padding:10px 16px;border-bottom:1px solid var(--line)}
.szp .foot{border-top:1px solid var(--line);border-bottom:0}
.szp .caption{font-size:11px;font-weight:650;text-transform:uppercase;letter-spacing:1.2px;color:var(--accent)}
.szp h2{font-size:20px;margin:0;font-weight:600}
.szp .tile{border:1px solid var(--line);background:var(--bg);border-radius:9px;padding:12px}
.szp .szp-art{background:#24232e center/cover;aspect-ratio:16/9;border-radius:6px;display:grid;place-items:center;color:#aba6bc}
.szp button.scene{width:100%;display:flex;align-items:center;gap:9px;text-align:left;padding:7px}
.szp .scene .szp-art{width:33%;flex:none;aspect-ratio:1.2;font-size:10px}
.szp button[aria-pressed=true]{background:#423666;border-color:#ac90ff;color:#eee9ff}
.szp .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,var(--thumb,210px)),1fr));gap:12px}
.szp .grid button{padding:5px;text-align:left}
.szp .grid .row{padding:6px 4px 2px}
.szp .Approved{color:#86dcb5}.szp .Retake{color:#ffb081}.szp .Review{color:#cdbfff}
.szp textarea{width:100%;resize:vertical;min-height:78px}
.szp progress,.szp-node progress{width:100%;height:6px;accent-color:#a28bff}
.szp button,.szp-node button{transition:border-color .15s,background .15s}
.szp-node{padding:8px;overflow:auto}
.szp-node button{width:100%}
.szp small,.szp-node small{opacity:.74;font-size:12px}
.szp .notice,.szp .Failed{color:#f3c996}
.szp .problem{width:100%;max-height:90px;white-space:pre-wrap;overflow:auto;color:#ffaba3}
.szp .pair-cover{width:52px;height:60px;border-radius:6px;object-fit:cover}
.szp .row>button{max-width:100%;white-space:normal;overflow-wrap:anywhere}
.szp img.szp-art{object-fit:contain;width:100%}
.szp .scene img.szp-art{width:33%;object-fit:cover}
.szp .row>label.row{margin:0}
.szp .row input[type=number]{max-width:100px}
.szp .row select{max-width:100%}
.szp a{color:var(--accent)}
.szp .szpc-field .szpc-field-toggle,.szp .szpc-field .sz-tag-mode{padding:1px 5px}
.szp .szpc-field .sz-tag button{padding:2px 4px;border:none;background:transparent}
.szp .szpc-field .sz-tag-input{min-height:26px;height:26px;padding:2px}
.szp .szpc-field.szpc-folded .szpc-textarea{display:none}
@media(max-width:850px){.szp .layout{grid-template-columns:160px minmax(280px,1fr) 220px;overflow:auto}.szp section,.szp section:nth-child(2){padding:9px}.szp .scene .szp-art{display:none}}
`;
  document.head.append(sheet);
}
