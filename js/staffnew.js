/* Staff & Payroll — New Staff Entry rules (Dec 2026):
   Department → Designation (dependent list, add-new on both) · Aadhaar XXXX-XXXX-XXXX · caps on PAN / Voter / Ration / DL / IFSC ·
   account number kept as text (leading zeros stay) · weekly-off popup with everyone's current offs ·
   restricted days (Fri, Sat, Sun, State/Central Govt holidays) with proof popup and 2-day cut ·
   holiday on the weekly off → alternate day owed · 1-month salary deposit terms (advance cap, perks, 15th pay day). */
(()=>{
const J=window.J,{S,esc,fmtDate,today,addDays,toast}=J;const R=J.R;
const DOWS=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
// ---------- restricted days ----------
R.govHol=date=>{const L=J.homeHolidays?J.homeHolidays():[];const h=L.find(x=>x[0]===date&&/[NS]/.test(x[2]));return h?h[1]:""};
R.restricted=date=>{const g=R.govHol(date);if(g)return "Govt holiday ("+g+")";const d=J.parseISO(date).getDay();return d===5||d===6||d===0?DOWS[d]:""};
R.REST_DOW=[5,6,0];
// govt holidays that fell on the person's weekly off (from NEW_FROM) and still need an alternate day
R.compOwed=(s,upto=today())=>{if(!R.hasWO(s))return [];const L=(J.homeHolidays?J.homeHolidays():[]).filter(x=>/[NS]/.test(x[2])&&x[0]>=R.NEW_FROM&&x[0]<=addDays(upto,7)).map(x=>x[0]);if(R.REST_DOW.includes(+s.sal.weekOff))for(let d=R.NEW_FROM;d<=addDays(upto,7);d=addDays(d,1))if(J.parseISO(d).getDay()===+s.sal.weekOff)L.push(d);
  return [...new Set(L)].sort().filter(h=>!R.inWait(s,h)&&R.scheduledOffIn(s,h)===h&&!(s.woPerm||{})[h]&&!(s.compOff||{})[h])};
// salary day for staff on "No 1-Month Deposit": the 15th of the next month, moved to Monday if it is a Saturday or Sunday
R.payDay=(s,m)=>{if(s?.deposit!=="no")return "";const d=J.parseISO(m+"-01");d.setMonth(d.getMonth()+1);d.setDate(15);const w=d.getDay();if(w===6)d.setDate(17);if(w===0)d.setDate(16);return J.iso(d)};
J.DEP_OMIT=["Owner","Restaurant Management","Housekeeping & Utility"];J.depDefault=dept=>J.DEP_OMIT.includes(dept)?"omit":"yes";
J.depositText=s=>s?.deposit==="omit"?"O · Omitted — not under the 1-month deposit scheme":s?.deposit==="yes"?"1-month salary deposit · advance up to salary earned this month · perks":s?.deposit==="no"?"No 1-month deposit · salary on the 15th (Monday if weekend) · no advance, no perks":"Old terms (deposit not set)";

// ---------- Department → Designation ----------
const DEF={"Kitchen (Main / Curry)":["Head Chef","Chef","Cook","Commis","Kitchen Helper"],"Tandoor & Grill":["Tandoor Chef","Tandoor Helper"],"Service (Captains & Stewards)":["Captain","Steward","Waiter"],"Cashier & Billing":["Cashier","Billing Executive"],"Housekeeping & Utility":["Housekeeping","Dishwasher","Utility Helper","Security Guard"],"Restaurant Management":["Manager","Supervisor","Accountant"],"Owner":["Owner","Partner"]};
const map=()=>{const m={};const add=(d,x)=>{if(!d)return;(m[d]??=new Set());if(x)m[d].add(x)};
  for(const [d,l] of Object.entries(DEF))for(const x of l)add(d,x);
  for(const [d,l] of Object.entries(J.settings().staffDesig||{}))for(const x of l||[])add(d,x);add("","");
  for(const s of (J.staffList?J.staffList(true):[]))add(s.dept,s.desig);delete m[""];return m};
J.sdDepts=()=>Object.keys(map()).sort();
J.sdDesigs=d=>[...(map()[d]||[])].sort();
const desigOpts=(d,sel)=>{const l=d?J.sdDesigs(d):[];if(sel&&!l.includes(sel))l.unshift(sel);return `<option value="">${d?"Choose designation…":"Choose the department first"}</option>${l.map(x=>`<option ${x===sel?"selected":""}>${esc(x)}</option>`).join("")}${d?'<option value="__new">+ Add new designation…</option>':""}`};
J.sdDeptDesigHtml=(s)=>{const dd=J.sdDepts();if(s.dept&&!dd.includes(s.dept))dd.unshift(s.dept);
  return J.fld("Department",`<select name="dept" id="f-dept" data-ach="sdDept" required><option value="">Choose department…</option>${dd.map(x=>`<option ${x===s.dept?"selected":""}>${esc(x)}</option>`).join("")}<option value="__new">+ Add new department…</option></select><input name="deptNew" id="f-deptNew" placeholder="New department name" hidden style="margin-top:4px">`)
   +J.fld("Designation",`<select name="desig" id="f-desig" data-ach="sdDesig" ${s.dept?"":"disabled"}>${desigOpts(s.dept,s.desig)}</select><input name="desigNew" id="f-desigNew" placeholder="New designation name" hidden style="margin-top:4px">`)};
J.act("sdDept",el=>{const nw=document.getElementById("f-deptNew"),ds=document.getElementById("f-desig");const v=el.value;const dp=document.getElementById("f-deposit");if(dp&&v&&v!=="__new"&&dp.value!=="no"&&dp.value!==""){dp.value=J.depDefault(v)}if(nw){nw.hidden=v!=="__new";if(v==="__new")nw.focus()}
  if(ds){ds.disabled=!v;ds.innerHTML=v==="__new"?`<option value="">Type the designation below</option><option value="__new" selected>+ Add new designation…</option>`:desigOpts(v,"");const dn=document.getElementById("f-desigNew");if(dn)dn.hidden=v!=="__new"}});
J.act("sdDesig",el=>{const nw=document.getElementById("f-desigNew");if(nw){nw.hidden=el.value!=="__new";if(el.value==="__new")nw.focus()}});
const tc=x=>String(x||"").trim().replace(/\s+/g," ").replace(/\b([a-z])/g,(m,c)=>c.toUpperCase());
// resolves the two dropdowns (with add-new) on save; remembers new names in Settings
J.sdResolve=async fd=>{let dept=fd.dept==="__new"?tc(fd.deptNew):fd.dept||"";let desig=fd.desig==="__new"?tc(fd.desigNew):fd.desig||"";
  if(!dept)return {err:"Choose the department."};if(!desig)return {err:"Choose the designation for "+dept+"."};
  if(!J.sdDesigs(dept).includes(desig)){const cur=J.get("meta","settings")||{id:"settings"};const sd={...(cur.staffDesig||{})};sd[dept]=[...new Set([...(sd[dept]||[]),desig])];await J.store.put("meta",{...cur,id:"settings",staffDesig:sd})}
  return {dept,desig}};

// ---------- identity & bank formatting ----------
J.fmtAadhaar=v=>{const d=String(v||"").replace(/\D/g,"").slice(0,12);return d.replace(/(\d{4})(?=\d)/g,"$1-")};
J.sdIdErr=fd=>{const a=String(fd.aadhaar||"").replace(/\D/g,"");if(a&&a.length!==12)return "Aadhaar must have 12 digits (it has "+a.length+").";
  if(fd.ifsc&&!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(fd.ifsc).trim().toUpperCase()))return "IFSC should be 11 characters like KKBK0001234.";
  if(fd.pan&&!/^[A-Z]{5}\d{4}[A-Z]$/.test(String(fd.pan).trim().toUpperCase()))return "PAN should be 10 characters like ABCDE1234F.";
  if(fd.bankAc&&!/^[0-9A-Za-z]+$/.test(String(fd.bankAc).trim()))return "Account number: digits (and letters) only, no spaces.";return ""};
const CAPS=["pan","voter","ration","dl","ifsc"];
document.addEventListener("input",e=>{const el=e.target;if(!el?.name||!el.closest?.("#drawerForm"))return;
  if(el.name==="aadhaar"&&el.id==="f-aadhaar"){const p=el.selectionStart,before=el.value.length;el.value=J.fmtAadhaar(el.value);const q=Math.max(0,p+(el.value.length-before));try{el.setSelectionRange(q,q)}catch(_){}}
  else if(CAPS.includes(el.name)){const p=el.selectionStart;el.value=el.value.toUpperCase().replace(/\s+/g,"");try{el.setSelectionRange(p,p)}catch(_){}}
  else if(el.name==="bankAc"){el.value=el.value.replace(/\s+/g,"")}},true);
J.sdIdHtml=s=>{const t=(n,l,v,ph,extra="")=>J.fld(l,`<input name="${n}" id="f-${n}" value="${esc(v||"")}" placeholder="${ph||""}" ${extra}>`);
  return t("aadhaar","Aadhaar",J.fmtAadhaar(s.aadhaar),"XXXX-XXXX-XXXX",'inputmode="numeric" maxlength="14" autocomplete="off"')+t("pan","PAN",String(s.pan||"").toUpperCase(),"ABCDE1234F",'maxlength="10" style="text-transform:uppercase" autocapitalize="characters"')+t("voter","Voter ID",String(s.voter||"").toUpperCase(),"","style=\"text-transform:uppercase\" autocapitalize=\"characters\"")+t("ration","Ration card",String(s.ration||"").toUpperCase(),"","style=\"text-transform:uppercase\" autocapitalize=\"characters\"")+t("dl","Driving licence",String(s.dl||"").toUpperCase(),"","style=\"text-transform:uppercase\" autocapitalize=\"characters\"")
   +t("bankName","Bank name",s.bankName)+t("bankAc","Account no.",s.bankAc==null?"":String(s.bankAc),"Leading zeros are kept",'inputmode="numeric" autocomplete="off"')+t("branch","Branch",s.branch)+t("ifsc","IFSC",String(s.ifsc||"").toUpperCase(),"KKBK0001234",'maxlength="11" style="text-transform:uppercase" autocapitalize="characters"')+t("upi","UPI ID",s.upi)};

// ---------- weekly-off picker: popup with every active staff member's current off ----------
const pop=(html)=>{let b=document.getElementById("sdPop");if(b)b.remove();b=document.createElement("div");b.id="sdPop";b.className="drawer-bg";b.style.cssText="z-index:40;justify-content:center;align-items:center";b.innerHTML=`<div class="panel" role="dialog" aria-modal="true" style="max-width:min(920px,96vw);max-height:88vh;overflow:auto;padding:16px;background:var(--sheet)">${html}</div>`;b.addEventListener("click",e=>{if(e.target===b)b.remove()});document.body.appendChild(b);return b};
J.closeSdPop=()=>document.getElementById("sdPop")?.remove();
J.act("sdPopClose",()=>J.closeSdPop());
J.sdWOHtml=(s,isNew)=>{const cur=s.sal?.weekOff??"";const id=s.id;const rej=!isNew&&J.H.stints(s).length>1;const wait=isNew?(R.rules().woFirstDays||30):null;
  return J.fld("Weekly off",`<select name="weekOff" id="f-weekOff" data-sdwo="1">${[["","None (no weekly off)"],...DOWS.map((d,i)=>[String(i),d])].map(([v,l])=>{const bad=R.REST_DOW.includes(+v)&&v!=="";return `<option value="${v}" ${String(cur)===v&&!bad?"selected":""} ${bad?"disabled":""}>${l}${bad?" — restricted day":""}</option>`}).join("")}</select>
   <p class="hint" style="margin:2px 0 0"><button type="button" class="linkbtn" data-a="sdWOPop">See everyone's weekly off</button> · ${isNew?`New joinee: no weekly off for the first ${wait} days (re-joinee: ${R.rules().woRejoinDays} days).`:id&&R.inWait(s,today())?"No weekly off until "+fmtDate(R.woFrom(s,today()))+".":"Fri, Sat, Sun and govt holidays cannot be a weekly off."}</p>`)};
const woPop=()=>{const sel=document.getElementById("f-weekOff");const me=document.querySelector("#drawerForm [name=name]")?.value||"";const t=today();
  const act=J.staffList().filter(s=>s.active!==false&&(!J.H.stints(s).length||J.H.inService(s,t)));const by={};for(let i=0;i<7;i++)by[i]=[];const none=[],wait=[];
  for(const s of act){if(s.name===me)continue;if(R.inWait(s,t)){wait.push(s);continue}if(!R.hasWO(s)){none.push(s);continue}by[+s.sal.weekOff].push(s)}
  const order=[1,2,3,4,5,6,0];const max=Math.max(1,...order.map(i=>by[i].length));const nm=s=>`<div style="white-space:nowrap">${esc(s.name)}<span class="hint"> · ${esc(s.desig||s.dept||"")}</span></div>`;
  pop(`<div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">Weekly off of active staff</h2><button type="button" class="btn small" data-a="sdPopClose">Close</button></div>
   <p class="hint" style="margin:4px 0 10px">${act.length} active staff. Pick a day with fewer people off. Friday, Saturday and Sunday are restricted — no weekly off or leave.</p>
   <div class="tbl-wrap"><table><thead><tr>${order.map(i=>`<th style="text-align:center;${R.REST_DOW.includes(i)?"background:var(--wash);color:var(--bad)":""}">${DOWS[i]}<div class="hint">${by[i].length} off</div></th>`).join("")}</tr></thead>
   <tbody>${[...Array(max)].map((_,r)=>`<tr>${order.map(i=>`<td>${by[i][r]?nm(by[i][r]):""}</td>`).join("")}</tr>`).join("")}
   <tr>${order.map(i=>`<td style="text-align:center">${R.REST_DOW.includes(i)?'<span class="chip bad">Restricted</span>':`<button type="button" class="btn small primary" data-a="sdWOPick" data-x="${i}" ${sel?"":"disabled"}>Allot ${DOWS[i].slice(0,3)}</button>`}</td>`).join("")}</tr></tbody></table></div>
   <div class="grid2" style="margin-top:10px"><div><b>No weekly off (${none.length})</b>${none.map(nm).join("")||'<div class="muted">—</div>'}</div><div><b>In waiting period (${wait.length})</b>${wait.map(s=>`<div>${esc(s.name)} <span class="hint">· off from ${fmtDate(R.woFrom(s,t))}</span></div>`).join("")||'<div class="muted">—</div>'}</div></div>
   <div class="row" style="margin-top:10px"><button type="button" class="btn small" data-a="sdWOPick" data-x="" ${sel?"":"disabled"}>No weekly off for now</button></div>`)};
J.act("sdWOPop",()=>woPop());
J.act("sdWOPick",el=>{const sel=document.getElementById("f-weekOff");if(sel)sel.value=el.dataset.x;J.closeSdPop();toast(el.dataset.x===""?"No weekly off set":"Weekly off: "+DOWS[+el.dataset.x])});
document.addEventListener("mousedown",e=>{const el=e.target;if(el?.id==="f-weekOff"&&el.dataset.sdwo){e.preventDefault();woPop()}},true);

// ---------- restricted-day leave: proof popup, chip, deduction flag ----------
const OKP=["med","death","perm"];
const rzOn=(date,rec)=>!!rec&&date>=R.NEW_FROM&&["A","L","H"].includes(rec.s)&&!!R.restricted(date);
const HD={0.5:"½ day cut",1:"1 day cut",1.5:"1½ day cut"};
// leave / absence without proof or approval → full day + 1 extra day; half-day → the extra decided by management (total ½, 1 or 1½ day)
R.rzExtra=(s,date,rec)=>{if(!rzOn(date,rec))return {};if(rec.s==="H"){const hd=+rec.px?.hd||0;return {extra:hd>0.5?hd-0.5:0,pending:!hd}}return OKP.includes(rec.px?.k)?{}:{full:true}};
R.rzPenalised=(s,date,rec)=>{const x=R.rzExtra(s,date,rec);return !!(x.full||x.extra)};
J.rzChip=(s,date,rec)=>{if(!rzOn(date,rec))return "";const k=rec.px?.k;let cls,txt;
  if(rec.s==="H"){const hd=+rec.px?.hd||0;cls=hd?"ok":"warn";txt=hd?"✓ "+HD[hd]+" (management)":"⚠ Half-day · management to decide cut"}
  else{cls=OKP.includes(k)?"ok":"bad";txt=k==="med"?"📎 Prescription":k==="death"?"📎 Cremation photo":k==="perm"?"✓ Approved":"⚠ 2-day cut · add proof"}
  return `<div><button type="button" class="chip ${cls}" style="border:0;cursor:pointer;margin-top:2px" data-a="rzProof" data-x="${s.id}|${date}" title="${esc(R.restricted(date))}">${txt}</button></div>`};
J.restrictProof=(sid,date)=>{const s=J.get("accounts",sid);const m=date.slice(0,7),day=String(+date.slice(8));const rec=J.get("attendance",m)?.days?.[day]?.[sid]||{};const k=rec.px?.k||"none";const adm=R.isAdmin();
  if(rec.s==="H"){const hd=+rec.px?.hd||0;pop(`<form id="rzForm"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">Half-day on a restricted day</h2><button type="button" class="btn small" data-a="sdPopClose">Close</button></div>
   <p style="margin:6px 0"><b>${esc(s?.name||"")}</b> · ${fmtDate(date)} · ${esc(R.restricted(date))}</p>
   <p class="hint" style="margin:0 0 8px">A half-day on a Friday, Saturday, Sunday or Govt holiday is cut as management decides. Until it is ticked, only the normal ½ day is cut.</p>
   ${adm?`<div class="tbl-wrap"><table><thead><tr><th></th><th>Management decision</th><th class="num">Total days cut</th></tr></thead><tbody>${[0.5,1,1.5].map(v=>`<tr><td><input type="radio" name="rzhd" value="${v}" ${hd===v?"checked":""}></td><td>${HD[v]}</td><td class="num">${v}</td></tr>`).join("")}</tbody></table></div>
   <div class="row" style="margin-top:10px"><button type="button" class="btn primary" data-a="rzSave" data-x="${sid}|${date}">Save decision</button><span id="rzMsg" class="hint"></span></div>`:`<p class="note">${hd?"Decided: "+HD[hd]:"Waiting for an Administrator to decide the cut."}</p>`}</form>`);return}
  pop(`<form id="rzForm"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">Leave on a restricted day</h2><button type="button" class="btn small" data-a="sdPopClose">Close</button></div>
   <p style="margin:6px 0"><b>${esc(s?.name||"")}</b> · ${fmtDate(date)} · ${esc(R.restricted(date))}</p>
   <p class="hint" style="margin:0 0 8px">No holiday or leave is allowed on Friday, Saturday, Sunday or a State/Central Govt holiday. Leave or absence without proof or approval costs <b>2 days' salary</b> (the day + 1 extra day). A half-day is cut as management decides.</p>
   ${[["med","Medical emergency — doctor's prescription"],["death","Death case — cremation photo with visible date &amp; time stamp"],...(adm?[["perm","Approved by management"]]:[]),["none","No proof — deduct 2 days' salary"]].map(([v,l])=>`<label class="row" style="gap:6px;margin:4px 0"><input type="radio" name="rzk" value="${v}" ${k===v?"checked":""}> ${l}</label>`).join("")}
   <label class="f" style="margin-top:6px">Proof (photo or PDF)<input type="file" id="rzFile" accept="image/*,application/pdf"></label>${rec.px?.f?`<p class="hint">On file: ${esc(rec.px.f.name||"proof")} ${rec.px.f.url?`<a href="${esc(rec.px.f.url)}" target="_blank" rel="noopener">open</a>`:""}</p>`:""}
   <div class="row" style="margin-top:10px"><button type="button" class="btn primary" data-a="rzSave" data-x="${sid}|${date}">Save</button><span id="rzMsg" class="hint"></span></div></form>`)};
J.act("rzProof",el=>{const [sid,d]=el.dataset.x.split("|");J.restrictProof(sid,d)});
J.act("rzSave",async el=>{const [sid,date]=el.dataset.x.split("|");const m=date.slice(0,7),day=String(+date.slice(8));const msg=document.getElementById("rzMsg");
  const hdEl=document.querySelector("#rzForm [name=rzhd]");if(hdEl){const v=+document.querySelector("#rzForm [name=rzhd]:checked")?.value;if(!v){msg.textContent="Tick the deduction.";return}if(!R.isAdmin()){msg.textContent="Only an Administrator can decide.";return}if(J.monthLocked(m,sid)){msg.textContent="🔒 This month is locked.";return}
    const px={k:"hd",hd:v,by:S.me?.name||S.me?.email||"",at:Date.now()};if(await J.safe(()=>J.store.patch("attendance",m,{days:{[day]:{[sid]:{px}}}}),"Saved — "+HD[v])){Promise.resolve(J.H?.logChange?.(m,{type:"attendance",sid,date,text:(J.get("accounts",sid)?.name||"")+" · "+fmtDate(date)+" restricted-day half-day: "+HD[v]})).catch(()=>{});J.closeSdPop();J.render()}return}
  const k=document.querySelector("#rzForm [name=rzk]:checked")?.value;if(!k){msg.textContent="Choose one option.";return}
  if(J.monthLocked(m,sid)){msg.textContent="🔒 This month is locked.";return}
  const old=J.get("attendance",m)?.days?.[day]?.[sid]?.px||{};const fl=document.getElementById("rzFile")?.files?.[0];let f=old.k===k?old.f:null;
  if(fl){msg.textContent="Saving proof…";try{f=await J.fileSave(fl,"files")}catch(e){msg.textContent=e.message||"Could not save the file";return}}
  if((k==="med"||k==="death")&&!f){msg.textContent=k==="med"?"Attach the doctor's prescription.":"Attach the cremation photo showing the date and time.";return}
  const px={k,by:S.me?.name||S.me?.email||"",at:Date.now(),...(f?{f:{name:f.name,url:f.url||"",id:f.id||"",type:f.type||""}}:{})};
  if(await J.safe(()=>J.store.patch("attendance",m,{days:{[day]:{[sid]:{px}}}}),k==="none"?"Saved — 2 days' salary will be deducted":"Proof saved — no extra deduction")){
    Promise.resolve(J.H?.logChange?.(m,{type:"attendance",sid,date,text:(J.get("accounts",sid)?.name||"")+" · "+fmtDate(date)+" restricted-day leave: "+({med:"medical proof",death:"death-case proof",perm:"management permission",none:"no proof (2-day cut)"})[k]})).catch(()=>{});
    J.closeSdPop();J.render()}});

// ---------- salary advance: deposit terms ----------
J.advCheck=(sid,date,amt,editId)=>{const s=J.get("accounts",sid);if(!s||(s.deposit!=="yes"&&s.deposit!=="no"))return "";
  if(s.deposit==="no")return s.name+" is on “No 1-Month Deposit” — not eligible for salary advances.";
  const m=(date||today()).slice(0,7);if(!J.payCalc)return "";const c=J.payCalc(s,m,(J.get("payroll",m)||{}).ov?.[sid]||{});
  let drawn=J.movement?J.movement("adv-"+sid,m+"-01",J.monthEnd(m)).dr:0;const ev=editId&&J.get("vouchers",editId);if(ev)for(const l of ev.lines||[])if(l.a==="adv-"+sid)drawn-=l.dr;
  const room=Math.max(0,Math.floor(c.earned-drawn));if(amt>room+0.004)return `Advance is capped at the salary earned so far in ${J.monthLabel(m)}: earned ${J.money0(c.earned)}, already drawn ${J.money0(Math.max(0,drawn))}, available ${J.money0(room)}. The deposit cannot be drawn.`;return ""};
J.act("giveAdvChk",el=>{const sid=el.dataset.x;const s=J.get("accounts",sid);if(s?.deposit==="no"){toast(s.name+" is on “No 1-Month Deposit” — not eligible for salary advances.");return}J.run("giveAdv",sid)});
})();
