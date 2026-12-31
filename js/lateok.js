/* Late approval (owner, 31 Dec 2026): staff were late because the restaurant was short of people. For one late day the management (Super Admin)
   may choose, instead of the normal rules:
   • 10-Hour Basis: the late mark is not counted; the day is paid by the hours worked against the duty hours (short of 10 h is cut, over 10 h is OT;
     a second-spell-only day is then not a half-day by itself);
   • Alternate Time: lateness is counted from the reporting time allowed for that day.
   Nothing chosen = the normal rules, unchanged. Kept in meta/lateOk.ap["date|staff"] = {k,t,by,at}; attendance itself is never altered. The choice is laid
   over the day when salary is worked out (J.lateOver, used by att() in js/mod-staff.js). A processed month asks the Super Admin password and is re-posted. */
(()=>{
const J=window.J,{esc,inr,r2,fmtDate,toast}=J;
const START="2026-10";const SA=()=>J.myRole?.()==="Super Admin";
const doc=()=>J.get("meta","lateOk")||{id:"lateOk",ap:{}};const AP=()=>doc().ap||{};
const NM={h10:"10-Hour Basis",alt:"Alternate Time"};
let trial=null,memo=new WeakMap();
J.lateOver=(m,days)=>{const ap=trial||doc().ap;if(!ap||!days)return days;const c=memo.get(days);if(c&&c.ap===ap)return c.out;let out=days;
  for(const key in ap){if(!key.startsWith(m+"-"))continue;const [date,sid]=key.split("|"),d=String(+date.slice(8)),r=days[d]?.[sid],a=ap[key];if(!r||!a?.k)continue;if(out===days)out={...days};if(out[d]===days[d])out[d]={...days[d]};out[d][sid]={...r,lw:{k:a.k,t:a.t||"",by:a.by||"",at:a.at||0},...(a.k==="alt"&&a.t?{st:a.t}:{})}}
  memo.set(days,{ap,out});return out};
J.lateChip=r=>r?.lw?`<div><span class="chip ok" title="Approved by ${esc(r.lw.by||"management")}">${NM[r.lw.k]||""}${r.lw.t?" "+esc(r.lw.t):""}</span></div>`:"";
const raw=(m,d,sid)=>J.get("attendance",m)?.days?.[String(+d)]?.[sid];
const fixed=s=>J.R.flexible(s)||!!(s.sal?.exempt||s.salaryCutExempt||s.terms?.fixed);
const grace=()=>(J.R.rules().slabs.find(x=>!+x[2])||[0,0])[1];
const months=()=>{const out=[];let m=START;const end=J.today().slice(0,7);while(m<=end&&out.length<60){out.push(m);const [y,mo]=m.split("-").map(Number);m=mo===12?(y+1)+"-01":y+"-"+String(mo+1).padStart(2,"0")}return out};
/* what one day is worth: day's pay + overtime − late − short duty, the same arithmetic as the payroll */
function worth(s,date,r){const rate=(J.H.stints(s).length?J.H.salaryOn(s,date):+s.sal?.gross||0)/J.daysInMonth(date.slice(0,7)),RR=J.R.rules(),H=+RR.otAfter||10,hr=rate/H;let k=r.s||"P";if(k==="W"&&r.in)k="WW";const half=J.R.secondOnly(s,r);if(k==="P"&&half)k="H";
  const w=k==="P"?1:k==="H"?.5:k==="WW"?(half?1.5:2):0,lm=J.R.lateMin(s,r),late=lm>grace()?J.R.lateFrac(lm)*rate:0,ot=Math.max(0,J.R.otHours(s,r))*hr*(+J.settings().otRate||1);
  const sh=(k==="P"||(k==="WW"&&!half))&&(r.ot===""||r.ot==null)&&r.in&&(r.out2||r.out)?Math.max(0,H*60-J.R.workMin(s,r))/60*hr:0;return {v:r2(w*rate+ot-late-sh),cut:r2(late+sh+(w<1?(1-w)*rate:0)),lm}}
const lay=(r,a)=>a?.k?{...r,lw:a,...(a.k==="alt"&&a.t?{st:a.t}:{})}:r;
J.lateDays=(m0,sid0)=>{const out=[],ap=AP();for(const m of months()){if(m0&&m!==m0)continue;const D=J.get("attendance",m)?.days||{};
  for(const d in D)for(const sid in D[d]||{}){if(sid0&&sid!==sid0)continue;const s=J.get("accounts",sid),r=D[d][sid];if(!s||!r?.in||fixed(s))continue;const k=r.s||"P";if(!["P","H","WW","W"].includes(k))continue;const date=m+"-"+String(d).padStart(2,"0");if(J.H.stints(s).length&&!J.H.inService(s,date))continue;
    if(ap[date+"|"+sid]||J.R.lateMin(s,r)>grace()||(k==="P"&&J.R.secondOnly(s,r)))out.push({key:date+"|"+sid,date,m,s,r})}}
  return out.sort((a,b)=>b.date.localeCompare(a.date)||String(a.s.code||"").localeCompare(String(b.s.code||"")))};
const U=()=>J.ui("lateok",{m:"",sid:"",d:{}});
const pick=key=>U().d[key]??AP()[key]??{k:""};
const eq=(a,b)=>(a?.k||"")===(b?.k||"")&&((a?.k!=="alt")||(a?.t||"")===(b?.t||""));
const changed=()=>Object.entries(U().d).filter(([k,v])=>!eq(v,AP()[k]));
const merged=()=>{const ap={...AP()};for(const [k,v] of changed()){if(v.k)ap[k]={k:v.k,t:v.k==="alt"?v.t:""};else delete ap[k]}return ap};
/* salary of each person-month touched, before and after */
J.lateEffect=()=>{const C=changed(),T=[...new Set(C.map(([k])=>k.slice(0,7)+"|"+k.split("|")[1]))].sort(),A=merged();const run=()=>T.map(x=>{const [m,sid]=x.split("|");const s=J.get("accounts",sid);return J.payCalc(s,m,J.get("payroll",m)?.ov?.[sid]||{})});
  let b,a;b=run();trial=A;try{a=run()}finally{trial=null}return T.map((x,i)=>{const [m,sid]=x.split("|");return {m,s:J.get("accounts",sid),n:C.filter(([k])=>k.startsWith(m)&&k.endsWith("|"+sid)).length,b:b[i],a:a[i],diff:r2(a[i].net-b[i].net)}})};
const nm=s=>(s.code?s.code.replace(/^JCGG-/,"")+" ":"")+s.name;
function view(){if(!SA())return `<div class="panel pb muted">Super Admin only.</div>`;const u=U(),ro=J.readOnly?.(),all=J.lateDays(),L=all.filter(x=>(!u.m||x.m===u.m)&&(!u.sid||x.s.id===u.sid)),P=[...new Map(all.map(x=>[x.s.id,x.s])).values()].sort((a,b)=>String(a.code||"").localeCompare(String(b.code||""))),C=changed(),E=C.length?J.lateEffect():[];
  const H=+J.R.rules().otAfter||10;const bad=C.filter(([,v])=>v.k==="alt"&&!v.t).length;
  return `<div class="filters">${J.fld("Month",`<select data-ach="loF" data-x="m"><option value="">All Since Oct 2026</option>${months().reverse().map(m=>`<option value="${m}" ${u.m===m?"selected":""}>${J.monthLabel(m)}</option>`).join("")}</select>`)}${J.fld("Staff",`<select data-ach="loF" data-x="sid"><option value="">Everyone</option>${P.map(s=>`<option value="${s.id}" ${u.sid===s.id?"selected":""}>${esc(nm(s))}</option>`).join("")}</select>`)}
   ${ro?"":J.fld("Set all shown",`<select data-ach="loAll"><option value="">Choose…</option><option value="h10">${H}-Hour Basis</option><option value="none">Normal Rules</option></select>`)}
   ${C.length&&!ro?`<button class="btn w" data-a="loReset">Undo Changes</button><button class="btn primary w" data-a="loSave" ${bad?`disabled title="Type the allowed time for ${bad} day(s)"`:""}>Approve ${C.length} Day${C.length>1?"s":""}</button>`:""}<span class="hint">${H}-Hour Basis: late not counted, pay by hours worked against ${H} h. Alternate Time: late counted from the time you allow. Nothing chosen: normal rules.</span></div>
  ${E.length?`<section class="panel"><h2>Effect On Salary · Not Saved Yet</h2><div class="tbl-wrap"><table class="sheet" style="width:auto"><thead><tr><th>Month</th><th>Staff</th><th class="num">Days</th><th class="num">Late Cut Now</th><th class="num">Late Cut After</th><th class="num">Net Pay Now</th><th class="num">Net Pay After</th><th class="num">Difference</th></tr></thead><tbody>${E.map(e=>`<tr><td>${J.monthLabel(e.m)}${J.monthLocked(e.m,e.s.id)?" 🔒":""}</td><td>${esc(nm(e.s))}</td><td class="num">${e.n}</td><td class="num">${inr.format(e.b.lateDed)}</td><td class="num">${inr.format(e.a.lateDed)}</td><td class="num">${inr.format(e.b.net)}</td><td class="num">${inr.format(e.a.net)}</td><td class="num"><b>${e.diff>0?"+":""}${inr.format(e.diff)}</b></td></tr>`).join("")}</tbody><tfoot><tr><td colspan="7">Total</td><td class="num"><b>${inr.format(r2(E.reduce((t,e)=>t+e.diff,0)))}</b></td></tr></tfoot></table></div></section>`:""}
  <section class="panel"><h2>Late Days · ${L.length}</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Date</th><th>Staff</th><th>Shift Start</th><th>Reported</th><th>Worked</th><th class="num">Late Min</th><th class="num">Cut, Normal Rules ₹</th><th>Management Approval</th><th>Allowed Time</th><th class="num">Cut After ₹</th><th>Status</th></tr></thead><tbody>
   ${L.map(x=>{const p=pick(x.key),n=worth(x.s,x.date,x.r),a=worth(x.s,x.date,lay(x.r,p)),dirty=!eq(p,AP()[x.key]),need=p.k==="alt"&&!p.t,st=J.R.startOf(x.s,x.r),wm=J.R.workMin(x.s,x.r),sv=AP()[x.key];return `<tr><td style="white-space:nowrap">${fmtDate(x.date)}${J.monthLocked(x.m,x.s.id)?" 🔒":""}</td><td>${esc(nm(x.s))}</td><td>${st!=null?J.R.hm(st):""}</td><td>${esc(x.r.in)}</td><td>${wm?J.R.hm(wm):"—"}</td><td class="num">${n.lm||(J.R.secondOnly(x.s,x.r)?'<span class="hint">half-day</span>':0)}</td><td class="num dr">${inr.format(n.cut)}</td>
     <td><select data-ach="loSet" data-x="${esc(x.key)}|k" ${ro?"disabled":""} aria-label="Approval for ${esc(x.s.name)} ${x.date}">${[["","Normal Rules"],["h10",H+"-Hour Basis"],["alt","Alternate Time"]].map(([k,t])=>`<option value="${k}" ${p.k===k?"selected":""}>${t}</option>`).join("")}</select></td>
     <td>${p.k==="alt"?`<input type="time" data-ach="loSet" data-x="${esc(x.key)}|t" value="${esc(p.t||"")}" style="width:auto" ${ro?"disabled":""} aria-label="Allowed reporting time">`:""}</td><td class="num">${need?"":p.k?inr.format(a.cut):""}</td>
     <td>${dirty?`<span class="chip warn">${need?"Type the time":"Not saved"}</span>`:sv?`<span class="chip ok" title="${esc((sv.by||"")+(sv.at?" · "+new Date(sv.at).toLocaleString("en-IN"):"")+(sv.why?" · "+sv.why:""))}">Approved</span>`:'<span class="hint">Normal</span>'}</td></tr>`}).join("")||'<tr><td colspan="11" class="muted">No late day here.</td></tr>'}</tbody></table></div></section>`}
J.act("loF",el=>{U()[el.dataset.x]=el.value;J.render()});
J.act("loAll",el=>{const v=el.value;if(!v)return;const u=U();for(const x of J.lateDays(u.m,u.sid))u.d[x.key]={k:v==="none"?"":v,t:""};J.render()});
J.act("loSet",el=>{const [d,sid,f]=el.dataset.x.split("|"),key=d+"|"+sid,u=U();u.d[key]={...pick(key),[f]:el.value};J.render()});
J.act("loReset",()=>{U().d={};J.render()});
J.act("loSave",()=>{if(!SA()||J.readOnly?.())return toast("Super Admin only");const C=changed();if(!C.length)return toast("Nothing to approve");if(C.some(([,v])=>v.k==="alt"&&!v.t))return toast("Type the allowed time first");
  const E=J.lateEffect(),first=C.map(([k])=>k.slice(0,7)).sort()[0],last=J.H.lastClosedMonth(),ap=merged();const dbl=J.get("meta","attLock")?.dbl||[];const span=J.monthsBetween(first,last>first?last:first).filter(m=>m<=last);
  const locked=E.some(e=>J.monthLocked(e.m,e.s.id))||span.some(m=>dbl.includes(m));const why=[...new Set(C.map(([k])=>AP()[k]?.why).filter(Boolean))][0]||"Short of staff";
  J.drawer({title:"Approve Late Days",submit:locked?"Approve And Re-Post":"Approve",body:`<div class="tbl-wrap"><table class="sheet"><thead><tr><th>Month</th><th>Staff</th><th class="num">Days</th><th class="num">Net Pay Change</th></tr></thead><tbody>${E.map(e=>`<tr><td>${J.monthLabel(e.m)}</td><td>${esc(nm(e.s))}</td><td class="num">${e.n}</td><td class="num">${e.diff>0?"+":""}${inr.format(e.diff)}</td></tr>`).join("")}</tbody></table></div>${J.fld("Reason",`<input name="why" required maxlength="80" value="${esc(why)}">`)}${locked?J.fld("Super Admin password",`<input type="password" name="pw" autocomplete="off" required>`)+`<p class="hint">These months are processed. Their salary entries are written again and the locks stay. If a month was already paid, the difference shows as balance due.</p>`:""}`,
   onSubmit:async fd=>{if(J.whenSynced&&!(await J.whenSynced(["accounts","meta","vouchers","attendance","payroll"])))return "The records are still loading. Press again in a few seconds.";const E2=J.lateEffect();if(E2.some((e,i)=>e.diff!==E[i]?.diff)){return "The figures changed while loading. Close and open this again to see them."}let proof=null;if(locked){proof=await J.hrProof(fd.pw||"");if(!proof)return "Wrong password.";for(const m of span)if(dbl.includes(m)){try{await J.fdb().collection("dbunlock").doc(m).set({proof,until:Date.now()+29*60000,by:J.S.me?.name||J.S.me?.email||""})}catch(e){return "The database refused the password for "+J.monthLabel(m)+"."}}}
    const by=J.S.me?.name||J.S.me?.email||"",at=Date.now();for(const [k,v] of C)if(v.k)ap[k]={k:v.k,t:v.k==="alt"?v.t:"",by,at,why:String(fd.why||"").trim()};const cur=doc();const nd={...cur,id:"lateOk",ap,log:[...(Array.isArray(cur.log)?cur.log:[]),{at,by,t:C.length+" late days ("+E.map(e=>e.m+" "+(e.s.code||e.s.name)+" "+e.n).join(", ")+") · "+String(fd.why||"")}].slice(-200)};
    await J.store.put("meta",nd);J.S.c.meta.set("lateOk",nd);U().d={};let n=0;const fail=[];for(const m of span){try{const r=await J.H.syncMonth(m,"late days approved by the Super Admin");n+=(r?.main||0)+(r?.adj||0)}catch(e){console.warn("lateOk",m,e);fail.push(J.monthLabel(m))}}
    try{await J.hrLogPut?.("Late days approved: "+C.length)}catch(e){}
    toast(fail.length?"Approved, but the salary entry of "+fail.join(", ")+" could not be written. Press Recalculate in Employee month.":"Approved · "+n+" salary entr"+(n===1?"y":"ies")+" updated");setTimeout(()=>J.render(),100)}})});
J.vLateOk=view;
const add=(k=0)=>{const m=J.MODS?.find(x=>x.id==="staff");if(m){const i=m.tabs.findIndex(t=>t[0]==="payroll");if(!m.tabs.some(t=>t[0]==="lateok"))m.tabs.splice(i<0?m.tabs.length:i+1,0,["lateok","Late Approval",view]);return}if(k<50)setTimeout(()=>add(k+1),20)};add();
})();
