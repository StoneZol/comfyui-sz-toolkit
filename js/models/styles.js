export function styles() {
  if(document.getElementById("szm-styles")) return;
  const style=document.createElement("style");
  style.id="szm-styles";
  style.textContent=`
.szm,.szm-detail{--edge:var(--border-color,#484951);--bg:var(--comfy-input-bg,#22232b);--ink:var(--input-text,#eaeaf0);color:var(--ink);font:13px/1.45 system-ui;overflow-wrap:anywhere}
.szm{display:flex;flex-direction:column;gap:8px;padding:12px;box-sizing:border-box;height:100%;max-height:100dvh;min-height:0;overflow:auto;overscroll-behavior:contain}
.szm>:not(.szm-grid){flex-shrink:0}
.sz-dialog-body.szm-detail{overscroll-behavior:contain}
.szm-bar,.szm-filters{display:flex;gap:8px;align-items:center;justify-content:space-between}
.szm-bar{flex-wrap:wrap}
.szm-bar select,.szm-filters select{flex:1;min-width:0}
.szm strong,.szm-detail strong{font-weight:600}
.szm>div:first-child strong{font-size:15px}
.szm-pill,.szm-base{background:#393457;color:#e3dafd;font-size:11px;padding:2px 7px;border-radius:8px}
:is(.szm,.szm-detail) :is(select,input:not([type=checkbox]),textarea,button){border:1px solid var(--edge);background:var(--bg);color:inherit;border-radius:7px;padding:7px 9px;min-width:0;font:inherit;box-sizing:border-box}
:is(.szm,.szm-detail) :is(button,select){cursor:pointer}
:is(.szm,.szm-detail) button:hover{border-color:#ad9cec}
:is(.szm,.szm-detail) button.primary{background:#6850af;color:white;border-color:#9679f1}
:is(.szm,.szm-detail) button:disabled{opacity:.55}
.szm progress{width:100%;accent-color:#9271e9}
.szm-muted,.szm small,.szm-status{font-size:11px;opacity:.78}
.szm-status:empty{display:none}
.szm-grid{flex:1;min-height:120px;display:grid;grid-auto-rows:max-content;grid-template-columns:repeat(auto-fill,minmax(min(126px,100%),1fr));align-content:start;gap:9px;overflow:auto;overscroll-behavior:contain;padding-right:3px}
.szm-actions,.szm-types,.szm-path{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.szm-actions{margin-left:auto}
.szm-actions button,.szm-detail button.szm-open{width:32px;height:32px;padding:0}
.szm button.szm-kind{border-radius:20px;padding:4px 10px;font-size:12px;line-height:1.35}
.szm button.szm-kind[aria-pressed=true]{background:#423666;color:#eee8ff;border-color:#a88bff}
.szm-filters input{flex:1.7;min-width:0}
.szm-path button{background:transparent;border:0;color:#b29ade;padding:2px 3px;overflow-wrap:anywhere}
.szm-path button:hover{text-decoration:underline}
.szm-path button:last-child{color:inherit;font-weight:600}
.szm-path span{opacity:.55}
.szm button.szm-dir{grid-column:1/-1;display:flex;align-items:center;gap:9px;text-align:left;padding:9px 10px}
.szm-dir .pi-folder{color:#dac093}
.szm-dir span{flex:1;overflow-wrap:anywhere}
.szm-dir .pi-angle-right{opacity:.55;font-size:11px}
.szm-tile{min-width:0;position:relative}
.szm-tile button.szm-open{position:absolute;top:6px;right:6px;background:#1a1924dc;color:#eeeafd;border:1px solid #ffffff36;padding:5px;display:grid;place-items:center}
.szm-tile button.szm-open:hover{background:#6850af}
.szm button.szm-card{width:100%;display:block;padding:0 0 7px;text-align:left;overflow:hidden}
.szm-card strong,.szm-card small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:5px 8px 0}
.szm-frame{position:relative;display:grid;place-items:center;aspect-ratio:4/5;background:#1a1922;color:#9894aa;font-size:11px}
.szm-frame img{width:100%;height:100%;position:absolute;object-fit:cover}
.szm-base{position:absolute;bottom:6px;left:6px;max-width:85%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;background:#201e32df}
.szm-empty,.szm-more{grid-column:1/-1}
.szm-empty{padding:16px;background:var(--bg);border-radius:8px}
.szm-detail>*{flex:none}
.szm-hero{display:flex;gap:14px;flex-wrap:wrap}
.szm-thumb{width:135px;height:165px;border-radius:10px;object-fit:contain;background:#19191d}
.szm-info{display:flex;flex:1 1 190px;flex-direction:column;align-items:flex-start;gap:8px;min-width:0}
.szm-info strong{font-size:16px}
.szm-info a{color:#ab96f5}
.szm-description{white-space:pre-wrap;max-height:12em;overflow:auto}
.szm-detail textarea{resize:vertical;width:100%}
.szm-detail code{overflow-wrap:anywhere;flex:1}
`;
  document.head.append(style);
}
