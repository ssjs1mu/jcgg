/* Staff & Payroll → Team: rejoining and joining day.
   • A joining or rejoining recorded for a later date waits (accounts.upJoin); on that day this file brings it into force by itself: new code, new salary,
     weekly off, shift and terms, and the card moves to Active.
   • Joining Check: from the joining day a popup asks whether the WhatsApp links were shared and the personal details are updated. It comes at
     every opening until both are ticked (accounts.joinChk[code]); it also waits on top of the Team page.
   • The WhatsApp links are the owner's own list in meta/staffJoin (members only, never in this public code). */
(()=>{
const J=window.J,{S,esc,fmtDate,today,toast,money0,fld,area}=J,H=J.H,FROM="2026-12-31";
const DOW=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const may=()=>S.ready&&!!S.me&&!J.limited?.()&&!J.isCC?.()&&!J.readOnly?.()&&["Super Admin","Admin","Manager"].includes(J.myRole())&&J.canSee("staff");
const cfg=()=>J.get("meta","staffJoin")||{};const links=()=>Array.isArray(cfg().links)?cfg().links:[];
const chk=s=>(s.joinChk||{})[H.current(s)?.code]||{};
/* joined on or after FROM, working, and not both ticked */
const pending=()=>J.staffList(true).filter(s=>{const c=H.current(s);if(!c||c.join<FROM||c.join>today()||(c.exit&&c.exit<today()))return false;const k=chk(s);return !(k.wa&&k.pd)});
J.joinPending=pending;
const soon=()=>J.staffList(true).map(s=>({s,u:H.upcoming(s)})).filter(x=>x.u).sort((a,b)=>a.u.join<b.u.join?-1:1);
const offTxt=(s,wo)=>wo===""||wo==null?"None":DOW[+wo];
const depTxt=d=>d==="yes"?"A · 1-month deposit":d==="no"?"B · No deposit":d==="omit"?"O · Omitted":"Not set";
const leaving=()=>J.staffList(true).map(s=>({s,c:H.leaving(s)})).filter(x=>x.c);
J.leaveText=d=>{const n=J.daysBetween(today(),d);return n<=0?"Last Day Today":n===1?"Last Day Tomorrow":"Last Day "+fmtDate(d)+" · "+n+" Days Left"};
J.joinBanner=()=>{const A=soon(),P=may()?pending():[],Q=leaving();if(!A.length&&!P.length&&!Q.length)return "";
  return `<section class="panel"><h2>${[(A.length||P.length)&&"Joining",Q.length&&"Leaving"].filter(Boolean).join(" & ")}</h2><div class="tbl-wrap"><table class="fit"><thead><tr><th>Name</th><th>Code</th><th>${Q.length?(A.length||P.length?"Joins / Last Day":"Last Day"):"Joins"}</th><th class="num">Salary</th><th>Weekly Off</th><th>Terms</th><th>Status</th></tr></thead><tbody>${P.map(s=>{const c=H.current(s),k=chk(s);return `<tr><td><b>${esc(s.name)}</b></td><td class="mono">${esc(c.code)}</td><td>${fmtDate(c.join)}</td><td class="num">${money0(H.salaryOn(s,today()))}</td><td>${offTxt(s,s.sal?.weekOff)}</td><td>${depTxt(s.deposit)}</td><td><button class="btn small primary" data-a="joinChk" data-x="${s.id}">Joining Check · ${[!k.wa&&"WhatsApp links",!k.pd&&"personal details"].filter(Boolean).join(", ")}</button></td></tr>`}).join("")}${[...A.map(({s,u})=>{const fresh=H.notYet(s),wo=fresh?s.sal?.weekOff:u.terms?.sal?.weekOff,dp=fresh?s.deposit:u.terms?.top?.deposit,ok=fresh?!!dp:!!u.terms;const h=`<tr><td><button class="linkbtn" data-a="staffProfile" data-x="${s.id}">${esc(s.name)}</button> <span class="chip ${fresh?"ok":"plain"}">${fresh?"New":"Rejoining"}</span></td><td class="mono">${fresh?"":esc(H.current(s)?.code||"")+" → "}<b>${esc(u.code)}</b></td><td>${fmtDate(u.join)}</td><td class="num">${money0(u.startSal)}</td><td>${ok?offTxt(s,wo):'<span class="chip bad">Not set</span>'}</td><td>${depTxt(dp)}</td><td><button class="btn small ${ok?"":"primary"}" data-a="${fresh?"editStaff":"staffRejoin"}" data-x="${s.id}">${ok?"Card Opens That Day · Edit":"Fill Weekly Off & Terms"}</button></td></tr>`;return {d:u.join,h}}),
   ...Q.map(({s,c})=>({d:c.exit,h:`<tr class="row-leave"><td><button class="linkbtn" data-a="staffProfile" data-x="${s.id}">${esc(s.name)}</button> <span class="chip bad">Leaving</span></td><td class="mono"><b>${esc(c.code)}</b></td><td>${fmtDate(c.exit)}</td><td class="num">${money0(H.salaryOn(s,today()))}</td><td>${offTxt(s,s.sal?.weekOff)}</td><td>${depTxt(s.deposit)}</td><td><button class="btn small danger" data-a="stintEdit" data-x="${s.id}|${H.stints(s).findIndex(x=>x.code===c.code)}">${J.leaveText(c.exit).replace(/^Last Day .* · /,"")} · Edit</button></td></tr>`}))].sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0).map(x=>x.h).join("")}</tbody></table></div></section>`};

/* ---------- the popup ---------- */
const close=()=>document.getElementById("joinPop")?.remove();
const digits=p=>{let d=String(p||"").replace(/\D/g,"");if(d.length===10)d="91"+d;return d.length>=11?d:""};
const msg=s=>{const c=H.current(s);const t=cfg().msg||"Namaste {name}, welcome to Joshi's Corner. Your staff code is {code}. Please join our WhatsApp groups:";return t.replace(/\{name\}/g,s.name.split(" ")[0]).replace(/\{code\}/g,c?.code||s.code||"")+"\n"+links().map(l=>(l.n?l.n+": ":"")+l.u).join("\n")};
J.joinCheck=id=>{const s=J.get("accounts",id);if(!s||!may())return;const c=H.current(s),k=chk(s);close();
  const has=re=>(s.docs||[]).some(d=>re.test(d.cat||""));const R=[["Phone",s.phone],["Emergency contact",s.emergency],["Current address",s.address],["Permanent address",s.permAddress],["Aadhaar",s.aadhaar?"On file"+(has(/aadhaar/i)?" · scan ✓":" · scan missing"):""],["PAN",s.pan?"On file"+(has(/pan card/i)?" · scan ✓":" · scan missing"):""],["Bank account",s.bankAc?"…"+String(s.bankAc).slice(-4)+(s.bankName?" · "+s.bankName:""):""],["Photo",s.img?"On file":""]];
  const w=digits(s.phone);const el=document.createElement("div");el.id="joinPop";el.className="drawer-bg";el.style.cssText="z-index:39;justify-content:center;align-items:center";
  el.innerHTML=`<div class="panel" role="dialog" aria-modal="true" aria-label="Joining check" style="width:min(720px,96vw);max-height:92vh;overflow:auto;padding:16px;background:var(--sheet)">
   <div class="row" style="gap:12px;flex-wrap:nowrap"><span class="avatar" style="width:58px;height:58px;font-size:19px">${s.img?`<img src="${esc(s.img)}" alt="">`:esc(J.initials(s.name))}</span><div style="flex:1"><h2 style="margin:0">${c.join===today()?"Joins Today":"Joined "+fmtDate(c.join)} · ${esc(s.name)}</h2><div><b class="mono">${esc(c.code)}</b> · ${esc([c.desig,c.dept].filter(Boolean).join(" · "))}${c.n>1?' <span class="chip ok">Rejoined</span>':""}</div></div></div>
   <div class="tbl-wrap" style="margin-top:8px"><table class="fit"><thead><tr><th class="num">Salary</th><th>Weekly Off</th><th>Off Starts From</th><th>Shift</th><th>Terms</th></tr></thead><tbody><tr><td class="num">${money0(H.salaryOn(s,today()))}</td><td>${offTxt(s,s.sal?.weekOff)}</td><td>${J.R.hasWO(s)?fmtDate(J.R.woFrom(s,today())):"—"}</td><td>${esc([s.sal?.start,s.sal?.end].filter(Boolean).join("–"))}</td><td>${depTxt(s.deposit)}</td></tr></tbody></table></div>
   <h3 class="ph" style="padding:10px 0 4px">Joining Check</h3><div class="tbl-wrap"><table class="fit"><thead><tr><th>Done</th><th>Check</th><th>Action</th></tr></thead><tbody>
    <tr><td><input type="checkbox" id="jc-wa" ${k.wa?"checked":""} aria-label="WhatsApp links shared"></td><td><b>WhatsApp Links Shared?</b><div class="hint">${links().length?links().map(l=>esc(l.n||l.u)).join(", "):"No links saved yet"}</div></td><td><div class="row" style="gap:4px;flex-wrap:wrap">${links().length&&w?`<a class="btn small primary" id="jc-send" target="_blank" rel="noopener" href="https://wa.me/${w}?text=${encodeURIComponent(msg(s))}">Share On WhatsApp</a>`:links().length?'<span class="hint">No phone number</span>':""}<button type="button" class="btn small" id="jc-links">${links().length?"Edit Links":"Add Links"}</button></div></td></tr>
    <tr><td><input type="checkbox" id="jc-pd" ${k.pd?"checked":""} aria-label="Personal details updated"></td><td><b>Personal Details Updated?</b><div class="hint">Ask and compare with the list below</div></td><td><button type="button" class="btn small primary" id="jc-edit">Edit Profile</button></td></tr>
    <tr><td></td><td>Terms Of Employment</td><td><button type="button" class="btn small" id="jc-terms">Print / Upload Signed Copy</button></td></tr></tbody></table></div>
   <h3 class="ph" style="padding:10px 0 4px">On File Now</h3><div class="tbl-wrap"><table class="fit"><tbody>${R.map(([l,v])=>`<tr><td>${l}</td><td>${v?esc(v):'<span class="chip bad">Missing</span>'}</td></tr>`).join("")}</tbody></table></div>
   <div class="row" style="margin-top:12px;gap:8px"><button type="button" class="btn primary" id="jc-save">Save</button><button type="button" class="btn" id="jc-later">Later</button><span class="hint">Comes back until both are ticked.</span></div></div>`;
  document.body.appendChild(el);const q=i=>el.querySelector("#"+i);
  const save=async()=>{const now={at:Date.now(),by:S.me?.name||S.me?.email||""},n={...k};n.wa=q("jc-wa").checked?(k.wa||now):null;n.pd=q("jc-pd").checked?(k.pd||now):null;const cur=J.get("accounts",id);await J.store.patch("accounts",id,{joinChk:{...(cur.joinChk||{}),[c.code]:n}});return n};
  const act=f=>async()=>{if(await J.safe(save)){close();f?.()}};
  q("jc-save").onclick=async()=>{const n=await J.safe(save);if(!n)return;close();toast(n.wa&&n.pd?"Joining check complete for "+s.name:"Saved. Still to do: "+[!n.wa&&"WhatsApp links",!n.pd&&"personal details"].filter(Boolean).join(", "));J.render()};
  q("jc-later").onclick=()=>{later.add(id);close()};if(q("jc-send"))q("jc-send").addEventListener("click",()=>{q("jc-wa").checked=true});
  q("jc-edit").onclick=act(()=>{later.add(id);J.run("editStaff",id)});q("jc-terms").onclick=act(()=>{later.add(id);J.run("termsOpen",id)});
  q("jc-links").onclick=act(()=>J.drawer({title:"WhatsApp links for new staff",submit:"Save",body:`${fld("Links, one per line: Name | https://chat.whatsapp.com/…",area("links",links().map(l=>(l.n?l.n+" | ":"")+l.u).join("\n"),5))}${fld("Message ({name} and {code} are filled in)",area("msg",cfg().msg||"",3))}<p class="hint">Leave the message empty for the usual welcome text. The links are added below it.</p>`,
    onSubmit:async fd=>{const L=[];for(const x of String(fd.links||"").split("\n").map(x=>x.trim()).filter(Boolean)){const i=x.lastIndexOf("|"),u=(i<0?x:x.slice(i+1)).trim(),n=i<0?"":x.slice(0,i).trim();if(!/^https:\/\/\S+$/.test(u))return "This is not a link: "+x;L.push({n,u})}const d={...cfg(),id:"staffJoin",links:L,msg:(fd.msg||"").trim()};await J.store.put("meta",d);S.c.meta.set("staffJoin",d);toast(L.length+" link"+(L.length===1?"":"s")+" saved");setTimeout(()=>J.joinCheck(id),400)}}))};
J.act("joinChk",el=>J.joinCheck(el.dataset.x));

/* ---------- every opening: bring due rejoinings into force, then ask ---------- */
const later=new Set();let busy=false;
J.joinTick=async()=>{if(busy||!may()||(S.mode!=="cloud"&&S.mode!=="local"))return;busy=true;
  try{if(!(await J.whenSynced(["accounts","meta"],30000)))return;
    for(const s of J.staffList(true)){const u=H.upcoming(s);if(u&&s.upJoin!==u.join)/* saved by the form before app 1.714 */await H.saveS(s,s.name+(H.notYet(s)?" joins on ":" rejoins on ")+fmtDate(u.join)+" as "+u.code);else if(s.upJoin&&s.upJoin<=today()){const n=H.sync(s);await H.saveS(s,(n.name||s.name)+" joined as "+n.code)}
      else{const c=H.current(s);if(c?.exit&&c.exit<today()&&s.active!==false)await H.saveS(s,s.name+" left on "+fmtDate(c.exit))}}
    await J.leaverAccess?.();
    if(document.getElementById("joinPop")||document.getElementById("sdPop")||document.querySelector("#overlay .drawer, .drawer-bg"))return;const p=pending().find(s=>!later.has(s.id));if(p)J.joinCheck(p.id)}
  catch(e){console.warn("joining",e)}finally{busy=false}};
setTimeout(()=>{J.joinTick();setInterval(J.joinTick,30000)},15000);
})();
