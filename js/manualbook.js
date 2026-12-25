/* Manual as a book: contents tree, one chapter page at a time, topics that open, English / Hindi / Bengali. Pure functions first (node-tested). */
(()=>{
const TEXT=["t","p","i"],LIST=["l","d","n","s"];
/* English chapter overlaid with a translation, field by field: whatever is not translated yet stays in English */
function mergeMod(en,tr){if(!tr)return en;const o={...en};for(const k of TEXT)if(tr[k])o[k]=tr[k];for(const k of LIST)if(Array.isArray(tr[k])&&tr[k].length)o[k]=tr[k];if(en.tabs)o.tabs={...en.tabs,...Object.fromEntries(Object.entries(tr.tabs||{}).filter(([,v])=>v))};return o}
function coverage(en,tr){let done=0,total=0;const t=tr||{};for(const k of TEXT)if(en[k]){total++;if(t[k])done++}
  for(const k of LIST)if(en[k]?.length){total++;if(t[k]?.length)done++}for(const k of Object.keys(en.tabs||{})){total++;if(t.tabs?.[k])done++}return {done,total}}
/* the topics of a chapter, in reading order; tab names come from the app */
function topicsOf(m,L,tabName){const out=[];if(m.s?.length)out.push({id:"how",title:L.how});if(m.l?.length)out.push({id:"links",title:L.links});if(m.i)out.push({id:"impact",title:L.impact});if(m.d?.length)out.push({id:"do",title:L.do});if(m.n?.length)out.push({id:"dont",title:L.dont});
  for(const k of Object.keys(m.tabs||{}))out.push({id:"tab:"+k,title:tabName(k)});return out}
function neighbors(list,id){const i=list.indexOf(id);return i<0?{prev:null,next:null}:{prev:list[i-1]??null,next:list[i+1]??null}}
const api={mergeMod,coverage,topicsOf,neighbors};
if(typeof window==="undefined"){module.exports={_mb:api};return}
const J=window.J,{S,esc}=J;if(J._mbOn)return;J._mbOn=true;J._mb=api;
const UI={
en:{lang:"English",contents:"Contents",search:"Search the book",purpose:"What it is",how:"How to use",links:"Linked to",impact:"Impact on the books",do:"Do",dont:"Don't",screens:"Screens",open:"Open this screen →",you:"You do",auto:"The app does by itself",module:"Module",prev:"← Previous",next:"Next →",start:"Start here",rules:"The five rules",onepage:"One page — what you do, what the app does",payroll:"How payroll works",books:"How the books connect",ledgers:"Ledgers and accounts",none:"Nothing matches",notyet:"This chapter is not translated yet — shown in English.",part:"Partly translated — the rest is in English.",all:"All on one page",top:"Topics in this chapter",bills:"Supplier bills",
 r:["Record a payment once, on the day you pay, from the account the money really left.","Import each bank, card and wallet statement once; then check Accounts → Bank check and Suspense.","Upload supplier bills; don't type them again.","Book spending to a sub-category; vendors are tracked inside it.","Fix mistakes with Edit in the module that made the entry; delete only true duplicates."],
 dup:"A manual entry that duplicates an existing one raises an alert when you save it (and stays on Home → Reminders until reviewed in Accounts → Double entries). Any bank or card statement you upload replaces the matching manual entry's details — enter by hand only when no statement exists yet."}};
const T=()=>{const l=J.ui("mb",{ch:"rules",sec:"",lang:"en",q:""}).lang;return {...UI.en,...(UI[l]||{}),...(J.MAN_I18N?.[l]?.ui||{})}};
const lang=()=>J.ui("mb",{ch:"rules",sec:"",lang:"en",q:""}).lang;
const tr=(kind,id)=>lang()==="en"?undefined:J.MAN_I18N?.[lang()]?.[kind]?.[id];
const M=()=>J.MANUAL,A=()=>J.ACC_MANUAL,G=()=>J.MAN_GUIDE||{};
const modOf=id=>J.MODS.find(m=>m.id===id);
const tabLabel=(mid,k)=>{const m=modOf(mid);const t=m?.tabs.find(t=>t[0]===k);return t?t[1]:k};
function chapters(){const out=[];const t=T();
  out.push({id:"rules",g:t.start,title:t.rules,kind:"rules"},{id:"onepage",g:t.start,title:t.onepage,kind:"onepage"});
  if(J.canSee("staff"))out.push({id:"payroll",g:t.start,title:t.payroll,kind:"payroll"});
  if(J.itrCan?.()&&J.itrGuide)out.push({id:"itr",g:t.start,title:"How The ITR Report Works",kind:"itr"});
  if(!S.me.kitchen&&!S.me.cc)out.push({id:"books",g:t.start,title:t.books,kind:"books"});
  for(const m of J.MODS){if(!J.canSee(m.id)||!M()[m.id])continue;const x=mergeMod(M()[m.id],tr("mods",m.id));out.push({id:m.id,g:m.group||"Modules",title:x.t,kind:"mod",x,en:M()[m.id],mod:m.id});
    if(m.id==="inventory"&&M().bills)out.push({id:"bills",g:m.group||"Modules",title:mergeMod(M().bills,tr("mods","bills")).t,kind:"mod",x:mergeMod(M().bills,tr("mods","bills")),en:M().bills,mod:"inventory",sub:true})}
  if(!S.me.kitchen&&!S.me.cc)out.push({id:"ledgers",g:t.ledgers,title:t.ledgers,kind:"ledgers"});return out}
const ul=a=>`<ul>${a.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`;
const guide=(id,x)=>{const g=G()[id];if(!g)return "";const t=T();const gg={...g,...(tr("guide",id)||{})};return `<div class="tbl-wrap"><table class="man1"><thead><tr><th style="width:50%">${esc(t.you)}</th><th>${esc(t.auto)}</th></tr></thead><tbody><tr><td>${ul(gg.you)}</td><td>${ul(gg.auto)}</td></tr></tbody></table></div>`};
const body=(c,tid)=>{const x=c.x;if(tid==="how")return `<ol>${x.s.map(v=>`<li>${esc(v)}</li>`).join("")}</ol>`;if(tid==="links")return ul(x.l);if(tid==="impact")return `<p>${esc(x.i)}</p>`;if(tid==="do")return ul(x.d);if(tid==="dont")return ul(x.n);if(tid.startsWith("tab:"))return `<p>${esc(x.tabs[tid.slice(4)])}</p>`;return ""};
function topics(c){const t=T();return topicsOf(c.x,t,k=>tabLabel(c.mod,k))}
function mod(c,sec){const t=T(),tp=topics(c),cov=coverage(c.en,tr("mods",c.id==="bills"?"bills":c.id));const note=lang()==="en"?"":cov.done===0?`<div class="note">${esc(t.notyet)}</div>`:cov.done<cov.total?`<div class="note">${esc(t.part)} (${cov.done}/${cov.total})</div>`:"";
  return `<h2 style="margin-top:0">${esc(c.x.t)}${c.id!=="bills"?` <button class="linkbtn" data-go="${esc(c.mod)}">${esc(t.open)}</button>`:""}</h2>${note}${c.x.p?`<p><b>${esc(c.x.p)}</b></p>`:""}${guide(c.id,c.x)}
  ${tp.length?`<h3>${esc(t.top)}</h3>`:""}${tp.map(p=>`<details id="mb-top-${esc(p.id.replace(":","-"))}" ${sec===p.id?"open":""} class="mb-top"><summary><b>${esc(p.title)}</b></summary><div class="man">${body(c,p.id)}</div></details>`).join("")}`}
function special(c,sec){const t=T(),P=J._manParts||{};
  if(c.kind==="rules")return `<h2 style="margin-top:0">${esc(t.rules)}</h2><ol>${t.r.map(v=>`<li>${esc(v)}</li>`).join("")}</ol><p class="hint">${esc(t.dup)}</p>`;
  if(c.kind==="onepage"){const mods=chapters().filter(x=>x.kind==="mod"&&!x.sub&&G()[x.id]);return `<h2 style="margin-top:0">${esc(t.onepage)}</h2><div class="tbl-wrap"><table class="man1"><thead><tr><th>${esc(t.module)}</th><th>${esc(t.you)}</th><th>${esc(t.auto)}</th></tr></thead><tbody>${mods.map(x=>{const g={...G()[x.id],...(tr("guide",x.id)||{})};return `<tr><td><button class="linkbtn" data-a="mbGo" data-x="${esc(x.id)}|"><b>${esc(x.title)}</b></button></td><td>${ul(g.you)}</td><td>${ul(g.auto)}</td></tr>`}).join("")}</tbody></table></div><p class="hint">${esc(t.dup)}</p>`}
  if(c.kind==="payroll")return P.payrollGuide?P.payrollGuide():"";
  if(c.kind==="itr")return J.itrGuide?J.itrGuide():"";
  if(c.kind==="books")return P.booksMap?P.booksMap():"";
  if(c.kind==="ledgers"){const ids=Object.keys(A());return `<h2 style="margin-top:0">${esc(t.ledgers)}</h2>${ids.map(k=>{const x=mergeMod(A()[k],tr("acc",k));return `<details id="mb-top-${esc(k)}" ${sec===k?"open":""} class="mb-top"><summary><b>${esc(x.t)}</b></summary><div class="man">${x.p?`<p><b>${esc(x.p)}</b></p>`:""}${x.i?`<h4>${esc(t.impact)}</h4><p>${esc(x.i)}</p>`:""}${x.d?.length?`<h4 class="ok">${esc(t.do)}</h4>${ul(x.d)}`:""}${x.n?.length?`<h4 class="bad">${esc(t.dont)}</h4>${ul(x.n)}`:""}</div></details>`}).join("")}`}
  return ""}
function vBook(){const U=J.ui("mb",{ch:"rules",sec:"",lang:"en",q:""}),t=T(),C=chapters();const cur=C.find(c=>c.id===U.ch)||C[0];const q=(U.q||"").toLowerCase();
  const groups=[];for(const c of C){let g=groups.find(x=>x.n===c.g);if(!g)groups.push(g={n:c.g,items:[]});g.items.push(c)}
  const hit=c=>!q||JSON.stringify(c.x||c.title).toLowerCase().includes(q)||c.title.toLowerCase().includes(q);
  const toc=groups.map(g=>{const it=g.items.filter(hit);if(!it.length)return "";return `<div class="mb-g">${esc(g.n)}</div>${it.map(c=>`<div><button class="mb-i" data-a="mbGo" data-x="${esc(c.id)}|" aria-current="${c.id===cur.id}" ${c.sub?'style="padding-left:22px"':""}>${esc(c.title)}</button>${c.id===cur.id&&c.kind==="mod"?topics(c).map(p=>`<button class="mb-s" data-a="mbGo" data-x="${esc(c.id)}|${esc(p.id)}" aria-current="${U.sec===p.id}">${esc(p.title)}</button>`).join(""):""}</div>`).join("")}`}).join("");
  const nb=neighbors(C.map(c=>c.id),cur.id);const byId=id=>C.find(c=>c.id===id);
  const page=cur.kind==="mod"?mod(cur,U.sec):special(cur,U.sec);
  return `<div class="filters"><div class="seg" role="group" aria-label="Language">${["en","hi","bn"].map(l=>`<button data-set="mb.lang=${l}" aria-pressed="${U.lang===l}">${({en:"English",hi:"हिन्दी",bn:"বাংলা"})[l]}</button>`).join("")}</div><input type="search" data-ui="mb.q" value="${esc(U.q)}" placeholder="${esc(t.search)}" style="min-width:240px"><button class="btn" data-a="manPrint">Print / save PDF</button></div>
  <div class="mb"><nav class="mb-toc" aria-label="${esc(t.contents)}"><div class="mb-g" style="margin-top:0">${esc(t.contents)}</div>${toc||`<p class="muted">${esc(t.none)} “${esc(U.q)}”.</p>`}</nav>
  <article class="mb-page panel"><div class="pb">${page}<div class="row" style="justify-content:space-between;margin-top:16px">${nb.prev?`<button class="btn" data-a="mbGo" data-x="${esc(nb.prev)}|">${esc(t.prev)} ${esc(byId(nb.prev).title)}</button>`:"<span></span>"}${nb.next?`<button class="btn" data-a="mbGo" data-x="${esc(nb.next)}|">${esc(byId(nb.next).title)} ${esc(t.next)}</button>`:""}</div></div></article></div>`}
J.act("mbGo",el=>{const [ch,sec]=el.dataset.x.split("|");const U=J.ui("mb",{ch:"rules",sec:"",lang:"en",q:""});U.ch=ch;U.sec=sec||"";J.render();if(sec)setTimeout(()=>document.getElementById("mb-top-"+sec.replace(":","-"))?.scrollIntoView({block:"start",behavior:"smooth"}),80);else setTimeout(()=>document.querySelector(".mb-page")?.scrollIntoView({block:"start"}),50)});
J.vManualBook=vBook;
})();
