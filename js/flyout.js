/* Left bar: hover a module and its sections open in a floating panel beside it; the panel closes when the pointer leaves. Click a section to open that page directly. */
(()=>{
const J=window.J,{S,esc}=J;let box=null,t=0,cur=null;
const fine=()=>window.matchMedia&&matchMedia("(hover:hover) and (pointer:fine)").matches&&innerWidth>860;
const kill=()=>{clearTimeout(t);if(box){box.remove();box=null;cur=null}};
const later=()=>{clearTimeout(t);t=setTimeout(kill,220)};
function show(btn){if(!fine())return;const id=btn.dataset.go,m=(J.MODS||[]).find(x=>x.id===id);if(!m)return;const T=m.tabs.filter(x=>!x[4]||x[4]());if(T.length<2){kill();return}
  if(cur===id&&box){clearTimeout(t);return}kill();cur=id;
  box=document.createElement("div");box.className="flyout";box.setAttribute("role","menu");box.setAttribute("aria-label",m.label+" sections");
  box.innerHTML=`<div class="fo-h">${esc(m.label)}</div>`+T.map(x=>`<button type="button" role="menuitem" data-go="${m.id}" data-tab="${x[0]}" ${S.route.mod===m.id&&S.route.tab===x[0]?'aria-current="page"':""}>${esc(x[1])}</button>`).join("");
  document.body.appendChild(box);const r=btn.getBoundingClientRect(),rail=btn.closest(".rail").getBoundingClientRect();
  box.style.left=(rail.right-2)+"px";box.style.top=Math.max(6,Math.min(r.top,innerHeight-box.offsetHeight-8))+"px";
  box.addEventListener("mouseenter",()=>clearTimeout(t));box.addEventListener("mouseleave",later);box.addEventListener("click",()=>setTimeout(kill,0))}
document.addEventListener("mouseover",e=>{const b=e.target.closest&&e.target.closest("#nav > button[data-go]");if(b)show(b);else if(box&&!e.target.closest(".flyout"))later()});
document.addEventListener("mouseleave",later);document.addEventListener("keydown",e=>{if(e.key==="Escape")kill()});
document.addEventListener("focusin",e=>{const b=e.target.closest&&e.target.closest("#nav > button[data-go]");if(b)show(b)});
})();
