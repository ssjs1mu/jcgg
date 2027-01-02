/* One payment, one entry — matching hand-made entries with bank statement lines.
   1. Entry first, statement later: the statement import recognises the entry (same bank, same amount, within 5 days,
      same person) and ticks it off instead of adding it again. If the entry was made from Cash but the money really
      went from the bank, the entry is moved onto the bank (see mod-import.js → markDups / stmtCommit).
   2. Statement first, entry later: posting a payment, advance, loan, receipt or salary payment that the imported
      statement already holds updates that bank line with your details instead of creating a second one.
   3. Accounts → Bank check lists any doubles already in the books (a statement imported twice, or an entry typed
      after its bank line) and fixes each with one tap. */
(()=>{
const J=window.J,{S,esc,inr,r2,fmtDate,toast}=J;
const arr=x=>Array.isArray(x)?x:[];
const norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ").trim();
const STOP=new Set(["bank","sent","neft","imps","upi","paid","payment","salary","advance","loan","kotak","mahindra","private","limited","from","with","this","that","staff","client","capital","ledger","party","via","transfer"]);
const toks=s=>norm(s).split(" ").filter(w=>w.length>=4&&!STOP.has(w)&&!/^\d+$/.test(w));
const kindOf=a=>J.get("accounts",a)?.kind;
const isMon=a=>J.MONEY.includes(kindOf(a));
const days=(a,b)=>Math.abs((new Date(a)-new Date(b))/864e5);
const fam=a=>{const x=J.get("accounts",a);return x?.staff||a};
const famName=a=>{const x=J.get("accounts",fam(a));return x?[x.name.split(" - ")[0],...arr(x.aliases)].join(" "):""};
// money side of an entry: exactly one cash/bank/card line
function shape(lines){const L=arr(lines);const m=L.filter(l=>isMon(l.a));const o=L.filter(l=>!isMon(l.a));if(m.length!==1||!o.length)return null;const ml=m[0];return {acc:ml.a,side:+ml.cr>0?"out":"in",amt:r2(+ml.cr||+ml.dr),others:[...new Set(o.map(l=>l.a))]}}
J.bankShape=shape;
// do two entries concern the same person / head?  A = precise side (hand entry), B = the other one; txt = bank narration
function sameParty(A,B,txt){const fa=new Set(A.map(fam));if(B.some(x=>fa.has(fam(x))))return true;
  const loose=x=>kindOf(x)==="suspense";const aL=A.some(loose),bL=B.some(loose);if(!aL&&!bL)return false;if(aL&&bL)return false;
  const precise=aL?B:A,vague=aL?A:B;const want=precise.flatMap(x=>toks(famName(x)));if(!want.length)return false;
  const hay=norm([txt,...vague.map(x=>{const a=J.get("accounts",x);return a&&!a.sys?[a.name,...arr(a.aliases),a.upiName||""].join(" "):""})].join(" "));
  return want.some(w=>hay.includes(w))}
J.bankSameParty=sameParty;
J.bankTextHit=(others,txt)=>{const want=others.filter(x=>kindOf(x)!=="suspense"&&kindOf(x)!=="expense").flatMap(x=>toks(famName(x)));const h=norm(txt);return want.some(w=>h.includes(w))};
const linked=v=>!!v.bank?.from;

// ---------- 2. statement first, entry later ----------
const TW=["payment","advance","staffloan","receipt","expense","contra"];
function findTwin(spec){const sh=shape(spec.lines);if(!sh||!spec.date)return null;
  const c=J.all("vouchers").filter(v=>v.imp&&!linked(v)&&v.id!==spec.id&&days(v.date,spec.date)<=5).map(v=>({v,s:shape(v.lines)}))
    .filter(({v,s})=>s&&s.acc===sh.acc&&s.side===sh.side&&Math.abs(s.amt-sh.amt)<0.01&&sameParty(sh.others,s.others,v.narr+" "+arr(v.lines).map(l=>l.n||"").join(" ")))
    .sort((a,b)=>days(a.v.date,spec.date)-days(b.v.date,spec.date));return c[0]?.v||null}
J.findBankTwin=findTwin;
const orig=J.postVoucher;
J.postVoucher=async spec=>{
  if(!spec.id&&!spec.newId&&!spec.imp&&!spec.noTwin&&TW.includes(spec.type)){
    const t=findTwin(spec);
    if(t){const sh=shape(t.lines);const tm=arr(t.lines).find(l=>l.a===sh.acc);
      const lines=arr(spec.lines).map(l=>l.a===sh.acc&&tm?.n&&!l.n?{...l,n:tm.n}:l);
      const old=sh.others.filter(a=>kindOf(a)==="suspense"&&!J.get("accounts",a)?.sys);
      const v=await orig({...spec,id:t.id,lines,ref:spec.ref||t.ref,imp:t.imp,rec:{...(t.rec||{})},bank:{from:t.no,narr:t.narr,ref:t.ref||"",date:t.date,imp:t.imp,at:Date.now(),by:S.me?.email||""}});
      // a party ledger that was opened only for this bank line is folded into the right person
      for(const a of old){if((J.D.post?.get(a)||[]).some(p=>p.v.id!==t.id))continue;const pa=J.get("accounts",a);const to=fam(shape(lines)?.others.find(x=>kindOf(x)!=="suspense"));const tg=to&&J.get("accounts",to);
        try{if(tg&&!J.MONEY.includes(tg.kind))await J.store.patch("accounts",to,{aliases:[...new Set([...arr(tg.aliases),pa.name,...arr(pa.aliases)])].slice(-12),...(pa.banks?.length?{banks:[...arr(tg.banks),...pa.banks.filter(b=>!arr(tg.banks).some(x=>x.acNo===b.acNo))]}:{})});await J.store.patch("accounts",a,{active:false,note:"Merged into "+(tg?.name||"")+" — matched with a hand entry"})}catch(e){}}
      J._twin={no:v.no,from:t.no,at:Date.now()};setTimeout(()=>toast("Already in the bank statement ("+t.no+") — your details were added to it, nothing entered twice."),1400);return v}}
  // a bill / due being marked paid by hand (Bills & dues, electricity, any "mark paid"): if the party ledger already holds a
  // payment for about the same amount near that date (statement line, CRED, earlier hand entry) and owes nothing more, refuse —
  // one payment, one entry. f.sep = the user confirmed it is a second, separate payment.
  if(!spec.id&&!spec.newId&&!spec.imp&&spec.type==="payment"&&!spec.f?.sep&&(spec.src?.col==="dues"||spec.f?.eb||spec.f?.occ)){const sh=shape(spec.lines);
    if(sh&&sh.side==="out")for(const party of sh.others){const k=kindOf(party);if(k!=="vendor"&&k!=="card"&&k!=="loan")continue;
      const P=J.D.post?.get(party)||[];const owed=r2(P.reduce((t,p)=>t+(k==="card"?p.cr-p.dr:p.cr-p.dr),0));
      const near=P.filter(p=>p.dr>0&&days(p.date,spec.date)<=35&&Math.abs(p.dr-sh.amt)<=Math.max(5,sh.amt*0.02)).sort((a,b)=>days(a.date,spec.date)-days(b.date,spec.date))[0];
      if(near&&owed<sh.amt-12)throw new Error("Already paid in the books: "+(near.v.no||"")+" · "+fmtDate(near.date)+" · ₹"+inr.format(near.dr)+(near.v.imp?" (from the bank / card statement)":"")+" — nothing posted twice.")}}
  return orig(spec)};

// ---------- 3. find doubles already in the books ----------
// bank-to-bank transfer: exactly two lines, both cash / bank / card ledgers
function xfer(v){const L=arr(v.lines);if(L.length!==2||!L.every(l=>isMon(l.a)))return null;const d=L.find(l=>+l.dr>0),c=L.find(l=>+l.cr>0);if(!d||!c||d.a===c.a)return null;return {from:c.a,to:d.a,amt:r2(+d.dr)}}
J.bankXfer=xfer;
// an existing transfer that touches ledger `acc` on the given side ("out" = money left it) for this amount near this date
// Is this imported entry already the record of ANOTHER line of the same bank? (ticked there on a different date, with a different bank reference number.)
// Two transfers of the same amount a few days apart are two entries, so the second line must never be matched to the first entry.
const refs=x=>(String(x||"").match(/\d{9,}/g)||[]);
J.lineTaken=(v,acc,date,txt)=>{const t=v.rec?.[acc];if(!v.imp||typeof t!=="string"||t===date)return false;const a=refs(v.narr+" "+(v.bank?.narr||"")+" "+(v.ref||"")),b=refs(txt);return a.length>0&&b.length>0&&!a.some(x=>b.includes(x))};
// the sender / payee UPI id is one of your own banks' (and the bank code in the narration, if any, agrees) → that bank's id
J.ownUpiBank=(txt,vpa,target)=>{const k=String(vpa||"").toLowerCase();if(!k)return null;const L=J.accsOf(["bank"]).filter(a=>String(a.upi||"").toLowerCase()===k);if(L.length!==1||L[0].id===target)return null;
  const codes=new Set(J.accsOf(["bank"]).map(a=>String(a.ifsc||"").slice(0,4).toUpperCase()).filter(Boolean));const own=String(L[0].ifsc||"").slice(0,4).toUpperCase();
  const seen=String(txt||"").split("/").map(x=>(x.trim().match(/^([A-Z]{4})(?:0[A-Z0-9]{6})?$/)||[])[1]).filter(c=>codes.has(c));return own&&seen.length&&!seen.includes(own)?null:L[0].id};
J.xferTwin=(acc,side,amt,date,impId,skip,txt)=>J.all("vouchers").map(v=>({v,x:xfer(v)})).filter(({v,x})=>x&&(!skip||!skip.has(v.id))&&!J.lineTaken(v,acc,date,txt)&&(!impId||v.imp!==impId)&&(side==="out"?x.from:x.to)===acc&&Math.abs(x.amt-amt)<0.01&&days(v.date,date)<=5)
  .sort((a,b)=>days(a.v.date,date)-days(b.v.date,date))[0]?.v||null;
/* an entry marked unmatched was ruled a separate payment (by the owner or by Undo): it is never paired again */
J.findDups=()=>{const vs=J.all("vouchers").filter(v=>!v.unmatched);const imp=vs.filter(v=>v.imp);const out={twice:[],pairs:[],xfer:[]};
  {const T=vs.map(v=>({v,x:xfer(v)})).filter(t=>t.x).sort((a,b)=>(a.v.imp?1:0)-(b.v.imp?1:0)||(a.v.createdAt||0)-(b.v.createdAt||0)||String(a.v.no).localeCompare(String(b.v.no)));const u=new Set();
   for(let i=0;i<T.length;i++){if(u.has(i))continue;for(let j=i+1;j<T.length;j++){if(u.has(j))continue;const a=T[i],b=T[j];
     if(a.x.from===b.x.from&&a.x.to===b.x.to&&Math.abs(a.x.amt-b.x.amt)<0.01&&days(a.v.date,b.v.date)<=3&&((a.v.imp||"")!==(b.v.imp||""))){u.add(i);u.add(j);out.xfer.push({keep:a.v,extra:b.v,from:a.x.from,to:a.x.to,amt:a.x.amt});break}}}}
  const g={};for(const v of imp){const s=shape(v.lines);if(!s)continue;(g[[s.acc,v.date,s.side,s.amt,norm(v.narr).slice(0,120)].join("|")]??=[]).push(v)}
  const extra=new Set();for(const list of Object.values(g)){const ids=new Set(list.map(v=>v.imp));if(list.length<2||ids.size<2)continue;list.sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));
    const keep=list[0];for(const v of list.slice(1))if(v.imp!==keep.imp){extra.add(v.id);out.twice.push({keep,extra:v})}}
  const used=new Set();const man=vs.filter(v=>!v.imp&&!linked(v)).map(v=>({v,s:shape(v.lines)})).filter(x=>x.s);
  for(const i of imp){if(extra.has(i.id)||linked(i))continue;const si=shape(i.lines);if(!si)continue;const txt=i.narr+" "+arr(i.lines).map(l=>l.n||"").join(" ");
    const hit=man.filter(({v,s})=>!used.has(v.id)&&s.side===si.side&&Math.abs(s.amt-si.amt)<0.01&&days(v.date,i.date)<=5&&(s.acc===si.acc||["cash"].includes(kindOf(s.acc)))&&(v.f?.reg||sameParty(s.others,si.others,txt)))
      .sort((a,b)=>(a.s.acc===si.acc?0:1)-(b.s.acc===si.acc?0:1)||days(a.v.date,i.date)-days(b.v.date,i.date))[0];
    if(hit){used.add(hit.v.id);out.pairs.push({man:hit.v,bank:i,moved:hit.s.acc!==si.acc})}}
  return out};
// keep the hand entry (it carries payroll / advance links), take the bank details from the imported line, drop the copy
// the same transfer came in from both banks' statements: keep one, carry the other bank's cleared date across, drop the copy
J.mergeXfer=async(kid,eid)=>{const k=J.get("vouchers",kid),e=J.get("vouchers",eid);if(!k||!e)return;const rec={...(e.rec||{}),...(k.rec||{})};await J.store.patch("vouchers",k.id,{rec});await J.store.del("vouchers",e.id)};
J.mergeBankPair=async(mid,bid)=>{const m=J.get("vouchers",mid),b=J.get("vouchers",bid);if(!m||!b)return;const sm=shape(m.lines),sb=shape(b.lines);if(!sm||!sb)return;
  const bm=arr(b.lines).find(l=>l.a===sb.acc);const lines=arr(m.lines).map(l=>l.a===sm.acc?{...l,a:sb.acc,...(bm?.n&&!l.n?{n:bm.n}:{})}:l);
  const rec={...(m.rec||{})};delete rec[sm.acc];if(b.rec?.[sb.acc])rec[sb.acc]=b.rec[sb.acc];
  await orig({...m,id:m.id,lines,rec,ref:m.ref||b.ref,imp:"",bank:{from:b.no,narr:b.narr,ref:b.ref||"",date:b.date,imp:b.imp,at:Date.now(),by:S.me?.email||"",...(sm.acc!==sb.acc?{movedFrom:sm.acc}:{})}});
  await J.store.del("vouchers",b.id)};


// ---- personal-account payments to Joshi's Corner (UPI id …@okbizaxis) ----
// The owner's personal bank pays the restaurant's Google Pay id. The restaurant side is already booked by Google Pay matching
// (Dr Google Pay / Cr Staff Welfare, then the Kotak settlement), so the personal bank line must NOT also debit the expense:
// it becomes Dr Owner's Capital / Drawings, Cr personal bank.
const JC=/okbizaxis|98500@|josh\/utib/i;
J.jcFix=()=>{const dr=J.sysAcc?.("capital")?.id||"capital";const out=[];
  for(const v of J.all("vouchers")){if(!v.imp||!JC.test((v.narr||"")+" "+arr(v.lines).map(l=>l.n||"").join(" ")))continue;const L=arr(v.lines);if(L.length!==2)continue;
    const d=L.find(l=>+l.dr>0),c=L.find(l=>+l.cr>0);if(!d||!c||!isMon(c.a)||d.a===dr)continue;const k=J.get("accounts",d.a)?.kind;
    const nm=J.accName(d.a);if(!(k==="suspense"||/staff welfare|staff food recovery/i.test(nm)))continue;
    out.push({v,from:d.a,fromName:nm,bank:c.a,amt:r2(+d.dr),to:dr})}
  return out};
async function jcApply(list){for(const x of list){const v=J.get("vouchers",x.v.id);if(!v)continue;const lines=arr(v.lines).map(l=>l.a===x.from&&+l.dr>0?{...l,a:x.to}:l);
  await J.postVoucher({id:v.id,type:v.type,date:v.date,lines,party:v.party,narr:v.narr,ref:v.ref,f:v.f,rec:v.rec,gst:v.gst,src:v.src,imp:v.imp,bank:v.bank})}}
function vJc(){const L=J.jcFix();if(!L.length)return `<section class="panel"><h2>Payments to Joshi's Corner from personal accounts</h2><div class="pb"><span class="chip ok">All mapped</span> <span class="muted">Each goes Dr Owner's Capital / Drawings, Cr the personal bank.</span></div></section>`;
  const tot=L.reduce((s,x)=>s+x.amt,0);
  return `<section class="panel"><h2>Payments to Joshi's Corner from personal accounts (${L.length})</h2><p class="hint pb" style="margin:0">These went from a personal bank to the restaurant's Google Pay id, but are booked as an expense or Suspense, so they pile onto Staff Welfare &amp; Meals instead of clearing it. Staff Welfare &amp; Meals is cleared by these payments: match each one to the staff KOT days in Staff KOT → Match payments (the receipt credits Staff Welfare, and the family Google Pay collection of the same amount is tied to it). Google Pay collections otherwise match only Petpooja sales and client ledgers. Here the debit moves to Owner's Capital / Drawings; the personal bank line is unchanged.</p>
  <div class="row pb" style="gap:8px"><span class="chip warn">${inr.format(tot)}</span><button class="btn small w" data-a="jcFix">Map all ${L.length}</button></div>
  <div class="tbl-wrap"><table class="fit"><thead><tr><th>Date</th><th>Voucher</th><th>Paid from</th><th class="num">Amount</th><th>Now Dr</th><th>Will be Dr</th></tr></thead><tbody>${L.map(x=>`<tr><td>${fmtDate(x.v.date)}</td><td><button class="linkbtn vno" data-a="editv" data-x="${x.v.id}">${esc(x.v.no)}</button></td><td>${esc(J.accName(x.bank))}</td><td class="num">${inr.format(x.amt)}</td><td>${esc(x.fromName)}</td><td>${esc(J.accName(x.to))}</td></tr>`).join("")}</tbody></table></div></section>`}
J.act("jcFix",el=>{if(!el.dataset.armed){el.dataset.armed="1";el.textContent="Tap again";setTimeout(()=>{if(el.isConnected)delete el.dataset.armed},4000);return}
  const L=J.jcFix();el.disabled=true;J.busy.start("Mapping payments",L.length,"entries");J.safe(()=>jcApply(L),L.length+" payments mapped to Owner's Capital / Drawings").then(()=>{J.busy.end();J.render()})});

function vDups(){const d=J.findDups();const n=d.twice.length+d.pairs.length+d.xfer.length;
  const row=(v,acc)=>{const s=shape(v.lines);return `<button class="linkbtn vno" data-a="editv" data-x="${v.id}">${esc(v.no)}</button> · ${fmtDate(v.date)} · ${esc(J.accName(s?.acc))} · <b>${inr.format(s?.amt||0)}</b> ${s?.side==="out"?"paid to":"from"} ${esc(s?.others.map(J.accName).join(", "))}<div class="hint">${esc(v.narr||"")}</div>`};
  return `<p class="hint" style="margin-top:0">One payment should appear once. This screen finds the doubles — a statement imported twice, or a payment typed by hand that the bank statement also brought in — and fixes each with a tap. How to avoid them is explained under “How it works” below.</p>
  ${n?`<div class="row" style="gap:8px;margin-bottom:10px"><span class="chip warn">${n} double${n===1?"":"s"} found</span><button class="btn small w" data-a="dupFixAll">Fix all ${n}</button></div>`:`<div class="panel pb"><span class="chip ok">No doubles</span> <span class="muted">Every bank line is in the books once.</span></div>`}
  ${vJc()}
  ${d.xfer.length?`<section class="panel"><h2>Bank-to-bank transfer entered twice (${d.xfer.length})</h2><p class="hint pb" style="margin:0">Both banks' statements carried the same transfer, so it was booked once from each. One stays (with the cleared dates of both banks); the extra copy is removed.</p><div class="tbl-wrap"><table><tbody>${d.xfer.map(x=>`<tr><td><button class="linkbtn vno" data-a="editv" data-x="${x.keep.id}">${esc(x.keep.no)}</button> and <button class="linkbtn vno" data-a="editv" data-x="${x.extra.id}">${esc(x.extra.no)}</button> · ${fmtDate(x.keep.date)} · <b>${inr.format(x.amt)}</b> from ${esc(J.accName(x.from))} to ${esc(J.accName(x.to))}<div class="hint">Extra copy: ${esc(x.extra.no)}</div></td><td style="white-space:nowrap"><button class="btn small danger w" data-a="dupXfer" data-x="${x.keep.id}|${x.extra.id}">Remove copy</button></td></tr>`).join("")}</tbody></table></div></section>`:""}
  ${d.twice.length?`<section class="panel"><h2>Bank line imported twice (${d.twice.length})</h2><p class="hint pb" style="margin:0">The same statement line came in from two imports. The first stays, the extra copy is removed.</p><div class="tbl-wrap"><table><tbody>${d.twice.map(x=>`<tr><td>${row(x.extra)}<div class="hint">Same as ${esc(x.keep.no)}</div></td><td style="white-space:nowrap"><button class="btn small danger w" data-a="dupDel" data-x="${x.extra.id}">Remove copy</button></td></tr>`).join("")}</tbody></table></div></section>`:""}
  ${d.pairs.length?`<section class="panel"><h2>Typed by hand and also in the bank statement (${d.pairs.length})</h2><p class="hint pb" style="margin:0">Your entry stays (with its salary / advance link). The bank details — narration, UTR, cleared date — are copied onto it${d.pairs.some(p=>p.moved)?"; an entry made from Cash is moved to the bank that actually paid":""}. Then the imported copy is removed.</p><div class="tbl-wrap"><table><thead><tr><th>Your entry</th><th>Bank line</th><th></th></tr></thead><tbody>${d.pairs.map(p=>`<tr><td>${row(p.man)}</td><td>${row(p.bank)}${p.moved?`<div class="chip warn" style="margin-top:4px">entry was from ${esc(J.accName(shape(p.man.lines).acc))} — will move to ${esc(J.accName(shape(p.bank.lines).acc))}</div>`:""}</td><td style="white-space:nowrap"><button class="btn small w" data-a="dupMerge" data-x="${p.man.id}|${p.bank.id}">Merge</button></td></tr>`).join("")}</tbody></table></div></section>`:""}
  <section class="panel"><h2>How it works</h2><div class="pb" style="display:flex;flex-direction:column;gap:6px">
   <div><b>Paid first, statement later</b> — record the payment as usual (Staff advance, Payroll → Pay, Payment). When you import the statement, that line shows “matches PY/…”, is left unticked and your entry is marked cleared with the bank's narration.</div>
   <div><b>Statement first, entry later</b> — when you then record the same payment (same bank, same amount, within 5 days, same person), the app fills your details into the bank line instead of adding a new one, and says so.</div>
   <div><b>Pick the right “Paid from”</b> — choose the bank the money actually left. If you chose Cash by mistake, the import offers to move your entry to the bank.</div></div></section>`}
J.vDups=vDups;
const tap=(el,fn)=>{if(!el.dataset.armed){el.dataset.armed="1";el.textContent="Tap again";setTimeout(()=>{if(el.isConnected)delete el.dataset.armed},4000);return}fn()};
J.act("dupDel",el=>tap(el,()=>J.safe(()=>J.store.del("vouchers",el.dataset.x),"Extra copy removed").then(()=>J.render())));
J.act("dupXfer",el=>tap(el,()=>{const [k,e]=el.dataset.x.split("|");J.safe(()=>J.mergeXfer(k,e),"Extra transfer removed").then(()=>J.render())}));
J.act("dupMerge",el=>tap(el,()=>{const [m,b]=el.dataset.x.split("|");J.safe(()=>J.mergeBankPair(m,b),"Merged — one entry with the bank details").then(()=>J.render())}));
J.act("dupFixAll",el=>tap(el,async()=>{el.disabled=true;const d=J.findDups();let n=0;J.busy.start("Fixing doubles",d.twice.length+d.pairs.length+d.xfer.length,"entries");await J.safe(async()=>{for(const x of d.xfer){await J.mergeXfer(x.keep.id,x.extra.id);n++;J.busy.tick()}for(const x of d.twice){await J.store.del("vouchers",x.extra.id);n++;J.busy.tick()}for(const p of d.pairs){await J.mergeBankPair(p.man.id,p.bank.id);n++;J.busy.tick()}});J.busy.end();toast(n+" double"+(n===1?"":"s")+" fixed");J.render()}));
const acc=J.MODS.find(m=>m.id==="accounts");if(acc){const i=acc.tabs.findIndex(t=>t[0]==="suspense");acc.tabs.splice(i+1,0,["dups","Bank check",vDups])}
})();
