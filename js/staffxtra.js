/* Staff quarter CESC · Billing Error · perks — OT adjustments, approved by the Super Admin.
   • Quarter: a tick beside each staff name (account field qtr). The quarter's CESC connection (meta/staffQtr.conn, its bill records:
     period + amount) is shared EQUALLY among the ticked staff in service in the bill's period month — one person alone pays the whole bill.
     Counted from the joining month; each share falls due in the payroll month of the bill date.
   • Billing Error shorts (js/billerr.js) fall due in the month of the bill.
   • Every month both are taken from that month's OT (Billing Error first); what OT cannot cover carries to the next month; in the exit
     month the whole balance is taken, plus perks of the running service year (from bills, meta/staffPerks) and a CESC estimate for days
     after the last bill (share of the highest bill of the last 12 months × days ÷ 30).
   • Nothing is deducted, shown or printed until the Super Admin approves it (meta/otAdj.ap["m|sid"]). Approving a locked (processed)
     month asks the Super Admin password once, opens the database for the months concerned, re-posts each month's salary from the first
     approved month onward (carry-forward changes later months) and the database locks again by itself. */
(()=>{
const J=window.J,{esc,inr,money0,r2,fmtDate,today,toast}=J;
const arr=x=>Array.isArray(x)?x:[];
const SA=()=>J.myRole?.()==="Super Admin";
const FROM=()=>J.settings().payrollFrom||J.settings().startMonth||"2026-04";
const Q=()=>J.get("meta","staffQtr")||{id:"staffQtr",conn:"ebill-05177197003",bills:{}};
const P=()=>arr(J.get("meta","staffPerks")?.items);
const AP=()=>J.get("meta","otAdj")?.ap||{};
const saveMeta=async d=>{await J.store.put("meta",d);J.S.c.meta.set(d.id,d)};
const dim=m=>{const [y,mo]=m.split("-").map(Number);return new Date(y,mo,0).getDate()};
const mEnd=m=>m+"-"+String(dim(m)).padStart(2,"0");
const dd=(a,b)=>Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/864e5);
const addM=(m,k)=>{const [y,mo]=m.split("-").map(Number);const d=new Date(y,mo-1+k,1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")};
const sName=s=>s?(s.code?s.code.replace(/^JCGG-/,"")+" ":"")+s.name:"—";
const stints=s=>J.H?.stints?J.H.stints(s):[];
const lastExit=s=>stints(s).at(-1)?.exit||"";
const inSvc=(s,m)=>J.H?.inServiceRange?J.H.inServiceRange(s,m+"-01",mEnd(m)):true;
const curM=()=>today().slice(0,7);
// ---------- quarter CESC bills ----------
/* bill records of the quarter connection: period (consumption month), bill date, amount payable (round net; gross when an earlier credit made it nil) */
function bills(){const q=Q();const e=q.conn&&J.get("meta",q.conn);const out={};
  for(const b of (Array.isArray(e?.bills)?e.bills:Object.values(e?.bills||{}))){if(!b?.period)continue;const a=+b.roundNet>0?+b.roundNet:+b.roundGross||+b.gross||0;if(a>0)out[b.period]={p:b.period,bd:b.billDate||mEnd(b.period),amt:a,no:b.billNo||""}}
  for(const [p,a] of Object.entries(q.bills||{})){if(a===""||a==null)delete out[p];else out[p]={p,bd:mEnd(p),amt:+a,no:"typed"}}return out}
const residents=p=>J.staffList(true).filter(s=>s.qtr&&inSvc(s,p));
function share(p){const b=bills()[p];if(!b)return null;const R=residents(p);return {...b,ids:R.map(s=>s.id),each:R.length?r2(b.amt/R.length):0}}
J.qtrShare=share;
/* CESC estimate at exit: highest bill of the last 12 months ÷ people staying on the exit day, × days since the last billed period ÷ 30 */
J.qtrEstimate=(s,exit)=>{if(!exit||!s.qtr)return {amt:0};const B=bills();const em=exit.slice(0,7);const ps=Object.keys(B).filter(p=>p<=em).sort();const last=ps.at(-1);
  const hiP=Object.keys(B).filter(p=>p>addM(em,-12)&&p<=em).sort((a,b)=>B[b].amt-B[a].amt)[0];if(!hiP||!last||last===em)return {amt:0};
  const days=Math.max(0,dd(mEnd(last),exit));const n=Math.max(1,J.staffList(true).filter(x=>x.qtr&&J.H.inServiceRange(x,exit,exit)).length);const sh=r2(B[hiP].amt/n);
  return {amt:Math.round(sh*days/30),hiP,hi:B[hiP].amt,n,share:sh,days}};
// ---------- perks (from bills only) ----------
const perksOf=sid=>P().filter(p=>arr(p.sids).includes(sid)).map(p=>({date:p.date,item:p.item,ref:p.ref||"",amt:r2((+p.amt||0)/arr(p.sids).length),id:p.id})).sort((a,b)=>a.date.localeCompare(b.date));
function yearStart(s,d){const j=stints(s).filter(x=>x.join&&x.join<=d).at(-1)?.join||s.doj||"";if(!j)return "";let st=d.slice(0,4)+j.slice(4);if(st>d)st=(+d.slice(0,4)-1)+j.slice(4);return st<j?j:st}
const yearEnd=st=>{const d=new Date(st+"T12:00:00");d.setFullYear(d.getFullYear()+1);d.setDate(d.getDate()-1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
J.perksYear=(s,upto)=>{const st=yearStart(s,upto);if(!st)return {st:"",en:"",list:[],tot:0};const list=perksOf(s.id).filter(p=>p.date>=st&&p.date<=upto);return {st,en:yearEnd(st),list,tot:r2(list.reduce((t,p)=>t+p.amt,0))}};
// ---------- the plan: what falls due each month and what that month's OT can take ----------
function berrDue(sid){const a=J.billErrAcc?.();const o={};if(!a)return o;for(const v of J.all("vouchers"))if(v.src?.col==="billerr")for(const l of v.lines)if(l.a===a&&l.s===sid&&l.dr>0){const m=v.date.slice(0,7);o[m]=r2((o[m]||0)+l.dr)}return o}
function cesqDue(s){const o={};for(const p of Object.keys(bills())){const sh=share(p);if(!sh||!sh.ids.includes(s.id))continue;const bm=sh.bd.slice(0,7);const m=bm<p?p:bm;(o[m]??=[]).push({p,amt:sh.each,n:sh.ids.length,bill:sh.amt})}return o}
J.otPlan=s=>{const out=[];const B=berrDue(s.id),C=cesqDue(s);if(!Object.keys(B).length&&!Object.keys(C).length&&!(lastExit(s)&&(J.perksYear(s,lastExit(s)).tot||J.qtrEstimate(s,lastExit(s)).amt)))return out;
  const last=J.H?.lastClosedMonth?.()||curM();const end=curM()>last?curM():last;let cb=0,cc=0;
  const exM=lastExit(s).slice(0,7),to=exM>end&&exM<=addM(end,3)?exM:end;/* a leaving day already recorded: its month shows before it begins */
  for(let m=FROM();m<=to;m=addM(m,1)){if(m>end&&m!==exM)continue;const nb=B[m]||0,nc=r2((C[m]||[]).reduce((t,x)=>t+x.amt,0));if(!inSvc(s,m)){cb=r2(cb+nb);cc=r2(cc+nc);continue}
    const ex=lastExit(s);const exitHere=!!ex&&ex.slice(0,7)===m;const ov=J.get("payroll",m)?.ov?.[s.id]||{};let ot=0;try{ot=Math.max(0,+J.payCalc(s,m,ov).finalOT||0)}catch(e){ot=0}
    const tb=r2(cb+nb),tc=r2(cc+nc);const db=exitHere?tb:Math.min(tb,ot),dc=exitHere?tc:Math.min(tc,Math.max(0,r2(ot-db)));
    const perk=exitHere?J.perksYear(s,ex).tot:0,qe=exitHere?J.qtrEstimate(s,ex).amt:0;
    if(tb||tc||perk||qe)out.push({m,ot:r2(ot),nb,nc,cesc:C[m]||[],tb,tc,berr:r2(db),cesq:r2(dc),perk:r2(perk),qtr:r2(qe),exit:exitHere?ex:"",cfb:r2(tb-db),cfc:r2(tc-dc)});
    cb=r2(tb-db);cc=r2(tc-dc)}
  return out};
const same=(a,x)=>a&&["berr","cesq","perk","qtr"].every(k=>Math.abs((+a[k]||0)-(+x[k]||0))<0.5);
// ---------- payroll hook: only what the Super Admin approved; a locked month only once it was applied ----------
J.staffExtra=(s,m)=>{const z={berr:0,cesq:0,perkRec:0,qtrEst:0,exit:""};const a=AP()[m+"|"+s.id];if(!a)return z;if(J.monthLocked?.(m,s.id)&&!a.applied)return z;
  return {berr:+a.berr||0,cesq:+a.cesq||0,perkRec:+a.perk||0,qtrEst:+a.qtr||0,exit:a.exit||""}};
// ---------- UI: Payroll → Quarter & perks (Super Admin) ----------
function vQtr(){if(!SA())return `<div class="panel pb muted">Super Admin only.</div>`;const q=Q();const B=bills();const ro=J.readOnly?.();
  const S=J.staffList(true).filter(s=>s.active!==false||s.qtr||(lastExit(s)&&lastExit(s)>=FROM()+"-01")).sort((a,b)=>(b.active!==false)-(a.active!==false)||String(a.code||"").localeCompare(String(b.code||"")));
  const E=J.all("meta").filter(x=>/^ebill-/.test(x.id));const ps=Object.keys(B).sort().reverse();
  return `<div class="filters"><label class="fld"><span>Staff quarter CESC connection</span><select data-a="qtrConn" ${ro?"disabled":""}>${E.map(e=>`<option value="${e.id}" ${q.conn===e.id?"selected":""}>${esc((e.consumerNo||e.id.slice(6))+" · "+(e.name||""))}</option>`).join("")}<option value="" ${!q.conn?"selected":""}>— none —</option></select></label>
   ${ro?"":`<button class="btn w" data-a="qtrBill">+ Bill (typed)</button><button class="btn primary w" data-a="perkAdd">+ Give Products (Perks)</button>`}<span class="hint">Tick who stays in the quarter. Each CESC bill is shared equally among them (one person alone pays it all) and taken from OT once approved under OT adjustments.</span></div>
  <section class="panel"><h2>Staying in the staff quarter</h2><div class="tbl-wrap"><table class="sheet" style="width:auto"><thead><tr><th>Staff</th><th>Stays</th><th>Joined</th><th>Left</th><th class="num">CESC share so far</th></tr></thead><tbody>
   ${S.map(s=>{const C=cesqDue(s);const tot=r2(Object.values(C).flat().reduce((t,x)=>t+x.amt,0));const st=stints(s).at(-1)||{};return `<tr><td>${esc(sName(s))}${s.active===false?' <span class="hint">left</span>':""}</td><td><input type="checkbox" data-a="qtrTick" data-x="${s.id}" ${s.qtr?"checked":""} ${ro?"disabled":""}></td><td>${st.join?fmtDate(st.join):""}</td><td>${st.exit?fmtDate(st.exit):""}</td><td class="num">${tot?inr.format(tot):""}</td></tr>`}).join("")}</tbody></table></div></section>
  <section class="panel"><h2>Quarter CESC bills · shared equally</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Period</th><th>Bill no.</th><th>Bill date</th><th class="num">Amount</th><th>Staying</th><th class="num">Share each</th><th>Taken in payroll</th></tr></thead><tbody>
   ${ps.map(p=>{const sh=share(p);return `<tr><td>${J.monthLabel(p)}</td><td class="mono">${esc(sh.no)}</td><td>${fmtDate(sh.bd)}</td><td class="num">${inr.format(sh.amt)}</td><td>${sh.ids.map(id=>esc(sName(J.get("accounts",id)))).join(", ")||'<span class="hint">nobody ticked</span>'}</td><td class="num">${sh.ids.length?inr.format(sh.each):""}</td><td>${J.monthLabel(sh.bd.slice(0,7)<p?p:sh.bd.slice(0,7))}</td></tr>`}).join("")||'<tr><td colspan="7" class="muted">No bills on the chosen connection.</td></tr>'}</tbody></table></div></section>
  ${backTable()}
  <section class="panel"><h2>Perks from bills · given back if the person leaves during the service year</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Date</th><th>Item</th><th>Bill / ref</th><th>Staff</th><th class="num">Total ₹</th><th class="num">Each</th><th></th></tr></thead><tbody>
   ${P().slice().sort((a,b)=>b.date.localeCompare(a.date)).map(p=>`<tr><td>${fmtDate(p.date)}</td><td>${esc(p.item)}</td><td>${esc(p.ref||"")}</td><td>${arr(p.sids).map(id=>esc(sName(J.get("accounts",id)))).join(", ")}</td><td class="num">${inr.format(+p.amt||0)}</td><td class="num">${inr.format(r2((+p.amt||0)/Math.max(1,arr(p.sids).length)))}</td><td>${ro?"":`<button class="btn small" data-a="perkDel" data-x="${esc(p.id)}">Delete</button>`}</td></tr>`).join("")||'<tr><td colspan="7" class="muted">None yet.</td></tr>'}</tbody></table></div></section>`}
J.act("qtrConn",async el=>{if(!SA())return;await saveMeta({...Q(),id:"staffQtr",conn:el.value});toast("Quarter connection saved");J.render()});
J.act("qtrTick",async el=>{if(!SA()||J.readOnly?.())return toast("Super Admin only");const s=J.get("accounts",el.dataset.x);if(!s)return;const n={...s,qtr:!!el.checked};await J.store.put("accounts",n);J.S.c.accounts.set(n.id,n);toast(s.name+(n.qtr?" stays in the quarter":" removed from the quarter"));J.render()});
J.act("qtrBill",()=>{if(!SA())return;const q=Q();J.drawer({title:"Quarter CESC bill (typed)",submit:"Save",body:`<p class="hint">Only for a bill not on the connection. Leave the amount blank to remove a typed period.</p><div class="form">${J.fld("Period (consumption month)",`<input type="month" name="m" required value="${curM()}">`)}${J.fld("Amount payable ₹",`<input type="number" step="any" name="a">`)}</div>`,
  onSubmit:async fd=>{if(!fd.m)return "Pick the month.";const d=JSON.parse(JSON.stringify(q));d.id="staffQtr";d.bills??={};if(fd.a==="")delete d.bills[fd.m];else d.bills[fd.m]=+fd.a;await saveMeta(d);toast("Saved")}})});
/* Perk from a bill: products are ticked on the recorded bill, so date, bill and price come by themselves. Each product leaves the stock (consume, dept
   "Staff Perks") and its cost moves from the head the bill was booked to → Staff Perks & Bonus. Deleting the perk takes both back. */
const given=(b,i)=>r2(P().filter(p=>p.bill===b&&p.li===i).reduce((t,p)=>t+(+p.qty||0),0));
J.perkLines=()=>{const from=J.addDays(today(),-200),out=[];for(const b of J.all("bills")){if(!b.date||b.date<from||(b.div&&b.div!=="jcgg"))continue;arr(b.lines).forEach((l,i)=>{if(l.fkFee||l.kind==="fee"||!(+l.total>0))return;const q=+l.qty||1,left=r2(q-given(b.id,i));if(left<=0)return;out.push({b,i,l,left,rate:r2(+l.total/q)})})}return out.sort((x,y)=>y.b.date.localeCompare(x.b.date))};
function headOf(b,l){if(l.map?.exp&&J.get("accounts",l.map.exp))return l.map.exp;const v=J.get("vouchers",b.vid);const d=arr(v?.lines).filter(x=>x.dr>0&&J.get("accounts",x.a)?.kind==="expense").sort((x,y)=>y.dr-x.dr)[0];return d?.a||""}
function itemOf(b,l,i){const mv=J.get("moves",b.moveId||"mv-"+b.id);const S=arr(mv?.lines),n=arr(b.lines).slice(0,i+1).filter(x=>x.map?.kind==="stock").length-1;const by=l.map?.kind==="stock"?S[n]:null;const same=x=>x&&Math.abs(+x.rate-(+l.total/(+l.qty||1)))<1;return same(by)?by:S.find(x=>same(x)&&+x.qty===+l.qty)||null}
J.perkSave=async({picks,typed,sids,date})=>{const by=J.S.me?.email||"",at=Date.now(),new_=[];const who=sids.map(id=>sName(J.get("accounts",id))).join(", ");
  for(const x of picks){const {b,i,l}=x,id="pk-"+J.uid(),q=x.qty,amt=r2(x.rate*q),d=date||b.date;const p={id,date:d,item:(q!==1?q+" × ":"")+String(l.desc||"").replace(/\s*\(inv [^)]*\)/,""),ref:[b.vendorName,b.orderNo||b.invNo].filter(Boolean).join(" "),amt,sids,qty:q,bill:b.id,li:i,by,at};
    const st=itemOf(b,l,i);if(st){p.mv="mv-"+id;await J.store.put("moves",{id:p.mv,type:"consume",date:d,m:d.slice(0,7),dept:"Staff Perks",note:"Given as perk to "+who,lines:[{item:st.item,qty:q}],hand:J.S.me?.name||"",noPhoto:true,createdAt:at})}
    const h=headOf(b,l);if(h){const pa=J.sysAcc("perks")?.id||await J.ensureAcc("Staff Perks & Bonus","expense","perks");if(pa!==h){const v=await J.postVoucher({newId:"jv-"+id,type:"journal",date:d,lines:[{a:pa,dr:amt,cr:0,n:p.item+" · given to "+who},{a:h,dr:0,cr:amt,n:p.item}],ref:b.orderNo||b.invNo||"",src:{col:"meta",id:"staffPerks",label:"Staff perks"},narr:"Perk given to "+who+" · "+p.item+" · bill "+(b.orderNo||b.invNo||"")});p.jv=v.id}}
    new_.push(p)}
  if(typed)new_.push({id:J.uid(),date:date||today(),item:typed.item,ref:typed.ref,amt:r2(typed.amt),sids,by,at});
  await saveMeta({...(J.get("meta","staffPerks")||{}),id:"staffPerks",items:[...P(),...new_]});return new_};
J.act("perkAdd",()=>{if(!SA())return;const S=J.staffList(true).filter(s=>s.active!==false).sort((a,b)=>String(a.code||"").localeCompare(String(b.code||"")));const L=J.perkLines();
  J.drawer({title:"Give Products To Staff · Perks",wide:true,submit:"Save Perks",body:`<div class="form">${J.fld("Find the product on a bill",`<input type="search" id="pkQ" placeholder="e.g. watch, t-shirt, jacket" autocomplete="off">`)}${J.fld("Given on (blank = bill date)",`<input type="date" name="date" max="${today()}">`)}</div>
   <div class="tbl-wrap" style="max-height:300px"><table class="sheet"><thead><tr><th></th><th>Bill Date</th><th>Product</th><th>Bill</th><th class="num">Rate ₹</th><th class="num">Left</th><th>Give Qty</th></tr></thead><tbody id="pkT">${L.map((x,n)=>`<tr data-t="${esc((x.l.desc+" "+x.b.vendorName+" "+(x.b.orderNo||"")+" "+x.b.invNo).toLowerCase())}" hidden><td><input type="checkbox" name="l_${n}" aria-label="Give ${esc(x.l.desc)}"></td><td style="white-space:nowrap">${fmtDate(x.b.date)}</td><td>${esc(x.l.desc)}</td><td>${esc((x.b.vendorName||"")+" "+(x.b.orderNo||x.b.invNo||""))}</td><td class="num">${inr.format(x.rate)}</td><td class="num">${x.left}</td><td><input type="number" name="q_${n}" value="${x.left}" min="0" max="${x.left}" step="any" style="width:70px"></td></tr>`).join("")}</tbody></table></div><p class="hint" id="pkH">Type 2 letters or more; bills of the last 200 days.</p>
   <h3 class="ph" style="padding:6px 0 0">Given To (value is shared equally)</h3><div class="row" style="flex-wrap:wrap;gap:8px">${S.map(s=>`<label class="row" style="gap:4px"><input type="checkbox" name="s_${s.id}"> ${esc(sName(s))}${lastExit(s)?` <span class="chip warn">Leaving ${fmtDate(lastExit(s))}</span>`:""}</label>`).join("")}</div>
   <details style="margin-top:8px"><summary>Not On A Bill Here? Type It</summary><div class="form">${J.fld("Item",`<input name="item" placeholder="e.g. Puja gift">`)}${J.fld("Bill / voucher ref",`<input name="ref">`)}${J.fld("Total amount ₹",`<input type="number" step="any" name="amt">`)}</div></details>
   <p class="hint">Products ticked here go out of stock and their cost moves to Staff Perks &amp; Bonus. If the person leaves before 1 year, the value comes back in the final settlement.</p>`,
   onSubmit:async fd=>{const sids=Object.keys(fd).filter(k=>k.startsWith("s_")&&fd[k]).map(k=>k.slice(2)),picks=[];for(let n=0;n<L.length;n++)if(fd["l_"+n]){const q=+fd["q_"+n];if(!(q>0)||q>L[n].left)return "Check the quantity of "+L[n].l.desc+".";picks.push({...L[n],qty:q})}
     const typed=+fd.amt>0&&String(fd.item||"").trim()?{item:String(fd.item).trim(),ref:String(fd.ref||"").trim(),amt:+fd.amt}:null;if((fd.item||fd.amt)&&!typed)return "Type both the item and its amount.";if(!picks.length&&!typed)return "Tick a product.";if(!sids.length)return "Tick who got it.";
     await J.perkSave({picks,typed,sids,date:fd.date||""});toast("Perks saved");setTimeout(()=>J.render(),50)}});
  const q=document.getElementById("pkQ");if(q)q.oninput=()=>{const w=q.value.toLowerCase().trim().split(/\s+/).filter(Boolean),on=q.value.trim().length>1;let n=0;document.querySelectorAll("#pkT tr").forEach(tr=>{const v=tr.querySelector("[type=checkbox]").checked||(on&&w.every(x=>tr.dataset.t.includes(x))&&n<60);if(v)n++;tr.hidden=!v});const h=document.getElementById("pkH");if(h)h.textContent=on?(n?n+" found":"Nothing found on the bills of the last 200 days"):"Type 2 letters or more; bills of the last 200 days."}});
J.act("perkDel",async el=>{const p=P().find(x=>x.id===el.dataset.x);if(!SA()||!p||!confirm("Take back this perk entry?"+(p.mv||p.jv?" The product returns to stock and the cost to its old head.":"")))return;
  if(p.jv)await J.deleteVoucher(p.jv);if(p.mv&&J.get("moves",p.mv))await J.store.del("moves",p.mv);await saveMeta({...(J.get("meta","staffPerks")||{}),id:"staffPerks",items:P().filter(x=>x.id!==p.id)});toast("Taken back");J.render()});
/* who holds perks, since when they are free, and what comes back from someone leaving */
const holders=()=>J.staffList(true).map(s=>{const ex=lastExit(s),y=J.perksYear(s,ex||today());return {s,ex,y}}).filter(x=>x.y.tot&&(!x.ex||x.ex>=FROM()+"-01"));
function backTable(){const R=holders();if(!R.length)return "";return `<section class="panel"><h2>Perks By Staff</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Staff</th><th>Joined</th><th>Service Year Ends</th><th>Items</th><th class="num">Value ₹</th><th>Last Day</th><th class="num">To Take Back ₹</th><th>Status</th></tr></thead><tbody>${R.map(({s,ex,y})=>{const back=ex&&ex<y.en,m=ex.slice(0,7),a=AP()[m+"|"+s.id];return `<tr><td>${esc(sName(s))}</td><td>${fmtDate(stints(s).at(-1)?.join||y.st)}</td><td>${fmtDate(y.en)}</td><td>${y.list.map(p=>esc(p.item)).join(", ")}</td><td class="num">${inr.format(y.tot)}</td><td>${ex?fmtDate(ex):""}</td><td class="num dr">${back?inr.format(y.tot):""}</td><td>${!back?'<span class="hint">Nothing to take back while in service</span>':a&&Math.abs((+a.perk||0)-y.tot)<.5?`<span class="chip ok">Approved · ${J.monthLabel(m)} salary</span>`:`<button class="btn small" data-go="staff" data-tab="otadj">Approve In OT Adjustments</button>`}</td></tr>`}).join("")}</tbody></table></div></section>`}
// ---------- UI: Payroll → OT adjustments (Super Admin) ----------
function rowsAll(){const R=[];for(const s of J.staffList(true))for(const x of J.otPlan(s)){const a=AP()[x.m+"|"+s.id];R.push({s,x,a,st:!a?"new":same(a,x)?(J.monthLocked(x.m,s.id)&&!a.applied?"apply":"ok"):"changed"})}
  return R.sort((p,q)=>p.x.m.localeCompare(q.x.m)||String(p.s.code||"").localeCompare(String(q.s.code||"")))}
function vOtAdj(){if(!SA())return `<div class="panel pb muted">Super Admin only.</div>`;const A=rowsAll(),f=J.ui("otadjSid","")||"";const R=A.filter(r=>!f||r.s.id===f);const ppl=[...new Map(A.map(r=>[r.s.id,r.s])).values()];const ro=J.readOnly?.();const todo=R.filter(r=>r.st!=="ok");
  const ST={new:'<span class="chip warn">To approve</span>',changed:'<span class="chip bad">Changed — approve again</span>',apply:'<span class="chip warn">Approved · to apply</span>',ok:'<span class="chip ok">Approved · in payroll</span>'};
  return `<div class="filters"><label class="fld"><span>Staff</span><select data-ach="otF"><option value="">Everyone</option>${ppl.map(s=>`<option value="${s.id}" ${f===s.id?"selected":""}>${esc(sName(s))}</option>`).join("")}</select></label><span class="hint">Billing error and quarter CESC are taken from OT (Billing Error first; the rest carries forward); at exit the whole balance plus the service year's perks and a CESC estimate. Nothing shows on any payroll screen or payslip until approved here. Approving a processed (locked) month asks the Super Admin password once and re-posts the salary from that month on.</span>
   ${ro||!todo.length?"":`<button class="btn primary w" data-a="otApprove">Approve ${f?esc(sName(ppl.find(s=>s.id===f))):"All"} · ${todo.length} Pending</button>`}</div>
  <section class="panel"><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Month</th><th>Staff</th><th class="num">OT ₹</th><th class="num">Billing error due</th><th class="num">Taken</th><th class="num">Carry</th><th class="num">CESC due</th><th class="num">Taken</th><th class="num">Carry</th><th class="num">Perks back</th><th class="num">CESC est.</th><th class="num">Total cut</th><th>Status</th></tr></thead><tbody>
   ${R.map(r=>{const x=r.x;const tot=r2(x.berr+x.cesq+x.perk+x.qtr);return `<tr><td>${J.monthLabel(x.m)}${J.monthLocked(x.m,r.s.id)?" 🔒":""}</td><td>${esc(sName(r.s))}${x.exit?' <span class="chip plain">exit '+fmtDate(x.exit)+"</span>":""}</td><td class="num">${inr.format(x.ot)}</td><td class="num">${x.tb?inr.format(x.tb):""}</td><td class="num dr">${x.berr?inr.format(x.berr):""}</td><td class="num">${x.cfb?inr.format(x.cfb):""}</td><td class="num" title="${esc(x.cesc.map(c=>J.monthLabel(c.p)+" bill ₹"+c.bill+" ÷ "+c.n).join(" · "))}">${x.tc?inr.format(x.tc):""}</td><td class="num dr">${x.cesq?inr.format(x.cesq):""}</td><td class="num">${x.cfc?inr.format(x.cfc):""}</td><td class="num dr">${x.perk?inr.format(x.perk):""}</td><td class="num dr">${x.qtr?inr.format(x.qtr):""}</td><td class="num"><b>${inr.format(tot)}</b></td><td>${ST[r.st]}</td></tr>`}).join("")||'<tr><td colspan="13" class="muted">Nothing to adjust — no billing error posted to a staff member, nobody ticked as staying in the quarter, no exits with perks.</td></tr>'}</tbody></table></div></section>`}
J.act("otF",el=>{J.S.ui.otadjSid=el.value;J.render()});
J.act("otApprove",()=>{if(!SA())return toast("Super Admin only");const f=J.ui("otadjSid","")||"";const R=rowsAll().filter(r=>r.st!=="ok"&&(!f||r.s.id===f));if(!R.length)return toast("Nothing pending");
  const locked=R.filter(r=>J.monthLocked(r.x.m,r.s.id));const first=R.map(r=>r.x.m).sort()[0];const last=J.H.lastClosedMonth();
  const save=async applied=>{const cur=J.get("meta","otAdj")||{id:"otAdj",ap:{}};const ap={...(cur.ap||{})};const by=J.S.me?.name||J.S.me?.email||"";
    for(const r of R){const x=r.x;ap[x.m+"|"+r.s.id]={berr:x.berr,cesq:x.cesq,perk:x.perk,qtr:x.qtr,exit:x.exit,by,at:Date.now(),applied:applied||!J.monthLocked(x.m,r.s.id)}}
    await saveMeta({...cur,id:"otAdj",ap,log:[...arr(cur.log),{at:Date.now(),by,t:"approved "+R.length+" OT adjustments ("+J.monthLabel(first)+" on)"}].slice(-200)})};
  const repost=async reason=>{let n=0;for(let m=first;m<=last;m=addM(m,1)){try{const r=await J.H.syncMonth(m,reason);n+=(r?.main||0)+(r?.adj||0)}catch(e){console.warn("otAdj sync",m,e)}}return n};
  if(!locked.length){(async()=>{await save(false);const n=await repost("OT adjustments approved");toast("Approved · "+n+" salary entries updated");J.render()})();return}
  J.drawer({title:"Approve OT adjustments · Super Admin password",submit:"Approve and re-post",body:`<p class="hint" style="margin-top:0">${R.length} adjustments, ${locked.length} in processed (locked) months from ${J.monthLabel(first)}. Salary of every month from ${J.monthLabel(first)} to ${J.monthLabel(last)} is re-posted (carry-forward moves later months too); the locks stay, and the database locks again by itself.</p>${J.fld("Super Admin password",`<input type="password" name="pw" autocomplete="off" required>`)}`,
    onSubmit:async fd=>{const proof=await J.hrProof(fd.pw||"");if(!proof)return "Wrong password.";const cur=J.get("meta","attLock")||{};
      for(let m=first;m<=last;m=addM(m,1))if((cur.dbl||[]).includes(m)){try{await J.fdb().collection("dbunlock").doc(m).set({proof,until:Date.now()+29*60000,by:J.S.me?.name||J.S.me?.email||""})}catch(e){return "The database refused the password for "+J.monthLabel(m)+"."}}
      await save(true);const n=await repost("OT adjustments approved by the Super Admin");await J.hrLogPut?.("OT adjustments approved and applied "+J.monthLabel(first)+" – "+J.monthLabel(last));toast("Approved · "+n+" salary entries re-posted");setTimeout(()=>J.render(),100)}})});
J.vQtr=vQtr;J.vOtAdj=vOtAdj;
const add=(k=0)=>{const m=J.MODS?.find(x=>x.id==="staff");if(m){const i=()=>m.tabs.findIndex(t=>t[0]==="payroll");if(!m.tabs.some(t=>t[0]==="otadj"))m.tabs.splice(i()<0?m.tabs.length:i()+1,0,["otadj","OT adjustments",vOtAdj]);if(!m.tabs.some(t=>t[0]==="qtr"))m.tabs.splice(i()<0?m.tabs.length:i()+1,0,["qtr","Quarter & perks",vQtr]);return}if(k<50)setTimeout(()=>add(k+1),20)};add();
})();
