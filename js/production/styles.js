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
.szp .assistant-layout input.grow,.szp .assistant-layout select{width:100%;min-width:0}
.szp .assistant-layout textarea{display:block;width:100%;padding:12px;line-height:1.55;resize:vertical}
.szp .assistant-layout .assistant-shot textarea{min-height:44px}
.szp .assistant-layout .assistant-reference{height:74px;width:74px;object-fit:contain}
.szp .assistant-decision{padding:18px;border:1px solid var(--accent);border-radius:12px;background:var(--bg);overflow-wrap:anywhere}
.szp .assistant-decision h2{font-size:20px;margin-bottom:0}
.szp .assistant-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,270px),1fr));gap:12px;align-items:stretch}
.szp .assistant-grid>.tile{min-width:0;margin:0}
.szp .assistant-grid label{cursor:pointer;font-size:14px}
.szp .assistant-grid input[type=checkbox]{width:18px;height:18px;accent-color:var(--accent)}
.szp .assistant-grid .tile:not(button) small{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.szp .assistant-layout .assistant-lora-card{display:flex;flex-direction:column;min-width:0}
.szp .assistant-layout .assistant-lora-card .assistant-match{flex:1;margin:0}
.szp .assistant-layout .assistant-match .szm-frame{display:grid;place-items:center;position:relative;width:100%;aspect-ratio:1;flex:none;background:#111;border-radius:6px;overflow:hidden;color:#aaa}
.szp .assistant-layout .assistant-match .szm-frame img{position:absolute;width:100%;height:100%;object-fit:contain}
.szp .assistant-layout .assistant-match small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%}
.szp .memory-change{display:grid;grid-template-columns:80px 1fr 1fr 1.6fr 1.6fr auto;align-items:end;gap:8px}
.szp .memory-field{display:grid;gap:4px;min-width:0}
.szp .memory-field:nth-child(4) small{color:#82d8ae}
.szp .memory-field:nth-child(5) small{color:#f49e9e}
@media(max-width:1300px){.szp .memory-change{grid-template-columns:repeat(2,minmax(0,1fr));border-top:1px solid var(--line);padding-top:8px}}
.szp .assistant-fields{grid-template-columns:repeat(auto-fill,minmax(min(100%,345px),1fr))}
.szp .assistant-fields .row{justify-content:space-between}
.szp .assistant-fields label.row{margin:0;gap:6px}
.szp .assistant-fields textarea{min-height:86px}
.szp .assistant-fields .tile:focus-within{border-color:var(--accent)}
.szp .assistant-layout button.assistant-match{display:flex;flex-direction:column;width:100%;height:auto;align-items:flex-start;text-align:left;overflow-wrap:anywhere;white-space:normal}
.szp .assistant-layout button.assistant-match:hover{border-color:var(--accent)}
.szp .assistant-layout button.assistant-match[aria-pressed=true]{border-color:#a58ae5;background:#423666}
.szp .assistant-layout button.assistant-match[aria-pressed=true]::before{content:"✓ Selected";color:#d8caff}
.szp .assistant-layout .lora-choices{flex-wrap:wrap}
.szp .assistant-layout [hidden]{display:none}
.szp .assistant-layout .assistant-form{border-bottom:1px solid var(--line);padding-bottom:16px}
.szp .assistant-layout .assistant-shot{border-left:3px solid var(--accent)}
.szp .assistant-layout section:last-child small{display:block;overflow-wrap:anywhere}
.szp .assistant-layout section:first-child>button{width:100%}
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
.szp .scene .szp-art{width:33%;flex:none;aspect-ratio:1;font-size:10px}
.szp button[aria-pressed=true]{background:#423666;border-color:#ac90ff;color:#eee9ff}
.szp .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,var(--thumb,210px)),1fr));gap:12px}
.szp .grid button{padding:5px;text-align:left}
.szp .grid .row{padding:6px 4px 2px}
.szp .Approved{color:#86dcb5}.szp .Retake{color:#ffb081}.szp .Review{color:#cdbfff}
.szp textarea:not(.sz-tag-input){width:100%;resize:vertical;min-height:78px}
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
.szp .scene img.szp-art{width:33%;object-fit:contain;cursor:zoom-in}
.szp .row>label.row{margin:0}
.szp .row input[type=number]{max-width:100px}
.szp .row select{max-width:100%}
.szp a{color:var(--accent)}
.szp .shared-pick,.szp .node-pick,.szp section:first-child>button{width:100%}
.szp .node-pick{display:flex;align-items:center;text-align:left;gap:10px;padding:10px 12px}
.szp .node-pick>span:first-child{flex:none;width:30px;height:16px;border-radius:10px;background:#48484e;padding:2px;box-sizing:border-box}
.szp .node-pick>span:first-child::before{content:"";display:block;width:12px;height:12px;border-radius:50%;background:#eee}
.szp .node-pick[aria-checked=true]{background:#282535}
.szp .node-pick[aria-checked=true]>span:first-child{background:var(--accent)}
.szp .node-pick[aria-checked=true]>span:first-child::before{transform:translateX(14px)}
.szp .divider{height:1px;background:var(--line);margin:18px 0}
.szp .node-pick.scene-enabled{width:auto;padding:6px 10px}
.szp button.scene.disabled-scene:not([aria-pressed=true]){opacity:.62}
.szp .run-fields .row{flex-wrap:nowrap;gap:4px}
.szp .run-fields .row button{padding:7px;font-size:12px}
.szp .scene-controls{display:flex;flex-direction:column;align-self:stretch;min-width:0;container-type:inline-size}
.szp .scene-details{display:grid;grid-template-columns:184px minmax(0,1fr);gap:12px;flex:1}
.szp .scene-generations,.szp .scene-notes{display:flex;flex-direction:column;gap:7px;min-width:0}
.szp .scene-notes textarea{flex:1;min-height:145px;line-height:1.55;resize:none;padding:12px}
.szp .run-fields{display:flex;flex-direction:column;gap:12px;justify-content:flex-start;align-self:start;background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:14px}
.szp .run-fields.shared-runs{flex-direction:row;align-items:center;flex-wrap:wrap;width:100%;gap:20px}
.szp .shared-runs .count-field{width:154px}


.szp .run-fields>button{font-size:12px;padding:7px}
.szp .count-field .row{justify-content:space-between}
@container(max-width:390px){.szp .scene-details{grid-template-columns:minmax(0,1fr)}}
.szp .run-fields small{display:block;margin-bottom:6px}
.szp .count-field .row{flex-wrap:nowrap;gap:4px}
.szp .count-field input{text-align:center;appearance:textfield;-moz-appearance:textfield}
.szp .count-field input::-webkit-inner-spin-button{appearance:none}



.szp .tile{padding:14px}
.szp .tile>.row:first-child>strong{font-size:14px}
.szp .empty-plan{padding:24px}
.szp .empty-plan h2{margin-bottom:8px}
.szp .cover-strip{display:flex;gap:3px}
.szp .scene-header{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;align-items:start}
.szp .scene-header:has(.scene-cover){grid-template-columns:minmax(0,1fr) minmax(0,3fr)}
.szp button.scene[draggable=true]{cursor:grab}
.szp .scene-grip{width:10px;flex:none;fill:currentColor;opacity:.65}
.szp .scene.moving{opacity:.45}
.szp .scene[data-insert=before]{box-shadow:0 -3px var(--accent)}
.szp .scene[data-insert=after]{box-shadow:0 3px var(--accent)}
.szp button.cover-open{display:grid;padding:2px;gap:2px;background:#14141a;aspect-ratio:1;cursor:zoom-in;overflow:hidden;grid-template: minmax(0,1fr) / minmax(0,1fr)}
.szp button.cover-open img{height:100%;width:100%;min-height:0;min-width:0;object-fit:contain;border-radius:4px}
.szp .production-cover{width:44px;flex:none}
.szp .production-cover:has(img:nth-child(2)){grid-template-columns:repeat(2,minmax(0,1fr))}
.szp .production-cover:has(img:nth-child(3)){grid-template-rows:repeat(2,minmax(0,1fr))}
.szp .scene-cover{width:100%}
.szp .scene-art{min-width:0}
.szp .scene-art>.row{margin-top:6px;gap:5px}
.szp .scene-art>.row button{padding:6px;font-size:12px;min-width:max-content}
.szp .scene-art .remove-preview{color:#efa7ac}
.szp .scene-art input[hidden]{display:none}
.szp .scene-generations .run-fields{width:100%}
.szp .empty-art{width:100%;aspect-ratio:1;border:1px dashed var(--line);background:#ffffff04}
.szp .empty-art svg{width:34%;max-width:42px;opacity:.65}
.szp button.empty-cover{cursor:pointer;border:1px dashed var(--line);background:#ffffff04}
.szp button.empty-cover:hover{border-color:var(--accent)}
.szp button.empty-cover .empty-art{border:none;background:none}
.szp .library-cover{flex:1;max-width:100px;min-width:0}
.szp .tile .row>label{flex:1;min-width:100px}
.szp .row input[type=checkbox]{width:15px;height:15px;flex:none;margin:0;accent-color:#9271e9}
.szp .szm-pill[data-source=Shared]{background:#233e37;color:#99e7cc}
.szp .szm-pill[data-source=Workflow]{background:#393945;color:#ceced7}

.szp .scene-header+small{display:block;margin:8px 0 18px}
.szp button.scene{padding:10px}
.szp button.scene .szm-muted{margin-top:3px}
.sz-dialog-body.szp-save{display:grid;gap:8px;padding:12px 0 0}
.szp .tile .row>input{flex:1;min-width:50px}
.szp .tile .row>.grow{overflow-wrap:anywhere}
.szp .tile .row>select{min-width:95px}
.szp-monitor{position:absolute;inset:0;z-index:20;overflow:auto;overscroll-behavior:contain;background:var(--comfy-menu-bg,#1d1d24);color:var(--input-text,#eee);font:13px/1.5 system-ui;overflow-wrap:anywhere;pointer-events:auto}
.szp-owned{position:relative!important;overflow:hidden!important}
.szp-owned>:not(.szp-owner,.szp-monitor){visibility:hidden!important;pointer-events:none!important}
.szp-owned>.szp-owner{position:absolute;inset:0;margin:auto;display:flex;align-items:center;justify-content:center;gap:7px;max-width:100%;width:fit-content;height:fit-content;min-height:32px;padding:6px 12px;border:1px solid #8165c5;border-radius:7px;background:#38304f;color:#e3dafd;font:600 13px/1.3 system-ui;cursor:pointer;pointer-events:auto}
.szp-owned>.szp-owner:hover{background:#54407d}
.szp-owned>.szp-owner svg{width:16px;height:16px;flex:none}
.szp-monitor-top,.szp-monitor-item{padding:8px 12px;border-bottom:1px solid var(--border-color,#444)}
.szp-monitor-top{position:sticky;top:0;background:#393457;color:#e3dafd;display:flex;align-items:center;justify-content:space-between}
.szp-monitor-top button{background:transparent;color:inherit;border:0;cursor:pointer;font-size:18px}
.szp-monitor-item strong{color:#bdaaff}
.szp .production-loras{overflow:auto;display:grid;gap:4px}
.szp .production-loras .szfll-row{min-width:415px}
.szp .production-loras .szfll-row input,.szp .production-loras .szfll-row button{padding:1px 3px;border-radius:4px;font-size:12px}
.szp .production-loras input.szfll-priority{width:26px;padding:0}
.szp .szml-row button{border:0;background:transparent;padding:0;text-align:left}
.szp .szml-row button.szml-folder::before{content:"▤";font-size:17px}
.szp .szml-row .pi{display:none}
.szp .manager-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,max(440px,(100% - 28px)/3)),1fr));align-items:start;gap:14px}
.szp .manager-grid>.tile{min-width:0;margin:0}
.szp .manager-grid>.tile>.row:first-child>strong{flex-basis:210px}
.szp .manager-grid>.tile>.row:first-child button{padding:5px 7px;font-size:12px}
.szp .param-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,355px),1fr));align-items:start;gap:12px}
.szp .manager-grid>.tile:only-child .param-grid{grid-template-columns:repeat(auto-fill,minmax(min(100%,380px),1fr))}
.szp .param-block .szvp-number{display:flex;flex:0 1 152px;min-width:110px;border:1px solid var(--line);border-radius:6px;overflow:hidden;height:32px}
.szp .param-block .szvp-number input.szvp-field-value{flex:1;min-width:0;width:0;max-width:none;appearance:textfield;cursor:ew-resize;touch-action:none;padding:0 2px;text-align:center;border:0;border-radius:0;font-variant-numeric:tabular-nums}
.szp .param-block .szvp-number input::-webkit-inner-spin-button{appearance:none}
.szp .param-block .szvp-number button{flex:none;padding:0;width:25px;border:0;border-radius:0;background:#ffffff0b;font-size:16px}
.szp .param-block .szvp-number button:hover{background:#68548b}
.szp .param-block .szvp-number[inert]{opacity:.6}
.szp .param-block .szvp-field-value:not([type=number]):not([type=checkbox]){flex:1;min-width:0}
.szp .param-block{min-width:0;padding:12px;border:1px solid var(--line);border-radius:8px;background:#0002}
.szp .param-block .caption{overflow-wrap:anywhere}
.szp .param-values+.param-values{border-top:1px solid var(--line);padding-top:10px}
.szp .param-block .row>span.grow{min-width:65px}
.szp .param-block .row>input[type=number]{flex:0 1 105px}
.szp .param-block .szvp-special strong{margin-right:auto}
.szp .param-block .szvp-special{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.szp .param-block .szvp-special button{font-size:12px;padding:4px 7px}
.szp .pass>summary{cursor:pointer;color:var(--accent);font-weight:600;padding:8px 0}
.szp .review-card{padding:5px;border:1px solid var(--line);background:var(--bg);border-radius:10px;min-width:0}
.szp .review-card .open-image{display:block;width:100%;aspect-ratio:1;padding:0;border:none;background:#0002}
.szp .review-card .open-image img{display:block;aspect-ratio:1;object-fit:contain}
.szp label.next-batch{cursor:pointer;gap:10px;min-height:36px;font-size:14px;font-weight:600}
.szp label.next-batch input[type=checkbox]{width:22px;height:22px;cursor:inherit}
.szp label.next-batch:has(:disabled){cursor:default}
.szp .review-card .row input[type=checkbox]{width:18px;height:18px;cursor:pointer}
.szp .review-card .row{padding:4px 1px 0;gap:4px;font-size:12px}
.szp .review-card .row+.row{margin-top:3px}
.szp .review-card button{font-size:12px;text-align:center;padding:6px}
.szp .review-card .row button.grow{flex:1 1 auto}
.szp .destination-preview{color:var(--accent);overflow-wrap:anywhere;flex:1 1 130px}
.szp .story-nav{position:sticky;top:-20px;z-index:2;background:var(--bg,#202024);padding:10px;border:1px solid var(--line);border-radius:9px}
.szp .story-group{padding:10px;border-radius:10px;border:1px solid var(--line)}
.szp .story-group.empty{border:1px dashed #b08a5e}
.szp .story-group .story-heading{margin-bottom:10px}
.szp .story-card[draggable=true]{cursor:grab}
.szp .story-card .open-image{cursor:zoom-in}
.szp .story-card[data-drop=before]{box-shadow:-4px 0 var(--accent)}
.szp .story-card[data-drop=after]{box-shadow:4px 0 var(--accent)}
.szp .story-group[data-drop=end]{outline:2px solid var(--accent)}
.szp .story-number{color:var(--accent);font-weight:700;font-variant-numeric:tabular-nums}
.szp .story-reader .story-card{border:0;background:transparent;padding:0}
.szp .story-reader .open-image,.szp .story-reader .open-image img{aspect-ratio:auto;width:100%;height:auto}
.szp .story-reader .story-card+.story-card{margin-top:16px}
.szp .review-card.approved{border-color:#50bd91}
.szp .pass{border:1px solid var(--line);border-radius:10px;padding:4px 12px 10px;margin-top:12px}
.szp .review-card button.approve{min-height:32px}
.szp button.approve[aria-pressed=true]{color:#a1ebce;background:#244737;border-color:#50bd91}
.szp-folders .row[hidden],.szp-folders .folder-message:empty{display:none}
.szp-folders .folder-message{margin-top:8px;color:#edbe80}
.szp-folders .folder-list{margin:12px 0;padding:5px;border:1px solid var(--edge);border-radius:8px;height:min(36vh,340px);overflow:auto;overscroll-behavior:contain}
.szp-folders .folder-list small{display:block;text-align:center;padding:30px 8px}
.szp-folders button.folder-entry{display:flex;width:100%;align-items:center;text-align:left;gap:12px;background:none;border-color:transparent;padding:9px}
.szp-folders button.folder-entry:hover{background:#9271e922}
.szp-folders .folder-symbol{background:#bdaaff;width:17px;height:13px;border-radius:2px;clip-path:polygon(0 0,40% 0,50% 20%,100% 20%,100% 100%,0 100%)}
.szm-detail .szp-token{display:inline-block;padding:1px 5px;margin:1px 0;color:#d4c6ff;background:#8064bd33;border-radius:4px}
.szp button.delete-preset{color:#ffa4ad;border-color:#914c57}
.szp button.delete-preset:hover{background:#62323c}
.szp .viewer{cursor:pointer;min-height:0;flex:1;overflow:auto;display:flex;background:#111}
.szp .viewer img{display:block;margin:auto;max-width:100%;max-height:100%;object-fit:contain;cursor:pointer}
.szp .viewer img.zoomed{max-width:none;max-height:none;flex:none}
.szp .viewer+.bar{justify-content:center}
.szp .viewer+.bar>.row{margin:0;min-width:200px}
.szp .stack [hidden]{display:none}
.szp .notice{overflow-wrap:anywhere;white-space:pre-wrap}
.szp-icon{display:inline-flex;vertical-align:middle;margin-right:5px;pointer-events:none}
.szp-icon svg{height:15px;width:15px}
.szp .pair-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,max(345px,(100% - 28px)/3)),1fr));align-items:start;gap:14px;height:auto;overflow:visible;padding:0}
.szp .pair-tile{min-width:0}
.szp .pair-tile>.row{margin-top:5px}
.szp .pair-tile>.row button{padding:3px 6px;font-size:11px}
.szp .pair-grid .szpc-group-head{min-width:0}
.szp .pair-grid .szpc-group-toolbar{flex-wrap:wrap}
@media(max-width:850px){.szp .layout{grid-template-columns:160px minmax(280px,1fr) 220px;overflow:auto}.szp section,.szp section:nth-child(2){padding:9px}.szp .scene .szp-art{width:30%}}
`;
  document.head.append(sheet);
}
