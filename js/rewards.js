/* Cashback & Rewards register — ONE ledger ("Cashback & Rewards") for every reward, cashback, instant discount and reward-balance use,
   whoever gave it (CRED, Amazon Pay, Google Pay, a card issuer, the vendor).
   A reward used against a bill posts two entries on the same date that leave the ledger at nil:
     used   Dr the bill / card / vendor ledger          Cr Cashback & Rewards      (the reward paid part of the bill)
     earned Dr Cashback & Rewards                        Cr Card Reward & Cashback  (income — who gave it is in the register)
   Both vouchers carry f:{rw:"u"|"e", pair, by, vendor, txn, kind}; the register lists one row per "used" voucher. */
(()=>{
const J=window.J,{esc,fmtDate,today,r2,money,money0,uid}=J;
const WID="wallet-credrw1",INCOME="Card Reward & Cashback";
const BY=["CRED","Amazon Pay","Google Pay","PhonePe","BHIM / UPI","Credit card issuer","Vendor","Other"];
const KIND=["Cashback","Instant discount","Reward points","Reward balance"];
const isRw=v=>v&&(v.f?.rw||/^credrw-/.test(v.id||""));
const role=v=>v.f?.rw||(/^credrw-\d+u$/.test(v.id)?"u":/^credrw-\d+e$/.test(v.id)?"e":"");
// the single reward ledger: renamed from the CRED wallet created earlier, created if missing
J.rewardLedger=async()=>{let a=J.get("accounts",WID)||J.all("accounts").find(x=>/^cashback & rewards$/i.test(x.name));
  if(!a){const id=await J.ensureAcc("Cashback & Rewards","wallet");return id}
  if(a.name!=="Cashback & Rewards"){const n={...a,name:"Cashback & Rewards"};await J.store.put("accounts",n);J.store.c?.accounts?.set?.(a.id,n)}
  return a.id};
// one reward / discount: used + earned, nets to nil
J.postReward=async o=>{const amt=r2(+o.amt||0);if(!(amt>0))throw new Error("Enter the reward amount.");if(!o.target)throw new Error("Choose the bill / ledger it was applied to.");
  const w=await J.rewardLedger(),inc=await J.ensureAcc(INCOME,"income"),pair=o.pair||uid();
  const f={by:o.by||"",vendor:o.target,txn:o.txn||"",kind:o.kind||"Cashback",pair};
  const nm=(o.kind||"Cashback")+" · "+(o.by||"")+(o.txn?" · "+o.txn:"");
  const u=await J.postVoucher({type:"journal",date:o.date,lines:[{a:o.target,dr:amt,cr:0,n:nm},{a:w,dr:0,cr:amt,n:nm}],narr:nm+" (reward used)",ref:o.txn||"",f:{...f,rw:"u"},noTwin:true});
  const e=await J.rewardClear({date:o.date,amt,by:o.by,target:o.target,txn:o.txn,kind:o.kind,pair});return {u,e}};
// the offsetting credit that closes the ledger again (used by Pay when a reward is part of a bill payment)
J.rewardClear=async o=>{const amt=r2(+o.amt||0),w=await J.rewardLedger(),inc=await J.ensureAcc(INCOME,"income");
  const nm=(o.kind||"Cashback")+" · "+(o.by||"")+(o.txn?" · "+o.txn:"");
  return J.postVoucher({type:"journal",date:o.date,lines:[{a:w,dr:amt,cr:0,n:nm},{a:inc,dr:0,cr:amt,n:nm}],narr:nm+" (reward earned)",ref:o.txn||"",f:{by:o.by||"",vendor:o.target||"",txn:o.txn||"",kind:o.kind||"Cashback",pair:o.pair,rw:"e"},noTwin:true})};
J.rewardRows=fy=>{const w=J.get("accounts",WID)?J.get("accounts",WID).id:(J.all("accounts").find(x=>/^cashback & rewards$/i.test(x.name))||{}).id;if(!w)return [];
  const vs=J.all("vouchers").filter(isRw);const closed=new Set(vs.filter(v=>role(v)==="e").map(v=>v.f?.pair||v.id.replace(/e$/,"u")));
  return vs.filter(v=>role(v)==="u"&&(!fy||(v.date>=fy.start&&v.date<=fy.end))).map(v=>{const l=(v.lines||[]).find(x=>x.a===w&&+x.cr>0);const tg=(v.lines||[]).find(x=>x.a!==w&&+x.dr>0);
    const key=v.f?.pair||v.id;const f=v.f||{};
    return {v,date:v.date,no:v.no,by:f.by||((v.narr||"").match(/CRED/i)?"CRED":""),kind:f.kind||"Reward balance",target:f.vendor||tg?.a||"",txn:f.txn||v.ref||"",amt:r2(l?.cr||0),
      cleared:closed.has(key)||closed.has(v.id.replace(/u$/,"u"))}}).sort((a,b)=>b.date.localeCompare(a.date)||String(b.no).localeCompare(String(a.no)))};
const ledBtn=id=>id?`<button class="linkbtn" data-a="openLedger" data-x="${id}">${esc(J.accName(id))}</button>`:"—";
J.rewardsView=()=>{const fy=J.fyOf(today());const rows=J.rewardRows(fy);const w=J.all("accounts").find(a=>a.id===WID||/^cashback & rewards$/i.test(a.name));
  const tot=r2(rows.reduce((s,r)=>s+r.amt,0)),open=rows.filter(r=>!r.cleared).length;const by={};for(const r of rows)by[r.by||"Unspecified"]=r2((by[r.by||"Unspecified"]||0)+r.amt);
  const bal=w?J.balanceOf(w.id):0;
  const adm=!J.readOnly?.();
  return `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 class="ph" style="padding:6px 0">Cashback &amp; rewards · ${esc(fy.label)}</h2>${adm?`<button class="btn primary w" data-a="rwAdd">+ Reward / discount</button>`:""}</div>
  <div class="kpis">${J.kpi("Rewards used",money0(tot),rows.length+" entries")}${J.kpi("Ledger balance",w?J.bal(bal,"wallet"):"—",Math.abs(bal)<0.005?"closed — nil":"should be nil")}${J.kpi("Not yet cleared",String(open),open?"post the earned side":"all cleared")}</div>
  <section class="panel pb"><div class="row" style="gap:6px;flex-wrap:wrap">${Object.entries(by).map(([k,v])=>`<span class="chip plain">${esc(k)} ${money0(v)}</span>`).join(" ")||'<span class="hint">No rewards booked this year.</span>'}</div>
  <div class="tbl-wrap"><table class="sheet"><thead><tr><th>Date</th><th>Entry</th><th>Given by</th><th>Type</th><th>Bill / ledger</th><th>Transaction</th><th class="num">Reward ₹</th><th>Status</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${fmtDate(r.date)}</td><td><button class="linkbtn" data-a="editv" data-x="${r.v.id}">${esc(r.no||"")}</button></td><td>${esc(r.by)}</td><td>${esc(r.kind)}</td><td>${ledBtn(r.target)}</td><td class="hint">${esc(r.txn)}</td><td class="num">${money(r.amt)}</td><td>${r.cleared?'<span class="chip ok">Cleared</span>':'<span class="chip warn">Open</span>'}</td></tr>`).join("")||'<tr><td colspan="8" class="muted">Nothing yet.</td></tr>'}</tbody></table></div>
  <p class="hint">A reward, cashback or instant discount is used against the bill and cleared the same day by an offsetting credit from whoever gave it, so the Cashback &amp; Rewards ledger stays at nil. Tap a bill / ledger name to open it.</p></section>`};
J.act("rwAdd",()=>{const sel=J.selA("target",["expense","vendor","card","wallet","bank","tax","loan"],"","— choose —");
  J.drawer({title:"Reward / discount",submit:"Post",body:`<div class="form"><label class="f">Date<input type="date" name="date" value="${today()}"></label>
   <label class="f">Given by<select name="by">${BY.map(b=>`<option>${esc(b)}</option>`).join("")}</select></label>
   <label class="f">Type<select name="kind">${KIND.map(b=>`<option>${esc(b)}</option>`).join("")}</select></label>
   <label class="f">Applied to (bill / card / vendor ledger)${sel}</label>
   <label class="f">Amount ₹<input type="number" step="any" name="amt"></label>
   <label class="f">Transaction / reference<input name="txn"></label></div>
   <p class="hint">Posts two entries on the date — reward used against the bill, and the same amount earned — so the ledger returns to nil.</p>`,
   onSubmit:async fd=>{try{await J.postReward({date:fd.date,by:fd.by,kind:fd.kind,target:fd.target,amt:fd.amt,txn:fd.txn})}catch(e){return e.message}J.toast?.("Reward booked "+money(+fd.amt));J.render()}})});
})();
