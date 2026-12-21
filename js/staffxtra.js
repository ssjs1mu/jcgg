/* Staff quarter · CESC split · perks register · recoveries in Payroll.
   • meta/staffQtr {conn: ebill record of the quarter's CESC connection, bills:{YYYY-MM:₹} typed by hand (override the connection's history),
     res:{staffId:[{from,to}]}} — each month's bill is shared among the staff living there, in proportion to the days each stayed (equal when all stayed the whole month).
   • Each person's CESC share is a perk, as are perks entered from bills (meta/staffPerks).
   • Perks are a yearly compensation counted per SERVICE year (from the latest joining date): whoever leaves during a service year
     gives back that year's perks. A resident who leaves before the next CESC bill also pays an estimate: his share of the highest bill
     of the last 12 months, pro-rata to the days since the last bill. Both are deducted in the exit month's payroll (final settlement).
   • J.staffExtra(s,m,…) gives Payroll the month's extra deductions: Billing Error short (from OT; whole balance at exit), perks recovered,
     quarter CESC estimate. Locked months read what was posted, so they never move. Applies from Settings xdedFrom (default 2026-12). */
(()=>{
const J=window.J,{esc,inr,money0,r2,fmtDate,today,toast}=J;
const arr=x=>Array.isArray(x)?x:[];
const FROM=()=>J.settings().xdedFrom||"2026-12";
const Q=()=>J.get("meta","staffQtr")||{id:"staffQtr",conn:"",bills:{},res:{}};
const P=()=>arr(J.get("meta","staffPerks")?.items);
const saveMeta=async d=>{await J.store.put("meta",d);J.S.c.meta.set(d.id,d)};
const dim=m=>{const [y,mo]=m.split("-").map(Number);return new Date(y,mo,0).getDate()};
const mEnd=m=>m+"-"+String(dim(m)).padStart(2,"0");
const dd=(a,b)=>Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/864e5);
const addM=(m,k)=>{const [y,mo]=m.split("-").map(Number);const d=new Date(y,mo-1+k,1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")};
const sName=s=>(s.code?s.code.replace(/^JCGG-/,"")+" ":"")+s.name;
const stints=s=>J.H?.stints?J.H.stints(s):[];
const lastExit=s=>stints(s).at(-1)?.exit||"";
// ---------- quarter ----------
function bills(){const q=Q();const out={};const e=q.conn&&J.get("meta",q.conn);if(e?.hist)for(const [m,a] of Object.entries(e.hist))if(+a>0)out[m]=+a;for(const [m,a] of Object.entries(q.bills||{}))if(a===""||a==null)delete out[m];else out[m]=+a;return out}
const stays=sid=>arr(Q().res?.[sid]);
function daysIn(sid,m){const a=m+"-01",b=mEnd(m);let n=0;for(const st of stays(sid)){const f=st.from&&st.from>a?st.from:a;const t=st.to&&st.to<b?st.to:b;if(st.from&&st.from>b)continue;if(st.to&&st.to<a)continue;if(t>=f)n+=dd(f,t)+1}return n}
const livesOn=(sid,d)=>stays(sid).some(st=>(!st.from||st.from<=d)&&(!st.to||st.to>=d));
function split(m){const B=bills();const amt=+B[m]||0;const ids=Object.keys(Q().res||{});const D=ids.map(id=>[id,daysIn(id,m)]).filter(x=>x[1]>0);const tot=D.reduce((t,x)=>t+x[1],0);
  const per={};if(amt&&tot)for(const [id,n] of D)per[id]=r2(amt*n/tot);return {m,amt,per,days:Object.fromEntries(D)}}
J.qtrSplit=split;
// ---------- perks ----------
function perksOf(sid){const out=[];const B=bills();for(const m of Object.keys(B)){const sp=split(m);if(sp.per[sid])out.push({date:mEnd(m),item:"Quarter CESC "+J.monthLabel(m)+" ("+sp.days[sid]+" days)",amt:sp.per[sid],src:"cesc"})}
  for(const p of P())if(arr(p.sids).includes(sid))out.push({date:p.date,item:p.item,amt:r2((+p.amt||0)/arr(p.sids).length),src:"bill",ref:p.ref||"",id:p.id});return out.sort((a,b)=>a.date.localeCompare(b.date))}
function yearStart(s,d){const j=stints(s).filter(x=>x.join&&x.join<=d).at(-1)?.join||s.doj||"";if(!j)return "";let y=+d.slice(0,4);let st=y+j.slice(4);if(st>d)st=(y-1)+j.slice(4);return st<j?j:st}
const yearEnd=st=>{const d=new Date(st+"T12:00:00");d.setFullYear(d.getFullYear()+1);d.setDate(d.getDate()-1);return J.iso?J.iso(d):d.toISOString().slice(0,10)};
J.perksYear=(s,upto)=>{const st=yearStart(s,upto);if(!st)return {st:"",en:"",list:[],tot:0};const list=perksOf(s.id).filter(p=>p.date>=st&&p.date<=upto);return {st,en:yearEnd(st),list,tot:r2(list.reduce((t,p)=>t+p.amt,0))}};
// CESC estimate at exit: share of the highest bill of the last 12 months among those living there on the exit day, × days since the last bill ÷ 30
J.qtrEstimate=(s,exit)=>{if(!exit||!livesOn(s.id,exit))return {amt:0};const B=bills();const em=exit.slice(0,7);const ms=Object.keys(B).filter(m=>m<=em).sort();const last=ms.at(-1);
  const hiM=Object.keys(B).filter(m=>m>addM(em,-12)&&m<=em).sort((a,b)=>B[b]-B[a])[0];if(!hiM)return {amt:0};
  const st=stays(s.id).filter(x=>(!x.from||x.from<=exit)).at(-1);let from=last?J.addDays(mEnd(last),1):(st?.from||exit);if(st?.from&&st.from>from)from=st.from;const days=Math.max(0,dd(from,exit)+1);
  const n=Math.max(1,Object.keys(Q().res||{}).filter(id=>livesOn(id,exit)).length);const share=r2(B[hiM]/n);return {amt:Math.round(share*days/30),hiM,hi:B[hiM],n,share,days,from}};
// ---------- payroll hook ----------
J.staffExtra=(s,m,o={})=>{const z={berr:0,perkRec:0,qtrEst:0,exit:""};if(m<FROM())return z;const ov=o.ov||{};const sv=J.get("vouchers","salm-"+m);
  if(sv&&J.monthLocked?.(m,s.id)){const be=J.billErrAcc?.(),pr=J.all("accounts").find(a=>a.sys==="perkrec")?.id;for(const l of sv.lines){if(l.s!==s.id)continue;if(be&&l.a===be)z.berr+=l.cr;if(pr&&l.a===pr){if(/estimate/i.test(l.n||""))z.qtrEst+=l.cr;else z.perkRec+=l.cr}}return z}
  const ex=lastExit(s);const exitHere=!!ex&&ex.slice(0,7)===m;z.exit=exitHere?ex:"";
  const open=J.billErrOpen?J.billErrOpen(s.id,mEnd(m),sv?.id):0;const typed=k=>ov[k]!=null&&ov[k]!=="";
  z.berr=r2(typed("berr")?Math.min(+ov.berr,open):exitHere?open:Math.min(open,Math.max(0,+o.finalOT||0)));
  if(exitHere){z.perkRec=r2(typed("perkrec")?+ov.perkrec:J.perksYear(s,ex).tot);z.qtrEst=r2(typed("qtr")?+ov.qtr:J.qtrEstimate(s,ex).amt)}
  return z};
// ---------- UI: Staff & Payroll → Quarter & perks ----------
const ui=()=>J.ui("sqtr",{});
function vQtr(){const q=Q();const B=bills();const T=today();const S=J.staffList(true).filter(s=>s.active!==false||Object.keys(q.res||{}).includes(s.id)||(lastExit(s)&&lastExit(s)>=addM(T.slice(0,7),-12)+"-01")).sort((a,b)=>String(a.code||"").localeCompare(String(b.code||"")));
  const E=J.all("meta").filter(x=>/^ebill-/.test(x.id));const ro=J.readOnly?.();const months=Object.keys(B).sort().reverse().slice(0,12);
  const resIds=Object.keys(q.res||{}).filter(id=>stays(id).length);
  return `<div class="filters"><label class="fld"><span>Quarter CESC connection</span><select id="qtr-conn" ${ro?"disabled":""}><option value="">— none (enter bills below) —</option>${E.map(e=>`<option value="${e.id}" ${q.conn===e.id?"selected":""}>${esc((e.consumerNo||e.id.slice(6))+" · "+(e.name||"")+(e.addr?" · "+String(e.addr).slice(0,30):""))}</option>`).join("")}</select></label>
   ${ro?"":`<button class="btn w" data-a="qtrSave">Save quarter</button><button class="btn w" data-a="qtrBill">+ Bill month</button><button class="btn primary w" data-a="perkAdd">+ Perk from a bill</button>`}
   <span class="hint">CESC share and bill perks count per service year; leaving during the year gives that year's perks back in the exit month's payroll.</span></div>
  <section class="panel"><h2>Who stays in the staff quarter</h2><div class="tbl-wrap"><table class="sheet" style="width:auto"><thead><tr><th>Staff</th><th>Stays</th><th>From</th><th>To (blank = still there)</th><th class="num">Days ${J.monthLabel(T.slice(0,7)).slice(0,3)}</th></tr></thead><tbody>
   ${S.map(s=>{const st=stays(s.id).at(-1)||{};return `<tr data-sid="${s.id}"><td>${esc(sName(s))}${s.active===false?' <span class="hint">left</span>':""}</td><td><input type="checkbox" class="qr-on" ${st.from||st.to||stays(s.id).length?"checked":""} ${ro?"disabled":""}></td><td><input type="date" class="qr-from" style="width:150px" value="${esc(st.from||"")}" ${ro?"disabled":""}></td><td><input type="date" class="qr-to" style="width:150px" value="${esc(st.to||"")}" ${ro?"disabled":""}></td><td class="num">${daysIn(s.id,T.slice(0,7))||""}</td></tr>`}).join("")}</tbody></table></div><p class="hint pb">Earlier stays are kept; a new From date after an earlier To starts a new stay.</p></section>
  <section class="panel"><h2>CESC bill split · last 12 bills</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Bill month</th><th class="num">Bill ₹</th><th>Shared among (days · ₹)</th><th class="num">Residents</th></tr></thead><tbody>
   ${months.map(m=>{const sp=split(m);const ids=Object.keys(sp.per);return `<tr><td>${J.monthLabel(m)}${q.bills?.[m]!=null?' <span class="hint">typed</span>':""}</td><td class="num">${inr.format(sp.amt)}</td><td>${ids.map(id=>{const s=J.get("accounts",id);return esc(s?sName(s):id)+" <span class='hint'>"+sp.days[id]+"d</span> "+inr.format(sp.per[id])}).join(" · ")||'<span class="hint">nobody marked as staying</span>'}</td><td class="num">${ids.length}</td></tr>`}).join("")||'<tr><td colspan="4" class="muted">Pick the quarter\'s CESC connection or add bill months.</td></tr>'}</tbody></table></div></section>
  <section class="panel"><h2>Perks by staff · current service year</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Staff</th><th>Deposit</th><th>Service year</th><th class="num">Quarter CESC</th><th class="num">Perks from bills</th><th class="num">Total this year</th><th class="num">CESC estimate if leaves today</th><th class="num">Recover if leaves today</th><th>Exit</th></tr></thead><tbody>
   ${S.map(s=>{const ex=lastExit(s);const upto=ex&&ex<=T?ex:T;const y=J.perksYear(s,upto);const c=r2(y.list.filter(p=>p.src==="cesc").reduce((t,p)=>t+p.amt,0)),b=r2(y.tot-c);const est=J.qtrEstimate(s,upto);if(!y.tot&&!est.amt&&!livesOn(s.id,upto))return "";
     return `<tr class="clk" data-a="perkList" data-x="${s.id}" style="cursor:pointer"><td>${esc(sName(s))}</td><td>${esc({yes:"Yes",no:"No",omit:"Omitted"}[s.deposit]||"—")}</td><td>${y.st?fmtDate(y.st)+" – "+fmtDate(y.en):"—"}</td><td class="num">${c?inr.format(c):""}</td><td class="num">${b?inr.format(b):""}</td><td class="num"><b>${inr.format(y.tot)}</b></td><td class="num" title="${est.amt?`Highest bill ${J.monthLabel(est.hiM)} ₹${inr.format(est.hi)} ÷ ${est.n} = ₹${inr.format(est.share)}/month × ${est.days} days ÷ 30`:""}">${est.amt?inr.format(est.amt):""}</td><td class="num dr">${inr.format(r2(y.tot+est.amt))}</td><td>${ex?fmtDate(ex)+(ex.slice(0,7)>=FROM()?' <span class="chip warn">in '+J.monthLabel(ex.slice(0,7)).slice(0,3)+' payroll</span>':""):""}</td></tr>`}).join("")||'<tr><td colspan="9" class="muted">No perks yet.</td></tr>'}</tbody></table></div></section>
  <section class="panel"><h2>Perks entered from bills · ${P().length}</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Date</th><th>Item</th><th>Bill / ref</th><th>Staff</th><th class="num">Total ₹</th><th class="num">Each</th><th></th></tr></thead><tbody>
   ${P().slice().sort((a,b)=>b.date.localeCompare(a.date)).map(p=>`<tr><td>${fmtDate(p.date)}</td><td>${esc(p.item)}</td><td>${esc(p.ref||"")}</td><td>${arr(p.sids).map(id=>{const s=J.get("accounts",id);return esc(s?sName(s):id)}).join(", ")}</td><td class="num">${inr.format(+p.amt||0)}</td><td class="num">${inr.format(r2((+p.amt||0)/Math.max(1,arr(p.sids).length)))}</td><td>${ro?"":`<button class="btn small" data-a="perkDel" data-x="${esc(p.id)}">Delete</button>`}</td></tr>`).join("")||'<tr><td colspan="7" class="muted">None yet.</td></tr>'}</tbody></table></div></section>`}
J.act("qtrSave",async()=>{if(J.readOnly?.())return toast("View only");const q=JSON.parse(JSON.stringify(Q()));q.id="staffQtr";q.res??={};q.conn=document.getElementById("qtr-conn")?.value||"";
  for(const tr of document.querySelectorAll("tr[data-sid]")){const id=tr.dataset.sid;const on=tr.querySelector(".qr-on")?.checked;const f=tr.querySelector(".qr-from")?.value||"",t=tr.querySelector(".qr-to")?.value||"";const L=arr(q.res[id]);
    if(!on){if(L.length&&!L.at(-1).to&&t)L.at(-1).to=t;if(!L.length)delete q.res[id];else q.res[id]=L;continue}
    if(!f){toast("Give a From date for every staff member ticked as staying");return}
    const cur=L.at(-1);if(cur&&(cur.from===f||(!cur.to&&f>=cur.from)||(cur.to&&f<=cur.to))){cur.from=cur.from===f||f<cur.from?f:cur.from;cur.to=t}else L.push({from:f,to:t});q.res[id]=L}
  await saveMeta(q);toast("Quarter saved");J.render()});
J.act("qtrBill",()=>{const q=Q();J.drawer({title:"Quarter CESC bill month",submit:"Save",body:`<p class="hint">Typed amounts override the connection's bill history for that month. Leave the amount blank to remove a typed month.</p><div class="form">${J.fld?J.fld("Bill month",`<input type="month" name="m" required value="${today().slice(0,7)}">`):`<input type="month" name="m">`}${J.fld?J.fld("Bill amount ₹",`<input type="number" step="any" name="a">`):`<input name="a">`}</div>`,
  onSubmit:async fd=>{if(!fd.m)return "Pick the month.";const d=JSON.parse(JSON.stringify(q));d.id="staffQtr";d.bills??={};if(fd.a==="")delete d.bills[fd.m];else d.bills[fd.m]=+fd.a;await saveMeta(d);toast("Saved")}})});
J.act("perkAdd",()=>{const S=J.staffList(true).filter(s=>s.active!==false).sort((a,b)=>String(a.code||"").localeCompare(String(b.code||"")));
  J.drawer({title:"Perk from a bill",submit:"Save perk",body:`<div class="form">${J.fld("Date",`<input type="date" name="date" required value="${today()}">`)}${J.fld("Item",`<input name="item" required placeholder="e.g. Winter jacket, Puja gift, Mobile recharge">`)}${J.fld("Bill / voucher ref",`<input name="ref" placeholder="bill no. or voucher no.">`)}${J.fld("Total amount ₹",`<input type="number" step="any" name="amt" required>`)}</div>
   <p class="hint">Tick everyone who got it — the amount is shared equally.</p><div class="row" style="flex-wrap:wrap;gap:8px">${S.map(s=>`<label class="row" style="gap:4px"><input type="checkbox" name="s_${s.id}"> ${esc(sName(s))}</label>`).join("")}</div>`,
   onSubmit:async fd=>{const sids=Object.keys(fd).filter(k=>k.startsWith("s_")&&fd[k]).map(k=>k.slice(2));if(!sids.length)return "Tick at least one staff member.";if(!(+fd.amt>0))return "Enter the amount.";
     const d={id:"staffPerks",items:[...P(),{id:J.uid(),date:fd.date,item:String(fd.item).trim(),ref:String(fd.ref||"").trim(),amt:r2(+fd.amt),sids,by:J.S.me?.email||"",at:Date.now()}]};await saveMeta(d);toast("Perk saved")}})});
J.act("perkDel",async el=>{if(!confirm("Delete this perk entry?"))return;await saveMeta({id:"staffPerks",items:P().filter(p=>p.id!==el.dataset.x)});toast("Deleted");J.render()});
J.act("perkList",el=>{const s=J.get("accounts",el.dataset.x);if(!s)return;const L=perksOf(s.id);const T=today();const y=J.perksYear(s,lastExit(s)&&lastExit(s)<=T?lastExit(s):T);
  J.drawer({title:"Perks · "+sName(s),wide:true,submit:"Close",onSubmit:()=>{},body:`<p>Current service year ${y.st?fmtDate(y.st)+" – "+fmtDate(y.en):"—"} · <b>${money0(y.tot)}</b> (given back if the person leaves before ${y.en?fmtDate(y.en):"—"})</p><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Date</th><th>Perk</th><th>Source</th><th class="num">₹</th><th>Service year</th></tr></thead><tbody>${L.slice().reverse().map(p=>`<tr><td>${fmtDate(p.date)}</td><td>${esc(p.item)}</td><td>${p.src==="cesc"?"Quarter CESC":"Bill "+esc(p.ref||"")}</td><td class="num">${inr.format(p.amt)}</td><td>${p.date>=y.st?'<span class="chip warn">current</span>':'<span class="chip ok">completed</span>'}</td></tr>`).join("")||'<tr><td colspan="5" class="muted">None.</td></tr>'}</tbody></table></div>`})});
J.vQtr=vQtr;
const add=(k=0)=>{const m=J.MODS?.find(x=>x.id==="staff");if(m){if(!m.tabs.some(t=>t[0]==="qtr")){const i=m.tabs.findIndex(t=>t[0]==="payroll");m.tabs.splice(i<0?m.tabs.length:i+1,0,["qtr","Quarter & perks",vQtr])}return}if(k<50)setTimeout(()=>add(k+1),20)};add();
})();
