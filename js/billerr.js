/* Billing Error ledger and Tips — differences between Petpooja UPI bills and Google Pay payments (owner's rules, 21 Dec 2026).
   One voucher per item, src.col "billerr", details in v.f, f.kind:
   • short  — bill mapped to a payment that is less: Dr Billing Error (sub-ledger s = staff marked by the Super Admin; blank until marked) / Cr Google Pay.
              Once a staff member is marked it is taken from his OT after the Super Admin approves (Payroll → OT adjustments).
   • tip    — bill mapped to a payment that is more: Dr Google Pay / Cr Tips Received (income).
   • refund — the extra was sent back to the client: Dr Google Pay / Cr Billing Error, and the refund payment already in the books (f.rv) is moved from
              Suspense (or Tips) to Billing Error, so the two cancel. Until that payment is in the books the item stays Cr — "refund to link".
   • nopay  — UPI bill with no Google Pay payment: Dr Billing Error / Cr Google Pay, with a remark, to reconcile later (staff can be marked too).
   • nobill — Google Pay payment with no bill: Dr Google Pay / Cr Billing Error, with a remark, to reconcile later.
   • penny  — ₹1–₹2 Google bank-verification credit sitting in the Google Pay ledger: Dr Google Pay / Cr Billing Error, with a remark.
   The Google Pay matcher treats nopay / nobill / penny items as resolved, so the day can tally; Remove brings them back. */
(()=>{
const J=window.J,{esc,inr,money0,r2,fmtDate,today,toast}=J;
const SA=()=>J.myRole?.()==="Super Admin";
const BE=()=>J.all("accounts").find(a=>a.sys==="billerr")?.id;
const beAcc=async()=>BE()||J.ensureAcc("Billing Error","asset","billerr");
const tipAcc=async()=>J.all("accounts").find(a=>a.sys==="tips")?.id||J.ensureAcc("Tips Received","income","tips");
const upi=()=>J.all("accounts").find(a=>a.kind==="aggregator"&&/google pay|gpay|upi settlement/i.test(a.name));
const clean=x=>String(x).replace(/[^\w]/g,"");
const key=(d,no)=>"be-"+d+"-"+clean(no);
const ckey=ck=>"bec-"+clean(ck).slice(0,40);
const list=()=>J.all("vouchers").filter(v=>v.src?.col==="billerr").sort((a,b)=>b.date.localeCompare(a.date)||String(b.f?.no||"").localeCompare(String(a.f?.no||"")));
const sName=id=>{const s=id&&J.get("accounts",id);return s?(s.code?s.code.replace(/^JCGG-/,"")+" ":"")+s.name:"—"};
const kindOf=v=>v.f?.kind||(!(+v.f?.bill>=0&&+v.f?.paid>=0)?"other":+v.f.bill>+v.f.paid?"short":"tip");
const lineOn=(v,a)=>r2((v?.lines||[]).filter(l=>l.a===a).reduce((t,l)=>t+(+l.dr||0)-(+l.cr||0),0));// Dr less Cr of one ledger in an entry
/* difference already posted for one day (bill less payment): the day check in js/gpay.js leaves it out */
J.billErrDay=d=>r2(list().reduce((t,v)=>{const f=v.f||{},k=kindOf(v);if(k==="short"||k==="tip"||k==="refund")return f.bd===d&&f.cd===d?t+(+f.bill)-(+f.paid):t;if(k==="nopay")return f.bd===d?t+(+f.bill):t;if(k==="nobill"||k==="stocksale")return f.cd===d?t-(+f.paid):t;return t},0));
J.billErrDayList=d=>list().filter(v=>["short","tip","refund"].includes(kindOf(v))&&v.f.bd===d).map(v=>({v,k:KL[kindOf(v)],no:v.f.no,amt:r2(Math.abs(+v.f.bill-+v.f.paid))}));
/* refund payments in the books that could be this extra: same amount out of cash / bank, other side in Suspense, Tips or Billing Error, up to 45 days later */
const looseAcc=id=>{const a=J.get("accounts",id);return !!a&&(a.kind==="suspense"||a.sys==="tips"||a.sys==="billerr")};
const refLine=(v,amt)=>(v.lines||[]).find(l=>Math.abs(l.dr-amt)<0.5&&looseAcc(l.a));
const refCands=(o,c,amt,own)=>{const taken=new Set(list().filter(v=>v.id!==own&&v.f?.rv).map(v=>v.f.rv));const last=J.addDays(c.d,45),nm=String(c.n||"").toLowerCase().split(/\s+/)[0];
  return J.all("vouchers").filter(v=>v.src?.col!=="billerr"&&!taken.has(v.id)&&v.date>=c.d&&v.date<=last&&refLine(v,amt)&&v.lines.some(l=>l.cr>0&&J.MONEY.includes(J.get("accounts",l.a)?.kind)))
   .map(v=>{const t=String(v.narr||"").toLowerCase();return {v,sure:new RegExp("bill\\s*(no\\.?)?\\s*#?"+clean(o.no)+"(?!\\d)").test(t)||(nm.length>2&&t.includes(nm))}}).sort((a,b)=>b.sure-a.sure||a.v.date.localeCompare(b.v.date))};
J.billErrRefunds=refCands;
const moveLine=async(v,l,to)=>{const lines=v.lines.map(x=>x===l?{...x,a:to}:x);const f={...(v.f||{}),...(v.f?.to===l.a?{to}:{})};await J.store.patch("vouchers",v.id,{lines,f});J.S.c.vouchers.set(v.id,{...v,lines,f})};
/* put a linked refund payment back on the ledger it came from */
const unlinkRef=async f=>{const v=f?.rv&&J.get("vouchers",f.rv),a=BE();if(!v||!a)return;const l=v.lines.find(x=>x.a===a&&x.dr>0);const back=J.get("accounts",f.rvFrom)?f.rvFrom:J.all("accounts").find(x=>x.kind==="suspense")?.id;if(l&&back)await moveLine(v,l,back)};
const KL={short:"Short",tip:"Tip",refund:"Refunded",stocksale:"Stock sale",other:"Other",nopay:"No payment",nobill:"No bill",penny:"Bank verification"};
J.billErrAcc=BE;J.billErrOf=(d,no)=>J.get("vouchers",key(d,no));
const who=()=>J.S.me?.email||"";
const post=(id,date,lines,narr,ref,f)=>{const old=J.get("vouchers",id);return J.postVoucher({...(old?{id:old.id}:{newId:id}),type:"journal",date,lines,narr,ref,src:{col:"billerr",id:id,label:"Billing error"},f:{...f,by:who(),at:Date.now()}})};
/* bill o {date,no,t,n,a} mapped to payment c {d,t,n,a,k}: short → Billing Error (staff optional, Super Admin marks), extra → Tips */
J.billErrPost=async(o,c,sid,note,how,rv)=>{const g=upi();if(!g)throw new Error("Google Pay (UPI settlements) ledger not found.");const d=r2(o.a-c.a);if(Math.abs(d)<0.5)throw new Error("Bill and payment are equal — nothing to post.");
  const base=`bill #${o.no} ${fmtDate(o.date)} ${o.t||""} ${o.n||"no name"} ₹${inr.format(o.a)} · Google Pay ${c.n||"payer"} ${fmtDate(c.d)} ${c.t||""} ₹${inr.format(c.a)}`;
  const f={kind:d>0?"short":"tip",no:String(o.no),bd:o.date,bt:o.t||"",bn:o.n||"",bill:o.a,paid:c.a,cd:c.d,ct:c.t||"",cn:c.n||"",ck:c.k||"",staff:d>0?(sid||""):"",note:note||""};
  const old=J.get("vouchers",key(o.date,o.no))?.f;if(old?.rv&&(d>0||how!=="refund"||old.rv!==rv))await unlinkRef(old);
  if(d<0&&how==="refund"){const a=await beAcc();const p=rv&&J.get("vouchers",rv);const l=p&&(refLine(p,-d));if(rv&&!l)throw new Error("That refund payment is not ₹"+inr.format(-d)+" in Suspense, Tips or Billing Error.");
    const from=l?(old?.rv===rv?old.rvFrom:l.a):"";const res=await post(key(o.date,o.no),o.date,[{a:g.id,dr:-d,cr:0,n:"Bill #"+o.no+" — UPI received extra"},{a,dr:0,cr:-d,n:"Extra on bill #"+o.no+" — refunded to client"}],"Refund · "+base+" · extra ₹"+inr.format(-d)+(p?" refunded, "+p.no:" — refund entry to link")+(note?" · "+note:""),"Bill #"+o.no,{...f,kind:"refund",rv:p?p.id:"",rvNo:p?p.no:"",rvFrom:from||""});
    if(l&&l.a!==a)await moveLine(p,l,a);return res}
  if(d>0){const a=await beAcc();return post(key(o.date,o.no),o.date,[{a,dr:d,cr:0,n:"Short on bill #"+o.no,s:sid||""},{a:g.id,dr:0,cr:d,n:"Bill #"+o.no+" — UPI received short"}],"Billing error · "+base+" · short ₹"+inr.format(d)+(sid?" — "+sName(sid)+" (from OT)":" — staff to be marked")+(note?" · "+note:""),"Bill #"+o.no,f)}
  const t=await tipAcc();return post(key(o.date,o.no),o.date,[{a:g.id,dr:-d,cr:0,n:"Bill #"+o.no+" — UPI received extra"},{a:t,dr:0,cr:-d,n:"Tip on bill #"+o.no}],"Tip · "+base+" · extra ₹"+inr.format(-d)+(note?" · "+note:""),"Bill #"+o.no,f)};
/* a UPI bill with no payment / a payment with no bill / a penny credit — parked on Billing Error with a remark */
J.billErrPark=async(kind,x,note,sid)=>{const a=await beAcc(),g=upi();if(!g)throw new Error("Google Pay ledger not found.");
  if(kind==="nopay")return post(key(x.date,x.no),x.date,[{a,dr:x.a,cr:0,n:"Bill #"+x.no+" — no Google Pay payment",s:sid||""},{a:g.id,dr:0,cr:x.a,n:"Bill #"+x.no+" — UPI not received"}],`Billing error · bill #${x.no} ${fmtDate(x.date)} ${x.t||""} ${x.n||"no name"} ₹${inr.format(x.a)} — no Google Pay payment · ${note}`,"Bill #"+x.no,{kind,no:String(x.no),bd:x.date,bt:x.t||"",bn:x.n||"",bill:x.a,paid:0,lk:x.date+"#"+x.no,staff:sid||"",note});
  if(kind==="nobill")return post(ckey(x.k),x.d,[{a:g.id,dr:x.a,cr:0,n:"Google Pay "+(x.n||"")+" — no bill"},{a,dr:0,cr:x.a,n:"Google Pay "+(x.n||"")+" "+fmtDate(x.d)+" "+(x.t||"")+" — no bill"}],`Billing error · Google Pay ${x.n||"payer"} ${fmtDate(x.d)} ${x.t||""} ₹${inr.format(x.a)} — no Petpooja bill · ${note}`,"GPay "+String(x.id||x.k).slice(-8),{kind,bill:0,paid:x.a,cd:x.d,ct:x.t||"",cn:x.n||"",ck:x.k,note});
  if(kind==="penny")return post("bep-"+clean(x.vid),x.date,[{a:g.id,dr:x.amt,cr:0,n:"Google bank verification credit "+(x.no||"")},{a,dr:0,cr:x.amt,n:"Google bank verification credit "+(x.no||"")}],`Billing error · ₹${x.amt} Google bank-account verification credit ${x.no||""} ${fmtDate(x.date)} — not a sales payout · ${note}`,x.no||"",{kind,bill:0,paid:x.amt,cd:x.date,cvid:x.vid,cno:x.no||"",note});
  throw new Error("Unknown kind")};
const staffOpts=sel=>{const L=J.staffList(true).slice().sort((a,b)=>(b.active!==false)-(a.active!==false)||String(a.code||"").localeCompare(String(b.code||"")));
  return `<option value="">— not marked yet —</option>`+L.map(s=>`<option value="${s.id}" ${s.id===sel?"selected":""}>${esc((s.code||"")+" · "+s.name)}${s.active===false?" (left)":""}</option>`).join("")};
/* mapping dialog (bill ↔ payment with a difference) */
J.billErrDlg=(o,c,after)=>{const d=r2(o.a-c.a);if(Math.abs(d)<0.5)return;const old=J.get("vouchers",key(o.date,o.no));
  const RC=d<0?refCands(o,c,-d,old?.id):[];const pre=old?.f?.kind==="refund"?old.f.rv||"":RC[0]?.sure?RC[0].v.id:"";const isRef=old?old.f?.kind==="refund":!!pre;
  J.drawer({title:`${d>0?"Short payment":"Extra payment"} · bill #${o.no}`,submit:old?"Save change":(d>0?"Post to Billing Error":"Post"),
   body:`<table class="sheet" style="width:auto"><thead><tr><th></th><th>Date</th><th>Time</th><th>Name</th><th class="num">₹</th></tr></thead><tbody>
    <tr><th>Petpooja bill #${esc(o.no)}</th><td>${fmtDate(o.date)}</td><td>${esc(o.t||"")}</td><td>${esc(o.n||"")}</td><td class="num">${inr.format(o.a)}</td></tr>
    <tr><th>Google Pay payment</th><td>${fmtDate(c.d)}</td><td>${esc(c.t||"")}</td><td>${esc(c.n||"")}</td><td class="num">${inr.format(c.a)}</td></tr>
    <tr><th>${d>0?"Short — Dr Billing Error":"Extra received"}</th><td colspan="3"></td><td class="num"><b>${inr.format(Math.abs(d))}</b></td></tr></tbody></table>
   ${d>0&&SA()?`<label class="fld"><span>Responsible staff — taken from his OT once approved</span><select name="sid">${staffOpts(old?.f?.staff||"")}</select></label>`:d>0?`<p class="hint">The Super Admin marks the responsible staff later.</p>`:""}
   ${d<0?`<label class="fld"><span>What happened to the extra</span><select name="how"><option value="tip" ${isRef?"":"selected"}>Kept as tip</option><option value="refund" ${isRef?"selected":""}>Refunded to client</option></select></label>
   <label class="fld"><span>Refund payment (only when refunded)</span><select name="rv"><option value="">— Not in the books yet —</option>${RC.map(x=>`<option value="${esc(x.v.id)}" ${x.v.id===pre?"selected":""}>${esc(fmtDate(x.v.date)+" · "+(x.v.no||"")+" · "+String(x.v.narr||"").slice(0,60))}</option>`).join("")}</select></label>`:""}
   <label class="fld"><span>Remark</span><input name="note" value="${esc(old?.f?.note||"")}"></label>${old?`<p><button type="button" class="btn small" data-a="beDel" data-x="${esc(old.id)}">Remove entry</button></p>`:""}`,
   onSubmit:async fd=>{if(J.readOnly?.())return "View only";await J.billErrPost(o,c,SA()?(fd.sid||""):(old?.f?.staff||""),fd.note||"",fd.how||"tip",fd.how==="refund"?fd.rv||"":"");toast(d>0?"Posted to Billing Error":fd.how==="refund"?(fd.rv?"Posted — refund linked":"Posted — link the refund once it is in the books"):"Posted as tip");if(after)setTimeout(after,200)}})};
/* edit any entry: staff (Super Admin) and remark */
J.act("beEdit",el=>{const v=J.get("vouchers",el.dataset.x);if(!v?.f)return;const f=v.f,k=kindOf(v);
  if(k==="short"||k==="tip"||k==="refund")return J.billErrDlg({date:f.bd,no:f.no,t:f.bt,n:f.bn,a:+f.bill},{d:f.cd,t:f.ct,n:f.cn,a:+f.paid,k:f.ck},()=>J.render());
  if(k==="other"||k==="stocksale")return toast("Hand entry — change "+(v.no||"")+" in Accounts → Day book");
  J.drawer({title:KL[k]+" · "+(v.no||""),submit:"Save",body:`<p>${esc(v.narr||"")}</p>${k==="nopay"&&SA()?`<label class="fld"><span>Responsible staff (optional)</span><select name="sid">${staffOpts(f.staff||"")}</select></label>`:""}<label class="fld"><span>Remark</span><input name="note" value="${esc(f.note||"")}"></label><p><button type="button" class="btn small" data-a="beDel" data-x="${esc(v.id)}">Remove entry</button></p>`,
   onSubmit:async fd=>{if(J.readOnly?.())return "View only";const sid=k==="nopay"&&SA()?(fd.sid||""):(f.staff||"");
     if(k==="nopay")await J.billErrPark("nopay",{date:f.bd,no:f.no,t:f.bt,n:f.bn,a:+f.bill},fd.note||"",sid);
     else if(k==="nobill")await J.billErrPark("nobill",{d:f.cd,t:f.ct,n:f.cn,a:+f.paid,k:f.ck},fd.note||"");
     else await J.billErrPark("penny",{date:f.cd,amt:+f.paid,no:f.cno,vid:f.cvid},fd.note||"");toast("Saved");J.render()}})});
J.act("beDel",async el=>{if(J.readOnly?.())return toast("View only");const v=J.get("vouchers",el.dataset.x);if(!v)return;if(!confirm("Remove "+(v.no||"")+"? The bill / payment goes back to the open list."))return;await unlinkRef(v.f);await J.deleteVoucher(v.id);J.closeDrawer();toast("Removed");J.render()});
J.act("bePost",el=>{const r=J.gpay?.run();if(!r)return;const [lk,ck]=el.dataset.x.split("|");const o=r.O.find(z=>z.date+"#"+z.no===lk),c=r.colls.find(z=>z.k===ck);if(!o||!c)return toast("Bill or payment not found");J.billErrDlg(o,c,()=>J.render())});
/* pairs mapped bill ↔ payment with a different amount and no entry yet (FY books only) */
J.billErrTodo=r=>{r=r||J.gpay?.run();if(!r)return [];const fy=J.settings().booksFrom||"2026-04-01";const seen=new Set();
  return r.pairs.filter(p=>!p.part&&p.o.date>=fy&&Math.abs(p.o.a-p.c.a)>0.5).filter(p=>{const k=p.o.date+"#"+p.o.no;if(seen.has(k))return false;seen.add(k);return !J.get("vouchers",key(p.o.date,p.o.no))})};
/* staff dues (short + nopay marked to a staff) less recoveries in salary vouchers, oldest first */
const refOk=f=>{const p=f.rv&&J.get("vouchers",f.rv),a=BE();return !!p&&!!a&&lineOn(p,a)>=r2(+f.paid-+f.bill)-0.5};
function rows(){const a=BE();const L=list();const rec={};if(a)for(const v of J.all("vouchers"))if(v.type==="salary")for(const l of v.lines)if(l.a===a&&l.s&&l.cr>0)rec[l.s]=(rec[l.s]||0)+l.cr;
  return L.slice().reverse().map(v=>{const f=v.f||{};const k=kindOf(v);const d=k==="short"||k==="nopay"?r2(+f.bill-+f.paid):k==="tip"||k==="stocksale"?0:k==="other"?(a?lineOn(v,a):0):k==="refund"?(refOk(f)?0:-r2(+f.paid-+f.bill)):-r2(+f.paid);let got=0;if(d>0&&f.staff){got=Math.min(d,rec[f.staff]||0);rec[f.staff]=r2((rec[f.staff]||0)-got)}return {v,f,k,d,got:r2(got)}}).reverse()}
function vBillErr(){const R=rows();const sa=SA();const todo=J.billErrTodo();const a=BE();const U=J.ui("berr",{k:"all"});
  const T=(l,fn)=>r2(l.reduce((t,x)=>t+fn(x),0));const inK=(x,k)=>x.k===k||(k==="other"&&x.k==="stocksale");const cnt=k=>R.filter(x=>inK(x,k)).length;const tips=R.filter(x=>x.k==="tip");
  const dr=R.filter(x=>x.d>0),cr=R.filter(x=>x.d<0);const unmarked=dr.filter(x=>x.k==="short"&&!x.f.staff).length;
  const V=U.k==="all"?R:R.filter(x=>inK(x,U.k));const kpi=(l,v,t)=>J.kpi(l,v,t,"sales/berr");
  return `<div class="filters"><div class="seg" role="group" aria-label="Show">${[["all","All"],["short","Short"],["nopay","No payment"],["nobill","No bill"],["penny","Bank verification"],["tip","Tips"],["refund","Refunded"],["other","Other"]].map(([k,l])=>`<button data-set="berr.k=${k}" aria-pressed="${U.k===k}">${l} ${k==="all"?R.length:cnt(k)}</button>`).join("")}</div>
   <span class="hint">Short and no-payment are Dr (to recover / reconcile), no-bill and bank verification Cr (to reconcile); extra received goes to Tips, or to Refunded when it was sent back to the client. Billing Error balance ${a?J.bal(J.balanceOf(a),"asset"):"—"}${a?` <button class="linkbtn" data-a="ledPop" data-x="${a}">Open ledger</button>`:""}</span></div>
  <div class="kpis">${kpi("Dr — short / no payment",money0(T(dr,x=>x.d-x.got)),dr.length+" items"+(sa&&unmarked?" · "+unmarked+" staff to mark":""))}${kpi("Cr — no bill / verification",money0(-T(cr,x=>x.d)),cr.length+" items")}${kpi("Tips received",money0(T(tips,x=>+x.f.paid-+x.f.bill)),tips.length+" bills")}${kpi("To post",String(todo.length),"mapped with a difference")}</div>
  ${todo.length?`<section class="panel"><h2>Mapped with a difference — not posted yet · ${todo.length}</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Date</th><th>Bill</th><th>Customer</th><th class="num">Bill ₹</th><th>Google Pay payer</th><th class="num">Paid ₹</th><th class="num">Short</th><th class="num">Extra</th><th></th></tr></thead><tbody>
   ${todo.map(p=>{const d=r2(p.o.a-p.c.a);return `<tr><td>${fmtDate(p.o.date)} ${esc(p.o.t)}</td><td class="mono">#${esc(p.o.no)}</td><td>${esc(p.o.n||"")}</td><td class="num">${inr.format(p.o.a)}</td><td>${esc(p.c.n||"")} <span class="hint">${fmtDate(p.c.d)} ${esc(p.c.t)}</span></td><td class="num">${inr.format(p.c.a)}</td><td class="num dr">${d>0?inr.format(d):""}</td><td class="num cr">${d<0?inr.format(-d):""}</td><td>${J.readOnly?.()?"":`<button class="btn small w" data-a="bePost" data-x="${esc(p.o.date+"#"+p.o.no)}|${esc(p.c.k)}">Post</button>`}</td></tr>`}).join("")}</tbody></table></div></section>`:""}
  <section class="panel"><h2>Billing Error &amp; Tips · ${V.length} entries</h2><div class="tbl-wrap"><table class="sheet" style="font-size:13px"><thead><tr><th>Date</th><th>Entry</th><th>Type</th><th>Bill</th><th>Customer / payer</th><th class="num">Bill ₹</th><th class="num">Paid ₹</th><th class="num">Dr</th><th class="num">Cr</th>${sa?'<th>Staff</th><th class="num">Recovered</th>':""}<th>Remark</th><th></th></tr></thead><tbody>
   ${V.map(x=>{const f=x.f;return `<tr><td style="white-space:nowrap">${fmtDate(x.v.date)}<div class="hint">${esc(f.bt||f.ct||"")}</div></td><td class="mono" style="white-space:nowrap">${esc(x.v.no||"")}</td><td>${KL[x.k]||esc(x.k)}${x.k==="refund"?(x.d?' <span class="chip warn">refund to link</span>':`<div class="hint">${esc(J.get("vouchers",f.rv)?.no||"")}</div>`):""}</td><td class="mono">${f.no?"#"+esc(f.no):""}</td><td>${esc(f.bn||"")}${f.cn?(f.bn?" · ":"")+esc(f.cn):""}</td><td class="num">${+f.bill?inr.format(+f.bill):""}</td><td class="num">${+f.paid?inr.format(+f.paid):""}</td><td class="num dr">${x.d>0?inr.format(x.d):x.k==="refund"&&!x.d?inr.format(+f.paid-+f.bill):""}</td><td class="num cr">${x.d<0?inr.format(-x.d):x.k==="tip"||x.k==="refund"?inr.format(+f.paid-+f.bill):x.k==="stocksale"?inr.format(+f.paid):""}</td>${sa?`<td>${x.k==="short"||x.k==="nopay"?(f.staff?esc(sName(f.staff)):x.k==="short"?'<span class="chip warn">to mark</span>':""):""}</td><td class="num">${x.got?inr.format(x.got):""}</td>`:""}<td class="hint" style="min-width:220px;max-width:360px">${esc(f.note||(x.k==="other"?x.v.narr:"")||"")}</td><td>${x.k==="other"||x.k==="stocksale"||J.readOnly?.()||(!sa&&x.k==="short")?"":`<button class="btn small" data-a="beEdit" data-x="${esc(x.v.id)}">Edit</button>`}</td></tr>`}).join("")||'<tr><td colspan="13" class="muted">Nothing here.</td></tr>'}</tbody></table></div></section>`}
J.vBillErr=vBillErr;
const add=(k=0)=>{const m=J.MODS?.find(x=>x.id==="sales");if(m){if(!m.tabs.some(t=>t[0]==="berr")){const i=m.tabs.findIndex(t=>t[0]==="dues");m.tabs.splice(i<0?m.tabs.length:i+1,0,["berr","Billing errors",vBillErr])}return}if(k<50)setTimeout(()=>add(k+1),20)};add();
})();
