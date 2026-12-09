/* Weekly updates (MIS report → "Weekly updates" tile).
   One checklist per week (Monday–Sunday) of everything that has to be downloaded and uploaded: every bank, card and wallet statement,
   Sales & Cash, Staff KOT, Inventory and purchase bills. Each line shows when it was last updated, where to download it from and a
   button that opens the place to upload it. Tick a line when done; when every line is ticked "Mark week finished" closes the week and the
   next week's list opens. Sunday is the day to finish. A week that is not finished by Sunday (quota, no time) stays open and turns
   overdue, so it must be completed on the following days — it never disappears. Kept in meta/weekly; nothing is posted to any book. */
(()=>{
const J=window.J,{S,esc,fmtDate,today,toast}=J;const arr=x=>Array.isArray(x)?x:[];
const ID="weekly";const doc=()=>J.get("meta",ID)||{id:ID,kind:"weekly",weeks:{}};
const save=async d=>{d={...d,id:ID,kind:"weekly"};await J.store.put("meta",d);try{S.c.meta.set(ID,d)}catch(e){}};
const ymd=t=>t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0");
const addDays=(d,n)=>{const t=new Date(d+"T00:00:00");t.setDate(t.getDate()+n);return ymd(t)};
const monday=d=>{const t=new Date(d+"T00:00:00");const w=(t.getDay()+6)%7;return addDays(d,-w)};
const days=(a,b)=>Math.round((new Date(b+"T00:00:00")-new Date(a+"T00:00:00"))/864e5);
const maxD=(xs)=>xs.reduce((m,x)=>x&&x>m?x:m,"");
const safe=f=>{try{return f()}catch(e){return ""}};
// ---- what was last updated, and when
const accLast=a=>{let d="",at=0;for(const p of (J.D?.post?.get(a.id)||[])){if(!p.v?.imp)continue;if(p.date>d)d=p.date;if((p.v.createdAt||0)>at)at=p.v.createdAt}return {d,at}};
const LAST={
  pp:()=>maxD(J.all("ppday").map(x=>x.id)),
  gpay:()=>safe(()=>maxD((J.gpay?.txns?.()||[]).map(t=>String(t.date||t.d||"").slice(0,10)))),
  agg:()=>maxD(J.all("vouchers").filter(v=>/swiggy|zomato/i.test((v.narr||"")+(v.party?J.accName?.(v.party)||"":""))).map(v=>v.date)),
  cash:()=>maxD(J.all("cashday").map(c=>c.date||c.id)),
  kot:()=>maxD(J.all("kotday").map(k=>k.date||k.id)),
  bills:()=>maxD(J.all("bills").map(b=>b.date||b.billDate||"")),
  stock:()=>maxD(J.all("moves").map(m=>m.date||""))};
// ---- the list (same every week)
const list=()=>{const out=[];
  const accs=J.accsOf(["bank","card","wallet"]).filter(a=>a.active!==false);
  const SEC={bank:"Bank accounts",card:"Credit cards",wallet:"Wallets"};
  for(const k of ["bank","card","wallet"])for(const a of accs.filter(x=>x.kind===k).sort((x,y)=>String(x.name).localeCompare(String(y.name)))){const l=accLast(a);
    out.push({key:"acc:"+a.id,sec:SEC[k],acc:a.id,last:l.d,at:l.at,dl:k==="bank"?"Statement from net banking / app (PDF or Excel)":k==="card"?"Latest card statement (PDF)":"Wallet statement / passbook",go:"uploadStmt"})}
  out.push({key:"pp",sec:"Sales & Cash",name:"Petpooja daily sales report",last:LAST.pp(),dl:"Petpooja → Reports → order listing (Excel)",mod:"sales",tab:"daily"},
    {key:"gpay",sec:"Sales & Cash",name:"Google Pay & UPI collections",last:LAST.gpay(),dl:"Google Pay business / bank statement",mod:"sales",tab:"upi"},
    {key:"agg",sec:"Sales & Cash",name:"Swiggy / Zomato statements",last:LAST.agg(),dl:"Swiggy and Zomato partner portals — settlement reports",mod:"sales",tab:"agg"},
    {key:"cash",sec:"Sales & Cash",name:"Cash counter — day counts",last:LAST.cash(),dl:"Count the till and enter it",mod:"sales",tab:"cash"},
    {key:"kot",sec:"Staff KOT",name:"Daily KOT book",last:LAST.kot(),dl:"Staff food slips of the week",mod:"kot",tab:"sheet"},
    {key:"kottally",sec:"Staff KOT",name:"Daily tally with Petpooja",last:LAST.pp(),dl:"Petpooja staff-food report",mod:"kot",tab:"tally"},
    {key:"bills",sec:"Inventory & purchases",name:"Supplier bills — all bills of the week",last:LAST.bills(),dl:"Paper / WhatsApp / e-mail bills",mod:"inventory",tab:"bills"},
    {key:"stock",sec:"Inventory & purchases",name:"Stock in hand and consumption",last:LAST.stock(),dl:"Weekly stock count",mod:"inventory",tab:"stock"});
  return out};
// ---- weeks to show: every unfinished week from the start up to this week, plus the next week once this one is finished
const weeks=()=>{const d=doc();const cur=monday(today());const start=d.start||cur;const out=[];
  for(let w=start;w<=cur;w=addDays(w,7))if(!d.weeks?.[w]?.closed||w===cur)out.push(w);
  if(d.weeks?.[cur]?.closed)out.push(addDays(cur,7));return out};
const pend=()=>{const d=doc(),L=list(),cur=monday(today());let n=0,late=0;for(const w of weeks()){if(w>cur)continue;if(d.weeks?.[w]?.closed)continue;const left=L.filter(i=>!d.weeks?.[w]?.done?.[i.key]).length;n+=left;if(left&&addDays(w,6)<today())late+=left}return {n,late}};
J.weeklyTile=()=>{const p=pend();const sun=addDays(monday(today()),6);return ["wk","Weekly updates",'<span class="mt-n">'+(p.n?p.n+" to do":"All done")+"</span>",p.late?p.late+" overdue — finish now":"Finish by Sunday "+fmtDate(sun),p.late?"#B91C1C,#F87171":"#0F766E,#2DD4BF"]};
const dueChip=w=>{const sun=addDays(w,6),t=today();if(w>monday(t))return `<span class="chip plain">Starts ${fmtDate(w)}</span>`;if(t>sun)return `<span class="chip bad">Overdue ${days(sun,t)} day${days(sun,t)===1?"":"s"} — was due Sunday ${fmtDate(sun)}</span>`;if(t===sun)return `<span class="chip crit">Due today (Sunday)</span>`;return `<span class="chip warn">Due Sunday ${fmtDate(sun)} · ${days(t,sun)} day${days(t,sun)===1?"":"s"} left</span>`};
J.weeklyPanel=()=>{const d=doc(),L=list(),cur=monday(today());const secs=[...new Set(L.map(i=>i.sec))];
  return `<p class="hint" style="margin:0 0 8px">Download each statement or report, upload it, and tick the line. When every line is ticked, finish the week and the next week's list opens. Sunday is the day to finish; if the quota or time runs out, the week stays open and overdue until it is done.</p>`+weeks().map(w=>{const W=d.weeks?.[w]||{};const closed=!!W.closed;const left=L.filter(i=>!W.done?.[i.key]).length;const sun=addDays(w,6);
    const body=secs.map(s=>`<tr><th colspan="5" class="wk-sec">${esc(s)}</th></tr>`+L.filter(i=>i.sec===s).map(i=>{const dn=W.done?.[i.key];const fresh=i.acc?(i.at&&i.at>=new Date(w+"T00:00:00").getTime()&&i.at<=new Date(sun+"T23:59:59").getTime()):(i.last&&i.last>=w);
      const nm=i.acc?(J.ledLink?J.ledLink(i.acc,J.accName(i.acc)):esc(J.accName(i.acc))):esc(i.name);
      const act=i.go?`<button class="btn small w" data-a="${i.go}" data-x="${esc(i.acc)}">Upload</button>`:`<button class="btn small" data-go="${i.mod}" data-tab="${i.tab}">Open</button>`;
      return `<tr class="${dn?"wk-done":""}"><td style="width:28px"><input type="checkbox" data-a="wkTick" data-x="${w}|${esc(i.key)}" ${dn?"checked":""} ${closed?"disabled":""} aria-label="Done"></td><td>${nm}</td><td>${i.last?esc(fmtDate(i.last)):'<span class="muted">never</span>'}${fresh?' <span class="chip ok">updated this week</span>':""}</td><td class="hint">${esc(i.dl)}</td><td style="white-space:nowrap">${closed?"":act}</td></tr>`}).join("")).join("");
    return `<section class="panel" style="margin:0 0 12px"><div class="row pb" style="justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><b>Week ${esc(fmtDate(w))} – ${esc(fmtDate(sun))}</b> ${closed?`<span class="chip ok">Finished ${esc(fmtDate(ymd(new Date(W.closed))))}</span>`:dueChip(w)}</div>
      <div class="row" style="gap:8px"><button class="btn small" data-a="wkCsv" data-x="${w}">Download list</button>${closed?"":`<button class="btn small ${left?"":"primary"}" data-a="wkClose" data-x="${w}" ${left||w>cur?"disabled":""}>${w>cur?"Not started":left?left+" left":"Mark week finished"}</button>`}</div></div>
      <div class="tbl-wrap"><table class="fit"><thead><tr><th></th><th>Update</th><th>Last updated</th><th>Download from</th><th></th></tr></thead><tbody>${body}</tbody></table></div></section>`}).join("")};
J.act("wkTick",async el=>{const [w,k]=String(el.dataset.x).split("|");const d=doc();const W={...(d.weeks?.[w]||{}),done:{...(d.weeks?.[w]?.done||{})}};if(W.closed)return;
  if(W.done[k])delete W.done[k];else W.done[k]={at:Date.now(),by:S.me?.email||S.me?.name||""};await save({...d,start:d.start||monday(today()),weeks:{...(d.weeks||{}),[w]:W}});J.render()});
J.act("wkClose",async el=>{const w=el.dataset.x;const d=doc();const L=list();const W=d.weeks?.[w]||{};if(L.some(i=>!W.done?.[i.key]))return toast("Tick every line first");
  await save({...d,start:d.start||monday(today()),weeks:{...(d.weeks||{}),[w]:{...W,closed:Date.now(),closedBy:S.me?.email||S.me?.name||""}}});toast("Week finished — next week's list is open");J.render()});
J.act("wkCsv",el=>{const w=el.dataset.x;const W=doc().weeks?.[w]||{};const rows=[["Section","Update","Last updated","Download from","Done"],...list().map(i=>[i.sec,i.acc?J.accName(i.acc):i.name,i.last||"never",i.dl,W.done?.[i.key]?"Yes":"No"])];J.saveFile("weekly-updates-"+w+".csv",J.toCSV(rows))});
})();
