/* Staff & Payroll → Terms of employment.
   One printable form per staff member, filled from the staff record: particulars, salary terms to tick
   (1-month deposit or not), leave & holiday conditions to tick, signatures. The signed copy is uploaded back
   as the acceptance document; the salary option the employee ticked is recorded on the profile. */
(()=>{
const J=window.J,{S,esc,fmtDate,today,toast}=J;const R=J.R,H=J.H;
const DOWS=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const DOC_CAT="Terms of employment — signed acceptance";
const biz=()=>J.settings().business||"JCGG";
const mask=(v,keep=4)=>{const d=String(v||"").replace(/[\s-]/g,"");return d?"X".repeat(Math.max(0,d.length-keep))+d.slice(-keep):""};
const money0=J.money0;
const box=`<span class="tk">&#9744;</span>`;
const active=()=>J.staffList().filter(s=>s.active!==false&&H.inService(s,today())).sort((a,b)=>String(a.code).localeCompare(String(b.code)));
const signed=s=>(s.docs||[]).filter(d=>/terms of employment/i.test(d.cat||"")).pop();
const TCSS=`.tk{font-size:15px;line-height:1;margin-right:6px;vertical-align:-2px}.opt{border:1px solid #999;border-radius:4px;padding:6px 8px;margin:6px 0}.opt b{font-size:12px}.ck li{list-style:none;margin:5px 0 5px -16px;padding-left:22px;text-indent:-22px}.kv2{display:grid;grid-template-columns:1fr 1fr;gap:0}.kv2 table{margin:0}.thumb{border:1px solid #333;width:120px;height:90px;text-align:center;font-size:10px;color:#555;padding-top:70px}.sig4{display:grid;grid-template-columns:1fr 1fr 1fr 120px;gap:18px;margin-top:34px;align-items:end}.sig4 div.l{border-top:1px solid #333;padding-top:4px;text-align:center}.hc{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:3px;vertical-align:-1px}.hol3{columns:2;column-gap:14px;font-size:10.5px}.hol3 div{break-inside:avoid;padding:1px 0}.small{font-size:10px;color:#444}`;

const shiftText=s=>{const sal=s.sal||{};const sh=R.rules().shifts[sal.shift];if(sh)return `${esc(sh.label)} · ${sh.segs.map(x=>x.join("–")).join(" & ")}`;return sal.start?`${esc(sal.start)}${sal.end?"–"+esc(sal.end):""}${sal.rest?" (rest "+esc(sal.rest)+")":""}`:"As assigned by management"};
const woText=s=>{const t=today();const w=s.sal?.weekOff;const base=w===""||w==null?"None assigned yet":DOWS[+w];
  return R.inWait(s,t)?`${base} — no weekly off until ${fmtDate(R.woFrom(s,t))} (waiting period)`:base};
const holList=()=>{const t=today(),end=J.iso((d=>{d.setFullYear(d.getFullYear()+1);return d})(J.parseISO(t)));
  return (J.homeHolidays?J.homeHolidays():[]).filter(h=>/[NS]/.test(h[2])&&h[0]>=t&&h[0]<=end&&![0,5,6].includes(J.parseISO(h[0]).getDay())).map(h=>`<div>${fmtDate(h[0])} ${DOWS[J.parseISO(h[0]).getDay()].slice(0,3)} — ${esc(h[1])} <span class="small">(${/N/.test(h[2])&&/S/.test(h[2])?"Central + WB":/N/.test(h[2])?"Central":"West Bengal"})</span></div>`).join("")};

J.termsHtml=s=>{const r=R.rules(),st=J.settings(),cur=H.current(s)||{},n=H.stints(s).length,sal=s.sal||{};const B=esc(biz());const gross=H.salaryOn(s,today())||+sal.gross||0;
  const basis=sal.basis==="30_days"?"30-day month":"calendar days in the month";const ver=R.pol().ver;const ref=(cur.code||s.code||"")+"/T/"+today().replace(/-/g,"");
  const row=(a,b)=>`<tr><th style="width:38%">${a}</th><td>${b||'<span class="muted">—</span>'}</td></tr>`;
  const i=(()=>{let k=0;return t=>`<h2>${++k}. ${t}</h2>`})();
  return `<div class="hd"><div><h1>${B} — Terms of Employment &amp; Acceptance</h1><div class="sub">Ref ${esc(ref)} · Staff Policies &amp; Rules v${ver} · issued ${fmtDate(today())}</div></div><div class="sub" style="text-align:right"><b>${esc(cur.code||s.code||"")}</b><br>${esc(s.name)}</div></div>
  ${i("Employee particulars")}<div class="kv2"><table><tbody>${row("Employee code",esc(cur.code||s.code))}${row("Full name",esc(s.name))}${row("Father's name",esc(s.father))}${row("Date of birth",s.dob?fmtDate(s.dob):"")}${row("Phone",esc([s.phone,s.phone2].filter(Boolean).join(" / ")))}${row("Current address",esc(s.address))}${row("Permanent address",esc(s.permAddress))}</tbody></table>
  <table><tbody>${row("Department",esc(s.dept))}${row("Designation",esc(s.desig))}${row(n>1?"Rejoining date":"Joining date",cur.join?fmtDate(cur.join)+(n>1?` (rejoining no. ${n-1})`:""):"")}${row("Aadhaar",esc(mask(s.aadhaar)))}${row("PAN",esc(s.pan))}${row("Bank",esc([s.bankName,s.bankAc?"A/c "+mask(s.bankAc):"",s.ifsc].filter(Boolean).join(" · ")))}${row("Emergency contact",esc(s.emergency||s.altContact))}</tbody></table></div>
  ${i("Salary")}<table><tbody>${row("Monthly gross salary",`<b>${money0(gross)}</b>`)}${sal.basic||sal.hra||sal.da?row("Break-up",["Basic "+money0(+sal.basic||0),sal.hra?"HRA "+money0(+sal.hra):"",sal.da?"DA "+money0(+sal.da):""].filter(Boolean).join(" · ")):""}${row("Daily rate","Monthly gross ÷ "+basis+(gross?` (about ${money0(gross/30)} on a 30-day month)`:""))}${row("Statutory deductions",[sal.pf?"PF 12%":"",sal.esic?"ESIC 0.75%":"",sal.pt===true?"Professional Tax (WB slabs)":"",+sal.tds?"TDS "+money0(+sal.tds)+"/month":""].filter(Boolean).join(" · ")||"None at present")}</tbody></table>
  <p><b>Salary terms — the employee ticks ONE option:</b></p>
  <div class="opt">${box}<b>Option A — 1-Month Salary Deposit</b><ul><li>One month's salary is built up as a deposit from net overtime and weekly-off pay (not from the salary itself) and held by the employer.</li><li>A salary advance may be drawn only up to the salary already earned in the current month. The deposit itself can never be drawn as an advance.</li><li>Eligible for perks and benefits.</li><li>The deposit is paid out only when the employee resigns and completes a full one-month notice. Without a served notice it is forfeited and transferred to Staff Welfare at the year end.</li></ul></div>
  <div class="opt">${box}<b>Option B — No 1-Month Deposit</b><ul><li>Salary is paid on the <b>15th of the following month</b>; when the 15th is a Saturday or Sunday, on the following Monday.</li><li>Not eligible for any salary advance, and not eligible for perks or benefits — permanently.</li></ul></div>
  ${i("Working hours, weekly off and attendance")}<table><tbody>${row("Shift",shiftText(s))}${row("Weekly off",woText(s))}${row("Waiting period for weekly off",`First joining: no weekly off for the first <b>${r.woFirstDays} days</b>. Rejoining: the first <b>${r.woRejoinDays} days</b>.`)}${row("Overtime",`Time worked beyond <b>${r.otAfter} hours</b> a day (rest break excluded); every ${r.otAfter} hours of overtime = one day's pay.`)}${row("Work on weekly off","Paid at double the daily rate (1 day for the weekly off + 1 day for working).")}</tbody></table>
  <p style="margin:2px 0">Late arrival is deducted per day as follows:</p><table><thead><tr><th>Delay in reporting</th><th>Deduction</th></tr></thead><tbody>${R.slabRows()}</tbody></table>
  <h2 class="pb">4. Leave and holiday conditions — the employee ticks each line</h2><ul class="ck">
   <li>${box}No holiday or leave of any type is allowed on a <b>Friday, Saturday or Sunday</b>, or on any <b>State (West Bengal) or Central Government holiday</b> (list below).</li>
   <li>${box}Exceptions only for a <b>medical emergency</b> (a doctor's prescription must be submitted) or a <b>death in the family</b> (a cremation photo showing the date and time must be submitted).</li>
   <li>${box}Leave or absence on these days without approval and proof is deducted as <b>2 days' salary</b> — the day of absence plus one extra day, the same rate as the extra day paid for working on a weekly off.</li>
   <li>${box}A <b>half-day</b> on these days is deducted as management decides: ½ day, 1 day or 1½ days.</li>
   <li>${box}When a Government holiday falls on my weekly off, I will not take that weekly off without prior permission; I will be given an alternate day off instead.</li>
   <li>${box}Friday, Saturday and Sunday cannot be my weekly off. A weekly off may be exchanged within the same week only with management's approval.</li>
   <li>${box}Attendance is recorded by punch-in and punch-out; every day of service counts as Present unless marked otherwise. Absence on other days is unpaid; a half-day is paid at half the daily rate.</li></ul>
  <p style="margin:6px 0 2px"><b>State / Central Government holidays falling Monday–Thursday in the next 12 months</b> <span class="small">(every Friday, Saturday and Sunday is restricted as well)</span></p><div class="hol3">${holList()||'<div class="muted">No holidays listed.</div>'}</div>
  ${(()=>{let k=4;const h=t=>`<h2>${++k}. ${t}</h2>`;return `${h("Advances, loans and settlement")}<ul><li>Advances and staff loans are kept in separate ledgers in my name and recovered from salary as agreed (advance: from the next salary or agreed instalments; loan: fixed monthly EMI).</li><li>Every payment, part-payment and advance is recorded with its date and amount. A payment made up to the 15th of a month settles the previous month's salary; a payment after the 15th is an advance for the next month.</li><li>On leaving, dues are settled after recovering any advance or loan balance. One month's notice is required.</li></ul>
  ${h("Declaration")}<p>I, <b>${esc(s.name)}</b> (${esc(cur.code||s.code||"")}), have read — or have had read out to me in a language I understand — these terms and the ${B} Staff Policies &amp; Rules (version ${ver}). I have ticked the salary option I choose and each leave and holiday condition above, and I accept them as my terms of employment.</p>`})()}
  <div class="sig4"><div class="l">Employee signature</div><div class="l">Date</div><div class="l">For ${B} — Authorised signatory</div><div class="thumb">Left thumb impression</div></div>
  <div class="sig4" style="grid-template-columns:1fr 1fr 1fr 120px;margin-top:28px"><div class="l">Witness name &amp; signature</div><div class="l">Received back on</div><div class="l">Uploaded to app by</div><div></div></div>`};

const printFor=async list=>{if(!list.length){toast("No staff selected");return}
  J.printDoc(list.length===1?"Terms of employment — "+list[0].name:"Terms of employment — all staff",`<style>${TCSS}</style>`+list.map((s,k)=>`<div class="${k?"pb":""}">${J.termsHtml(s)}</div>`).join(""));
  for(const s of list){const cur=J.get("accounts",s.id);if(cur)await J.store.put("accounts",{...cur,termsPrinted:today()}).catch(()=>{})}
  try{const p=R.pol();await J.store.put("meta",{...p,id:"staffPolicy",log:[...(p.log||[]),{at:Date.now(),by:S.me?.name||S.me?.email||"",what:"Printed terms of employment",to:list.map(x=>x.name).join(", "),ver:p.ver}]})}catch(e){}};

J.vTerms=()=>{const U=J.ui("terms",{sid:"",all:false});const L=U.all?J.staffList().sort((a,b)=>String(a.code).localeCompare(String(b.code))):active();if(!U.sid||!L.some(x=>x.id===U.sid))U.sid=L[0]?.id||"";const s=J.get("accounts",U.sid);
  const done=L.filter(x=>signed(x)).length;
  return `<div class="filters"><label class="f" style="margin:0;min-width:260px">Staff<select data-ui="terms.sid">${L.map(x=>`<option value="${x.id}" ${x.id===U.sid?"selected":""}>${esc(x.code||"")} · ${esc(x.name)}</option>`).join("")}</select></label>
   <label class="row" style="gap:4px"><input type="checkbox" data-ui="terms.all" ${U.all?"checked":""}> Include former staff</label>
   <span class="hint">${done}/${L.length} signed copies on file</span>
   <div class="row" style="margin-left:auto;flex-wrap:wrap"><button class="btn primary w" data-a="termsPrint" data-x="${U.sid}" ${s?"":"disabled"}>Print / PDF</button><button class="btn w" data-a="termsPrintAll">Print for all active staff (${active().length})</button></div></div>
  <section class="panel"><h2>Acceptance status</h2><div class="tbl-wrap"><table><thead><tr><th>Code</th><th>Name</th><th>Department › Designation</th><th>Salary option in app</th><th>Printed</th><th>Signed copy</th><th>Upload signed copy</th></tr></thead><tbody>
   ${L.map(x=>{const d=signed(x);return `<tr ${x.id===U.sid?'style="background:var(--wash)"':""}><td class="mono">${esc(x.code||"")}</td><td><button class="linkbtn" data-set="terms.sid=${x.id}">${esc(x.name)}</button></td><td>${esc(x.dept||"")} › ${esc(x.desig||"")}</td>
    <td>${x.deposit==="yes"?'<span class="chip ok">A · Deposit</span>':x.deposit==="no"?'<span class="chip warn">B · No deposit</span>':'<span class="chip plain">Not chosen</span>'}</td><td>${x.termsPrinted?fmtDate(x.termsPrinted):'<span class="muted">—</span>'}</td>
    <td>${d?`<a href="${esc(d.url||"#")}" target="_blank" rel="noopener" class="chip ok">✓ ${x.termsAcc?.at?fmtDate(x.termsAcc.at):"on file"}</a>`:'<span class="chip bad">Not received</span>'}</td>
    <td><div class="row" style="gap:4px;flex-wrap:nowrap"><select id="tm-opt-${x.id}" title="Salary option the employee ticked"><option value="">Ticked option…</option><option value="yes">A · Deposit</option><option value="no">B · No deposit</option></select><label class="btn small w" style="cursor:pointer">Upload<input type="file" accept="image/*,application/pdf" multiple data-ach="termsUp" data-x="${x.id}" style="display:none"></label></div></td></tr>`}).join("")||'<tr><td colspan="7" class="muted">No staff.</td></tr>'}</tbody></table></div>
   <p class="hint">Print the form, let the employee tick one salary option and every leave condition, and sign. Choose the option they ticked, then upload the signed pages: the copy is saved with their documents and the salary option is set on the profile.</p></section>
  ${s?`<section class="panel pb policy-doc terms-doc" style="max-width:900px"><style>.terms-doc ${TCSS.replace(/}(?=.)/g,"}.terms-doc ")}</style>${J.termsHtml(s)}</section>`:""}`};

J.act("termsPrint",el=>{const s=J.get("accounts",el.dataset.x);if(s)printFor([s]).then(()=>J.render())});
J.act("termsPrintAll",()=>printFor(active()).then(()=>J.render()));
J.act("termsOpen",el=>{J.setUI("terms.sid",el.dataset.x);J.closeDrawer();J.go("staff","terms")});
J.act("termsUp",async el=>{const sid=el.dataset.x;const fs=[...(el.files||[])];if(!fs.length)return;const opt=document.getElementById("tm-opt-"+sid)?.value;
  if(!opt){toast("First choose the salary option the employee ticked (A or B).");el.value="";return}
  const add=[];const ok=await J.safe(async()=>{for(const f of fs){const x=await J.fileSave(f,"files");add.push({...x,cat:fs.length>1?DOC_CAT+" (page "+(add.length+1)+")":DOC_CAT})}
    const cur=J.get("accounts",sid);const n={...cur,docs:[...(cur.docs||[]),...add],docsAt:Date.now(),deposit:opt,termsAcc:{at:today(),ver:R.pol().ver,opt,by:S.me?.name||S.me?.email||""}};
    if(opt==="yes"){n.holdElig=true;n.holdSince=cur.holdSince||today().slice(0,7)}
    await J.store.put("accounts",n)},"Signed terms saved — "+(opt==="yes"?"Option A · Deposit":"Option B · No deposit"));
  if(ok)J.render()});
})();
