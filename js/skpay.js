/* Staff KOT payments are made late and in lumps. KOTs are grouped DAY-WISE (one clubbed total per date) and matched with personal-account payments:
   • days whose total equals the UPI collections of that day that no Petpooja bill claimed are matched automatically (receipt posted to the Google Pay ledger);
   • everything else stays in the list for ticking — tick days (or KOTs) and club them against one payment, picking Google Pay collections or typing cash / bank.
   Matches live in meta/kotPay; collections used here are reserved in the Google Pay engine (gpay.js) so they no longer show as "no Petpooja bill". */
(()=>{
const J=window.J,{S,esc,inr,r2,money0,fmtDate,today,toast,fld}=J;
const arr=x=>Array.isArray(x)?x:[];
const doc=()=>J.get("meta","kotPay")||{id:"kotPay",items:[],skip:[]};
const items=()=>arr(doc().items);
const saveDoc=async(items,skip)=>{const d=doc();await J.store.put("meta",{id:"kotPay",items,skip:skip||arr(d.skip)})};
const kots=()=>J.all("kots").filter(k=>k.kind==="staff").sort((a,b)=>a.date.localeCompare(b.date)||(a.at||0)-(b.at||0));
// one truth for "paid": a KOT is paid when it is tied to a payment here, OR when the Daily tally has settled its day
// (Petpooja same-day receipt, club / FIFO-LIFO clear, held amounts) — so Match payments never contradicts the tally
let _pmC=null;
const paidMap=()=>{const t=Date.now();if(_pmC&&t-_pmC.t<500)return _pmC.m;const m=new Map();for(const p of items())for(const id of arr(p.kots))m.set(id,p);
  try{const due=new Set((J.skDueSummary?.()?.due||[]).map(x=>x.d));const al={};for(const p of items())for(const a of arr(p.alloc))(al[a.d]=al[a.d]||[]).push({...a,date:a.pd||p.date,note:p.note});
    const ob={};for(const k of kots()){if(m.has(k.id)||due.has(k.date)||k.date>=today())continue;const a=(al[k.date]||[])[0];ob[k.date]=ob[k.date]||(a?{date:a.date,note:a.note,auto:true,kn:a.k+"/"+a.n,settled:true}:{date:k.date,note:"Settled the same day (Petpooja receipt) — see Daily tally",auto:true,settled:true});m.set(k.id,ob[k.date])}}catch(e){}
  _pmC={t,m};return m};
J.skPaidChip=k=>{const p=paidMap().get(k.id);if(p)return `<div><span class="chip ok" title="${esc(p.note||"")}">Paid ${fmtDate(p.date)}${p.kn?" · "+p.kn:""}</span></div>`;
  const al=items().flatMap(it=>arr(it.alloc).filter(a=>a.d===k.date).map(a=>({it,a})));return al.length?al.map(({it,a})=>`<div><span class="chip ok" title="${esc(it.note||"")}">Paid ${fmtDate(a.pd||it.date)} · ${a.k}/${a.n}</span></div>`).join(""):""};
const ledgerOf=k=>{if(J.foodViaHouse?.(k.date.slice(0,7)))return J.kotHouse().acc;return J.foodToClient?.(k.staff)||""};
const gpAcc=()=>J.all("accounts").find(a=>a.kind==="aggregator"&&/google pay|gpay|upi settlement/i.test(a.name));
const ui=()=>J.ui("skm",{sel:{},gp:{},staff:"",from:"",show:"unpaid",date:today(),amt:"",acc:"",post:null,note:""});
const frozenOn=d=>{try{return !!(J.lock?.on?.()&&J.lock.isFrozen({date:d}))}catch(e){return false}};
// ---- day groups ----
const dayGroups=(list,pm)=>{const by=new Map();for(const k of list){let g=by.get(k.date);if(!g){g={d:k.date,ks:[],tot:0};by.set(k.date,g)}g.ks.push(k);g.tot=r2(g.tot+(+k.total||0))}return [...by.values()].sort((a,b)=>a.d.localeCompare(b.d))};
// Only family account transfers belong here (client payments are sales, never KOT payments). Family payer names = the ones saved in Settings,
// else learned from Google Pay names that paid at least 3 house bills, plus anyone called Manoj / Suraj.
const nm=x=>String(x||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const famNames=()=>{const set=arr(J.settings().kotPayers).map(nm).filter(Boolean);if(set.length)return new Set(set);
  const out=new Set();try{const houseO=new Set();for(const d of J.all("ppday"))for(const o of (d.orders||[]))if(J.ppIsHouse?.(o,d.id))houseO.add(d.id+"#"+o.no);const cnt={};
    for(const c of J.gpay.run().colls){const t=String(c.used||"").split("+").filter(x=>x&&!x.startsWith("kot:")).map(x=>x.split("#").slice(0,2).join("#"));if(t.some(x=>houseO.has(x)))cnt[nm(c.n)]=(cnt[nm(c.n)]||0)+1}
    for(const [n,c] of Object.entries(cnt))if(c>=3)out.add(n)}catch(e){}return out};
// Google Pay shortens names ("Manju S", "Swati J"), so a payer matches a family name when the first name is equal and the later words agree as initials / prefixes.
const nameOk=(a,b)=>{const x=a.split(" "),y=b.split(" ");return x[0]===y[0]&&x.slice(1).every((t,i)=>y[i+1]&&y[i+1].startsWith(t))};
const isFam=(c,fam)=>{const n=nm(c.n);if(fam.has(n)||/^(manoj|suraj)\b/.test(n))return true;for(const f of fam)if(nameOk(n,f)||nameOk(f,n))return true;return false};
J.skIsFamColl=c=>{try{return isFam(c,famNames())}catch(e){return false}};
const allPayers=()=>J.ui("skm",{}).allp===true;
// Payments that clear Staff Welfare are the PERSONAL-ACCOUNT payments to Joshi's Corner (imported bank lines to the restaurant's Google Pay id), not Google Pay collections.
// Each one is tied to the family Google Pay collection of the same amount (±3 days) so that collection is reserved here and never shows up as a customer / sales UPI mismatch.
const JCRE=/okbizaxis|98500@|josh\/utib|joshis corner/i;
const isPersMoney=a=>!!a&&["bank","card","wallet","cash"].includes(a.kind)&&(a.mkj===true||a.personal===true||a.kind==="card");
const usedPb=()=>{const s=new Set();for(const it of items())for(const k of arr(it.pb))s.add(k);return s};
const persPays=()=>{const out=[];for(const v of J.all("vouchers")){if(!(v.imp||/^cct-/.test(v.id))||!JCRE.test((v.narr||"")+" "+arr(v.lines).map(l=>l.n||"").join(" ")))continue;const cr=arr(v.lines).find(l=>(+l.cr||0)>0&&isPersMoney(J.get("accounts",l.a)));if(!cr)continue;
  out.push({k:"pb:"+v.id,v:v.id,d:v.date,a:r2(+cr.cr),n:J.accName(cr.a),t:String(v.narr||"").replace(/\s+/g," ").slice(0,40)})}return out.sort((a,b)=>a.d.localeCompare(b.d))};
const unusedColls=()=>{try{const u=usedPb();return persPays().filter(c=>!u.has(c.k))}catch(e){return []}};
// the family Google Pay collection that is the other half of a personal payment
const tieG=(cs,taken)=>{try{const fam=famNames();const free=J.gpay.run().colls.filter(c=>!c.used&&!(taken&&taken.has(c.k)));const out=[];for(const c of cs){const m=free.filter(g=>!out.includes(g.k)&&Math.abs(g.a-c.a)<=0.5&&Math.abs(J.daysBetween(c.d,g.d))<=3&&(isFam(g,fam)||true)).sort((a,b)=>Math.abs(J.daysBetween(c.d,a.d))-Math.abs(J.daysBetween(c.d,b.d)))[0];if(m){out.push(m.k);taken&&taken.add(m.k)}}return out}catch(e){return []}};
J.skUnusedPers=()=>unusedColls();
const tie=cs=>({pb:cs.map(c=>c.k),gp:tieG(cs)});
// ---- automatic matching ----
// 1) a day's unpaid KOT total == that day's free Google Pay collections;
// 2) a collection equals the clubbed total of consecutive unpaid KOT days ending on, or up to 3 days before, the collection date.
const gap=(a,b)=>J.daysBetween(a,b);
function windows(ud,c,maxGap){const out=[];for(let i=0;i<ud.length;i++){let s=0;for(let j=i;j<ud.length&&j<i+45;j++){s=r2(s+ud[j].tot);if(Math.abs(s-c.a)<=0.5){const e=ud[j].d;const g=gap(e,c.d);if(g>=0&&g<=maxGap)out.push({i,j,g});break}if(s>c.a+0.5)break}}return out.sort((a,b)=>a.g-b.g||(b.j-b.i)-(a.j-a.i))}
const mk=(gs,hit)=>({g:{d:gs.at(-1).d,days:gs.map(x=>x.d),ks:gs.flatMap(x=>x.ks),tot:r2(gs.reduce((s,x)=>s+x.tot,0))},hit,pay:hit.map(c=>c.d).sort().at(-1)});
function proposals(){const pm=paidMap();const skip=new Set(arr(doc().skip));const free=unusedColls();if(!free.length)return [];const ud=dayGroups(kots().filter(k=>!pm.has(k.id))).filter(g=>g.tot>0&&!skip.has(g.d));const takenD=new Set(),takenC=new Set(),out=[];
  for(const g of ud){const cs=free.filter(c=>c.d===g.d&&!takenC.has(c.k));if(!cs.length)continue;let hit=null;
    const one=cs.find(c=>Math.abs(c.a-g.tot)<=0.5);if(one)hit=[one];
    if(!hit&&cs.length<=12){const n=cs.length;for(let m=3;m<(1<<n)&&!hit;m++){let bits=0,sm=0;for(let i=0;i<n;i++)if(m>>i&1){bits++;sm+=cs[i].a}if(bits>1&&bits<=4&&Math.abs(sm-g.tot)<=0.5)hit=cs.filter((c,i)=>m>>i&1)}}
    if(hit){hit.forEach(c=>takenC.add(c.k));takenD.add(g.d);out.push(mk([g],hit))}}
  for(const c of free.slice().sort((a,b)=>a.d.localeCompare(b.d))){if(takenC.has(c.k))continue;const u2=ud.filter(g=>!takenD.has(g.d));const w=windows(u2,c,3)[0];if(!w)continue;const gs=u2.slice(w.i,w.j+1);gs.forEach(g=>takenD.add(g.d));takenC.add(c.k);out.push(mk(gs,[c]))}
  return out}
function suggestions(auto){const pm=paidMap();const skip=new Set(arr(doc().skip));const ud=dayGroups(kots().filter(k=>!pm.has(k.id))).filter(g=>g.tot>0&&!skip.has(g.d));const usedD=new Set(auto.flatMap(x=>x.g.days)),usedC=new Set(auto.flatMap(x=>x.hit.map(c=>c.k)));const u2=ud.filter(g=>!usedD.has(g.d));const out=[];
  for(const c of unusedColls().filter(c=>!usedC.has(c.k)).sort((a,b)=>b.d.localeCompare(a.d))){const w=windows(u2,c,14)[0];if(w){const gs=u2.slice(w.i,w.j+1);out.push({c,days:gs.map(x=>x.d),tot:r2(gs.reduce((s,x)=>s+x.tot,0))})}}
  return out}
let running=false,lastSig="";
async function autoMatch(){if(running||J.readOnly?.())return;const P=proposals().filter(x=>!frozenOn(x.pay)&&!x.g.days.some(frozenOn));if(!P.length)return;const sig=P.map(x=>x.pay+x.g.tot+x.g.days.length).join();if(sig===lastSig)return;lastSig=sig;running=true;
  try{const gp=gpAcc();let list=items().slice();
    for(const {g,hit,pay} of P){const id="skp-"+J.uid();let vid="";const lg=g.ks.map(k=>ledgerOf(k));const canPost=!!gp&&lg.every(Boolean);const amt=r2(hit.reduce((s,c)=>s+c.a,0));const span=g.days.length>1?fmtDate(g.days[0])+" – "+fmtDate(g.days.at(-1)):fmtDate(g.days[0]);
      if(canPost){const by={};g.ks.forEach((k,i)=>{by[lg[i]]=r2((by[lg[i]]||0)+(+k.total||0))});
        const v=await J.postVoucher({newId:id,type:"receipt",date:pay,lines:[{a:gp.id,dr:amt,cr:0,n:"Staff food paid from personal account"},...Object.entries(by).map(([a,x])=>({a,dr:0,cr:x,n:"Staff KOT food paid · "+span}))],narr:"Staff KOT food "+span+" paid from personal account (auto-matched, "+hit.length+" collection"+(hit.length>1?"s":"")+")",ref:"SKP",src:{col:"kotPay",id,label:"Staff KOT payment"}});vid=v.id}
      list.push({id,date:pay,amt,total:g.tot,diff:0,auto:true,...tie(hit),kots:g.ks.map(k=>k.id),days:g.days,amts:Object.fromEntries(g.ks.map(k=>[k.id,k.total])),nos:g.ks.slice(0,6).map(k=>k.no).join(", ")+(g.ks.length>6?"…":""),who:[...new Set(g.ks.map(k=>k.staffName||k.staff))].join(", "),
        note:"Auto-matched KOTs of "+span+" with personal payment "+hit.map(c=>fmtDate(c.d)+" "+(c.t||"")+" "+(c.n||"")+" ₹"+c.a).join(" + ")+(canPost?"":" (match only — no ledger to post to)"),vid,by:"auto",at:Date.now()})}
    await saveDoc(list);J.ppLogAdd?.({kind:"other",note:"Auto-match",after:`${P.length} staff KOT payment${P.length>1?"s":""} auto-matched with personal-account payments: ${P.map(x=>(x.g.days.length>1?fmtDate(x.g.days[0])+"–"+fmtDate(x.g.days.at(-1)):fmtDate(x.g.days[0]))+" "+money0(x.g.tot)).join("; ")}`});toast(P.length+" staff KOT payment"+(P.length>1?"s":"")+" matched with Google Pay")}
  catch(e){console.warn("kot auto-match",e);toast("Auto-match stopped: "+(e.message||e))}finally{running=false;J.render()}}
// ---- view ----
function view(){const U=ui();const pm=paidMap();const all=kots();
  const staff=[...new Map(all.map(k=>[k.staff,k.staffName||J.get("accounts",k.staff)?.name||k.staff])).entries()].sort((a,b)=>String(a[1]).localeCompare(String(b[1])));
  const L=all.filter(k=>(!U.staff||k.staff===U.staff)&&(!U.from||k.date>=U.from));
  const groups=dayGroups(L).map(g=>{const un=g.ks.filter(k=>!pm.has(k.id));const ps=[...new Set(g.ks.filter(k=>pm.has(k.id)).map(k=>pm.get(k.id)))];return {...g,un,unTot:r2(un.reduce((s,k)=>s+(+k.total||0),0)),ps}}).filter(g=>U.show==="all"||(U.show==="unpaid"?g.un.length:!g.un.length));
  const sel=all.filter(k=>U.sel[k.id]&&!pm.has(k.id));const tot=r2(sel.reduce((s,k)=>s+(+k.total||0),0));
  const free=unusedColls();const gsel=free.filter(c=>U.gp[c.k]);const gsum=r2(gsel.reduce((s,c)=>s+c.a,0));
  const amt=gsel.length?gsum:r2(+U.amt||0);const diff=r2(amt-tot);
  const gp=gpAcc();const boxes=J.accsOf(["cash","bank","aggregator"]).filter(a=>!a.mkj);const accSel=gsel.length&&gp?gp.id:(U.acc&&boxes.some(a=>a.id===U.acc)?U.acc:(J.sysAcc("cash")||boxes[0])?.id||"");
  const needLed=sel.filter(k=>!ledgerOf(k));const post=U.post==null?(gsel.length>0||!J.kotHouse()):U.post;
  const who=[...new Set(sel.map(k=>k.staffName||k.staff))];const allP=proposals();const pend=allP.filter(x=>!frozenOn(x.pay)&&!x.g.days.some(frozenOn));const sugg=suggestions(allP).slice(0,12);
  if(pend.length)setTimeout(autoMatch,250);
  if(!J.readOnly?.()&&!J._skHeal&&J.skLegFix().length){J._skHeal=true;setTimeout(()=>J.skHouseFix(true,true).then(()=>J.render()).finally(()=>{J._skHeal=false}),400)}
  const candHint=g=>{const cs=free.filter(c=>c.d===g.d);return cs.length?`<div class="hint">Personal payment that day, unmatched: ${cs.map(c=>"₹"+c.a).join(", ")}</div>`:""};
  return `${pend.length?`<p class="note">Matching ${pend.length} personal payment${pend.length>1?"s":""} with KOT days…</p>`:""}
  <div class="filters">${fld("Person",`<select data-ui="skm.staff"><option value="">Everyone</option>${staff.map(([id,n])=>`<option value="${id}" ${U.staff===id?"selected":""}>${esc(n)}</option>`).join("")}</select>`)}${fld("From date",`<input type="date" data-ui="skm.from" value="${esc(U.from)}">`)}${fld("Show days",`<select data-ui="skm.show"><option value="unpaid" ${U.show==="unpaid"?"selected":""}>Unpaid</option><option value="paid" ${U.show==="paid"?"selected":""}>Paid / matched</option><option value="all" ${U.show==="all"?"selected":""}>All</option></select>`)}<button class="btn" data-a="skmAll">Tick all shown unpaid days</button><button class="btn" data-a="skmNone">Clear ticks</button></div>
  <section class="panel pb"><div class="row" style="gap:14px;flex-wrap:wrap;align-items:flex-end"><div><div class="hint">Ticked</div><b>${new Set(sel.map(k=>k.date)).size} day${new Set(sel.map(k=>k.date)).size===1?"":"s"} · ${sel.length} KOT${sel.length===1?"":"s"} · ${money0(tot)}</b>${who.length?`<div class="hint">${esc(who.slice(0,4).join(", "))}${who.length>4?"…":""}</div>`:""}</div>
   ${fld("Payment date",`<input type="date" data-ui="skm.date" value="${esc(gsel.length?gsel.map(c=>c.d).sort().at(-1):U.date)}" ${gsel.length?"disabled":""} max="${today()}">`)}${fld("Amount paid",`<input type="number" step="any" inputmode="decimal" data-ui="skm.amt" value="${gsel.length?gsum:esc(U.amt)}" placeholder="${tot||""}" ${gsel.length?"disabled":""}>`)}${fld("Received in",`<select data-ui="skm.acc" ${gsel.length?"disabled":""}>${boxes.map(a=>`<option value="${a.id}" ${a.id===accSel?"selected":""}>${esc(a.name)}</option>`).join("")}</select>`)}
   <div><div class="hint">Match</div>${sel.length&&amt>0?(Math.abs(diff)<0.5?'<span class="chip ok">Matches exactly</span>':`<span class="chip warn">${diff>0?"Excess ":"Short "}${money0(Math.abs(diff))}</span>`):'<span class="muted">tick days, pick collections or enter amount</span>'}</div></div>
   <div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:8px"><label class="f" style="flex:1;min-width:220px">Family payer names (Google Pay)<input id="skm-payers" value="${esc([...(arr(J.settings().kotPayers).length?arr(J.settings().kotPayers):[...famNames()]).map(x=>x)].join(', '))}" placeholder="e.g. Manoj J, Manoj K J"></label><button class="btn small" data-a="skmPayers">Save names</button><label class="row" style="gap:6px"><input type="checkbox" data-ui="skm.allp" ${U.allp?"checked":""}> Show all payers (clients too)</label></div>
   <details style="margin-top:8px" ${gsel.length?"open":""}><summary><b>Personal-account payments to Joshi's Corner not tied to a KOT day${groups.some(g=>g.un.length)?"":" (every KOT day is already settled in the Daily tally)"}</b> (${free.length})${gsel.length?` · ticked ${gsel.length} = ${money0(gsum)}`:""}</summary><div class="tbl-wrap"><table><tbody>${free.slice().reverse().slice(0,80).map(c=>`<tr><td><input type="checkbox" data-ach="skmGp" data-x="${esc(c.k)}" ${U.gp[c.k]?"checked":""} aria-label="Tick collection"></td><td>${fmtDate(c.d)} ${esc(c.t||"")}</td><td>${esc(c.n||"")}</td><td class="num">${inr.format(c.a)}</td><td class="hint">${esc(c.note||"")}</td></tr>`).join("")||'<tr><td class="muted">None — upload the Google Pay file in Sales &amp; Cash → Google Pay &amp; UPI.</td></tr>'}</tbody></table></div></details>
   <label class="row" style="gap:6px;margin-top:6px"><input type="checkbox" data-ui="skm.post" ${post?"checked":""}> Also post the receipt in Accounts (untick if this money is already recorded, e.g. in a Petpooja house bill or a bank entry)</label>
   ${post&&needLed.length?`<p class="hint" style="color:var(--bad);margin:4px 0 0">${esc([...new Set(needLed.map(k=>k.staffName))].join(", "))}: food is recovered from salary, so there is no ledger to receive a payment — untick the box to record the match only.</p>`:""}
   ${fld("Note"+(Math.abs(diff)>=0.5&&sel.length&&amt>0?" (required — explain the difference)":""),`<input data-ui="skm.note" value="${esc(U.note)}" placeholder="e.g. paid 3 weeks together by UPI on 12 Oct">`)}
   <button class="btn primary w" style="margin-top:6px" data-a="skmSave" ${sel.length&&amt>0&&!(post&&needLed.length)?"":"disabled"}>Match payment to ticked days</button>
   <button class="btn w" style="margin-top:6px" data-a="skmHold" ${!sel.length&&amt>0?"":"disabled"} title="Record this payment now without ticking days — it clears the oldest unpaid KOT days automatically">Save this payment only (no days ticked)</button>
   <div class="hint">Ticked a Google Pay collection or typed an amount but no days? Use <b>Save this payment only</b>: it is recorded, leaves the list above, and is applied to the oldest unpaid KOT days in the Daily tally (any balance stays as excess on hold).</div></section>
  ${sugg.length?`<section class="panel pb"><b>Suggestions</b><div class="hint">A collection that equals a run of unpaid KOT days, but not close enough to its date to match on its own:</div>${sugg.map(x=>`<div class="row" style="gap:8px;padding:3px 0;flex-wrap:wrap"><span>${fmtDate(x.c.d)} · ${esc(x.c.n||"")} · <b>${inr.format(x.c.a)}</b> = KOTs ${fmtDate(x.days[0])}${x.days.length>1?" – "+fmtDate(x.days.at(-1)):""}</span><button class="btn small" data-a="skmUse" data-x="${esc(x.c.k)}|${x.days[0]}|${x.days.at(-1)}">Tick these</button></div>`).join("")}</section>`:""}
  <section class="panel"><div class="tbl-wrap"><table><thead><tr><th></th><th>Date</th><th class="num">KOTs</th><th>People</th><th class="num">Day total</th><th>Payment</th></tr></thead><tbody>${groups.slice(0,200).map(g=>{const all2=g.un.length&&g.un.every(k=>U.sel[k.id]);
   return `<tr><td>${g.un.length?`<input type="checkbox" data-ach="skmDay" data-x="${g.d}" ${all2?"checked":""} aria-label="Tick ${fmtDate(g.d)}">`:""}</td><td><b>${fmtDate(g.d)}</b></td><td class="num">${g.ks.length}</td>
   <td class="hint"><details><summary>${esc([...new Set(g.ks.map(k=>k.staffName||k.staff))].slice(0,3).join(", "))}${new Set(g.ks.map(k=>k.staff)).size>3?"…":""}</summary>${g.ks.map(k=>`<div>${esc(k.no)} · ${esc(k.staffName||"")} · ${inr.format(k.total)} ${pm.has(k.id)?"✓":""}</div>`).join("")}</details></td>
   <td class="num"><b>${inr.format(g.tot)}</b>${g.un.length&&g.unTot!==g.tot?`<div class="hint">unpaid ${inr.format(g.unTot)}</div>`:""}</td>
   <td>${g.ps.map(p=>`<span class="chip ok" title="${esc(p.note||"")}">${p.settled?"":p.auto?"Auto · ":""}Paid ${fmtDate(p.date)}${p.kn?" · "+p.kn:""}</span>`).join(" ")}${g.un.length?`<span class="chip warn">Unpaid</span>${candHint(g)}`:""}</td></tr>`}).join("")||'<tr><td colspan="6" class="muted">Nothing to show.</td></tr>'}</tbody></table></div></section>
  <section class="panel"><h2>Payments matched</h2><div class="tbl-wrap"><table><thead><tr><th>Paid on</th><th>Amount</th><th>KOTs</th><th>Person(s)</th><th>Difference</th><th>Note</th><th></th></tr></thead><tbody>${items().slice().reverse().map(p=>`<tr><td>${fmtDate(p.date)}<div class="hint">${p.auto?"auto":esc((p.by||"").split("@")[0])}</div></td><td class="num">${inr.format(p.amt)}</td><td class="num">${arr(p.kots).length}<div class="hint">${esc(p.nos||"")}</div></td><td class="hint">${esc(p.who||"")}</td><td class="num">${Math.abs(p.diff||0)>=0.5?(p.diff>0?"+":"−")+inr.format(Math.abs(p.diff)):"—"}</td><td>${esc(p.note||"")}${p.vid&&J.get("vouchers",p.vid)?` <button class="linkbtn vno" data-a="editv" data-x="${p.vid}">${esc(J.get("vouchers",p.vid).no)}</button>`:'<div class="hint">match only</div>'}</td><td>${J.confirmBtn("skp:"+p.id,"Undo this match","skmUndo",p.id)}</td></tr>`).join("")||'<tr><td colspan="7" class="muted">No payments matched yet.</td></tr>'}</tbody></table></div></section>`}
J.skMatchView=view;
// Used from the collections-of-the-day list: tick the unpaid KOTs of a day and the chosen Google Pay collection, then open Match payments to save.
J.skPickColl=(date,ck)=>{const U=ui();const pm=paidMap();U.sel={};U.gp={[ck]:true};U.pin={...(U.pin||{}),[ck]:true};for(const k of kots())if(k.date===date&&!pm.has(k.id))U.sel[k.id]=true;J.go("kot","match");setTimeout(()=>window.scrollTo(0,0),200)};
J.act("skmDay",el=>{const U=ui();const pm=paidMap();for(const k of kots())if(k.date===el.dataset.x&&!pm.has(k.id)&&(!U.staff||k.staff===U.staff)){if(el.checked)U.sel[k.id]=true;else delete U.sel[k.id]}J.render()});
J.act("skmUse",el=>{const [ck,a,b]=el.dataset.x.split("|");const U=ui();const pm=paidMap();U.sel={};U.gp={[ck]:true};for(const k of kots())if(k.date>=a&&k.date<=b&&!pm.has(k.id))U.sel[k.id]=true;J.render();window.scrollTo(0,0)});
J.act("skmGp",el=>{const U=ui();if(el.checked)U.gp[el.dataset.x]=true;else delete U.gp[el.dataset.x];J.render()});
J.act("skmNone",()=>{const U=ui();U.sel={};U.gp={};J.render()});
J.act("skmAll",()=>{const U=ui();const pm=paidMap();for(const k of kots())if(!pm.has(k.id)&&(!U.staff||k.staff===U.staff)&&(!U.from||k.date>=U.from))U.sel[k.id]=true;J.render()});
J.act("skmSave",async()=>{if(J.readOnly?.())return;const U=ui();const pm=paidMap();const sel=kots().filter(k=>U.sel[k.id]&&!pm.has(k.id));
  const free=unusedColls();const gsel=free.filter(c=>U.gp[c.k]);const gp=gpAcc();const amt=gsel.length?r2(gsel.reduce((s,c)=>s+c.a,0)):r2(+U.amt||0);if(!sel.length||!(amt>0))return;
  const date=gsel.length?gsel.map(c=>c.d).sort().at(-1):U.date;const accId=gsel.length&&gp?gp.id:(U.acc||(J.sysAcc("cash")||{}).id);
  const tot=r2(sel.reduce((s,k)=>s+(+k.total||0),0));const diff=r2(amt-tot);if(Math.abs(diff)>=0.5&&String(U.note||"").trim().length<5)return toast("Write a note explaining the difference");
  if(date>today())return toast("Payment date cannot be in the future");
  const post=U.post==null?(gsel.length>0||!J.kotHouse()):U.post;const id="skp-"+J.uid();let vid="";
  await J.safe(async()=>{
    if(post){const by={};for(const k of sel){const l=ledgerOf(k);if(!l)throw new Error("No ledger for "+k.staffName);by[l]=r2((by[l]||0)+(+k.total||0))}
      const keys=Object.keys(by);if(Math.abs(diff)>=0.005){const big=keys.sort((a,b)=>by[b]-by[a])[0];by[big]=r2(by[big]+diff)}
      const v=await J.postVoucher({newId:id,type:"receipt",date,lines:[{a:accId,dr:amt,cr:0,n:"Staff food payment"},...Object.entries(by).filter(([,x])=>x>0).map(([a,x])=>({a,dr:0,cr:x,n:"Staff KOT food paid"}))],narr:"Staff KOT food paid — "+new Set(sel.map(k=>k.date)).size+" day(s), "+sel.length+" KOTs ("+fmtDate(sel[0].date)+" – "+fmtDate(sel.at(-1).date)+")"+(U.note?" · "+U.note:""),ref:"SKP",src:{col:"kotPay",id,label:"Staff KOT payment"}});vid=v.id}
    const who=[...new Set(sel.map(k=>k.staffName||k.staff))].join(", ");
    await saveDoc([...items(),{id,date,amt,total:tot,diff,...tie(gsel),note:(U.note||"").trim(),kots:sel.map(k=>k.id),amts:Object.fromEntries(sel.map(k=>[k.id,k.total])),nos:sel.slice(0,6).map(k=>k.no).join(", ")+(sel.length>6?"…":""),who,vid,by:S.me.email||"",at:Date.now()}]);
    J.ppLogAdd?.({kind:"other",date,note:(U.note||"").trim(),after:`Staff KOT payment ${money0(amt)} matched to ${new Set(sel.map(k=>k.date)).size} day(s) / ${sel.length} KOTs (${money0(tot)})${Math.abs(diff)>=0.5?" · difference "+money0(diff):""} · ${who}`});
  },"Payment matched");U.sel={};U.gp={};U.amt="";U.note="";J.render()});
J.act("skmHold",async()=>{if(J.readOnly?.())return;const U=ui();const free=unusedColls();const gsel=free.filter(c=>U.gp[c.k]);const gp=gpAcc();const amt=gsel.length?r2(gsel.reduce((s,c)=>s+c.a,0)):r2(+U.amt||0);if(!(amt>0))return toast("Tick a Google Pay collection or enter the amount");
  const date=gsel.length?gsel.map(c=>c.d).sort().at(-1):U.date;if(date>today())return toast("Payment date cannot be in the future");const hk=J.kotHouse();const accId=gsel.length&&gp?gp.id:(U.acc||(J.sysAcc("cash")||{}).id);
  const post=U.post==null?(gsel.length>0||!hk):U.post;const id="skp-"+J.uid();let vid="";
  await J.safe(async()=>{if(post){if(!hk)throw new Error("Turn on the house account first (Daily tally) — a stand-alone payment is credited to it");
      const v=await J.postVoucher({newId:id,type:"receipt",date,lines:[{a:accId,dr:amt,cr:0,n:"Staff food payment"},{a:hk.acc,dr:0,cr:amt,n:"Staff KOT food paid (applied to oldest unpaid days)"}],narr:"Staff KOT food payment "+money0(amt)+(U.note?" · "+U.note:""),ref:"SKP",src:{col:"kotPay",id,label:"Staff KOT payment"}});vid=v.id}
    await saveDoc([...items(),{id,date,amt,total:0,diff:0,hold:true,...tie(gsel),note:(U.note||"Payment received — applied to oldest unpaid days").trim(),kots:[],days:[],nos:"",who:"",vid,by:S.me.email||"",at:Date.now()}]);
    J.ppLogAdd?.({kind:"other",date,note:(U.note||"").trim(),after:"Staff KOT payment "+money0(amt)+" saved on its own (applied to oldest unpaid days)"})},"Payment saved");U.sel={};U.gp={};U.amt="";U.note="";J.render()});
J.act("skmPayers",async()=>{const v=String(document.getElementById("skm-payers")?.value||"").split(",").map(x=>x.trim()).filter(Boolean);await J.safe(()=>J.store.patch("meta","settings",{kotPayers:v}),"Family payer names saved");J.render()});
J.act("skmUndo",async el=>{const p=items().find(x=>x.id===el.dataset.x);if(!p)return;await J.safe(async()=>{if(p.vid&&J.get("vouchers",p.vid)){const v=J.get("vouchers",p.vid);if(J.lock?.isFrozen(v))await J.lock.guard(v,"undo a staff food payment");await J.store.del("vouchers",p.vid)}
  const skip=p.auto?[...new Set([...arr(doc().skip),...(p.days||[p.date])])]:arr(doc().skip);await saveDoc(items().filter(x=>x.id!==p.id),skip);lastSig="";J.ppLogAdd?.({kind:"other",date:p.date,note:"Undone",after:"Staff KOT payment of "+money0(p.amt)+" match undone"})},"Match undone");S.confirm=null;J.render()});

// ---- Club payments: money received but not applied to any bill (leftover of a lump payment + unmatched family transfers) is applied oldest-first to the pending staff KOT dues ----
const lumpLeft=()=>{const its=items();return its.filter(i=>!i.hold&&!i.club&&(+i.diff||0)>0.5).map(i=>({it:i,left:r2(i.diff-its.filter(c=>c.club).reduce((t,c)=>t+arr(c.fromLump).filter(f=>f.id===i.id).reduce((a,f)=>a+f.amt,0),0))})).filter(x=>x.left>0.5)};
const CLUB_DAYS=10;
J.skClubPlan=()=>{const FIFO=!!J.ui("skm",{}).fifo;const sm=J.skDueSummary();if(!sm)return null;const fr=unusedColls().slice().sort((a,b)=>a.d.localeCompare(b.d)||String(a.t).localeCompare(String(b.t)));const lumps=lumpLeft();
  const src=[...fr.map(c=>({c,date:c.d,rem:c.a,use:0})),...lumps.map(x=>({x,date:x.it.date,rem:x.left,use:0}))].sort((a,b)=>a.date.localeCompare(b.date));
  const pool=r2(src.reduce((t,x)=>t+x.rem,0));const cover=[];const why={};
  const minD=sm.due.length?sm.due[0].d:"";for(const r of sm.due){const el=FIFO?src.filter(z=>z.rem>0.004&&z.date>=minD):src.filter(z=>z.rem>0.004&&z.date>=r.d&&J.daysBetween(r.d,z.date)<=CLUB_DAYS);const have=r2(el.reduce((t,z)=>t+z.rem,0));
    if(have+0.5<r.a){why[r.d]=el.length?"payments within "+CLUB_DAYS+" days are short":"no payment within "+CLUB_DAYS+" days";continue}
    let need=r.a;for(const z of el){if(need<=0.004)break;const t=Math.min(need,z.rem);z.rem=r2(z.rem-t);z.use=r2(z.use+t);need=r2(need-t)}cover.push(r)}
  return {fr,lumps,src,pool,cover,why,left:r2(src.reduce((t,z)=>t+z.rem,0)),dues:sm.due,need:r2(cover.reduce((t,x)=>t+x.a,0))}};
// ---- Smart clear: each pending day is paid by payments on / after it — oldest payment first (FIFO); whatever FIFO cannot cover is tried newest first (LIFO).
// Only payments that are backed by a free Google Pay collection of the same amount count (bank or Axis 7204 card UPI to the restaurant id), so lump transfers are never used.
J.skSmartPlan=()=>{const sm=J.skDueSummary();if(!sm)return null;const minD=sm.due.length?sm.due[0].d:"";let fam=new Set();try{fam=famNames()}catch(e){}let gpFree=[];try{gpFree=J.gpay.run().colls.filter(c=>!c.used&&c.d>=minD&&c.a>0&&isFam(c,fam))}catch(e){}
  const pbs=unusedColls().slice(),tk=new Set();const pbOf=c=>{const m=pbs.find(p=>!tk.has(p.k)&&Math.abs(p.a-c.a)<=0.5&&Math.abs(J.daysBetween(p.d,c.d))<=3);if(m){tk.add(m.k);return m}return null};
  const fr=gpFree.slice().sort((a,b)=>a.d.localeCompare(b.d)||String(a.t).localeCompare(String(b.t)));const lumps=lumpLeft();
  const src=[...fr.map(c=>({c,p:pbOf(c),date:c.d,rem:c.a,use:0,ds:[]})),...lumps.map(x=>({x,date:x.it.date,rem:x.left,use:0,ds:[]}))].sort((a,b)=>a.date.localeCompare(b.date));
  const cover=[],unc=[];const take=(rw,order)=>{const el=src.filter(z=>z.rem>0.004&&z.date>=rw.d).sort((a,b)=>order*a.date.localeCompare(b.date));const have=r2(el.reduce((t,z)=>t+z.rem,0));if(have+0.5<rw.a)return false;let need=rw.a;for(const z of el){if(need<=0.004)break;const t=Math.min(need,z.rem);z.rem=r2(z.rem-t);z.use=r2(z.use+t);need=r2(need-t);z.ds.push({d:rw.d,a:t})}return true};
  const pend=[];for(const rw of sm.due){if(take(rw,1))cover.push({...rw,how:"FIFO"});else pend.push(rw)}
  for(const rw of pend.slice().reverse()){if(take(rw,-1))cover.push({...rw,how:"LIFO"});else unc.push(rw)}
  cover.sort((a,b)=>a.d.localeCompare(b.d));const alloc=[];
  for(const z of src.filter(z=>z.use>0.004)){const days=[...new Set(z.ds.map(x=>x.d))].sort();days.forEach((d,i)=>alloc.push({d,pd:z.date,k:i+1,n:days.length,a:r2(z.ds.filter(x=>x.d===d).reduce((t,x)=>t+x.a,0))}))}
  return {sm,src,cover,unc,alloc,need:r2(cover.reduce((t,x)=>t+x.a,0)),left:r2(src.reduce((t,z)=>t+z.rem,0)),pool:r2(src.reduce((t,z)=>t+z.rem+z.use,0))}};
J.act("skClubFifo",()=>{const P=J.skSmartPlan();if(!P)return;const used=P.src.filter(z=>z.use>0.004);
  J.drawer({title:"Clear all dues — FIFO, then LIFO · payments with their dates",wide:true,submit:P.cover.length?"Apply ₹"+P.need.toLocaleString("en-IN")+" to "+P.cover.length+" day"+(P.cover.length>1?"s":""):undefined,
   body:`<p class="hint" style="margin:0 0 6px">Each pending day is matched with payments made on or after it, oldest payment first (FIFO). A day FIFO cannot cover is tried with the newest payments (LIFO). Payments used are the family’s Google Pay collections (bank accounts and the Axis 7204 card paying the restaurant’s Google Pay id) plus leftovers of earlier payments; large transfers are never used. “k/n” = this payment settles n days and this is the k-th.</p>
   <div class="tbl-wrap"><table class="sheet"><thead><tr><th>Payment date</th><th>Paid from</th><th class="num">Payment</th><th>Days settled (k/n · date · ₹)</th><th class="num">Unused</th></tr></thead><tbody>${used.map(z=>{const al=P.alloc.filter(a=>a.pd===z.date&&(z.c?true:true));const mine=[...new Set(z.ds.map(x=>x.d))].sort();return `<tr><td>${fmtDate(z.date)}</td><td>${z.c?esc(z.c.n+" · "+(z.c.t||"")):"Leftover of earlier payment"}</td><td class="num">${inr.format(z.c?z.c.a:z.x.left)}</td><td style="white-space:normal">${mine.map((d,i)=>`${i+1}/${mine.length} · ${fmtDate(d)} · ${inr.format(r2(z.ds.filter(x=>x.d===d).reduce((t,x)=>t+x.a,0)))}`).join("<br>")}</td><td class="num">${inr.format(z.rem)}</td></tr>`}).join("")||'<tr><td colspan="5" class="muted">No payment available.</td></tr>'}</tbody></table></div>
   <div class="tbl-wrap" style="margin-top:10px"><table class="sheet"><thead><tr><th>Pending day</th><th class="num">Due</th><th>Result</th></tr></thead><tbody>${P.sm.due.map(rw=>{const c=P.cover.find(x=>x.d===rw.d);return `<tr><td>${fmtDate(rw.d)}</td><td class="num">${inr.format(rw.a)}</td><td>${c?`<span class="chip ok">Cleared · ${c.how}</span>`:'<span class="chip warn">No payment found</span>'}</td></tr>`}).join("")}</tbody><tfoot><tr><td>Cleared</td><td class="num"><b>${inr.format(P.need)}</b></td><td>${P.unc.length?P.unc.length+" day(s) left pending":"All pending days cleared"}</td></tr></tfoot></table></div>`,
   onSubmit:async()=>{if(J.readOnly?.())return "View only";const Q=J.skSmartPlan();if(!Q||!Q.cover.length)return "Nothing to apply";const hk=J.kotHouse(),gp=gpAcc();const usedZ=Q.src.filter(z=>z.c&&z.use>0.004);const used=usedZ.map(z=>z.c);const acc=r2(used.reduce((t,c)=>t+c.a,0));const fromLump=Q.src.filter(z=>z.x&&z.use>0.004).map(z=>({id:z.x.it.id,amt:z.use}));
     const id="skp-"+J.uid();let vid="";const date=used.length?used.map(c=>c.d).sort().at(-1):today();if(date>today())return "Payment date cannot be in the future";
     await J.safe(async()=>{if(used.length&&hk&&gp){const v=await J.postVoucher({newId:id,type:"receipt",date,lines:[{a:gp.id,dr:acc,cr:0,n:"Staff food payment"},{a:hk.acc,dr:0,cr:acc,n:"Staff KOT food paid (FIFO/LIFO matched)"}],narr:"Staff KOT food payments matched FIFO/LIFO to "+Q.cover.length+" day(s) "+fmtDate(Q.cover[0].d)+" – "+fmtDate(Q.cover.at(-1).d),ref:"SKP",src:{col:"kotPay",id,label:"Staff KOT payment"}});vid=v.id}
       await saveDoc([...items(),{id,date,amt:acc,total:Q.need,diff:r2(acc+fromLump.reduce((t,f)=>t+f.amt,0)-Q.need),club:true,fromLump,pb:usedZ.map(z=>z.p?.k).filter(Boolean),gp:used.map(c=>c.k),days:Q.cover.map(x=>x.d),alloc:Q.alloc,kots:[],nos:"",who:"",vid,note:"FIFO/LIFO matched: "+Q.cover.length+" day"+(Q.cover.length>1?"s":"")+" · "+Q.alloc.length+" allocation"+(Q.alloc.length>1?"s":"")+" · payments "+[...new Set(Q.alloc.map(a=>fmtDate(a.pd)))].join(", "),by:S.me.email||"",at:Date.now()}]);
       {const s2=J.skDueSummary();const left=(s2?.due||[]).filter(rw=>Q.cover.some(c=>c.d===rw.d));if(left.length){const it=items().find(x=>x.id===id);if(it)await saveDoc(items().map(x=>x.id===id?{...x,holdDays:Object.fromEntries(left.map(rw=>[rw.d,rw.a]))}:x))}}
       J.ppLogAdd?.({kind:"other",date,note:"FIFO/LIFO clear",after:"Applied "+money0(Q.need)+" to "+Q.cover.length+" KOT days"})},"Dues cleared");J.closeDrawer();J.render();return false}})});
J.act("skClub0",()=>{J.ui("skm",{}).fifo=false;J.run("skClub")});
J.act("skClub",()=>{const P=J.skClubPlan();if(!P)return;const f=J.fmtDate||(d=>d);
  J.drawer({title:J.ui("skm",{}).fifo?"Clear all dues — payments applied FIFO (oldest payment to oldest due)":"Club payments to oldest dues",wide:true,submit:P.cover.length?"Apply "+money0(P.need)+" to "+P.cover.length+" day"+(P.cover.length>1?"s":""):undefined,
   body:`<div class="tbl-wrap"><table class="sheet"><thead><tr><th>Money not applied to any bill</th><th class="num">Amount</th></tr></thead><tbody>${P.lumps.map(x=>`<tr><td>Left over from payment of ${fmtDate(x.it.date)} (${inr.format(x.it.amt)}, matched ${inr.format(x.it.total)})</td><td class="num">${inr.format(x.left)}</td></tr>`).join("")}${P.fr.map(c=>`<tr><td>Google Pay ${fmtDate(c.d)} ${esc(c.t||"")} · ${esc(c.n||"")}</td><td class="num">${inr.format(c.a)}</td></tr>`).join("")}</tbody><tfoot><tr><td><b>Total available</b></td><td class="num"><b>${inr.format(P.pool)}</b></td></tr></tfoot></table></div>
   <div class="tbl-wrap" style="margin-top:10px"><table class="sheet"><thead><tr><th>Pending due (oldest first)</th><th class="num">Due</th><th>Result</th></tr></thead><tbody>${P.dues.map(r=>{const ok=P.cover.includes(r);return `<tr><td>${fmtDate(r.d)}</td><td class="num">${inr.format(r.a)}</td><td>${ok?'<span class="chip ok">Cleared</span>':'<span class="chip warn">Stays pending</span> <span class="hint">${esc(P.why[r.d]||"")}</span>'}</td></tr>`}).join("")}</tbody><tfoot><tr><td>Cleared</td><td class="num"><b>${inr.format(P.need)}</b></td><td>Left on hold ${inr.format(P.left)}</td></tr></tfoot></table></div>`,
   onSubmit:async()=>{if(J.readOnly?.())return "View only";const Q=J.skClubPlan();if(!Q||!Q.cover.length)return "Nothing to apply";const hk=J.kotHouse(),gp=gpAcc();const need=Q.need;const used=Q.src.filter(z=>z.c&&z.use>0.004).map(z=>z.c);const acc=r2(used.reduce((t,c)=>t+c.a,0));const fromLump=Q.src.filter(z=>z.x&&z.use>0.004).map(z=>({id:z.x.it.id,amt:z.use}));
     const id="skp-"+J.uid();let vid="";const date=used.length?used.map(c=>c.d).sort().at(-1):today();
     await J.safe(async()=>{if(used.length&&hk&&gp){const v=await J.postVoucher({newId:id,type:"receipt",date,lines:[{a:gp.id,dr:acc,cr:0,n:"Staff food payment"},{a:hk.acc,dr:0,cr:acc,n:"Staff KOT food paid (clubbed to oldest dues)"}],narr:"Staff KOT food payments clubbed to oldest unpaid days",ref:"SKP",src:{col:"kotPay",id,label:"Staff KOT payment"}});vid=v.id}
       await saveDoc([...items(),{id,date,amt:acc,total:need,diff:r2(acc+fromLump.reduce((t,f)=>t+f.amt,0)-need),club:true,fromLump,...tie(used),days:Q.cover.map(r=>r.d),kots:[],nos:"",who:"",vid,note:"Clubbed to oldest dues: "+Q.cover.length+" day"+(Q.cover.length>1?"s":"")+" "+fmtDate(Q.cover[0].d)+" – "+fmtDate(Q.cover.at(-1).d)+" · "+used.length+" Google Pay collection"+(used.length===1?"":"s")+(fromLump.length?" + leftover of earlier payment "+money0(fromLump.reduce((t,f)=>t+f.amt,0)):""),by:S.me.email||"",at:Date.now()}]);
       {const s2=J.skDueSummary();const left=(s2?.due||[]).filter(r=>Q.cover.some(c=>c.d===r.d));if(left.length){const it=items().find(x=>x.id===id);if(it)await saveDoc(items().map(x=>x.id===id?{...x,holdDays:Object.fromEntries(left.map(r=>[r.d,r.a]))}:x))}}
       J.ppLogAdd?.({kind:"other",date,note:"Club payments",after:"Applied "+money0(need)+" to "+Q.cover.length+" oldest unpaid KOT days"})},"Payments clubbed");J.ui("skm",{}).fifo=false;J.closeDrawer();J.render();return false}})});

// ---------- Staff Welfare & Meals guard ----------
// 1) A payment to Joshi's Corner from a personal bank / card is the owner moving his own money into the business — it is Owner's Capital /
//    Drawings, never a Staff Welfare expense (the restaurant side is booked by Petpooja / Google Pay and the KOT receipt).
// 2) A KOT receipt (Dr Google Pay, Cr house) is only posted for what the Petpooja day entry has NOT already credited — otherwise Google Pay
//    and the house ledger are both counted twice.
const hAcc=()=>J.kotHouse()?.acc||"";
const OWN=/okbizaxis|98500@|josh\/utib|joshis? ?corner/i;
const isMon=a=>["bank","card","wallet"].includes(J.get("accounts",a)?.kind);
const capAcc=()=>J.get("accounts","capital")?.id||J.all("accounts").find(a=>a.kind==="capital"&&/owner.?s capital/i.test(a.name))?.id||"";
const cardDraw=()=>J.all("accounts").find(a=>a.kind==="capital"&&/personal card/i.test(a.name))?.id||capAcc();
const sale=()=>{const a=hAcc(),d={};if(!a)return d;for(const v of J.all("vouchers")){const c=v.src?.col;if(c!=="kots"&&c!=="ppday")continue;for(const l of arr(v.lines))if(l.a===a)d[v.date]=r2((d[v.date]||0)+(+l.dr||0)-(+l.cr||0))}return d};
const rcptOf=v=>r2(arr(v.lines).filter(l=>l.a===hAcc()).reduce((t,l)=>t+(+l.cr||0)-(+l.dr||0),0));
J.skRecvCap=()=>{const res=Object.values(sale()).reduce((t,x)=>t+Math.max(0,x),0);const got=J.all("vouchers").filter(v=>v.src?.col==="kotPay").reduce((t,v)=>t+rcptOf(v),0);return Math.max(0,r2(res-got))};
const legTo=(v,l)=>{const L=arr(v.lines);const o=L.find(x=>x!==l&&+x.cr>0);const k=J.get("accounts",o?.a)?.kind;if(k==="card")return cardDraw();
  const m=(v.narr||"").match(/[A-Z0-9]{14,}/g)||[];for(const t of m){const w=J.all("vouchers").find(x=>x.id!==v.id&&(x.narr||"").includes(t)&&arr(x.lines).some(y=>+y.cr>0&&J.get("accounts",y.a)?.kind==="capital"));if(w)return arr(w.lines).find(y=>+y.cr>0&&J.get("accounts",y.a)?.kind==="capital").a}
  return capAcc()};
J.skLegFix=()=>{const a=hAcc();if(!a)return [];const out=[];for(const v of J.all("vouchers")){const c=v.src?.col;if(c==="kots"||c==="ppday"||c==="kotPay"||c==="payroll")continue;const L=arr(v.lines);if(L.length!==2)continue;const d=L.find(l=>l.a===a&&+l.dr>0),cr=L.find(l=>+l.cr>0&&l.a!==a);if(!d||!cr||!isMon(cr.a))continue;
  if(!OWN.test((v.narr||"")+" "+L.map(l=>l.n||"").join(" ")))continue;out.push({v,d,to:legTo(v,d)})}return out};
async function patchLines(id,lines){const v=J.get("vouchers",id);await J.store.patch("vouchers",id,{lines});J.S.c.vouchers.set(id,{...v,lines})}
J.skHouseFix=async(apply,legsOnly)=>{const hk=J.kotHouse();if(!hk)return null;const rep={legs:[],trim:[],del:[],before:J.balanceOf(hk.acc)};const bk={at:Date.now(),lines:{},del:{}};
  for(const x of J.skLegFix()){if(!x.to)continue;rep.legs.push({id:x.v.id,d:x.v.date,a:r2(+x.d.dr),to:J.accName(x.to)});bk.lines[x.v.id]=x.v.lines;if(apply)await patchLines(x.v.id,arr(x.v.lines).map(l=>l===x.d||(l.a===x.d.a&&l.dr===x.d.dr&&l.cr===x.d.cr)?{...l,a:x.to}:l))}
  const res={};for(const [d,x] of Object.entries(sale()))if(x>0)res[d]=x;
  let list=items().slice();if(legsOnly){rep.after=apply?J.balanceOf(hk.acc):null;if(apply){const b=J.get("meta","skHouseBackup")||{id:"skHouseBackup",runs:[]};const nb={id:"skHouseBackup",runs:[...arr(b.runs),bk]};await J.store.put("meta",nb);J.S.c.meta.set("skHouseBackup",nb)}return rep}{const dang=list.filter(z=>z.vid&&!J.get("vouchers",z.vid));if(dang.length){rep.dangling=dang.length;if(apply)list=list.map(z=>z.vid&&!J.get("vouchers",z.vid)?{...z,vid:"",note:(z.note||"")+" · no receipt posted: Petpooja already credited these days"}:z)}}
  const gp=gpAcc();
  for(const it of list.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)))){if(!it.vid)continue;const v=J.get("vouchers",it.vid);if(!v||v.src?.col!=="kotPay")continue;const A=rcptOf(v);if(!(A>0))continue;
    const days=arr(it.days).length?arr(it.days):arr(it.kots).map(id=>J.get("kots",id)?.date).filter(Boolean);let need=0;for(const d of [...new Set(days)]){need=r2(need+(res[d]||0));res[d]=0}
    const T=Math.min(A,need);if(T>=A-0.5)continue;
    if(T<1){rep.del.push({id:v.id,d:v.date,a:A});bk.del[v.id]=v;if(apply){await J.store.del("vouchers",v.id);list=list.map(z=>z.id===it.id?{...z,vid:"",note:(z.note||"")+" · no receipt posted: Petpooja already credited these days"}:z)}}
    else{rep.trim.push({id:v.id,d:v.date,from:A,to:T});bk.lines[v.id]=v.lines;if(apply){const f=T/A;const L=arr(v.lines);let used=0;const crs=L.filter(l=>l.a===hk.acc&&+l.cr>0);const nl=L.map(l=>{if(l.a===hk.acc&&+l.cr>0){const isLast=l===crs.at(-1);const x=isLast?r2(T-used):r2(l.cr*f);used=r2(used+x);return {...l,cr:x}}if(+l.dr>0)return {...l,dr:T};return l});await patchLines(v.id,nl);list=list.map(z=>z.id===it.id?{...z,note:(z.note||"")+" · receipt reduced to "+T+" (rest already credited by Petpooja)"}:z)}}}
  if(apply){await saveDoc(list);const b=J.get("meta","skHouseBackup")||{id:"skHouseBackup",runs:[]};const nb={id:"skHouseBackup",runs:[...arr(b.runs),bk]};await J.store.put("meta",nb);J.S.c.meta.set("skHouseBackup",nb)}
  rep.left=r2(Object.values(res).reduce((t,x)=>t+x,0));rep.leftDays=Object.entries(res).filter(([d,x])=>x>0.5).map(([d,x])=>d+":"+x);rep.after=apply?J.balanceOf(hk.acc):null;return rep};
// future postings: personal payments to the business never debit Staff Welfare; receipts never exceed what is still unpaid
{const _pv=J.postVoucher;J.postVoucher=async spec=>{try{if(J.kotHouse()&&spec&&!spec.id){const a=hAcc(),L=arr(spec.lines);
  if(spec.src?.col==="kotPay"&&spec.type==="receipt"){const amt=r2(L.filter(l=>+l.dr>0).reduce((t,l)=>t+(+l.dr||0),0));const cap=J.skRecvCap();if(amt>cap+0.5){if(cap<1){const id=spec.newId||"";J.toast?.("No receipt posted: Petpooja already credited these days");return {id:"",skipped:true}}const f=cap/amt;let used=0;const crs=L.filter(l=>l.a===a&&+l.cr>0);spec={...spec,lines:L.map(l=>{if(l.a===a&&+l.cr>0){const x=l===crs.at(-1)?r2(cap-used):r2(l.cr*f);used=r2(used+x);return {...l,cr:x}}if(+l.dr>0)return {...l,dr:cap};return l})}}}
  else if(!["kots","ppday","payroll"].includes(spec.src?.col)&&L.length===2){const d=L.find(l=>l.a===a&&+l.dr>0),c=L.find(l=>+l.cr>0&&l.a!==a);if(d&&c&&isMon(c.a)&&OWN.test((spec.narr||"")+" "+L.map(l=>l.n||"").join(" "))){const v={narr:spec.narr,lines:L,id:""};const to=legTo(v,d);if(to)spec={...spec,lines:L.map(l=>l===d?{...l,a:to}:l)}}}}}catch(e){console.warn("house guard",e)}return _pv(spec)}}

})();
