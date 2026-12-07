/* Bills, taxes & dues → Mobile & internet: every mobile number (prepaid or postpaid), broadband and home fibre / Wi-Fi connection with its plan,
   amount, validity, benefits, last recharge and NEXT recharge / bill date. Connections come from the Mobile recharge and Broadband ledgers
   (Accounts → Categories → Connections); a connection with no plan yet is listed with "Set plan". Prepaid: next = last recharge + validity days.
   Postpaid / broadband / fibre: next = the monthly bill due day. Home reminders appear `remind` days before the date (and when overdue).
   Stored in meta/telecom; it posts nothing — payments are still entered as usual and tagged to the connection. */
(()=>{
const J=window.J,{esc,fmtDate,today,money0,toast,fld}=J;
const arr=x=>Array.isArray(x)?x:[];
const KIND={pre:"Mobile · prepaid",post:"Mobile · postpaid",bb:"Broadband",fibre:"Home fibre / Wi-Fi"};
const doc=()=>J.get("meta","telecom")||{id:"telecom",items:[]};
const items=()=>arr(doc().items);
async function save(it){const d={...doc(),id:"telecom",items:it};await J.store.put("meta",d);J.S.c.meta.set("telecom",d)}
const addD=(d,n)=>{const x=new Date(d+"T00:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const diff=(a,b)=>Math.round((new Date(b+"T00:00:00Z")-new Date(a+"T00:00:00Z"))/864e5);
const isTel=a=>a.kind==="expense"&&/mobile|recharge|broadband|wi-?fi|internet|fib(er|re)|cable|telecom/i.test(a.name||"")&&!/software|pos|petpooja/i.test(a.name||"");
const conns=()=>J.all("accounts").filter(isTel).flatMap(a=>arr(a.svc).filter(c=>c.active!==false).map(c=>({...c,led:a.id,ledName:a.name})));
const guessKind=c=>/broadband|fib|wi-?fi|\b0\d{2}[- ]?\d{6,8}\b|^\d{3}-\d{6,}/i.test((c.ledName||"")+" "+(c.no||""))||/^0\d{2}-/.test(c.no||"")?"bb":"pre";
function next(it){if(it.active===false)return "";const t=today();
  if(it.kind==="pre"){if(it.next)return it.next;return it.last&&+it.validity>0?addD(it.last,+it.validity):""}
  const dd=Math.min(Math.max(+it.dueDay||0,0),28);if(!dd)return it.next||"";let m=t.slice(0,7);let d=m+"-"+String(dd).padStart(2,"0");
  if(d<t){let [y,mo]=m.split("-").map(Number);mo++;if(mo>12){mo=1;y++}d=y+"-"+String(mo).padStart(2,"0")+"-"+String(dd).padStart(2,"0")}return d}
const left=it=>{const n=next(it);return n?diff(today(),n):null};
const chip=d=>d==null?'<span class="chip">No date</span>':d<0?`<span class="chip bad">Overdue ${-d} d</span>`:d<=3?`<span class="chip warn">${d===0?"Today":d+" d"}</span>`:`<span class="chip ok">${d} d</span>`;
function rows(){const its=items();const used=new Set(its.map(i=>i.svc).filter(Boolean));
  const R=its.map(i=>({it:i,c:null}));for(const c of conns())if(!used.has(c.id))R.push({it:null,c});return R}
function vTel(){const R=rows();const set=R.filter(r=>r.it&&r.it.active!==false);const miss=R.filter(r=>!r.it).length;
  const cnt=k=>set.filter(r=>r.it.kind===k).length;
  const body=R.map(r=>{const i=r.it,c=r.c;if(!i)return `<tr class="muted"><td><b>${esc(c.name)}</b></td><td class="mono">${esc(c.no||"")}</td><td>${esc(c.provider||"")}</td><td>${esc(KIND[guessKind(c)])}?</td><td colspan="6">No plan or date set</td><td>${J.readOnly?.()?"":`<button class="btn small primary" data-a="telEdit" data-x="new:${esc(c.id)}">Set plan</button>`}</td></tr>`;
    const n=next(i),d=left(i);const ro=J.readOnly?.();
    return `<tr${i.active===false?' class="muted"':""}><td><b>${esc(i.name||"")}</b></td><td class="mono">${esc(i.no||"")}</td><td>${esc(i.provider||"")}</td><td>${esc(KIND[i.kind]||"")}</td><td>${esc(i.plan||"")}</td><td class="num">${i.amt?money0(i.amt):""}</td><td>${i.kind==="pre"?(+i.validity?i.validity+" days":""):(i.dueDay?"Day "+i.dueDay+" monthly":"")}</td><td style="max-width:240px;white-space:normal">${esc(i.benefits||"")}</td><td>${i.last?fmtDate(i.last):"—"}</td><td><b>${n?fmtDate(n):"—"}</b> ${i.active===false?"":chip(d)}</td><td>${ro?"":`${i.kind==="pre"?`<button class="btn small" data-a="telDone" data-x="${esc(i.id)}" title="Set last recharge to today and move the next date forward">Recharged today</button> `:""}<button class="btn small" data-a="telEdit" data-x="${esc(i.id)}">Edit</button>`}</td></tr>`}).join("");
  return `<div class="filters"><span class="hint">${set.length} connection${set.length===1?"":"s"} with plan · ${cnt("pre")} prepaid · ${cnt("post")} postpaid · ${cnt("bb")} broadband · ${cnt("fibre")} fibre${miss?` · <b>${miss} without a plan</b>`:""}</span>${J.readOnly?.()?"":`<div class="row" style="margin-left:auto"><button class="btn primary w" data-a="telEdit" data-x="new:">+ New connection</button></div>`}</div>
  <div class="tbl-wrap"><table class="sheet"><thead><tr><th>Name</th><th>Number / ID</th><th>Provider</th><th>Type</th><th>Plan</th><th class="num">Plan ₹</th><th>Validity / bill day</th><th>Benefits</th><th>Last recharge / bill</th><th>Next recharge / due</th><th></th></tr></thead><tbody>${body||'<tr><td colspan="11" class="muted">No mobile or internet connections yet — add them in Accounts → Categories → Connections or use + New connection.</td></tr>'}</tbody></table></div>
  <p class="hint">Reminders show on Home ${""}before each next recharge / bill date (default 3 days) and when it is overdue. Prepaid: next date = last recharge + validity. Postpaid, broadband and fibre: the monthly bill day.</p>`}
J.act("telEdit",el=>{const raw=el.dataset.x||"";let i=items().find(x=>x.id===raw);const sv=raw.startsWith("new:")?raw.slice(4):"";
  if(!i){const c=sv?J.svcById(sv):null;i={id:"tel-"+J.uid(),svc:sv,name:c?.name||"",no:c?.no||"",provider:c?.provider||"",kind:c?guessKind({...c,ledName:c.ledName}):"pre",plan:"",amt:"",validity:28,benefits:"",last:"",dueDay:"",next:"",remind:3,active:true,isNew:true}}
  const opt=(k,v)=>`<option value="${k}" ${i.kind===k?"selected":""}>${v}</option>`;
  J.drawer({title:(i.isNew?"Set plan · ":"Edit · ")+(i.name||"connection"),submit:"Save",body:`<div class="form">
   ${fld("Name / user",`<input name="name" value="${esc(i.name)}">`)}${fld("Mobile / broadband / account number",`<input name="no" value="${esc(i.no)}">`)}${fld("Provider",`<input name="provider" value="${esc(i.provider)}" placeholder="Jio, Airtel, BSNL…">`)}
   ${fld("Type",`<select name="kind">${opt("pre","Mobile · prepaid")}${opt("post","Mobile · postpaid")}${opt("bb","Broadband")}${opt("fibre","Home fibre / Wi-Fi")}</select>`)}
   ${fld("Plan name",`<input name="plan" value="${esc(i.plan)}" placeholder="e.g. ₹349 · 28 days">`)}${fld("Plan amount ₹",`<input name="amt" type="number" step="any" min="0" value="${esc(i.amt)}">`)}
   ${fld("Prepaid: validity (days)",`<input name="validity" type="number" min="0" value="${esc(i.validity)}">`)}${fld("Postpaid / broadband / fibre: bill due day of month (1–28)",`<input name="dueDay" type="number" min="0" max="28" value="${esc(i.dueDay)}">`)}
   ${fld("Last recharge / last bill date",`<input name="last" type="date" value="${esc(i.last)}">`)}${fld("Next date (leave blank to calculate)",`<input name="next" type="date" value="${esc(i.next)}">`)}
   ${fld("Remind before (days)",`<input name="remind" type="number" min="0" value="${esc(i.remind??3)}">`)}${fld("Active",`<select name="active"><option value="1" ${i.active!==false?"selected":""}>Yes</option><option value="0" ${i.active===false?"selected":""}>No (stop reminders)</option></select>`)}
  </div>${fld("Plan benefits (data, calls, SMS, OTT, speed…)",`<textarea name="benefits" rows="3">${esc(i.benefits)}</textarea>`)}`,
   onSubmit:async fd=>{const n={...i,name:String(fd.name||"").trim(),no:String(fd.no||"").trim(),provider:String(fd.provider||"").trim(),kind:fd.kind,plan:String(fd.plan||"").trim(),amt:+fd.amt||0,validity:+fd.validity||0,dueDay:+fd.dueDay||0,last:fd.last||"",next:fd.next||"",remind:fd.remind===""?3:+fd.remind,active:fd.active!=="0",benefits:String(fd.benefits||"").trim()};delete n.isNew;
    if(!n.name&&!n.no)return "Enter a name or a number.";if(n.kind==="pre"&&!n.last&&!n.next)toast("Saved — add the last recharge date to get the next date and reminder");
    if(n.kind!=="pre"&&!n.dueDay&&!n.next)toast("Saved — add the bill due day to get a reminder");
    const L=items().filter(x=>x.id!==n.id);L.push(n);await save(L);toast("Saved · "+(n.name||n.no));J.render?.()}})});
J.act("telDone",async el=>{const L=items().map(x=>x.id===el.dataset.x?{...x,last:today(),next:""}:x);await save(L);toast("Last recharge set to today");J.render?.()});
// Home reminders
J.telAlerts=()=>{const out=[];const t=today();let nop=0;
  for(const i of items().filter(x=>x.active!==false)){const n=next(i);if(!n){nop++;continue}const d=diff(t,n);if(d<=(i.remind??3)){const w=i.kind==="pre"?"recharge":"bill";
    out.push({lvl:d<0?"bad":d<=1?"crit":"warn",text:(i.name||i.no)+(i.no&&i.name?" ("+i.no+")":"")+" "+(KIND[i.kind]||"").toLowerCase()+" — "+w+(d<0?" overdue since ":d===0?" due today ":" due ")+fmtDate(n)+(i.plan?" · "+i.plan:"")+(i.amt?" · "+money0(i.amt):""),go:"dues",tab:"tel",d:n,amt:null,nm:(i.name||i.no)+" "+w})}}
  const miss=conns().filter(c=>!items().some(i=>i.svc===c.id)).length+nop;
  if(miss)out.push({lvl:"warn",text:miss+" mobile / broadband connection"+(miss===1?" has":"s have")+" no plan or next recharge date — set them in Mobile & internet",go:"dues",tab:"tel",d:t,amt:null,nm:"Mobile & internet plans"});
  return out};
let k=0;const add=()=>{const m=J.MODS.find(x=>x.id==="dues");if(m&&J.duesAlerts){if(!m.tabs.some(t=>t[0]==="tel")){const i=m.tabs.findIndex(t=>t[0]==="subs");m.tabs.splice(i<0?m.tabs.length:i+1,0,["tel","Mobile & internet",vTel])}
  if(!J.duesAlerts._tel){const p=J.duesAlerts;J.duesAlerts=()=>[...p(),...J.telAlerts()];J.duesAlerts._tel=1}}else if(k++<50)setTimeout(add,200)};add();
})();
