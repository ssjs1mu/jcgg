/* Billing Error ledger — a Petpooja UPI bill and the Google Pay payment mapped to it that differ.
   Short (customer paid less): Dr Billing Error (sub-ledger = the staff member picked by the owner) / Cr Google Pay — recovered from
   that person's OT in Payroll (J.staffExtra), whole balance at exit. Extra (customer paid more): Dr Google Pay / Cr Billing Error — stays.
   One voucher per bill: id "be-<date>-<bill no>", src.col "billerr", bill details in v.f. */
(()=>{
const J=window.J,{esc,inr,money0,r2,fmtDate,today,toast}=J;
const BE=()=>J.all("accounts").find(a=>a.sys==="billerr")?.id;
const beAcc=async()=>BE()||J.ensureAcc("Billing Error","asset","billerr");
const upi=()=>J.all("accounts").find(a=>a.kind==="aggregator"&&/google pay|gpay|upi settlement/i.test(a.name));
const key=(d,no)=>"be-"+d+"-"+String(no).replace(/[^\w]/g,"");
const list=()=>J.all("vouchers").filter(v=>v.src?.col==="billerr").sort((a,b)=>b.date.localeCompare(a.date)||String(b.f?.no).localeCompare(String(a.f?.no)));
const SA=()=>J.myRole?.()==="Super Admin";
const sName=id=>{const s=J.get("accounts",id);return s?(s.code?s.code.replace(/^JCGG-/,"")+" ":"")+s.name:"—"};
J.billErrAcc=BE;J.billErrOf=(d,no)=>J.get("vouchers",key(d,no));
/* what a staff member still owes on the Billing Error ledger up to a date (shorts less recoveries), leaving one voucher out */
J.billErrOpen=(sid,upto,skip)=>{const a=BE();if(!a)return 0;let b=0;const seen=new Set();for(const p of (J.D.post?.get(a)||[])){const v=p.v;if(seen.has(v.id)||v.id===skip||(upto&&v.date>upto))continue;seen.add(v.id);for(const l of v.lines)if(l.a===a&&l.s===sid)b+=l.dr-l.cr}return Math.max(0,r2(b))};
J.billErrPost=async(o,c,sid,note)=>{const a=await beAcc(),g=upi();if(!g)throw new Error("Google Pay (UPI settlements) ledger not found.");const d=r2(o.a-c.a);if(Math.abs(d)<0.5)throw new Error("Bill and payment are equal — nothing to post.");
  if(d>0&&!sid)throw new Error("Pick the staff member responsible for the short payment.");
  const narr=`Billing error · bill #${o.no} ${fmtDate(o.date)} ${o.t||""} ${o.n||"no name"} ₹${inr.format(o.a)} · Google Pay ${c.n||"payer"} ${fmtDate(c.d)} ${c.t||""} ₹${inr.format(c.a)} · ${d>0?"short ₹"+inr.format(d)+" — recover from "+sName(sid)+" (OT)":"extra ₹"+inr.format(-d)+" — kept in Billing Error"}${note?" · "+note:""}`;
  const lines=d>0?[{a,dr:d,cr:0,n:"Short on bill #"+o.no,s:sid},{a:g.id,dr:0,cr:d,n:"Bill #"+o.no+" — UPI received short"}]:[{a:g.id,dr:-d,cr:0,n:"Bill #"+o.no+" — UPI received extra"},{a,dr:0,cr:-d,n:"Extra on bill #"+o.no}];
  const old=J.get("vouchers",key(o.date,o.no));
  return J.postVoucher({...(old?{id:old.id}:{newId:key(o.date,o.no)}),type:"journal",date:o.date,lines,narr,ref:"Bill #"+o.no,src:{col:"billerr",id:o.date+"#"+o.no,label:"Billing error"},
    f:{no:String(o.no),bd:o.date,bt:o.t||"",bn:o.n||"",bill:o.a,paid:c.a,cd:c.d,ct:c.t||"",cn:c.n||"",ck:c.k||"",staff:sid||"",note:note||"",by:J.S.me?.email||"",at:Date.now()}})};
const staffOpts=sel=>{const L=J.staffList(true).slice().sort((a,b)=>(b.active!==false)-(a.active!==false)||String(a.code||"").localeCompare(String(b.code||"")));
  return `<option value="">— choose staff —</option>`+L.map(s=>`<option value="${s.id}" ${s.id===sel?"selected":""}>${esc((s.code||"")+" · "+s.name)}${s.active===false?" (left)":""}</option>`).join("")};
/* o = bill {date,no,t,n,a}, c = Google Pay payment {d,t,n,a,k} */
J.billErrDlg=(o,c,after)=>{const d=r2(o.a-c.a);if(Math.abs(d)<0.5)return;if(d>0&&!SA())return toast("A short payment is charged to a staff member — the Super Admin posts it");const old=J.get("vouchers",key(o.date,o.no));
  J.drawer({title:`Billing difference · bill #${o.no}`,submit:old?"Save change":"Post to Billing Error",
   danger:old?`<button type="button" class="btn small" data-a="beDel" data-x="${esc(old.id)}">Remove entry</button>`:"",
   body:`<table class="sheet" style="width:auto"><thead><tr><th></th><th>Date</th><th>Time</th><th>Name</th><th class="num">₹</th></tr></thead><tbody>
    <tr><th>Petpooja bill #${esc(o.no)}</th><td>${fmtDate(o.date)}</td><td>${esc(o.t||"")}</td><td>${esc(o.n||"")}</td><td class="num">${inr.format(o.a)}</td></tr>
    <tr><th>Google Pay payment</th><td>${fmtDate(c.d)}</td><td>${esc(c.t||"")}</td><td>${esc(c.n||"")}</td><td class="num">${inr.format(c.a)}</td></tr>
    <tr><th>${d>0?"Short (Dr Billing Error)":"Extra (Cr Billing Error)"}</th><td colspan="3"></td><td class="num"><b class="${d>0?"dr":"cr"}">${inr.format(Math.abs(d))}</b></td></tr></tbody></table>
   ${d>0?`<label class="fld"><span>Responsible staff — recovered from his OT in Payroll</span><select name="sid" required>${staffOpts(old?.f?.staff||"")}</select></label>`:`<p class="hint">Extra received stays in the Billing Error ledger (Cr); it is not paid to anyone.</p>`}
   <label class="fld"><span>Note (optional)</span><input name="note" value="${esc(old?.f?.note||"")}"></label>`,
   onSubmit:async fd=>{if(J.readOnly?.())return "View only";if(d>0&&!fd.sid)return "Pick the staff member responsible.";await J.billErrPost(o,c,fd.sid||"",fd.note||"");toast(d>0?"Posted · ₹"+inr.format(d)+" to recover from "+sName(fd.sid):"Posted · extra ₹"+inr.format(-d)+" kept");if(after)setTimeout(after,200)}})};
J.act("beDel",async el=>{if(J.readOnly?.())return toast("View only");const v=J.get("vouchers",el.dataset.x);if(!v)return;if(!confirm("Remove billing error entry "+(v.no||"")+" for bill #"+(v.f?.no||"")+"?"))return;await J.deleteVoucher(v.id);J.closeDrawer();toast("Removed");J.render()});
J.act("beEdit",el=>{const v=J.get("vouchers",el.dataset.x);if(!v?.f)return;const f=v.f;J.billErrDlg({date:f.bd,no:f.no,t:f.bt,n:f.bn,a:+f.bill},{d:f.cd,t:f.ct,n:f.cn,a:+f.paid,k:f.ck},()=>J.render())});
J.act("bePost",el=>{const r=J.gpay?.run();if(!r)return;const [lk,ck]=el.dataset.x.split("|");const o=r.O.find(z=>z.date+"#"+z.no===lk),c=r.colls.find(z=>z.k===ck);if(!o||!c)return toast("Bill or payment not found");J.billErrDlg(o,c,()=>J.render())});
/* pairs mapped bill ↔ payment with a different amount that have no Billing Error entry yet (FY books only) */
J.billErrTodo=r=>{r=r||J.gpay?.run();if(!r)return [];const fy=J.settings().booksFrom||"2026-04-01";const seen=new Set();
  return r.pairs.filter(p=>!p.part&&p.o.date>=fy&&Math.abs(p.o.a-p.c.a)>0.5).filter(p=>{const k=p.o.date+"#"+p.o.no;if(seen.has(k))return false;seen.add(k);return !J.get("vouchers",key(p.o.date,p.o.no))})};
/* recoveries are salary-voucher lines on the Billing Error ledger tagged with the staff id — applied to that person's shorts, oldest first */
function rows(){const a=BE();const L=list();const rec={};if(a)for(const v of J.all("vouchers"))if(v.type==="salary")for(const l of v.lines)if(l.a===a&&l.s&&l.cr>0)(rec[l.s]??=[]).push({m:v.src?.id||v.date.slice(0,7),amt:l.cr});
  const left={};for(const [sid,xs] of Object.entries(rec))left[sid]=xs.reduce((t,x)=>t+x.amt,0);
  return L.slice().reverse().map(v=>{const f=v.f||{};const d=r2(+f.bill-+f.paid);let got=0;if(d>0&&f.staff){got=Math.min(d,left[f.staff]||0);left[f.staff]=r2((left[f.staff]||0)-got)}return {v,f,d,got:r2(got)}}).reverse()}
function vBillErr(){const R=rows();const sa=SA();const todo=J.billErrTodo();const a=BE();
  const sh=R.filter(x=>x.d>0),ex=R.filter(x=>x.d<0);const T=(l,k)=>r2(l.reduce((t,x)=>t+k(x),0));const open=T(sh,x=>x.d-x.got),gotT=T(sh,x=>x.got),extra=T(ex,x=>-x.d);
  const per={};for(const x of sh){const p=per[x.f.staff]??={n:0,sh:0,got:0};p.n++;p.sh+=x.d;p.got+=x.got}
  const kpi=(l,v,t)=>J.kpi?J.kpi(l,v,t,"sales/berr"):`<div class="kpi"><span>${l}</span><b>${v}</b></div>`;
  return `<div class="filters"><span class="hint">Bill ↔ Google Pay differences. Short is charged to the responsible staff and taken from OT once the Super Admin approves it (Payroll → OT adjustments); extra stays here. Ledger balance ${a?J.bal(J.balanceOf(a),"asset"):"—"}${a?` <button class="linkbtn" data-a="ledPop" data-x="${a}">Open ledger</button>`:""}</span></div>
  <div class="kpis">${kpi("Short to recover",money0(open),sh.length+" bills")}${sa?kpi("Recovered from OT",money0(gotT),"Payroll"):""}${kpi("Extra kept (Cr)",money0(extra),ex.length+" bills")}${kpi("To post",String(todo.length),"mapped with a difference")}</div>
  ${todo.length?`<section class="panel"><h2>Mapped with a difference — not posted yet · ${todo.length}</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Date</th><th>Bill</th><th>Customer</th><th class="num">Bill ₹</th><th>Google Pay payer</th><th class="num">Paid ₹</th><th class="num">Short</th><th class="num">Extra</th><th></th></tr></thead><tbody>
   ${todo.map(p=>{const d=r2(p.o.a-p.c.a);return `<tr><td>${fmtDate(p.o.date)} ${esc(p.o.t)}</td><td class="mono">#${esc(p.o.no)}</td><td>${esc(p.o.n||"")}</td><td class="num">${inr.format(p.o.a)}</td><td>${esc(p.c.n||"")} <span class="hint">${fmtDate(p.c.d)} ${esc(p.c.t)}</span></td><td class="num">${inr.format(p.c.a)}</td><td class="num dr">${d>0?inr.format(d):""}</td><td class="num cr">${d<0?inr.format(-d):""}</td><td>${J.readOnly?.()?"":`<button class="btn small w" data-a="bePost" data-x="${esc(p.o.date+"#"+p.o.no)}|${esc(p.c.k)}">Post</button>`}</td></tr>`}).join("")}</tbody></table></div></section>`:""}
  <section class="panel"><h2>Billing Error ledger · ${R.length} entries</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Date</th><th>Entry</th><th>Bill</th><th>Customer</th><th class="num">Bill ₹</th><th>Google Pay</th><th class="num">Paid ₹</th><th class="num">Dr (short)</th><th class="num">Cr (extra)</th>${sa?'<th>Responsible</th><th class="num">Recovered</th><th class="num">Open</th>':""}<th></th></tr></thead><tbody>
   ${R.map(x=>`<tr><td>${fmtDate(x.v.date)} ${esc(x.f.bt||"")}</td><td class="mono">${esc(x.v.no||"")}</td><td class="mono">#${esc(x.f.no||"")}</td><td>${esc(x.f.bn||"")}</td><td class="num">${inr.format(+x.f.bill||0)}</td><td>${esc(x.f.cn||"")} <span class="hint">${x.f.cd?fmtDate(x.f.cd):""} ${esc(x.f.ct||"")}</span></td><td class="num">${inr.format(+x.f.paid||0)}</td><td class="num dr">${x.d>0?inr.format(x.d):""}</td><td class="num cr">${x.d<0?inr.format(-x.d):""}</td>${sa?`<td>${x.d>0?esc(sName(x.f.staff)):'<span class="hint">stays</span>'}</td><td class="num">${x.got?inr.format(x.got):""}</td><td class="num">${x.d>0?(x.d-x.got>0.5?`<b class="dr">${inr.format(r2(x.d-x.got))}</b>`:'<span class="chip ok">Recovered</span>'):""}</td>`:""}<td>${J.readOnly?.()||(!sa&&x.d>0)?"":`<button class="btn small" data-a="beEdit" data-x="${esc(x.v.id)}">Edit</button>`}</td></tr>`).join("")||'<tr><td colspan="13" class="muted">No billing errors posted yet. Map a bill to its Google Pay payment (Receipts → Google Pay) and post the difference here.</td></tr>'}</tbody>
   ${R.length?`<tfoot><tr><td colspan="7">Total</td><td class="num">${inr.format(T(sh,x=>x.d))}</td><td class="num">${inr.format(extra)}</td>${sa?`<td></td><td class="num">${inr.format(gotT)}</td><td class="num">${inr.format(open)}</td>`:""}<td></td></tr></tfoot>`:""}</table></div></section>
  ${sa&&Object.keys(per).length?`<section class="panel"><h2>By staff — recovered from OT in Payroll</h2><div class="tbl-wrap"><table class="sheet" style="width:auto"><thead><tr><th>Staff</th><th class="num">Bills</th><th class="num">Short</th><th class="num">Recovered</th><th class="num">Open</th></tr></thead><tbody>${Object.entries(per).map(([sid,p])=>`<tr><td>${esc(sName(sid))}</td><td class="num">${p.n}</td><td class="num">${inr.format(r2(p.sh))}</td><td class="num">${inr.format(r2(p.got))}</td><td class="num"><b class="dr">${inr.format(r2(p.sh-p.got))}</b></td></tr>`).join("")}</tbody></table></div></section>`:""}`}
J.vBillErr=vBillErr;
const add=(k=0)=>{const m=J.MODS?.find(x=>x.id==="sales");if(m){if(!m.tabs.some(t=>t[0]==="berr")){const i=m.tabs.findIndex(t=>t[0]==="dues");m.tabs.splice(i<0?m.tabs.length:i+1,0,["berr","Billing errors",vBillErr])}return}if(k<50)setTimeout(()=>add(k+1),20)};add();
})();
