export function styles() {
  if(document.getElementById("szm-styles")) return;
  const style=document.createElement("style");
  style.id="szm-styles";
  style.textContent=`
.szm,.szm-detail{--edge:var(--border-color,#484951);--bg:var(--comfy-input-bg,#22232b);--ink:var(--input-text,#eaeaf0);color:var(--ink);font:13px/1.45 system-ui;overflow-wrap:anywhere}
:has(> .szm){min-height:0;overflow:hidden;height:100%;box-sizing:border-box}
.szm{display:flex;flex-direction:column;gap:8px;padding:12px;box-sizing:border-box;height:100%;min-height:0;overflow:hidden;overscroll-behavior:contain}
.szm>:not(.szm-grid){flex-shrink:0}
.sz-dialog-body.szm-detail{overscroll-behavior:contain}
.szm-bar,.szm-filters{display:flex;gap:8px;align-items:center;justify-content:space-between}
.szm-bar{flex-wrap:wrap}
.szm-bar select,.szm-filters select{flex:1;min-width:0}
.szm strong,.szm-detail strong{font-weight:600}
.szm>div:first-child strong{font-size:15px}
.szm-pill,.szm-base{background:#393457;color:#e3dafd;font-size:11px;padding:2px 7px;border-radius:8px}
:is(.szm,.szm-detail) :is(select,input:not([type=checkbox]),textarea,button):not(:where(.szpc-group *)){border:1px solid var(--edge);background:var(--bg);color:inherit;border-radius:7px;padding:7px 9px;min-width:0;font:inherit;box-sizing:border-box}
:is(.szm,.szm-detail) :is(button,select){cursor:pointer}
:is(.szm,.szm-detail) button:hover{border-color:#ad9cec}
:is(.szm,.szm-detail) button.primary{background:#6850af;color:white;border-color:#9679f1}
:is(.szm,.szm-detail) button:disabled{opacity:.55}
.szm progress{width:100%;accent-color:#9271e9}
.szm-muted,.szm small,.szm-status{font-size:11px;opacity:.78}
.szm-status:empty{display:none}
.szm-grid{flex:1;min-height:0;min-width:0;display:grid;grid-auto-rows:max-content;grid-template-columns:minmax(0,1fr);align-content:start;gap:9px;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;padding-right:3px}
.szm-grid[data-view=two]{grid-template-columns:repeat(2,minmax(0,1fr))}
.szm-grid[data-view=list]{gap:5px}
.szm-grid[data-view=list] button.szm-card{display:grid;grid-template-columns:48px minmax(0,1fr);grid-template-rows:1fr 1fr;align-items:center;padding:0}
.szm-grid[data-view=list] .szm-frame{grid-row:1/3;width:48px;font-size:9px;text-align:center}
.szm-grid[data-view=list] .szm-base{display:none}
.szm-grid[data-view=list] strong{align-self:end}
.szm-grid[data-view=list] small{align-self:start;margin-top:1px}
.szm-actions,.szm-types,.szm-path{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.szm-actions{margin-left:auto}
.szm-actions button,.szm-detail button.szm-open{width:32px;height:32px;padding:0}
.szm button.szm-kind{border-radius:20px;padding:4px 10px;font-size:12px;line-height:1.35}
.szm button:is(.szm-kind,.szm-view)[aria-pressed=true]{background:#423666;color:#eee8ff;border-color:#a88bff}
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
.szm button.szm-duplicates,.szm-detail button.szm-move{display:inline-flex;gap:6px;align-items:center;flex:none}
.szm button.szm-duplicates{flex-direction:row-reverse;margin-left:auto}
.szm button.szm-move-icon{position:absolute;top:6px;right:6px;display:grid;place-items:center;width:31px;height:31px;padding:0;background:#201e32e8;color:#eee8ff}
.szm button.szm-move-icon:hover{background:#6850af}
.szm-grid[data-view=list] button.szm-card{padding-right:40px}
.szm-grid[data-view=list] button.szm-move-icon{top:50%;transform:translateY(-50%)}
.szm-detail.szm-organize{overflow:hidden;min-height:0}
.szm-organize .szm-folders{flex:1 1 auto;min-height:74px;max-height:46vh;overflow:auto;display:flex;flex-direction:column;gap:6px;overscroll-behavior:contain}
.szm-folders>*{flex:none}
.szm-detail button.szm-dir{display:flex;align-items:center;text-align:left;gap:9px}
.szm-organize .szm-status:empty{display:none}
.szm-dupe{display:grid;gap:7px;min-width:0;padding:12px;border:1px solid var(--edge);border-radius:9px}
.szm-dupe .szm-frame{width:44px;height:44px;flex:none}
.szm-dupe .szm-frame img{object-fit:contain}
.szm-dupe .szm-pill{margin-left:auto;white-space:nowrap;flex:none}
.szm-dupe button.szm-copy-path{flex:1;text-align:left;overflow-wrap:anywhere}
.szm-dupe code{font-size:11px}
.szm-filepath{display:flex;align-items:center;gap:6px;max-width:100%}
.szm-filepath button.szm-open,.szm-path button.szm-open{flex:none}
.szm-path button.szm-open{padding:4px 6px;background:var(--bg);border:1px solid var(--edge)}
.szm>.szm-status{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.szm button.szm-card{width:100%;display:block;padding:0 0 7px;text-align:left;overflow:hidden}
.szm button.szm-card[draggable=true]{cursor:grab}
.szm button.szm-card[draggable=true]:active{cursor:grabbing}
.szm-card strong,.szm-card small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:5px 8px 0}
.szm-frame{position:relative;display:grid;place-items:center;aspect-ratio:4/5;background:#1a1922;color:#9894aa;font-size:11px}
.szm-frame img{width:100%;height:100%;position:absolute;object-fit:cover}
.szm-base{position:absolute;bottom:6px;left:6px;max-width:85%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;background:#201e32df}
.szm-empty,.szm-more{grid-column:1/-1}
.szm-empty{padding:16px;background:var(--bg);border-radius:8px}
.szm-detail>*{flex:none}
.szm-compat{padding:10px 12px;border:1px solid var(--edge);border-radius:8px;background:var(--bg)}
.szm-compat dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(122px,1fr));gap:4px 12px;margin:6px 0 0}
.szm-compat dt{font-size:11px;opacity:.76}
.szm-compat dd{font-weight:600;margin:0;color:#d2befc}
.szm-hero{display:flex;gap:14px;flex-wrap:wrap}
.szm-thumb{width:135px;height:165px;border-radius:10px;object-fit:contain;background:#19191d}
.szm-info{display:flex;flex:1 1 190px;flex-direction:column;align-items:flex-start;gap:8px;min-width:0}
.szm-info strong{font-size:16px}
.szm-info a{color:#ab96f5}
.szm-description{line-height:1.55;padding-right:5px}
.szm-description :is(p,pre,blockquote,ul,ol,h1,h2,h3,h4,h5,h6){margin:0 0 .65em}
.szm-description :is(ul,ol){padding-left:1.5em;list-style:revert}
.szm-description :is(h1,h2,h3){font-size:1.15em;font-weight:650}
.szm-description pre{white-space:pre-wrap}
.szm-description a{color:#c6abff}
.szm-description table{border-collapse:collapse;width:100%}
.szm-description :is(th,td){border:1px solid var(--edge);text-align:left;padding:5px}
.szm-description th{background:var(--bg)}
.szm-groups{display:grid;gap:5px}
.szm-groups:empty{display:none}
.szm-group{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px 4px 10px;border-radius:8px;background:var(--bg)}
.szm-group button.szm-phrase{flex:1;white-space:pre-wrap;overflow-wrap:anywhere;text-align:left}
.szm-detail button.szm-danger{background:#46252e;color:#ffc2cb;border-color:#945062}
.szm-detail button.szm-danger:hover{background:#662e3d;border-color:#f295a6}
.szm-detail .szm-model-base{background:#33305c;color:#ded6ff;font-size:12px;font-weight:600}
.szm-group button:last-child{flex:none}
.szm-tools,.szm-tags{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.sz-dialog-body.szm-detail.szm-training{min-height:0;overflow:hidden}
.szm-training>input,.szm-training>.szm-tools{flex:0 0 auto}
.szm-training>.szm-tags{flex:0 1 auto;min-height:0;max-height:50vh;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;align-content:flex-start;padding-right:4px}
.szm-training .szm-tag{max-width:100%;overflow-wrap:anywhere}
.szm-detail button.szm-tag{display:inline-flex;align-items:center;gap:6px;padding:4px 7px;text-align:left;background:#293846;color:#bce6ff}
.szm-tag span{padding:1px 5px;background:#0003;border-radius:5px;font-size:11px}
.szm-detail button[aria-pressed=true]{background:#4f3978;border-color:#bc98ff;color:white}
.szm-detail textarea{resize:vertical;width:100%}
.szm-detail code{overflow-wrap:anywhere;flex:1}
.szfll-row.szml-row{height:42px;min-width:0;gap:8px;padding:4px 8px;overflow:hidden}
.szml-row .szml-badge{flex:none}
.szml-row button{padding:0;border:0;background:transparent;text-align:left;cursor:pointer;color:inherit}
.szml-row .szml-folder{display:grid;place-items:center;flex:none;width:24px;height:26px;border-radius:4px;color:#dac093}
.szml-row .szml-folder:hover{background:#414045}
.szml-row .szml-info{display:flex;align-items:center;gap:6px;min-width:0;flex:1;height:100%}
.szml-row .szml-info span{pointer-events:none}
.szml-row .szml-info:hover :is(.szfll-name-title,.szfll-info){color:#c4b5fd}
.szml-row .szml-info:disabled{cursor:default}
.szml-row .szml-info:disabled .szfll-info{opacity:.35}
.szm-hash{display:flex;align-items:center;gap:6px;width:100%;min-width:0}
.szm-hash code{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.szm-hash button{flex:none;padding:3px 7px}
`;
  document.head.append(style);
}
