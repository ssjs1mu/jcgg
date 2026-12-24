/* To do — one dated list of everything that needs your hand: Swiggy / Zomato payouts that don't tally, bank receipts with no billed week,
   supplier / online-store payments still waiting for a bill (Hyperpure, Flipkart, Amazon, Zepto…), missing Petpooja days and a stale Google Pay file.
   Every row has the button that fixes it (upload or attach). "Refresh & match" re-runs the matching after you upload. Reads and re-matches only. */
(()=>{
const J=window.J,{esc,fmtDate,today,daysBetween,r2}=J;
const inr=x=>"₹"+Number(x).toLocaleString("en-IN",{maximumFractionDigits:2});
const btn=(a,t,x,cls)=>`<button type="button" class="btn small ${cls||"w"}" data-a="${a}"${x?` data-x="${esc(x)}"`:""}>${t}</button>`;
const closed=()=>J.get("meta","todoClosed")?.m||{};
const keyOf=x=>x.area+"|"+x.date+"|"+(x.amt==null?"":Math.round(x.amt*100));
function items(){const L=[],t=today(),fy=J.fyOf(t).start;
  // 1 Swiggy / Zomato weeks
  for(const [k,re,lab] of [["swiggy",/swiggy/i,"Swiggy"],["zomato",/zomato/i,"Zomato"]]){const D=J.aggData&&J.aggData(k,re);if(!D)continue;
    for(const c of D.rows){const wk=fmtDate(c.from)+" – "+fmtDate(c.to);
      if(c.nb){const s=c.recs[0];L.push({date:s.date,area:lab,pri:2,amt:c.got,what:`Bank receipt ${esc(s.no)} of ${inr(c.got)} has no billed week. Find the week it pays for: upload the ${lab} settlement report that lists it, or the Petpooja bills of that week if they are missing.`,act:btn("aggUpload","Upload "+lab+" report")+btn("ppUpload","Upload Petpooja listing")});continue}
      if(!c.recs.length){const late=daysBetween(c.pay,t);if(late>8)L.push({date:c.pay,area:lab,pri:1,amt:c.exp,what:`Week ${wk}: ${inr(c.gross)} billed, about ${inr(c.exp)} should have been paid by ${fmtDate(c.pay)}, but no bank receipt. Check the ${lab} payout / bank statement; upload the settlement report if it was paid in another amount.`,act:btn("aggUpload","Upload "+lab+" report")+`<a class="btn small w" href="#import">Bank statement</a>`});
        else L.push({date:c.pay,area:lab,pri:3,amt:c.exp,what:`Week ${wk}: ${inr(c.gross)} billed. Payout of about ${inr(c.exp)} expected around ${fmtDate(c.pay)} — nothing to do yet.`,act:""});continue}
      if(c.repOk&&c.adj==null&&Math.abs(c.gap)>.5){L.push({date:c.recs[0].date,area:lab,pri:3,amt:c.gap,what:`Week ${wk}: ${lab} report (${inr(c.rep.pay)}) matches the bank receipt. Commission true-up of ${inr(Math.abs(c.gap))} is booked when you press Refresh &amp; match — nothing to upload.`,act:""});continue}
      if(c.rep&&!c.repOk&&c.adj==null)L.push({date:c.recs[0].date,area:lab,pri:2,amt:r2(c.got-c.rep.pay),what:`Week ${wk}: ${lab} report says ${inr(c.rep.pay)} but the bank received ${inr(c.got)}. Check deductions (ads, penalties, adjustments) in the report or the bank statement.`,act:btn("aggUpload","Upload "+lab+" report")});
      else if(c.adj==null&&Math.abs(c.diff)>J.aggTol(c))L.push({date:c.recs[0].date,area:lab,pri:2,amt:c.diff,what:`Week ${wk}: received ${inr(c.got)} against ${inr(c.exp)} expected (${c.diff>0?"+":"−"}${inr(Math.abs(c.diff))}). Upload the ${lab} settlement report for this week to book the real commission.`,act:btn("aggUpload","Upload "+lab+" report")})}}
  // 2 payments to vendors / online stores still waiting for a bill
  const bills=new Set(J.all("bills").filter(b=>b.file||b.fileName).map(b=>b.vid).filter(Boolean));
  for(const a of J.all("accounts").filter(a=>a.kind==="vendor"&&a.active!==false)){let adv=r2(J.balanceOf(a.id));if(adv<=1)continue;
    const pays=J.all("vouchers").filter(v=>v.date>=fy&&(v.lines||[]).some(l=>l.a===a.id&&l.dr>0)&&v.type!=="purchase").sort((x,y)=>y.date.localeCompare(x.date));
    for(const v of pays){if(adv<=0.5)break;const amt=r2(v.lines.filter(l=>l.a===a.id).reduce((s,l)=>s+l.dr,0)),pend=r2(Math.min(amt,adv));adv=r2(adv-amt);
      L.push({date:v.date,area:"Bill awaited",pri:2,amt,what:`Paid ${inr(amt)} to <b>${esc(a.name)}</b> (${esc(v.no||"")}) — ${pend<amt-0.5?inr(pend)+" of it has":"has"} no bill booked yet (ledger Dr ${inr(r2(J.balanceOf(a.id)))}). Upload the invoice so the stock and expense go to the right heads.`,act:btn("billUpload","Upload bill","","primary w")+J.docsBtn("vouchers",v,a.name)})}}
  // purchases with no bill file
  // online-store / supplier purchases with no bill file — one row per vendor per day (cash market buys need no bill)
  if(J.baData)for(const d of J.baData(fy)){if(/cash|local market/i.test(d.a.name))continue;const by={};for(const m of d.miss)(by[m.v.date]=by[m.v.date]||[]).push(m);
    for(const [dt,ms] of Object.entries(by)){const tot=r2(ms.reduce((q,m)=>q+m.amt,0));L.push({date:dt,area:"Bill missing",pri:2,amt:tot,what:`${ms.length>1?ms.length+" purchases":"Purchase "+esc(ms[0].v.no||"")} from <b>${esc(d.a.name)}</b> ha${ms.length>1?"ve":"s"} no bill file. Attach the bill / order page.`,act:btn("billUpload","Upload bill","","primary w")+ms.map(m=>J.docsBtn("vouchers",m.v,d.a.name)).join("")})}}
  // 3 Petpooja days missing
  const miss=[];for(let d=J.settings().startMonth+"-01";d<t;d=J.addDays(d,1))if(!J.get("ppday",d)&&d>=fy)miss.push(d);
  for(const d of miss)L.push({date:d,area:"Petpooja",pri:2,amt:null,what:`No Petpooja sales uploaded for ${fmtDate(d)}. If the restaurant was open, upload the order listing covering this date.`,act:btn("ppUpload","Upload Petpooja listing")});
  // 4 Google Pay file
  if(J.gpay){const x=J.gpay.txns();const last=x.reduce((m,y)=>y.d>m?y.d:m,"");if(!last||daysBetween(last,t)>1)L.push({date:last||t,area:"Google Pay",pri:2,amt:null,what:`Google Pay file ends ${last?fmtDate(last):"— none"}. Export the transactions CSV from the GPay Business app (Android), save it, then upload it here.`,act:btn("gpUpload","Upload GPay CSV","","primary w")})}
  L.forEach(x=>x.key=keyOf(x));const rk=x=>x.area==='Bill missing'?1:0;return L.sort((x,y)=>x.pri-y.pri||rk(x)-rk(y)||x.date.localeCompare(y.date))}
function vTodo(){const C=closed();const all=items(),L=all.filter(x=>!C[x.key]),CL=all.filter(x=>C[x.key]);const act=L.filter(x=>x.pri<3),by={};for(const x of act)by[x.area]=(by[x.area]||0)+1;
  const pc=p=>p===1?'<span class="chip bad">Urgent</span>':p===2?'<span class="chip warn">To do</span>':'<span class="chip plain">Waiting</span>';
  return `<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px;justify-content:space-between"><div class="row" style="gap:6px;flex-wrap:wrap"><b>${act.length} to do</b>${Object.entries(by).map(([k,n])=>`<span class="chip plain">${esc(k)} ${n}</span>`).join("")}</div>
   <div class="row" style="gap:6px">${btn("todoRefresh","↻ Refresh & match","","primary w")}</div></div>
   <p class="hint" style="margin-top:0">Upload or attach what a row asks for, then press <b>Refresh &amp; match</b> — the app re-posts the online sales, re-matches receipts and bills, and clears the rows that are now done. Urgent first, then by date.</p>
   <div class="tbl-wrap"><table class="fit"><thead><tr><th>#</th><th>Date</th><th>Area</th><th>What needs to be done</th><th class="r">Amount</th><th>Action</th><th></th></tr></thead><tbody>${L.map((x,i)=>`<tr><td>${i+1}</td><td>${fmtDate(x.date)}</td><td>${esc(x.area)}</td><td>${x.what}</td><td class="r">${x.amt==null?"":inr(x.amt)}</td><td><div class="row" style="gap:4px;flex-wrap:wrap">${x.act}${x.pri<3?btn("todoClose","Close — nothing to upload",x.key,""):""}</div></td><td>${pc(x.pri)}</td></tr>`).join("")||'<tr><td colspan="7" class="muted">Nothing pending — all matched.</td></tr>'}</tbody></table></div>${CL.length?`<details style="margin-top:12px"><summary><b>Closed (${CL.length})</b> — settled with a reason; they stay closed</summary><div class="tbl-wrap"><table class="fit"><thead><tr><th>Date</th><th>Area</th><th>Item</th><th>Reason</th><th>Closed</th><th></th></tr></thead><tbody>${CL.map(x=>`<tr><td>${fmtDate(x.date)}</td><td>${esc(x.area)}</td><td>${x.what}</td><td>${esc(C[x.key].why)}</td><td>${fmtDate(C[x.key].on)}</td><td>${btn("todoReopen","Reopen",x.key)}</td></tr>`).join("")}</tbody></table></div></details>`:""}`}
J.vTodo=vTodo;J.todoItems=()=>items();J.todoCount=()=>items().filter(x=>x.pri<3&&!closed()[x.key]).length;
const REASON={Petpooja:"No sales that day (closed)",Swiggy:"Small difference accepted / no report available",Zomato:"Small difference accepted / no report available","Bill awaited":"No bill available — payment accepted as is","Bill missing":"No bill available","Google Pay":"No UPI sales since last file"};
J.act("todoClose",async el=>{const key=el.dataset.x;const it=items().find(x=>x.key===key);if(!it)return;const why=prompt("Why is nothing needed? (saved with the row)",REASON[it.area]||"Not required");if(why===null)return;
  await J.safe(async()=>{const cur=J.get("meta","todoClosed")||{id:"todoClosed",m:{}};const m={...(cur.m||{}),[key]:{why:why||"Not required",on:today(),by:J.user?.()?.email||""}};await J.store.put("meta",{...cur,id:"todoClosed",m});J.render()},"Closed")});
J.act("todoReopen",async el=>{const cur=J.get("meta","todoClosed");if(!cur)return;const m={...(cur.m||{})};delete m[el.dataset.x];await J.safe(async()=>{await J.store.put("meta",{...cur,m});J.render()},"Reopened")});
J.act("todoRefresh",async()=>{await J.safe(async()=>{const ds=J.all("ppday").filter(x=>x.orders.some(q=>q.agg&&q.pays.some(p=>p.m==="online"))).map(x=>x.id);for(const d of ds)await J.ppRepost(d);
  try{await J.billsReconcile?.()}catch(e){console.warn(e)}try{await J.run("gpRerun")}catch(e){}let n=0;try{n=await J.aggBookVerified?.()||0}catch(e){console.warn(e)}J.render();if(n)J.toast?.(n+" commission true-up"+(n>1?"s":"")+" booked from settlement reports")},"Re-matched — list refreshed")});
const reg=(mod,tab,at)=>{let k=0;const add=()=>{const m=J.MODS.find(x=>x.id===mod);if(m){if(!m.tabs.some(t=>t[0]==="todo")){const i=m.tabs.findIndex(t=>t[0]===at);m.tabs.splice(i<0?0:i,0,["todo","To do",vTodo])}return}if(++k<40)setTimeout(add,250)};add()};
reg("sales","todo","daily");reg("home","todo","mis");
})();
