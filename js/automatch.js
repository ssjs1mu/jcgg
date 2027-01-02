/* Auto-match — the owner's rule: once a bill, credit note or bank / card / wallet statement is uploaded, the app settles
   what it is sure of by itself; nobody marks, confirms or pays it again by hand.
   - Runs a few seconds after any statement line or bill is written (and once when the books open), on a login that may
     post to Accounts. One device at a time (a two-minute lease in meta/amLease).
   - Applies every "sure" match from Match everything (same UTR, imported twice, hand + bank, transfer pairs, a Suspense
     payment equal to one pending bill) plus rule 5 below. A match touching a frozen entry waits for the passcode and
     shows in Accounts → Weekly reconcile instead.
   - Rule 5 (party, FIFO): a Suspense statement line whose narration names exactly one vendor / customer ledger (name,
     alias, UPI name or UPI id), and that party owes or is owed at least that amount → posted to the party ledger; the
     ledger clears its oldest open bills first (FIFO), so Bills & dues shows them paid.
   - Every automatic change is logged with a copy of the entries as they were (meta amlog-*, kept 60 days) and can be
     undone from Weekly reconcile. An undone match is not applied again (the entries carry "unmatched"). */
(()=>{
const J=window.J,{esc,inr,fmtDate,toast}=J;
const arr=x=>Array.isArray(x)?x:[];
const r2=x=>Math.round(x*100)/100;
const kind=a=>J.get("accounts",a)?.kind;
const norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"");
const STOP=new Set(["bank","kotak","mahindra","hdfc","icici","axis","state","india","private","limited","pvtltd","payment","paytm","phonepe","google","amazon","store","stores","traders","trading","enterprise","enterprises","services","service","company","agency","agencies","shop","mart","joshi","corner","staff","client","party","vendor","sales","foods","food","kitchen","online","india"]);
const keys=a=>{const out=new Set();const add=s=>{for(const w of String(s||"").toLowerCase().split(/[^a-z0-9]+/)){if(w.length>=5&&!STOP.has(w)&&!/^\d+$/.test(w))out.add(w)}};
  add(String(a.name||"").split(" - ")[0]);arr(a.aliases).forEach(add);add(a.upiName);if(a.upi){const l=String(a.upi).split("@")[0];if(l.length>=6)out.add(l.toLowerCase().replace(/[^a-z0-9]/g,""))}return [...out]};
const txt=v=>norm([v.narr,v.ref,v.bank?.narr,v.bank?.ref].join(" "));
const frozen=v=>{try{return J.lock?.on?.()&&!J.lock.open()&&J.lock.isFrozen(v)}catch(e){return false}};

/* rule 5: Suspense statement line → the one party its narration names, when that party has an open balance */
function partyRule(used){const P=[];const shape=J.bankShape;if(!shape)return P;
  const parties=J.all("accounts").filter(a=>(a.kind==="vendor"||a.kind==="customer")&&a.active!==false).map(a=>({a,k:keys(a)})).filter(x=>x.k.length);
  if(!parties.length)return P;
  for(const v of J.all("vouchers")){if(!v.imp||v.unmatched||used.has(v.id))continue;const s=shape(v.lines);if(!s||s.others.length!==1||kind(s.others[0])!=="suspense")continue;
    if(!["bank","card","wallet"].includes(kind(s.acc)))continue;const t=txt(v);if(!t)continue;
    const hit=parties.filter(p=>p.k.some(w=>t.includes(w)));if(hit.length!==1)continue;const p=hit[0].a;
    const bal=r2(J.balanceOf?.(p.id)||0);
    /* payment out → we must owe the vendor (credit balance); receipt in → the customer must owe us (debit balance) */
    const owe=s.side==="out"?-bal:bal;if(owe<s.amt-1)continue;
    const susp=s.others[0];
    P.push({ids:[v.id],tag:"Party (FIFO)",title:`${v.no} · ${fmtDate(v.date)} · ${inr.format(s.amt)} ${s.side==="out"?"from":"into"} ${J.accName(s.acc)}`,
      what:`The narration names ${p.name}, who has ${inr.format(owe)} open: posted to ${p.name} instead of Suspense; the oldest open bills clear first.`,
      run:async()=>{const x=J.get("vouchers",v.id);await J.postVoucher({id:x.id,type:x.type,date:x.date,lines:arr(x.lines).map(l=>l.a===susp?{...l,a:p.id}:l),party:p.id,narr:x.narr,ref:x.ref,f:{...(x.f||{}),auto:"party"},rec:x.rec,gst:x.gst,src:x.src,imp:x.imp,bank:x.bank})}})}
  return P}
const base=J.matchAllPlan;
if(base)J.matchAllPlan=()=>{const P=base();const used=new Set(P.flatMap(o=>o.ids));return P.concat(partyRule(used))};

/* ---- log + undo ---- */
const LOGS=()=>J.all("meta").filter(m=>m.kind==="amlog").sort((a,b)=>(b.at||0)-(a.at||0));
J.amLogs=LOGS;
async function writeLog(items){if(!items.length)return;const id="amlog-"+Date.now().toString(36);const d={id,kind:"amlog",at:Date.now(),by:J.S.me?.email||"",items};
  try{await J.store.put("meta",d);J.S.c.meta.set(id,d)}catch(e){console.warn("amlog",e)}
  const old=LOGS().filter(m=>Date.now()-(m.at||0)>60*864e5);for(const m of old){try{await J.store.del("meta",m.id)}catch(e){}}}
J.amUndo=async(logId,i)=>{const L=J.get("meta",logId);const it=L?.items?.[i];if(!it||it.undone)return;
  /* marked as separate, so the next automatic run does not join them again */
  for(const b of arr(it.before)){const v={...b,unmatched:{at:Date.now(),why:"Auto-match undone",by:J.S.me?.email||""}};await J.store.put("vouchers",v);try{J.S.c.vouchers.set(v.id,v)}catch(e){}}
  const items=L.items.map((x,j)=>j===i?{...x,undone:Date.now()}:x);const d={...L,items};await J.store.put("meta",d);J.S.c.meta.set(L.id,d)};

/* ---- the automatic run ---- */
const may=()=>{try{return !!J.S.ready&&J.canSee("accounts")&&!J.readOnly()}catch(e){return false}};
let timer=0,running=false;
async function lease(){const L=J.get("meta","amLease");const me=J.S.me?.email||"?";if(L&&L.by!==me&&Date.now()<(L.until||0))return false;
  const d={id:"amLease",kind:"lease",by:me,until:Date.now()+120000};try{await J.store.put("meta",d);J.S.c.meta.set("amLease",d)}catch(e){return false}return true}
J.autoMatch=async(quiet)=>{if(running||!may()||!J.matchAllPlan)return 0;running=true;const done=[];const seen=new Set();
  try{if(!(await lease()))return 0;
    for(let g=0;g<80;g++){let P=[];try{P=J.matchAllPlan()}catch(e){console.warn("autoMatch",e);break}
      const o=P.find(x=>!seen.has(x.tag+"|"+x.title)&&!x.ids.some(id=>frozen(J.get("vouchers",id))));if(!o)break;seen.add(o.tag+"|"+o.title);
      const before=o.ids.map(id=>J.get("vouchers",id)).filter(Boolean).map(v=>JSON.parse(JSON.stringify(v)));
      try{await o.run();done.push({tag:o.tag,title:o.title,what:o.what,before})}catch(e){console.warn("autoMatch item",e)}
      await new Promise(r=>setTimeout(r,120))}
    await writeLog(done)}finally{running=false}
  if(done.length){if(!quiet||done.length)toast(`Auto-matched ${done.length} ${done.length===1?"entry":"entries"} — see Accounts → Weekly reconcile`);J.render?.()}
  return done.length};
const soon=()=>{clearTimeout(timer);timer=setTimeout(()=>J.autoMatch(true),4000)};
J.autoMatchSoon=soon;
/* trigger: any statement line, bill, credit note or e-bill written */
const pv=J.postVoucher;
if(pv)J.postVoucher=async spec=>{const r=await pv(spec);try{const c=spec?.src?.col;if(spec?.imp||["moves","bills","dues","meta","ebill","cn","wallet"].includes(c)||/bill|credit/i.test(spec?.src?.label||""))soon()}catch(e){}return r};
/* once when the books open */
let booted=false;J.afterRender.push(()=>{if(!booted&&J.S.ready){booted=true;setTimeout(()=>J.autoMatch(true),8000)}});
J.act("amUndo",el=>{const [id,i]=el.dataset.x.split("|");J.safe(()=>J.amUndo(id,+i),"Undone — the entries are back as they were").then(()=>J.render())});
J.act("amRun",el=>{el.disabled=true;J.autoMatch(false).then(n=>{if(!n)toast("Nothing sure left to match");J.render()})});
})();
