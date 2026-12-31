/* Staff & Payroll → Attendance → Wi-Fi Attendance.
   The restaurant PC (attendance/pc) sees which linked staff phones are on the restaurant Wi-Fi and keeps each day in Google Drive through the
   owner's Apps Script (attendance/google.js). It works with this app closed; when the app opens it reads what is new from Drive.
   Trial (default): only shown beside the attendance of the app, nothing is changed. Live: finished days are filled in by themselves, never over a
   time typed by hand and never in a locked month. The files of a month are cleared a month after it ended, and only when its salary is paid.
   meta/wifiAtt (members only): {u: web address, kp: key of the PC, ks: key of this app, links: {phone: staff id or ""}, mode, from} */
(()=>{
const J=window.J,{S,esc,fmtDate,today,addDays,toast,fld,txt,uid}=J,R=J.R,H=J.H,AWAY=10;
const c0=()=>J.get("meta","wifiAtt")||{};const isAdmin=()=>!!S.me&&(S.me.owner||["Super Admin","Admin"].includes(J.myRole()));const sa=()=>!!S.me&&(S.me.owner||J.myRole()==="Super Admin");
const may=()=>S.ready&&S.mode==="cloud"&&isAdmin()&&!J.limited?.()&&!J.isCC?.()&&!J.readOnly?.();
const U=()=>J.ui("wfa",{d:""});let DAYS={},ALL=[],ST={},err="",at=0,busy=false,sv="";
const put=async p=>{const n={...c0(),id:"wifiAtt",...p};await J.store.put("meta",n);S.c.meta.set("wifiAtt",n);return n};
const call=async d=>{const c=c0();const r=await fetch(c.u,{method:"POST",body:JSON.stringify({k:c.ks,...d})});const j=await r.json();if(j.err)throw new Error(j.err);return j};
const shown=()=>!!document.querySelector('[data-ui="wfa.d"],[data-a="wfSetup"]')&&!document.getElementById("drawerForm");
const hm=m=>m==null?"":String(Math.floor(m/60)%24).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
/* 4 AM to 4 AM, like the PC */
const dayNow=()=>new Date(Date.now()+(330-240)*60000).toISOString().slice(0,10);

/* ---------- one person's day: first in, breaks over 10 minutes, last out; the longest break of 45 minutes or more is the rest between the two spells ---------- */
const read=(p,gaps)=>{const s=(p?.s||[]).filter(x=>x[0]!=null);if(!s.length)return null;const br=[];for(let i=1;i<s.length;i++)if(s[i-1][1]!=null&&s[i][0]-s[i-1][1]>AWAY)br.push([s[i-1][1],s[i][0]]);
  const end=s.at(-1)[1];const long=br.filter(b=>b[1]-b[0]>=45).sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0]||null;const rest=br.filter(b=>b!==long);
  return {in:s[0][0],out:end,here:end==null,br,long,rest,away:rest.reduce((t,b)=>t+b[1]-b[0],0),off:(gaps||[]).some(g=>g[1]-g[0]>AWAY&&g[1]>s[0][0]&&(end==null||g[0]<end+60))}};
J.wfRead=read;
const times=x=>x.long?{in:hm(x.in),out:hm(x.long[0]),in2:hm(x.long[1]),out2:hm(x.out)}:{in:hm(x.in),out:hm(x.out),in2:"",out2:""};J.wfTimes=times;
const recOf=(sid,d)=>J.get("attendance",d.slice(0,7))?.days?.[String(+d.slice(8))]?.[sid]||{};
const same=(a,b)=>["in","out","in2","out2"].every(k=>(a[k]||"")===(b[k]||""));

J.manualChip=r=>r?.mr?` <span class="chip warn" title="${esc((r.mr.n?r.mr.n+" · ":"")+(r.mr.by||"")+(r.mr.at?" · "+new Date(r.mr.at).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):""))}">Manual · ${esc(r.mr.r)}</span>`:"";

/* ---------- what the PC needs to know ---------- */
const staffDoc=()=>{const c=c0(),t=today();const L=J.staffList(true).filter(s=>{const k=H.current(s);return k&&!H.notYet(s)&&(!k.exit||k.exit>=addDays(t,-2))}).map(s=>({i:s.id,c:H.current(s).code||s.code||"",n:s.name,...(H.current(s).exit?{x:H.current(s).exit}:{})})).sort((a,b)=>a.c<b.c?-1:1);
  const o={staff:L,links:c.links||{}};let h=0;for(const ch of JSON.stringify(o))h=(h*31+ch.charCodeAt(0))|0;return {v:"s"+(h>>>0).toString(36),...o}};

/* ---------- read from Drive when the app opens, then every 10 minutes; every minute while this page is open, so a new phone shows at once ---------- */
J.wfSync=async force=>{const c=c0();if(busy||!c.u||!may()||(!force&&Date.now()-at<(shown()?50000:9.5*60000)))return;busy=true;
  try{if(!(await J.whenSynced(["accounts","meta","attendance"],60000)))return;const have={};for(const d in DAYS)have[d]=DAYS[d].v;const j=await call({op:"get",have});
    Object.assign(DAYS,j.days);ALL=j.all;for(const d in DAYS)if(!ALL.includes(d))delete DAYS[d];ST={...j.st,ago:j.st?.at?Math.max(0,Math.round((j.now-j.st.at)/60000)):null};sv=j.sv;err="";at=Date.now();
    const s=staffDoc();if(s.v!==sv){await call({op:"staff",data:s});sv=s.v}
    await fill();await clear()}
  catch(e){err=e.message||String(e);at=Date.now()-8*60000;console.warn("wifi attendance",e)}finally{busy=false;if(shown()&&!(document.activeElement?.closest?.("select,[data-ui=\"wfa.d\"]"))){const pick=[...document.querySelectorAll('select[id^="wf-"]')].map(x=>[x.id,x.value]);J.render();for(const [i,v] of pick){const x=document.getElementById(i);if(x)x.value=v}}}};
const use=async(L,why)=>{const by={};for(const [sid,d,x] of L){const m=d.slice(0,7),n=String(+d.slice(8));((by[m]??={})[n]??={})[sid]={s:R.isWeekOff(J.get("accounts",sid),d)?"WW":"P",...times(x),wf:1,auto:null,mr:null}}
  for(const m in by){await J.store.patch("attendance",m,{days:by[m]});await H.logChange?.(m,{type:"attendance",text:"Wi-Fi attendance "+why+": "+Object.entries(by[m]).map(([n,o])=>n+" ("+Object.keys(o).map(i=>J.get("accounts",i)?.name.split(" ")[0]).join(", ")+")").join("; ")}).catch(()=>{})}};
/* a day can be taken over when it is finished, not locked, and nobody typed a time by hand */
const open=(sid,d)=>{const r=recOf(sid,d);return d<dayNow()&&!J.monthLocked(d.slice(0,7),sid)&&(!r.s||r.auto||r.wf)};
async function fill(){const c=c0();if(c.mode!=="live")return;const L=[];for(const d in DAYS){if(d<c.from)continue;for(const [sid,p] of Object.entries(DAYS[d].x.p||{})){const x=read(p,DAYS[d].x.gaps);if(!x||x.here||x.off||!J.get("accounts",sid)||!open(sid,d))continue;if(!same(recOf(sid,d),times(x))||!recOf(sid,d).wf)L.push([sid,d,x])}}if(L.length)await use(L,"filled in")}
async function clear(){if(!sa())return;for(const m of [...new Set(ALL.map(d=>d.slice(0,7)))]){if(J.monthEnd(m)>=addDays(today(),-31)||J.payStatus?.(m)!=="PAID")continue;await call({op:"purge",m});ALL=ALL.filter(d=>d.slice(0,7)!==m);for(const d in DAYS)if(d.slice(0,7)===m)delete DAYS[d]}}
setTimeout(()=>{J.wfSync();setInterval(()=>J.wfSync(),60000)},25000);

/* ---------- the page ---------- */
const chip=(t,k)=>`<span class="chip ${k||"plain"}">${t}</span>`;
const reqs=()=>Object.entries(ST.req||{}).filter(([m])=>(c0().links||{})[m]===undefined);J.wfWaiting=()=>reqs().length;
/* An extender or second router can stand between the phones and the PC: then its own address comes for everybody. Signs: several codes or several devices on one address, or a
   fixed (maker's) address where phones today use a made-up one (second digit 2, 6, A or E). The last is only a hint: older phones have it too. */
const doubt=(m,q)=>q.also?.length||q.same>1?["bad","Not One Phone: "+(q.also?.length?"codes "+[...q.also,q.code].join(", ")+" came from this address":q.same+" devices share this address")]:!/^.[26ae]/i.test(m)?["warn","Check: maybe an extender or router, not a phone"]:null;J.wfDoubt=doubt;
function vWifi(){const c=c0();if(!isAdmin())return `<div class="panel"><div class="empty"><strong>Only for the Administrator</strong></div></div>`;
  if(!c.u)return `<div class="panel"><div class="empty"><strong>Not set up yet</strong><span>The restaurant PC notes when each staff phone joins and leaves the restaurant Wi-Fi.</span><span class="row" style="justify-content:center;gap:6px">${sa()?'<button class="btn primary" data-a="wfSetup">Set Up</button>':""}<button class="btn" data-a="wfMan" data-x="|${dayNow()}">Manual Entry</button></span></div></div>`;
  if(!at&&!err)setTimeout(()=>J.wfSync(true),50);
  const d=U().d||dayNow(),D=DAYS[d]?.x,live=c.mode==="live",on=ST.ago!=null&&ST.ago<=15,Q=reqs();const staff=J.staffList(true).filter(s=>H.inService(s,d)).sort((a,b)=>(H.current(a)?.code||"")<(H.current(b)?.code||"")?-1:1);const linked=new Set(Object.values(c.links||{}).filter(Boolean));
  const row=s=>{const p=D?.p?.[s.id],x=read(p,D?.gaps),r=recOf(s.id,d);const app=[[r.in,r.out],[r.in2,r.out2]].filter(a=>a[0]||a[1]).map(a=>(a[0]||"?")+"–"+(a[1]||"?")).join(", ")||(r.s?({P:"Present",A:"Absent",W:"Week off",H:"Half-day",L:"Leave",WW:"Worked on off",O:"—"})[r.s]||r.s:"");
    const st=!linked.has(s.id)?chip("Phone Not Linked"):!x?(d===dayNow()?chip("Not Seen Yet"):chip("Not Seen · Decide","warn")):x.here?chip("Here Now","ok"):x.off?chip("PC Was Off · Check","warn"):chip("Complete","ok");
    const t=x&&!x.here?times(x):null;return `<tr><td><b>${esc(s.name)}</b> <span class="hint mono">${esc(H.current(s)?.code||"")}</span></td><td class="num">${x?hm(x.in):""}</td><td>${x?.long?hm(x.long[0])+"–"+hm(x.long[1]):""}</td><td class="num">${x&&x.away?`<span title="${esc(x.rest.map(b=>hm(b[0])+"–"+hm(b[1])).join(", "))}">${x.away} min · ${x.rest.length}×</span>`:""}</td><td class="num">${x&&!x.here?hm(x.out):""}</td><td>${st}</td><td>${esc(app)}${r.wf?" "+chip("Wi-Fi","ok"):""}${J.manualChip(r)}</td><td style="white-space:nowrap">${t&&d<dayNow()&&!same(r,t)?(J.monthLocked(d.slice(0,7),s.id)?"🔒":`<button class="btn small" data-a="wfUse" data-x="${esc(s.id+"|"+d)}">Use Wi-Fi Times</button> `):""}${J.monthLocked(d.slice(0,7),s.id)?"":`<button class="btn small" data-a="wfMan" data-x="${esc(s.id+"|"+d)}">Manual</button>`}</td></tr>`};
  return `<div class="filters"><label class="f">Date<input type="date" data-ui="wfa.d" value="${d}" max="${dayNow()}"></label>${on?chip("Restaurant PC On · "+(ST.ago<2?"now":ST.ago+" min ago"),"ok"):chip(ST.ago==null?"Restaurant PC Not Connected Yet":"Restaurant PC Silent For "+(ST.ago<120?ST.ago+" min":Math.round(ST.ago/60)+" h"),"bad")}${chip(live?"Live From "+fmtDate(c.from):"Trial · Attendance Not Changed",live?"ok":"warn")}${err?chip("Drive: "+esc(err).slice(0,60),"bad"):""}<span class="row" style="margin-left:auto;gap:6px"><button class="btn small" data-a="wfMan" data-x="|${d}">Manual Entry</button><button class="btn small" data-a="wfNow">↻ Read Drive</button>${sa()?`<button class="btn small ${live?"":"primary"}" data-a="wfMode">${live?"Back To Trial":"Go Live"}</button><button class="btn small" data-a="wfPhones">Phones (${Object.keys(c.links||{}).length})</button><button class="btn small" data-a="wfSetup">Set Up</button>`:""}</span></div>
  ${D?.ipnew?`<div class="note">The restaurant PC got a new network address. Print the QR page again (Staff_QR.html on that PC), and fix the PC's address in the router.</div>`:""}
  ${Q.length?`<section class="panel"><h2>Phones Waiting For Approval</h2><div class="tbl-wrap"><table class="fit"><thead><tr><th>Asked</th><th>Code Typed</th><th>Phone</th><th>Staff</th><th></th></tr></thead><tbody>${Q.map(([m,q])=>{const g=staff.find(s=>new RegExp("-"+String(q.code).padStart(3,"0")+"(-[A-Z]+)?$").test(H.current(s)?.code||""));return `<tr><td>${esc(String(q.at||"").replace("T"," "))}</td><td class="mono">${esc(q.code)}</td><td><span class="mono">…${esc(m.slice(-5))}</span>${doubt(m,q)?" "+chip(esc(doubt(m,q)[1]),doubt(m,q)[0]):""}</td><td><select id="wf-${m.replace(/:/g,"")}"><option value="">Choose…</option>${staff.map(s=>`<option value="${s.id}" ${s===g?"selected":""}>${esc((H.current(s)?.code||"")+" · "+s.name)}</option>`).join("")}</select></td><td><button class="btn small primary" data-a="wfOk" data-x="${esc(m)}">Approve</button> <button class="btn small danger" data-a="wfNo" data-x="${esc(m)}">Refuse</button></td></tr>`}).join("")}</tbody></table></div>${Q.some(([m,q])=>doubt(m,q))?`<p class="hint">Approving an extender or router would count everybody behind it as one person. Let the phone join the main router's Wi-Fi (or set the extender to Access Point mode) and scan again; Refuse the old request.</p>`:""}</section>`:""}
  <div class="panel"><div class="tbl-wrap"><table class="fit"><thead><tr><th>Staff</th><th class="num">First In</th><th>Rest</th><th class="num">Away Over 10 Min</th><th class="num">Final Out</th><th>Wi-Fi Status</th><th>In The App Now</th><th></th></tr></thead><tbody>${staff.map(row).join("")||'<tr><td colspan="8" class="muted">Nobody in service on this day.</td></tr>'}</tbody></table></div></div>
  ${(D?.gaps||[]).length?`<p class="hint">Restaurant PC was off: ${D.gaps.map(g=>hm(g[0])+"–"+hm(g[1])).join(", ")}. These minutes count against nobody.</p>`:""}`}

J.act("wfNow",async()=>{await J.wfSync(true);toast(err?"Drive: "+err:"Read from Google Drive")});
/* ---------- manual entry: for one person or, after a power cut, for many; a reason is compulsory and stays on the day (rec.mr) ---------- */
const WHY=["Power Cut","Internet Down","Forgot To Switch On Wi-Fi","Phone Battery Dead","Phone Lost Or Changed","Phone Left At Home","Restaurant PC Was Off","Other"];
J.act("wfMan",el=>{if(!isAdmin())return;const [one,d]=el.dataset.x.split("|"),m=d.slice(0,7);const L=J.staffList(true).filter(s=>H.inService(s,d)&&!J.monthLocked(m,s.id)&&(!one||s.id===one)).sort((a,b)=>(H.current(a)?.code||"")<(H.current(b)?.code||"")?-1:1);if(!L.length)return toast("Nobody to enter on this day (locked, or not in service)");
  const t=(s,k,v)=>`<td><input type="time" name="${k}_${s.id}" value="${esc(v||"")}" aria-label="${k} of ${esc(s.name)}" style="width:auto"></td>`;
  J.drawer({title:"Manual Attendance · "+fmtDate(d),wide:true,submit:"Save Manual Attendance",body:`<div class="form">${fld("Reason",`<select name="why" id="f-why"><option value="">Choose the reason…</option>${WHY.map(w=>`<option>${w}</option>`).join("")}</select>`)}${fld("Note (needed for Other)",txt("note",""))}</div>
   <div class="tbl-wrap"><table class="fit"><thead><tr><th></th><th>Staff</th><th>In</th><th>Out</th><th>In Again</th><th>Final Out</th><th>Wi-Fi Saw</th></tr></thead><tbody>${L.map(s=>{const r=recOf(s.id,d),x=read(DAYS[d]?.x.p?.[s.id],[]),v=r.in?r:x?times(x):{};return `<tr><td><input type="checkbox" name="on_${s.id}" ${one?"checked":""} aria-label="Enter for ${esc(s.name)}"></td><td><b>${esc(s.name)}</b> <span class="hint mono">${esc(H.current(s)?.code||"")}</span></td>${t(s,"in",v.in)}${t(s,"out",v.out)}${t(s,"in2",v.in2)}${t(s,"out2",v.out2)}<td class="hint">${x?hm(x.in)+"–"+(x.here?"here":hm(x.out)):"—"}</td></tr>`}).join("")}</tbody></table></div><p class="hint">Without a rest, fill In and Out only. The reason stays on the day, and Wi-Fi times never replace a manual entry by themselves.</p>`,
  onSubmit:async fd=>{const why=fd.why,note=String(fd.note||"").trim();if(!why)return "Choose the reason.";if(why==="Other"&&!note)return "Write the reason in the note.";const on=L.filter(s=>fd["on_"+s.id]);if(!on.length)return "Tick at least one staff member.";const p={},n=String(+d.slice(8));
    for(const s of on){const v=Object.fromEntries(["in","out","in2","out2"].map(k=>[k,fd[k+"_"+s.id]||""]));if(!v.in)return "Enter the In time of "+s.name+".";if(!v.out&&d<dayNow())return "Enter the Out time of "+s.name+".";if(!!v.in2!==!!v.out2&&d<dayNow())return "Fill both In Again and Final Out of "+s.name+", or neither.";if(J.monthLocked(m,s.id))return "🔒 "+s.name+" is locked for this month.";
      p[s.id]={s:R.isWeekOff(s,d)?"WW":"P",...v,wf:null,auto:null,mr:{r:why,n:note.slice(0,120),by:S.me.name||S.me.email||"",at:Date.now()}}}
    await J.store.patch("attendance",m,{days:{[n]:p}});await H.logChange?.(m,{type:"attendance",date:d,text:"Manual attendance "+fmtDate(d)+" · "+why+(note?" ("+note+")":"")+": "+on.map(s=>s.name+" "+[p[s.id].in,p[s.id].out,p[s.id].in2,p[s.id].out2].filter(Boolean).join("–")).join(", ")}).catch(()=>{});if(m<=(H.lastClosedMonth?.()||""))H.syncSoon?.("manual attendance on "+fmtDate(d));toast("Manual attendance saved for "+on.length+" · "+why);setTimeout(()=>J.render(),200)}})});

J.act("wfUse",async el=>{const [sid,d]=el.dataset.x.split("|");const x=read(DAYS[d]?.x.p?.[sid],DAYS[d]?.x.gaps);if(!x||x.here||J.monthLocked(d.slice(0,7),sid))return;if(await J.safe(()=>use([[sid,d,x]],"used"),"Wi-Fi times taken into attendance"))J.render()});
const link=async(m,sid)=>{await put({links:{...(c0().links||{}),[m]:sid}});const s=staffDoc();await call({op:"staff",data:s});sv=s.v};
J.act("wfOk",async el=>{const m=el.dataset.x,sid=document.getElementById("wf-"+m.replace(/:/g,""))?.value;if(!sid)return toast("Choose the staff member");if(await J.safe(()=>link(m,sid),"Phone linked to "+(J.get("accounts",sid)?.name||"")+". The PC knows it within 10 minutes"))J.render()});
J.act("wfNo",async el=>{if(await J.safe(()=>link(el.dataset.x,""),"Refused"))J.render()});
J.act("wfPhones",()=>{if(!sa())return;const L=Object.entries(c0().links||{});J.drawer({title:"Linked Phones",submit:L.length?"Remove Ticked":"",body:`<p class="hint" style="margin:0 0 6px">Remove a phone that was changed or lost; the new phone is linked with the attendance QR.</p><div class="tbl-wrap"><table class="fit"><thead><tr><th></th><th>Phone</th><th>Staff</th></tr></thead><tbody>${L.map(([m,s])=>`<tr><td><input type="checkbox" name="${esc(m)}" aria-label="Remove"></td><td class="mono">…${esc(m.slice(-5))}</td><td>${s?esc(J.get("accounts",s)?.name||"?"):chip("Refused","bad")}</td></tr>`).join("")||'<tr><td colspan="3" class="muted">None yet.</td></tr>'}</tbody></table></div>`,
  onSubmit:L.length?async fd=>{const k={...(c0().links||{})};for(const [m] of L)if(fd[m])delete k[m];await put({links:k});const s=staffDoc();await call({op:"staff",data:s});sv=s.v;toast("Saved");J.render()}:undefined})});
J.act("wfMode",()=>{if(!sa())return;const live=c0().mode==="live";J.drawer({title:live?"Back To Trial":"Go Live",submit:live?"Back To Trial":"Go Live",body:live?"<p>Wi-Fi times stop going into attendance. What is already filled in stays.</p>":`<p>From the date below, each finished day is filled in by itself with the Wi-Fi times, and payroll uses them. A time typed by hand is never replaced, and locked months stay as they are. Anyone not seen is left for you to decide.</p><div class="form">${fld("Live From",`<input type="date" name="from" value="${dayNow()}">`)}</div>`,
  onSubmit:async fd=>{if(!live&&!fd.from)return "Choose the date.";await put(live?{mode:"trial"}:{mode:"live",from:fd.from});toast(live?"Trial again":"Live from "+fmtDate(fd.from));J.render();J.wfSync(true)}})});

/* ---------- set-up: the Google code with the fingerprints of the two keys, the web address, the code for the PC ---------- */
const rnd=()=>{const a=crypto.getRandomValues(new Uint8Array(24));return btoa(String.fromCharCode(...a)).replace(/\+/g,"-").replace(/\//g,"_")};
const sha=async t=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,"0")).join("");
J.wfGoogle=async()=>{let c=c0();if(!c.kp||!c.ks)c=await put({kp:rnd(),ks:rnd()});return (await (await fetch("attendance/google.js?"+Date.now())).text()).replace("__PC_SHA__",await sha(c.kp)).replace("__SUITE_SHA__",await sha(c.ks))};
const pcCode=()=>{const c=c0();return btoa(JSON.stringify({u:c.u,k:c.kp})).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")};
J.act("wfSetup",()=>{if(!sa())return;const c=c0();J.drawer({title:"Set Up Wi-Fi Attendance",wide:true,submit:"Save Web Address",body:`<div class="tbl-wrap"><table class="fit"><thead><tr><th>Step</th><th>Where</th><th>What</th><th></th></tr></thead><tbody>
  <tr><td>1</td><td>script.google.com</td><td>The Google part: keeps the attendance in your Google Drive</td><td><button type="button" class="btn small" data-a="wfCopyG">Copy Google Code</button></td></tr>
  <tr><td>2</td><td>Here</td><td>Paste its web address below and save</td><td>${c.u?chip("Connected","ok"):chip("Waiting","warn")}</td></tr>
  <tr><td>3</td><td>Restaurant PC</td><td>Download, unzip to C:\\JCGG-Attendance, open Setup.bat, paste the code</td><td><a class="btn small primary" href="attendance/JCGG_Attendance_PC.zip" download>Download</a> <button type="button" class="btn small" data-a="wfCopyP" ${c.u?"":"disabled"}>Copy Code</button></td></tr>
  <tr><td>4</td><td>Staff phones</td><td>Once only: scan QR 1 (Wi-Fi), then QR 2 and type the staff code (JCGG-043 or 043). After that In and Out come by themselves</td><td></td></tr>
  <tr><td>5</td><td>Here</td><td>Approve each phone once</td><td></td></tr></tbody></table></div>
  <div class="form">${fld("Web Address Of The Google Part",txt("u",c.u||"","https://script.google.com/macros/s/…/exec"))}</div><p class="hint">The code for the PC is private: it lets that PC save attendance, nothing else.</p>`,
  onSubmit:async fd=>{const u=String(fd.u||"").trim();if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u))return "The address starts with https://script.google.com/macros/s/ and ends with /exec";const c=c0();if(!c.ks)return "Copy the Google code first (step 1).";
    try{const j=await (await fetch(u,{method:"POST",body:JSON.stringify({k:c.ks,op:"hello"})})).json();if(j.err)return "Google part says: "+j.err+". Paste the code again and make a new version."}catch(e){return "The Google part does not answer. Check: Execute as Me, access Anyone."}
    await put({u,mode:c.mode||"trial"});at=0;toast("Connected to Google Drive");setTimeout(()=>{J.render();J.wfSync(true)},300)}})});
const copy=async t=>{try{await navigator.clipboard.writeText(t);return true}catch(e){return false}};
J.act("wfCopyG",async()=>{toast(await copy(await J.wfGoogle())?"Google code copied":"Copy failed")});
J.act("wfCopyP",async()=>{toast(await copy(pcCode())?"Code for the PC copied. Paste it only in Setup.bat":"Copy failed")});

const st=J.MODS.find(m=>m.id==="staff");if(st&&!st.tabs.some(t=>t[0]==="wifiatt")){const i=st.tabs.findIndex(t=>t[0]==="empatt");st.tabs.splice(i+1,0,["wifiatt","Wi-Fi Attendance",vWifi])}
})();
