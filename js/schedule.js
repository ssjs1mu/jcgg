/* Schedules: every timed run (Claude, office PC robot, GitHub robot, Apps Script) in one list by time. Super Admin only.
   Nothing is typed here: the list is read live from the dashboard repo — data/schedules.json (Claude tasks, office PC, booklets; refreshed by the
   21:52 progress run) and data/schedule-auto.json (GitHub and Apps Script timers, generated from the code). A changed timer shows by itself.
   The badge in the left bar opens the list as a popup on any page; Home → Schedules shows the same list as a page. All times IST. */
(()=>{
const J=window.J,{S,esc,toast}=J;
const SRC=["https://raw.githubusercontent.com/ssjs1mu/jcgg-dashboard/main/data/","https://ssjs1mu.github.io/jcgg-dashboard/data/"];
const DN=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
let D=null,err="",at=0,busy=null,filt="all";
const sa=()=>J.myRole()==="Super Admin";
const now=()=>{const d=new Date(Date.now()+330*6e4);return {d,m:d.getUTCHours()*60+d.getUTCMinutes(),w:d.getUTCDay(),ymd:d.toISOString().slice(0,10)}};
const mins=t=>{const [h,m]=String(t).split(":");return +h*60+ +m};
const p2=n=>String(n).padStart(2,"0");
const stamp=()=>{const d=now().d;return p2(d.getUTCDate())+"-"+p2(d.getUTCMonth()+1)+"-"+d.getUTCFullYear()+" "+p2(d.getUTCHours())+":"+p2(d.getUTCMinutes())};
const dayNos=s=>/daily|every/i.test(s||"")?[0,1,2,3,4,5,6]:/mon.*sat/i.test(s||"")?[1,2,3,4,5,6]:/mon.*fri|weekday|trading/i.test(s||"")?[1,2,3,4,5]:DN.map((n,i)=>new RegExp(n,"i").test(s||"")?i:-1).filter(i=>i>=0);
const dayTxt=a=>a.length===7?"Daily":a.join()==="1,2,3,4,5"?"Mon-Fri":a.join()==="1,2,3,4,5,6"?"Mon-Sat":a.map(i=>DN[i]).join(", ");
const by=s=>/claude/i.test(s)?"Claude":/office|jcgg-sync/i.test(s)?"Office PC Robot":/github/i.test(s)?"GitHub Robot":s||"";
async function get(f){for(const b of SRC){try{const r=await fetch(b+f+"?_="+Date.now(),{cache:"no-store"});if(r.ok)return await r.json()}catch(e){}}throw new Error(f)}
const load=()=>busy||(busy=(async()=>{const [a,b]=await Promise.allSettled([get("schedules.json"),get("schedule-auto.json")]);
  err=[a,b].some(x=>x.status==="rejected")?"Part of the list could not be loaded — check the internet and press Refresh.":"";
  if(a.status==="rejected"&&b.status==="rejected"){at=Date.now();return}
  const T=a.value?.tasks||[],A=b.value?.rows||[],rows=[];
  /* a task with two timings is two lines, each at its own time */
  for(const t of T)for(const tm of (t.times?.length?t.times:[t.time]))rows.push({t:tm,name:t.name,by:by(t.source),days:dayNos(t.days),you:t.you||"",link:t.link||"",on:t.enabled!==false,note:t.note||"",mkt:/mon-fri/i.test(t.days||"")});
  for(const r of A)rows.push({t:r.time,end:r.end||"",every:r.every||"",name:r.name,by:by(r.source),days:r.days||[],you:"",link:r.link||"",on:true,note:""});
  rows.sort((x,y)=>x.t.localeCompare(y.t)||x.name.localeCompare(y.name));
  D={rows,hol:b.value?.holidays||[],asOf:a.value?.asOf||""};at=Date.now()})().finally(()=>{busy=null;paint()}));
/* over = its time has passed (it does not claim the run succeeded) */
const state=r=>{const n=now();if(!r.on)return ["off","Off"];if(!r.days.includes(n.w))return ["no","Not Today"];if(r.mkt&&D.hol.includes(n.ymd))return ["no","Market Holiday"];
  if(r.end)return n.m>mins(r.end)?["over","Time Over"]:n.m>=mins(r.t)?["run","Running"]:["later","Later"];return n.m>mins(r.t)?["over","Time Over"]:["later","Later"]};
/* Upcoming is always on top, the next one first. When nothing is left today, the first runs of the next working day stand there. */
const G=["","Running Now (Feeds)","Time Over Today","Other Days"];
const order=L=>{const n=now(),on=L.map(x=>({...x,g:["next","later"].includes(x.s[0])?0:x.s[0]==="run"?1:x.s[0]==="over"?2:3}));let up="Upcoming Today";
  if(!on.some(x=>x.g===0))for(let i=1;i<8;i++){const d=new Date(n.d.getTime()+i*864e5),w=d.getUTCDay(),y=d.toISOString().slice(0,10),T=on.filter(x=>x.g!==1&&x.r.days.includes(w)&&!(x.r.mkt&&D.hol.includes(y)));
    if(T.length){up=`Upcoming ${DN[w]} ${p2(d.getUTCDate())}-${p2(d.getUTCMonth()+1)}-${d.getUTCFullYear()}`;for(const x of T){x.g=0;x.s=["later",i===1?"Tomorrow":DN[w]]}T[0].s=["next","Next"];break}}
  return on.map((x,i)=>[x,i]).sort((a,b)=>a[0].g-b[0].g||a[1]-b[1]).map(([x])=>({...x,sec:x.g?G[x.g]:up}))};
const withSec=L=>L.flatMap((x,i)=>i&&L[i-1].sec===x.sec?[x]:[{head:x.sec,n:L.filter(y=>y.sec===x.sec).length},x]);
const list=()=>{let k=0,nx="";const L=(D?.rows||[]).map(r=>({r,s:state(r)}));const f=L.find(x=>x.s[0]==="later");nx=f?.r.t||"";
  for(const x of L)if(x.s[0]==="later"&&x.r.t===nx)x.s=["next","Next"];
  const pass=x=>filt==="all"||(filt==="you"&&x.r.you)||(filt==="main"&&!x.r.every);
  return {on:order(L.filter(x=>x.r.on&&pass(x))),off:L.filter(x=>!x.r.on),next:f?.r,you:L.filter(x=>x.r.you&&["later","next"].includes(x.s[0])).length,k}};
const timeTxt=r=>r.end?(r.t==="00:00"&&r.end==="23:59"?"All Day":r.t+" - "+r.end):r.t;
const url=u=>/^https:\/\//.test(u)?u:"";
const table=()=>{if(!D)return `<p class="hint">${esc(err||"Loading the schedules…")}</p>`;const L=list();
  const row=(x,i)=>{const r=x.r;return `<tr class="sc-${x.s[0]}${i%2?" sc-alt":""}${r.you?" sc-you":""}"><td class="num">${i+1}</td><td class="sc-t">${esc(timeTxt(r))}</td><td title="${esc(r.note)}"><b>${esc(r.name)}</b>${r.every?`<span class="sc-ev"> · ${esc(r.every)}</span>`:""}</td><td>${esc(r.by)}</td><td>${esc(dayTxt(r.days))}</td><td>${r.you?`<span class="sc-tag">Needs You</span> ${esc(r.you)}`:""}</td><td><span class="sc-st">${x.s[1]}</span></td><td>${url(r.link)?`<a href="${esc(url(r.link))}" target="_blank" rel="noopener" aria-label="Open ${esc(r.name)}">Open</a>`:""}</td></tr>`};
  const head='<thead><tr><th class="num">No.</th><th>Time (IST)</th><th>Schedule</th><th>Run By</th><th>Days</th><th>Needs You</th><th>Status</th><th>Link</th></tr></thead>';
  return `${err?`<p class="err">${esc(err)}</p>`:""}<div class="tbl-wrap"><table class="sheet sc-tbl">${head}<tbody>${(k=>withSec(L.on).map(x=>x.head?`<tr class="sc-sec"><td colspan="8">${esc(x.head)} (${x.n})</td></tr>`:row(x,k++)).join(""))(0)||'<tr><td colspan="8" class="muted">Nothing in this view.</td></tr>'}${L.off.length&&filt==="all"?`<tr class="sc-sec"><td colspan="8">Switched Off</td></tr>`+L.off.map(row).join(""):""}</tbody></table></div>`};
const bar=()=>{const L=D?list():null;return `<div class="sc-bar"><span><b>${esc(stamp())}</b>${L?` · ${L.on.length} lines · Next: <b>${L.next?esc(L.next.t+" "+L.next.name):"none left today"}</b> · <b class="sc-n">${L.you} still need you today</b>`:""}</span><span class="row"><select data-sc-f aria-label="Show">${[["all","All Schedules"],["you","Needs You"],["main","Main Only (No Feeds)"]].map(([k,l])=>`<option value="${k}" ${k===filt?"selected":""}>${l}</option>`).join("")}</select><button type="button" class="btn small" data-a="schedRefresh">Refresh</button><button type="button" class="btn small primary" data-a="schedPdf">Download PDF (A4)</button><button type="button" class="btn small sc-close" data-a="schedClose">✕ Close</button></span></div>`};
const inner=()=>bar()+table();
const html=()=>`<div class="sc-box">${inner()}</div>`;
/* ---- badge: left bar on the desktop, top line on the phone ---- */
function badge(){const old=[...document.querySelectorAll(".sc-badge:not(.st-badge)")];if(!S.ready||!sa()){old.forEach(b=>b.remove());return}
  const L=D?list():null;const h=`<span>⏰ Schedules</span>${L?.next?`<small>${esc(L.next.t)}</small>`:""}${L?.you?`<i>${L.you}</i>`:""}`;const tip=L?.next?`Next: ${L.next.t} ${L.next.name}${L.you?` · ${L.you} still need you today`:""}`:"All schedules";
  for(const [host,after,cls] of [[document.querySelector(".rail"),".brand","sc-badge"],[document.querySelector(".mtop"),"",'sc-badge sc-m']]){if(!host)continue;let b=host.querySelector(".sc-badge:not(.st-badge)"); /* the Store Alerts badge (storeapp.js) shares the look, not the button */
    if(!b){b=document.createElement("button");b.type="button";b.className=cls;b.dataset.a="schedOpen";const a=after&&host.querySelector(after);a?a.after(b):host.appendChild(b)}
    if(b._h!==h){b.innerHTML=h;b._h=h}b.title=tip;b.setAttribute("aria-label",tip)}}
function paint(){badge();document.querySelectorAll(".sc-box").forEach(b=>{if(b.contains(document.activeElement)&&document.activeElement.tagName==="SELECT")return;const w=b.querySelector(".tbl-wrap"),x=w?.scrollLeft||0;b.innerHTML=inner();const n=b.querySelector(".tbl-wrap");if(n)n.scrollLeft=x})}
const fresh=()=>{if(Date.now()-at>6e4)load()};
const open=()=>{if(!sa())return;fresh();J.drawer({title:"Schedules",wide:true,body:html()});};
J.act("schedOpen",open);J.act("schedClose",()=>J.closeDrawer());
J.act("schedRefresh",()=>load().then(()=>toast(err||"Schedules refreshed")));
document.addEventListener("change",e=>{if(e.target?.matches?.("[data-sc-f]")){filt=e.target.value;e.target.blur();paint()}});
/* ---- A4 PDF ---- */
const lib=(src,ok)=>ok()?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement("script");s.src=src;s.onload=()=>ok()?res():rej(new Error("PDF maker did not load"));s.onerror=()=>rej(new Error("PDF maker could not be loaded"));document.head.appendChild(s)});
const plain=s=>String(s).replace(/[–—]/g,"-").replace(/·/g,"-").replace(/[‘’]/g,"'").replace(/[^\x20-\x7e]/g,"");
J.schedPdf=async()=>{if(!D)await load();if(!D)throw new Error(err||"No schedules loaded");const C="https://cdnjs.cloudflare.com/ajax/libs/";
  await lib(C+"jspdf/2.5.1/jspdf.umd.min.js",()=>window.jspdf?.jsPDF);await lib(C+"jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js",()=>window.jspdf?.jsPDF?.API?.autoTable);
  const pdf=new window.jspdf.jsPDF({unit:"mm",format:"a4",orientation:"portrait"}),L=list(),st=stamp();
  const line=(x,i)=>[i+1,timeTxt(x.r),plain(x.r.name+(x.r.every?" - "+x.r.every:"")),x.r.by,dayTxt(x.r.days),plain(x.r.you),x.s[1]];
  const all=[...withSec(L.on),...(filt==="all"&&L.off.length?[{head:"Switched Off",n:L.off.length},...L.off]:[])];let no=0;
  const body=all.map(x=>x.head?[{content:`${x.head} (${x.n})`,colSpan:7,styles:{halign:"left",fillColor:[230,230,234],fontStyle:"bold",textColor:60}}]:line(x,no++));
  const meta=i=>all[i]?.head?null:all[i];
  pdf.autoTable({head:[["No.","Time (IST)","Schedule","Run By","Days","Needs You","Status"]],body,startY:21,margin:{left:10,right:10,top:21,bottom:12},rowPageBreak:"avoid",theme:"grid",
    styles:{font:"helvetica",fontSize:8,cellPadding:1.3,lineColor:[205,210,220],lineWidth:.15,textColor:[25,30,40],valign:"middle",overflow:"linebreak"},headStyles:{fillColor:[163,36,47],textColor:255,fontStyle:"bold"},
    columnStyles:{0:{cellWidth:9,halign:"right"},1:{cellWidth:23,fontStyle:"bold"},2:{cellWidth:59},3:{cellWidth:24},4:{cellWidth:17},5:{cellWidth:38},6:{cellWidth:20}},
    didParseCell:c=>{if(c.section!=="body")return;const x=meta(c.row.index);if(!x)return;const k=x.s[0];if(["over","no","off"].includes(k)){c.cell.styles.fillColor=[224,226,230];c.cell.styles.textColor=[115,120,130]}else if(k==="next")c.cell.styles.fillColor=[255,240,170];else c.cell.styles.fillColor=c.row.index%2?[232,241,253]:[255,255,255];
      if(x.r.you&&c.column.index===5){c.cell.styles.fontStyle="bold";if(!["over","no","off"].includes(k)){c.cell.styles.fillColor=[255,224,190];c.cell.styles.textColor=[154,52,18]}}},
    didDrawPage:()=>{pdf.setFont("helvetica","bold");pdf.setFontSize(14);pdf.setTextColor(163,36,47);pdf.text("JCGG - Schedules",10,12);pdf.setFont("helvetica","normal");pdf.setFontSize(8.5);pdf.setTextColor(70);pdf.text("As on "+st+" IST",200,12,{align:"right"});pdf.text("Grey = time over or not today    Yellow = next    Orange = needs you",10,17.5)}});
  const n=pdf.getNumberOfPages();for(let i=1;i<=n;i++){pdf.setPage(i);pdf.setFont("helvetica","normal");pdf.setFontSize(8);pdf.setTextColor(110);pdf.text("Page "+i+" of "+n,200,291,{align:"right"})}
  const name="JCGG Schedules "+st.replace(":","").replace(" ","_")+".pdf";pdf.save(name);return {name,pages:n,pdf}};
J.act("schedPdf",async el=>{el.disabled=true;try{const r=await J.schedPdf();toast(r.name+" downloaded")}catch(e){toast(e.message)}finally{el.disabled=false}});
/* ---- the page ---- */
{const h=J.MODS.find(m=>m.id==="home");if(h)h.tabs.push(["sched","Schedules",()=>{fresh();return html()},()=>paint(),sa])}
J.afterRender.push(badge);
setInterval(()=>{if(document.hidden||!S.ready||!sa())return;if(Date.now()-at>6e5)load();else paint()},6e4);
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&S.ready&&sa()&&D)Date.now()-at>6e5?load():paint()});
{let k=0;const t=setInterval(()=>{if(S.ready){clearInterval(t);if(sa())load()}else if(++k>300)clearInterval(t)},1000)}
})();
