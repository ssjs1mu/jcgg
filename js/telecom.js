/* Bills, taxes & dues → Mobile & internet: every mobile number (prepaid or postpaid), broadband and home fibre / Wi-Fi connection with its plan,
   amount, validity, benefits, last recharge and NEXT recharge / bill date. Connections come from the Mobile recharge and Broadband ledgers
   (Accounts → Categories → Connections); a connection with no plan yet is listed with "Set plan". Prepaid: next = last recharge + validity days.
   Postpaid / broadband / fibre: next = the monthly bill due day. Home reminders appear `remind` days before the date (and when overdue).
   Stored in meta/telecom; it posts nothing — payments are still entered as usual and tagged to the connection.
   Postpaid / broadband / fibre bills (PDF + bill date, cycle, amount, due) are kept per connection in meta/telbill-<id>: Bills button on each row. */
(()=>{
const J=window.J,{esc,fmtDate,today,money0,toast,fld}=J;
const arr=x=>Array.isArray(x)?x:[];
const KIND={pre:"Mobile · prepaid",post:"Mobile · postpaid",bb:"Broadband",fibre:"Home fibre / Wi-Fi"};
const doc=()=>J.get("meta","telecom")||{id:"telecom",items:[]};
const items=()=>arr(doc().items);
async function save(it){const d={...doc(),id:"telecom",items:it};await J.store.put("meta",d);J.S.c.meta.set("telecom",d)}
const addD=(d,n)=>{const x=new Date(d+"T00:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const diff=(a,b)=>Math.round((new Date(b+"T00:00:00Z")-new Date(a+"T00:00:00Z"))/864e5);
const isTel=a=>a.kind==="expense"&&/mobile|recharge|broadband|wi-?fi|internet|fib(er|re)|cable|telecom/i.test(a.name||"")&&!/software|pos|petpooja|accessor|computer|handset|repair/i.test(a.name||"");
const conns=()=>J.all("accounts").filter(isTel).flatMap(a=>arr(a.svc).filter(c=>c.active!==false).map(c=>({...c,led:a.id,ledName:a.name})));
const guessKind=c=>/broadband|fib|wi-?fi|\b0\d{2}[- ]?\d{6,8}\b|^\d{3}-\d{6,}/i.test((c.ledName||"")+" "+(c.no||""))||/^0\d{2}-/.test(c.no||"")?"bb":"pre";
// prepaid: expiry = effective-from (date + optional time) + validity days; effective-from defaults to the recharge date. An entered "Next date" overrides.
function next(it){if(it.active===false)return "";const t=today();
  if(it.kind==="pre"){if(it.next)return it.next;const f=it.effFrom||it.last;return f&&+it.validity>0?addD(f,+it.validity):""}
  // due day 1–31; in a shorter month it falls on the month's last day (31 → 30 Apr, 28/29 Feb)
  const dd=Math.min(Math.max(+it.dueDay||0,0),31);if(!dd)return it.next||"";
  const onDay=(y,mo)=>{const last=new Date(Date.UTC(y,mo,0)).getUTCDate();return y+"-"+String(mo).padStart(2,"0")+"-"+String(Math.min(dd,last)).padStart(2,"0")};
  let [y,mo]=t.slice(0,7).split("-").map(Number);let d=onDay(y,mo);
  if(d<t){mo++;if(mo>12){mo=1;y++}d=onDay(y,mo)}return d}
const nextT=it=>it.kind==="pre"?(it.next?(it.nextTime||""):(it.effTime||(!it.effFrom?it.lastTime||"":""))):"";
const t12=t=>{if(!t)return "";let [h,m]=t.split(":").map(Number);const ap=h>=12?"pm":"am";h=h%12||12;return h+":"+String(m).padStart(2,"0")+" "+ap};
const when=it=>{const n=next(it);return n?fmtDate(n)+(nextT(it)?", "+t12(nextT(it)):""):"—"};
const nowD=()=>new Date();const expAt=it=>{const n=next(it);if(!n)return null;return new Date(n+"T"+(nextT(it)||"23:59")+":00")};
J.telNext=next;
const left=it=>{const n=next(it);if(!n)return null;const e=expAt(it);if(nextT(it)&&e<nowD())return -0.5;return diff(today(),n)};
const chip=d=>d==null?'<span class="chip">No date</span>':d<0?`<span class="chip bad">${d>-1?"Expired today":"Overdue "+(-d)+" d"}</span>`:d<=3?`<span class="chip warn">${d===0?"Today":d+" d"}</span>`:`<span class="chip ok">${d} d</span>`;
function rows(){const its=items();const used=new Set(its.map(i=>i.svc).filter(Boolean));
  const R=its.map(i=>({it:i,c:null}));for(const c of conns())if(!used.has(c.id))R.push({it:null,c});return R}
function vTel(){const R=rows();const set=R.filter(r=>r.it&&r.it.active!==false);const miss=R.filter(r=>!r.it).length;
  const cnt=k=>set.filter(r=>r.it.kind===k).length;
  const body=R.map(r=>{const i=r.it,c=r.c;if(!i)return `<tr class="muted"><td><b>${esc(c.name)}</b></td><td class="mono">${esc(c.no||"")}</td><td>${esc(c.provider||"")}</td><td>${esc(KIND[guessKind(c)])}?</td><td colspan="7">No plan or date set</td><td>${J.readOnly?.()?"":`<button class="btn small primary" data-a="telEdit" data-x="new:${esc(c.id)}">Set plan</button>`}</td></tr>`;
    const n=next(i),d=left(i);const ro=J.readOnly?.();
    return `<tr${i.active===false?' class="muted"':""}><td><b>${esc(i.name||"")}</b></td><td class="mono">${esc(i.no||"")}</td><td>${esc(i.provider||"")}</td><td>${esc(KIND[i.kind]||"")}</td><td style="max-width:220px;overflow:hidden;text-overflow:ellipsis" title="${esc(i.plan||"")}">${esc(i.plan||"")}</td><td class="num">${i.amt?money0(i.amt):""}</td><td>${i.kind==="pre"?(+i.validity?i.validity+" days":""):(i.dueDay?"Day "+i.dueDay+" monthly":"")}</td><td>${String(i.benefits||"").trim()?`<button class="btn small" data-a="telBen" data-x="${esc(i.id)}" title="Plan benefits">View</button>`:'<span class="muted">—</span>'}</td><td>${(()=>{const lb=i.kind!=="pre"?billsOf(i)[0]:null;return lb?fmtDate(lb.billDate)+" · "+money0(lb.amt):i.last?fmtDate(i.last)+(i.lastTime?", "+t12(i.lastTime):""):"—"})()}</td><td>${i.kind==="pre"&&i.effFrom&&i.effFrom!==i.last?fmtDate(i.effFrom)+(i.effTime?", "+t12(i.effTime):""):(i.kind==="pre"&&i.last?"Same day":"")}</td><td><b>${when(i)}</b> ${i.active===false?"":chip(d)}</td><td>${i.kind!=="pre"?`<button class="btn small" data-a="telBills" data-x="${esc(i.id)}" title="Bills of this connection, with their PDFs · upload a bill">Bills${billsOf(i).length?" ("+billsOf(i).length+")":""}</button> `:""}${ro?"":`${i.kind==="pre"?`<button class="btn small" data-a="telDone" data-x="${esc(i.id)}" title="Record a recharge — it may be done days before the old plan ends">Recharged</button> `:""}<button class="btn small" data-a="telEdit" data-x="${esc(i.id)}">Edit</button>`}</td></tr>`}).join("");
  return `<div class="filters"><span class="hint">${set.length} connection${set.length===1?"":"s"} with plan · ${cnt("pre")} prepaid · ${cnt("post")} postpaid · ${cnt("bb")} broadband · ${cnt("fibre")} fibre${miss?` · <b>${miss} without a plan</b>`:""}</span>${J.readOnly?.()?"":`<div class="row" style="margin-left:auto"><button class="btn primary w" data-a="telEdit" data-x="new:">+ New connection</button></div>`}</div>
  <div class="tbl-wrap"><table class="sheet" style="white-space:nowrap"><thead><tr><th>Name</th><th>Number / ID</th><th>Provider</th><th>Type</th><th>Plan</th><th class="num">Plan ₹</th><th>Validity / bill day</th><th>Benefits</th><th>Last recharge / bill</th><th>Plan starts</th><th>Next expiry / due</th><th></th></tr></thead><tbody>${body||'<tr><td colspan="12" class="muted">No mobile or internet connections yet — add them in Accounts → Categories → Connections or use + New connection.</td></tr>'}</tbody></table></div>
  <p class="hint">Reminders show on Home ${""}before each next recharge / bill date (default 3 days) and when it is overdue. Prepaid: expiry = plan start (recharge date, or the later start you enter) + validity days; the time is kept where the operator gives one. Postpaid, broadband and fibre: the monthly bill day.</p>`}
J.act("telEdit",el=>{const raw=el.dataset.x||"";let i=items().find(x=>x.id===raw);const sv=raw.startsWith("new:")?raw.slice(4):"";
  if(!i){const c=sv?J.svcById(sv):null;i={id:"tel-"+J.uid(),svc:sv,name:c?.name||"",no:c?.no||"",provider:c?.provider||"",kind:c?guessKind({...c,ledName:c.ledName}):"pre",plan:"",amt:"",validity:28,benefits:"",last:"",dueDay:"",next:"",remind:3,active:true,isNew:true}}
  const opt=(k,v)=>`<option value="${k}" ${i.kind===k?"selected":""}>${v}</option>`;
  J.drawer({title:(i.isNew?"Set plan · ":"Edit · ")+(i.name||"connection"),submit:"Save",body:`<div class="form">
   ${J.billDivField(i.div)}${fld("Name / user",`<input name="name" value="${esc(i.name)}">`)}${fld("Mobile / broadband / account number",`<input name="no" value="${esc(i.no)}">`)}${fld("Provider",`<input name="provider" value="${esc(i.provider)}" placeholder="Jio, Airtel, BSNL…">`)}
   ${fld("Type",`<select name="kind">${opt("pre","Mobile · prepaid")}${opt("post","Mobile · postpaid")}${opt("bb","Broadband")}${opt("fibre","Home fibre / Wi-Fi")}</select>`)}
   ${fld("Plan name",`<input name="plan" value="${esc(i.plan)}" placeholder="e.g. ₹349 · 28 days">`)}${fld("Plan amount ₹",`<input name="amt" type="number" step="any" min="0" value="${esc(i.amt)}">`)}
   ${fld("Prepaid: validity (days)",`<input name="validity" type="number" min="0" value="${esc(i.validity)}">`)}${fld("Postpaid / broadband / fibre: bill due day of month (1–31; a shorter month uses its last day)",`<input name="dueDay" type="number" min="0" max="31" value="${esc(i.dueDay)}">`)}
   ${fld("Last recharge / last bill date",`<input name="last" type="date" value="${esc(i.last)}">`)}${fld("Recharge time (optional)",`<input name="lastTime" type="time" value="${esc(i.lastTime||"")}">`)}${fld("Plan starts on (blank = recharge date; later if it queues after the old plan)",`<input name="effFrom" type="date" value="${esc(i.effFrom||"")}">`)}${fld("Plan start time (optional)",`<input name="effTime" type="time" value="${esc(i.effTime||"")}">`)}${fld("Expiry date override (blank = calculate)",`<input name="next" type="date" value="${esc(i.next)}">`)}${fld("Expiry time override (optional)",`<input name="nextTime" type="time" value="${esc(i.nextTime||"")}">`)}
   ${fld("Remind before (days)",`<input name="remind" type="number" min="0" value="${esc(i.remind??3)}">`)}${fld("Data needed per day, GB (for plan suggestions; 0 = voice only)",`<input name="needGB" type="number" step="any" min="0" value="${esc(i.needGB??"")}">`)}${fld("Active",`<select name="active"><option value="1" ${i.active!==false?"selected":""}>Yes</option><option value="0" ${i.active===false?"selected":""}>No (stop reminders)</option></select>`)}
  </div>${fld("Plan benefits (data, calls, SMS, OTT, speed…)",`<textarea name="benefits" rows="3">${esc(i.benefits)}</textarea>`)}`,
   onSubmit:async fd=>{const dv=J.billDivCheck(fd);if(dv)return dv;const n={...i,div:fd.div,name:String(fd.name||"").trim(),no:String(fd.no||"").trim(),provider:String(fd.provider||"").trim(),kind:fd.kind,plan:String(fd.plan||"").trim(),amt:+fd.amt||0,validity:+fd.validity||0,dueDay:+fd.dueDay||0,last:fd.last||"",lastTime:fd.lastTime||"",effFrom:fd.effFrom||"",effTime:fd.effTime||"",next:fd.next||"",nextTime:fd.nextTime||"",remind:fd.remind===""?3:+fd.remind,needGB:fd.needGB===""||fd.needGB===undefined?"":+fd.needGB,active:fd.active!=="0",benefits:String(fd.benefits||"").trim()};delete n.isNew;
    if(!n.name&&!n.no)return "Enter a name or a number.";if(n.kind==="pre"&&!n.last&&!n.next)toast("Saved — add the last recharge date to get the next date and reminder");
    if(n.kind!=="pre"&&!n.dueDay&&!n.next)toast("Saved — add the bill due day to get a reminder");
    const L=items().filter(x=>x.id!==n.id);L.push(n);await save(L);toast("Saved · "+(n.name||n.no));J.render?.()}})});
J.act("telDone",el=>{const i=items().find(x=>x.id===el.dataset.x);if(!i)return;const n=new Date();const hhmm=String(n.getHours()).padStart(2,"0")+":"+String(n.getMinutes()).padStart(2,"0");const cur=next(i),curT=nextT(i);
  J.drawer({title:"Record recharge · "+(i.name||i.no),submit:"Save recharge",body:`<p class="hint" style="margin-top:0">Current plan ${cur?"expires <b>"+fmtDate(cur)+(curT?", "+t12(curT):"")+"</b>":"has no expiry date yet"}. A recharge done before that may start <b>after</b> it (the operator queues it) or <b>immediately</b> — choose below; the new expiry is worked out from the start.</p><div class="form">
   ${fld("Recharge done on",`<input name="rd" type="date" value="${today()}">`)}${fld("Recharge time (optional)",`<input name="rt" type="time" value="${hhmm}">`)}
   ${fld("New plan starts",`<select name="mode"><option value="stack" ${cur&&cur>=today()?"selected":""}>After the current plan expires</option><option value="now" ${cur&&cur>=today()?"":"selected"}>Immediately (recharge date / time)</option><option value="custom">On a date I enter</option></select>`)}
   ${fld("Start date (only for “On a date I enter”)",`<input name="sd" type="date">`)}${fld("Start time (optional — use the operator's time if it shows one)",`<input name="st" type="time">`)}
   ${fld("Validity (days)",`<input name="validity" type="number" min="1" value="${esc(i.validity||28)}">`)}${fld("Plan amount ₹",`<input name="amt" type="number" step="any" min="0" value="${esc(i.amt||"")}">`)}${fld("Plan name",`<input name="plan" value="${esc(i.plan||"")}">`)}</div>`,
   onSubmit:async fd=>{const rd=fd.rd||today();let eff=rd,et=fd.rt||"";if(fd.mode==="stack"&&cur){eff=cur;et=curT||""}else if(fd.mode==="custom"){if(!fd.sd)return "Enter the start date.";eff=fd.sd;et=fd.st||""}
    const v=+fd.validity||+i.validity||28;const h=arr(i.hist).concat([{rd,rt:fd.rt||"",from:eff,ft:et,days:v,amt:+fd.amt||0,plan:fd.plan||"",exp:addD(eff,v)}]).slice(-24);
    const L=items().map(x=>x.id===i.id?{...x,last:rd,lastTime:fd.rt||"",effFrom:eff,effTime:et,next:"",nextTime:"",validity:v,amt:+fd.amt||x.amt,plan:String(fd.plan||"").trim()||x.plan,hist:h}:x);await save(L);toast("Recharge saved · expires "+fmtDate(addD(eff,v))+(et?", "+t12(et):""));J.render?.()}})});
/* Bills for postpaid, broadband and fibre: one record per bill (bill date, cycle, amount payable, due date, account no.) with its PDF, kept in
   meta/telbill-<connection id> (the PDF in its docs). It posts nothing: the payment on the bank / card statement is the expense, tagged to the connection.
   Paid = a later bill shows the payment received (or carries no arrears), or a payment tagged to the connection (within ₹1) between the bill date and due + 20 days. */
const bdoc=id=>J.get("meta","telbill-"+id);
const billsOf=it=>arr(bdoc(it.id)?.bills).slice().sort((a,b)=>a.billDate<b.billDate?1:-1);
const rr=n=>Math.round((+n||0)*100)/100;
function paidInfo(it,b,list){const L=list||billsOf(it);const nx=L.filter(x=>x.billDate>b.billDate).sort((a,c)=>a.billDate<c.billDate?-1:1)[0];
  if(!(+b.amt>0))return {st:"nil",txt:"Nothing to pay"};
  if(b.paid&&b.paid.date)return {st:"paid",txt:"Paid "+fmtDate(b.paid.date)+(b.paid.by?" · "+b.paid.by:"")};
  if(nx&&+nx.payRecv>=+b.amt-1)return {st:"paid",txt:"Paid · shown on "+fmtDate(nx.billDate)+" bill"};
  if(nx&&nx.payRecv===""&&+nx.amt<=+b.amt+1)return {st:"paid",txt:"Paid · no arrears on "+fmtDate(nx.billDate)+" bill"};
  const end=addD(b.due||b.billDate,20);const v=J.all("vouchers").find(v=>v.date>=b.billDate&&v.date<=end&&arr(v.lines).some(l=>l.s===it.svc&&l.dr>0&&Math.abs(l.dr-b.amt)<=1));
  if(v)return {st:"paid",txt:"Paid "+fmtDate(v.date)+(v.no?" · "+v.no:"")};
  if(nx)return {st:"unk",txt:"Payment not seen"};
  return b.due&&b.due<today()?{st:"over",txt:"Overdue since "+fmtDate(b.due)}:{st:"due",txt:"Due "+fmtDate(b.due)}}
async function addBill(itId,rec,file){const it=items().find(x=>x.id===itId);if(!it)throw new Error("Connection not found");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(rec.billDate||""))throw new Error("Enter the bill date.");if(rec.amt===""||rec.amt==null||isNaN(+rec.amt))throw new Error("Enter the amount payable (0 for a nil bill).");
  const id="telbill-"+it.id;if(!J.get("meta",id)){const d0={id,conn:it.id,bills:[],docs:[]};await J.store.put("meta",d0);J.S.c.meta.set(id,d0)}
  const old=arr(J.get("meta",id).bills).find(x=>x.billDate===rec.billDate);if(old&&!rec.replace)return {dup:true,b:old};
  let fid=old?.fid||"",drive=old?.drive||"",fname=old?.fname||"";
  if(file){await J.attachFiles("meta",id,[file],(it.name||it.no)+" bill "+fmtDate(rec.billDate));const dd=arr(J.get("meta",id)?.docs);const last=[...dd].reverse().find(x=>x.name===file.name)||dd[dd.length-1];fid=last?.fid||"";drive=last?.drive||"";fname=file.name}
  const b={billDate:rec.billDate,from:rec.from||"",to:rec.to||"",amt:rr(rec.amt),charges:rec.charges===""||rec.charges==null?"":rr(rec.charges),payRecv:rec.payRecv===""||rec.payRecv==null?"":rr(rec.payRecv),due:rec.due||"",acct:String(rec.acct||"").trim(),note:String(rec.note||"").trim(),fid,drive,fname,at:Date.now(),by:J.S.me?.name||J.S.me?.email||""};
  const cur=J.get("meta",id);const d={...cur,bills:[...arr(cur.bills).filter(x=>x.billDate!==b.billDate),b]};await J.store.put("meta",d);J.S.c.meta.set(id,d);
  const lt=billsOf(it)[0];if(lt&&(!it.last||lt.billDate>=it.last)){const L=items().map(x=>x.id===it.id?{...x,last:lt.billDate}:x);await save(L)}
  return {dup:false,b}}
J.telBillAdd=addBill;J.telBills=id=>{const it=items().find(x=>x.id===id);return it?billsOf(it).map(b=>({...b,status:paidInfo(it,b).txt})):[]};
const pdfBtn=(it,b)=>{if(!b.fid&&!b.drive&&!b.fname)return '<span class="muted">—</span>';const dd=arr(bdoc(it.id)?.docs);let i=dd.findIndex(x=>(b.fid&&x.fid===b.fid)||(b.drive&&x.drive===b.drive));if(i<0&&b.fname)i=dd.findIndex(x=>x.name===b.fname);return i<0?'<span class="muted">—</span>':`<button type="button" class="linkbtn" data-a="fileView" data-src="rec" data-x="${esc("meta|telbill-"+it.id)}" data-i="${i}" title="${esc(b.fname||"Bill PDF")}">PDF</button>`};
J.act("telBills",el=>{const it=items().find(x=>x.id===el.dataset.x);if(!it)return;const L=billsOf(it);const ro=J.readOnly?.();
  const chipS=s=>s.st==="paid"?"ok":s.st==="over"?"bad":s.st==="due"?"warn":s.st==="nil"?"":"warn";
  const rowsH=L.map(b=>{const s=paidInfo(it,b,L);return `<tr><td>${fmtDate(b.billDate)}</td><td>${b.from?fmtDate(b.from)+" – "+fmtDate(b.to):""}</td><td class="num">${money0(b.amt)}</td><td>${b.due?fmtDate(b.due):""}</td><td><span class="chip ${chipS(s)}">${esc(s.txt)}</span></td><td>${pdfBtn(it,b)}</td></tr>`}).join("");
  const last=L[0];const guessDate=last?addD(last.billDate,30):"";
  J.drawer({title:"Bills · "+(it.name||it.no),wide:true,submit:"Save bill",body:`<div class="tbl-wrap" style="max-height:44vh"><table class="sheet"><thead><tr><th>Bill Date</th><th>Bill Cycle</th><th class="num">Amount Payable</th><th>Due Date</th><th>Status</th><th>Bill</th></tr></thead><tbody>${rowsH||'<tr><td colspan="6" class="muted">No bills uploaded yet.</td></tr>'}</tbody></table></div>
   ${ro?"":`<h3 style="margin:14px 0 6px">Upload Bill</h3><p class="hint" style="margin-top:0">Attach the bill PDF and enter the figures printed on it (or in its e-mail). A bill already saved for the same bill date is not added twice.</p><div class="form">
   ${fld("Bill PDF",`<input type="file" name="billfile" accept="application/pdf,image/*">`)}${fld("Bill date",`<input name="billDate" type="date" value="${esc(guessDate)}">`)}${fld("Bill cycle from",`<input name="from" type="date">`)}${fld("Bill cycle to",`<input name="to" type="date">`)}
   ${fld("Amount payable ₹ (0 for a nil bill)",`<input name="amt" type="number" step="any" min="0" value="${esc(it.amt||"")}">`)}${fld("Due date",`<input name="due" type="date">`)}${fld("Payment received shown on this bill ₹ (optional)",`<input name="payRecv" type="number" step="any" min="0">`)}${fld("Account number",`<input name="acct" value="${esc(last?.acct||"")}">`)}${fld("Replace a bill already saved for this date",`<select name="replace"><option value="">No</option><option value="1">Yes</option></select>`)}</div>`}
   <p class="hint">${esc(KIND[it.kind]||"")} · ${esc(it.provider||"")} ${esc(it.no||"")}. Bills are kept for reference and reminders; the payment from the bank or card statement is the expense, tagged to this connection.</p>`,
   onSubmit:ro?null:async(fd,f)=>{const file=f.querySelector('input[name="billfile"]')?.files?.[0]||null;if(!file)return "Choose the bill PDF.";
    const r=await addBill(it.id,{billDate:fd.billDate,from:fd.from,to:fd.to,amt:fd.amt,due:fd.due,payRecv:fd.payRecv,acct:fd.acct,replace:!!fd.replace},file);
    if(r.dup)return "A bill dated "+fmtDate(fd.billDate)+" is already saved. Choose Replace = Yes to change it.";toast("Bill saved · "+fmtDate(r.b.billDate)+" · "+money0(r.b.amt));J.render?.()}})});
J.act("telBen",el=>{const i=items().find(x=>x.id===el.dataset.x);if(!i)return;const t=String(i.benefits||"").trim();let parts=t.split(/\s*(?:\n|;|·|\|)\s*/).filter(Boolean);if(parts.length<2)parts=t.split(/\s*,\s*/).filter(Boolean);
  const kv=[["Connection",i.name||""],["Number / ID",i.no||""],["Provider",i.provider||""],["Type",KIND[i.kind]||""],["Plan",i.plan||""],["Plan ₹",i.amt?money0(i.amt):""],[i.kind==="pre"?"Validity":"Bill Day",i.kind==="pre"?(+i.validity?i.validity+" days":""):(i.dueDay?"Day "+i.dueDay+" monthly":"")]];
  J.drawer({title:"Plan Benefits · "+(i.name||i.no),body:`<table class="sheet"><tbody>${kv.map(([k,v])=>`<tr><th style="width:140px">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>
   <h3 style="margin:14px 0 6px">Benefits</h3><table class="sheet"><thead><tr><th style="width:40px">#</th><th>Benefit</th></tr></thead><tbody>${parts.map((p,n)=>`<tr><td class="num">${n+1}</td><td>${esc(p)}</td></tr>`).join("")||'<tr><td colspan="2" class="muted">No benefits noted.</td></tr>'}</tbody></table>`})});
// Home reminders
J.telAlerts=()=>{const out=[];const t=today();let nop=0;
  for(const i of items().filter(x=>x.active!==false)){const lb=i.kind!=="pre"?billsOf(i)[0]:null;const ps=lb?paidInfo(i,lb):null;
    if(ps&&(ps.st==="due"||ps.st==="over")&&lb.due){const d=diff(t,lb.due);if(d<=Math.max(i.remind??3,7)){out.push({lvl:d<0?"bad":d<=1?"crit":"warn",text:(i.name||i.no)+(i.no&&i.name?" ("+i.no+")":"")+" "+(KIND[i.kind]||"").toLowerCase()+" — bill of "+fmtDate(lb.billDate)+" "+money0(lb.amt)+(d<0?" overdue since ":d===0?" due today ":" due ")+fmtDate(lb.due),go:"dues",tab:"tel",d:lb.due,amt:lb.amt,nm:(i.name||i.no)+" bill"})}continue}
    const n=next(i);if(!n){nop++;continue}const d=left(i);if(d<=(i.remind??3)){const w=i.kind==="pre"?"recharge":"bill";
    out.push({lvl:d<0?"bad":d<=1?"crit":"warn",text:(i.name||i.no)+(i.no&&i.name?" ("+i.no+")":"")+" "+(KIND[i.kind]||"").toLowerCase()+" — "+w+(d<0?" overdue since ":d===0?" due today ":" due ")+fmtDate(n)+(nextT(i)?", "+t12(nextT(i)):"")+(i.plan?" · "+i.plan:"")+(i.amt?" · "+money0(i.amt):""),go:"dues",tab:"tel",d:n,amt:null,nm:(i.name||i.no)+" "+w})}}
  const miss=conns().filter(c=>!items().some(i=>i.svc===c.id)).length+nop;
  if(miss)out.push({lvl:"warn",text:miss+" mobile / broadband connection"+(miss===1?" has":"s have")+" no plan or next recharge date — set them in Mobile & internet",go:"dues",tab:"tel",d:t,amt:null,nm:"Mobile & internet plans"});
  return out};
let k=0;const add=()=>{const m=J.MODS.find(x=>x.id==="dues");if(m&&J.duesAlerts){if(!m.tabs.some(t=>t[0]==="tel")){const i=m.tabs.findIndex(t=>t[0]==="subs");m.tabs.splice(i<0?m.tabs.length:i+1,0,["tel","Mobile & internet",vTel])}
  if(!J.duesAlerts._tel){const p=J.duesAlerts;J.duesAlerts=()=>[...p(),...J.telAlerts()];J.duesAlerts._tel=1}}else if(k++<50)setTimeout(add,200)};add();
})();
