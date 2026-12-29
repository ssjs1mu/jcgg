/* Vehicle Mileage (Assets & Agreements → Vehicle Mileage): petrol refills come from the books by themselves — every debit
   on the "Petrol & diesel" ledger (card, bank, wallet or cash book) is one fill. The owner types only the rate per litre
   and the odometer reading at each fill; the page works out litres, km run, km per litre and a health flag, and marks
   repair / service entries (Repairs & Maintenance lines naming the vehicle) on the chart. Reads the books only, posts
   nothing. Typed figures live in meta/mileage: {veh:[{id,name}], fills:{voucherId:{r,o,v}}, method, alert}. */
(()=>{
const J=window.J,{esc,r2,today,fld,txt,toast}=J;
const LED="exp-fuel-petrol";
const doc=()=>J.get("meta","mileage")||{id:"mileage",veh:[{id:"scooty",name:"Scooty"}],fills:{},method:"prev",alert:10};
async function save(p){const d={...doc(),...p,id:"mileage"};await J.store.put("meta",d);J.S.c.meta.set("mileage",d)}
const vehs=()=>{const v=doc().veh;return Array.isArray(v)&&v.length?v:[{id:"scooty",name:"Scooty"}]};
const f2=(n,d=2)=>n==null||!isFinite(n)?"":Number(n).toLocaleString("en-IN",{minimumFractionDigits:d,maximumFractionDigits:d});
const dm=d=>d?d.slice(8)+"-"+d.slice(5,7)+"-"+d.slice(2,4):"";
const fyStart=d=>{const y=+d.slice(0,4),m=+d.slice(5,7);return (m>=4?y:y-1)+"-04-01"};
const fyLbl=s=>"FY "+s.slice(0,4)+"-"+String(+s.slice(0,4)+1).slice(2);

/* every fill in the books, oldest first */
function fillsAll(){const F=doc().fills||{},V=vehs();const out=[];
  for(const x of J.all("vouchers")){const ls=(x.lines||[]).filter(l=>l.a===LED&&+l.dr>0);if(!ls.length)continue;
    const amt=r2(ls.reduce((s,l)=>s+(+l.dr||0),0));const other=(x.lines||[]).find(l=>l.a!==LED&&+l.cr>0);
    const pump=String(ls[0].n||x.narr||"").replace(/^UPI[-/]/i,"").replace(/\/.*$/,"").replace(/^Card …\d+ · /,"").trim();
    const t=F[x.id]||{};out.push({id:x.id,no:x.no||"",date:x.date,amt,pump,from:other?.a||"",r:+t.r||0,o:+t.o||0,v:t.v||V[0].id})}
  return out.sort((a,b)=>a.date.localeCompare(b.date)||String(a.no).localeCompare(String(b.no)))}

/* repair / service entries for a vehicle: Repairs & Maintenance debits whose text names it */
function events(v){const rep=J.sysAcc?.("repairs")?.id||"exp-repairs";const key=new RegExp((v.name||"").replace(/[.*+?^${}()|[\]\\]/g,"\\$&").split(/\s+/).filter(Boolean).join("|")||"$^","i");
  const out=[];for(const x of J.all("vouchers"))for(const l of x.lines||[])if(l.a===rep&&+l.dr>0&&key.test((l.n||"")+" "+(x.narr||"")))out.push({id:x.id,no:x.no,date:x.date,amt:+l.dr,text:String(x.narr||"").replace(/^Card …\d+ · /,"").replace(/^UPI[^\n]*\n/,"").slice(0,70)});
  return out.sort((a,b)=>a.date.localeCompare(b.date))}

/* the working: rate carries forward; a missed odometer reading is bridged — litres between two readings add up */
function work(L,method){let rate=0;const rows=L.map(f=>{if(f.r>0)rate=f.r;return {...f,rate:f.r>0?f.r:rate,carried:!(f.r>0)&&rate>0,lit:rate>0?f.amt/rate:null}});
  let last=-1;for(let i=0;i<rows.length;i++){const r=rows[i];if(!(r.o>0))continue;
    if(last>=0){const p=rows[last];r.km=r.o-p.o;if(r.km<=0){r.bad=true;r.km=null}else{const seg=method==="full"?rows.slice(last+1,i+1):rows.slice(last,i);
      if(seg.every(s=>s.lit)){r.used=seg.reduce((s,x)=>s+x.lit,0);r.kml=r.km/r.used;r.cost=seg.reduce((s,x)=>s+x.amt,0)}}}
    last=i}
  return rows}

function view(){const D=doc(),V=vehs();const U=J.ui("mlg",{veh:V[0].id,fy:""});if(!V.some(v=>v.id===U.veh))U.veh=V[0].id;const veh=V.find(v=>v.id===U.veh);
  const method=D.method==="full"?"full":"prev",alert=+D.alert||10;
  const all=fillsAll();const mine=all.filter(f=>f.v===veh.id);
  const fys=[...new Set(all.map(f=>fyStart(f.date)))].sort().reverse();const fy=U.fy==="all"?"all":(fys.includes(U.fy)?U.fy:fys[0]||fyStart(today()));
  const inP=d=>fy==="all"||(d>=fy&&d<=String(+fy.slice(0,4)+1)+"-03-31");
  const rows=work(mine,method);const shown=rows.filter(r=>inP(r.date));const ev=events(veh).filter(e=>inP(e.date));
  const ok=shown.filter(r=>r.kml);const km=ok.reduce((s,r)=>s+r.km,0),used=ok.reduce((s,r)=>s+r.used,0),cost=ok.reduce((s,r)=>s+r.cost,0);
  const avg=used?km/used:null;const lim=avg?avg*(1-alert/100):null;
  const spend=r2(shown.reduce((s,r)=>s+r.amt,0)),lit=shown.reduce((s,r)=>s+(r.lit||0),0);
  const need=shown.filter(r=>!(r.o>0)).length;
  const tile=(h,v,t,c)=>`<div class="mlg-t" title="${esc(t)}"><div class="mlg-h">${esc(h)}</div><div class="mlg-v"${c?` style="color:${c}"`:""}>${v}</div></div>`;
  const multi=V.length>1;
  // table rows with repair events in date order
  const items=[...shown.map(r=>({k:"f",d:r.date,r})),...ev.map(e=>({k:"e",d:e.date,e}))].sort((a,b)=>b.d.localeCompare(a.d)||(a.k==="e"?1:-1)); // newest first: the fill to type in is on top
  const cols=multi?12:11;
  const tr=items.map(it=>{if(it.k==="e"){const e=it.e;return `<tr class="mlg-ev"><td>${dm(e.date)}</td><td><button type="button" class="linkbtn" data-a="editv" data-x="${esc(e.id)}">${esc(e.no||"Entry")}</button></td><td colspan="${cols-2}">🔧 Repair / service ₹${f2(e.amt,0)} · ${esc(e.text)}</td></tr>`}
    const r=it.r;const warn=r.kml&&lim&&r.kml<lim;const acc=J.get("accounts",r.from);
    return `<tr${warn?' class="mlg-warn"':""}><td>${dm(r.date)}</td><td><button type="button" class="linkbtn" data-a="editv" data-x="${esc(r.id)}">${esc(r.no)}</button></td><td>${esc(r.pump)}</td><td>${acc?(J.ledLink?J.ledLink(acc.id,acc.name):esc(acc.name)):""}</td>${multi?`<td><select data-ach="mlgSet" data-x="${esc(r.id)}" data-k="v">${V.map(v=>`<option value="${esc(v.id)}" ${v.id===r.v?"selected":""}>${esc(v.name)}</option>`).join("")}</select></td>`:""}
      <td class="num">${f2(r.amt)}</td><td class="num"><input class="mlg-in${r.carried?" mlg-car":""}" inputmode="decimal" data-ach="mlgSet" data-x="${esc(r.id)}" data-k="r" value="${r.r>0?r.r:""}" placeholder="${r.carried?f2(r.rate):"Rate"}" title="${r.carried?"Carried from the last rate typed — type to change":"Rate per litre at this fill"}"></td>
      <td class="num">${r.lit?f2(r.lit,3):""}</td><td class="num"><input class="mlg-in" inputmode="numeric" data-ach="mlgSet" data-x="${esc(r.id)}" data-k="o" value="${r.o>0?r.o:""}" placeholder="Km"${r.bad?' style="border-color:#B3261E;color:#B3261E" title="Below the previous reading — check"':""}></td>
      <td class="num">${r.km!=null&&r.km>0?r.km.toLocaleString("en-IN"):r.bad?'<span style="color:#B3261E">Check</span>':"—"}</td><td class="num"><b style="color:${warn?"#B3261E":"#1a56db"}">${r.kml?f2(r.kml,1):"—"}</b></td>
      <td>${r.kml?(warn?'<span style="color:#B3261E">▼ Check</span>':'<span style="color:#1a56db">OK</span>'):""}</td></tr>`}).join("");
  // chart: km per litre with repair markers
  const pts=ok.map(r=>({d:r.date,y:r.kml}));let svg="";
  if(pts.length>=2){const W=1200,H=160,P=30;const ys=pts.map(p=>p.y);const mn=Math.floor(Math.min(...ys,lim||99)-2),mx=Math.ceil(Math.max(...ys)+2);const t0=Date.parse(pts[0].d),t1=Date.parse(pts.at(-1).d)||t0+1;
    const X=d=>P+(Date.parse(d)-t0)/(Math.max(1,t1-t0))*(W-2*P),Y=y=>H-20-(y-mn)/(mx-mn||1)*(H-40);
    const line=(y,c,l)=>`<line x1="${P}" x2="${W-P}" y1="${Y(y)}" y2="${Y(y)}" stroke="${c}" stroke-dasharray="4 3"/><text x="${W-P}" y="${Y(y)-3}" font-size="10" text-anchor="end" fill="${c}">${l}</text>`;
    svg=`<svg viewBox="0 0 ${W} ${H}" class="mlg-ch" role="img" aria-label="Km per litre trend"><text x="4" y="12" font-size="10" fill="#666">Km per litre</text>${avg?line(avg,"#777","Avg "+f2(avg,1)):""}${lim?line(lim,"#B3261E","Alert "+f2(lim,1)):""}
      ${ev.filter(e=>e.date>=pts[0].d&&e.date<=pts.at(-1).d).map(e=>`<line x1="${X(e.date)}" x2="${X(e.date)}" y1="14" y2="${H-18}" stroke="#E08A00" stroke-dasharray="3 2"/><text x="${X(e.date)+3}" y="24" font-size="9" fill="#E08A00">🔧 ${dm(e.date)}</text>`).join("")}
      <polyline fill="none" stroke="#1a56db" stroke-width="2" points="${pts.map(p=>X(p.d)+","+Y(p.y)).join(" ")}"/>${pts.map(p=>`<circle cx="${X(p.d)}" cy="${Y(p.y)}" r="3.5" fill="${lim&&p.y<lim?"#B3261E":"#1a56db"}"><title>${dm(p.d)} · ${f2(p.y,1)} km/l</title></circle>`).join("")}
      <text x="${P}" y="${H-4}" font-size="10" fill="#666">${dm(pts[0].d)}</text><text x="${W-P}" y="${H-4}" font-size="10" fill="#666" text-anchor="end">${dm(pts.at(-1).d)}</text></svg>`}
  else svg=`<p class="hint">The trend chart starts once two fills have odometer readings and a rate.</p>`;
  const lastEv=events(veh).at(-1);
  return `<div class="mlg"><div class="mlg-bar">${fld("Vehicle",`<select data-ui="mlg.veh">${V.map(v=>`<option value="${esc(v.id)}" ${v.id===veh.id?"selected":""}>${esc(v.name)}</option>`).join("")}</select>`)}<button type="button" class="btn small" data-a="mlgVeh">Vehicles</button>
    ${fld("Period",`<select data-ui="mlg.fy">${fys.map(s=>`<option value="${s}" ${s===fy?"selected":""}>${fyLbl(s)}</option>`).join("")}<option value="all" ${fy==="all"?"selected":""}>All Fills</option></select>`)}
    ${fld("Method",`<select data-ach="mlgOpt" data-k="method"><option value="prev" ${method==="prev"?"selected":""}>Previous-Fill Litres (Fixed-Amount Fills)</option><option value="full" ${method==="full"?"selected":""}>Full-Tank (This Fill's Litres)</option></select>`)}
    ${fld("Alert Below Avg",`<select data-ach="mlgOpt" data-k="alert">${[5,10,15,20].map(n=>`<option value="${n}" ${n===alert?"selected":""}>${n}%</option>`).join("")}</select>`)}
    <button type="button" class="btn small" data-a="mlgPrint">Print / PDF</button></div>
  <div class="mlg-tiles">${tile("Fills",shown.length,"Petrol refills on the Petrol & diesel ledger in the period"+(need?" · "+need+" still need an odometer reading":""))}${tile("Petrol Spend","₹"+f2(spend,0),"Total paid at the pump in the period")}${tile("Litres",lit?f2(lit,1):"—","Amount ÷ rate, for fills with a rate")}${tile("Avg Km/L",avg?f2(avg,1):"—","Total km ÷ litres used, over fills with readings")}${tile("Cost / Km",km?"₹"+f2(cost/km,2):"—","Petrol paid ÷ km run")}${tile("Km Run",km?km.toLocaleString("en-IN"):"—","Between the first and last odometer readings")}${tile("Last Fill",shown.length?dm(shown.at(-1).date):"—","Latest refill in the books")}${tile("Last Repair",lastEv?dm(lastEv.date):"—",lastEv?"₹"+f2(lastEv.amt,0)+" · "+lastEv.text:"No Repairs & Maintenance entry names this vehicle")}${need?tile("To Fill In",need,"Fills without an odometer reading","#B3261E"):""}</div>
  <section class="panel">${svg}</section>
  <section class="panel"><div class="tbl-wrap"><table class="sheet mlg-tb"><thead><tr><th>Date</th><th>Voucher</th><th>Pump</th><th>Paid From</th>${multi?"<th>Vehicle</th>":""}<th class="num">Amount ₹</th><th class="num">Rate ₹/L ✎</th><th class="num">Litres</th><th class="num">Odometer Km ✎</th><th class="num">Km Run</th><th class="num">Km/L</th><th>Health</th></tr></thead>
  <tbody>${tr||J.emptyRow(cols,"No petrol fills in this period","Fills come from the Petrol & diesel ledger.")}</tbody>
  ${shown.length?`<tfoot><tr><td colspan="${multi?5:4}">Total · ${shown.length} fills</td><td class="num">${f2(spend)}</td><td></td><td class="num">${lit?f2(lit,2):""}</td><td></td><td class="num">${km?km.toLocaleString("en-IN"):""}</td><td class="num"><b>${avg?f2(avg,1):""}</b></td><td></td></tr></tfoot>`:""}</table></div>
  <p class="hint">Newest fill on top. ✎ You type the rate and the odometer reading (blue boxes); a grey rate is carried from the last one you typed. ${method==="prev"?"Km/L = km since the last reading ÷ litres filled at the last reading (fits fixed-amount fills).":"Km/L = km since the last reading ÷ litres filled now (full-tank method: fill to full every time)."} A missed reading is bridged: the litres in between add up. Red ▼ Check = km/L below the average by more than ${alert}%. Repair entries naming “${esc(veh.name)}” on Repairs &amp; Maintenance show as 🔧 rows and chart marks.</p></section></div>`}

J.act("mlgSet",async el=>{const id=el.dataset.x,k=el.dataset.k;const F={...(doc().fills||{})};const t={...(F[id]||{})};
  if(k==="v")t.v=el.value;else{const v=parseFloat(String(el.value).replace(/[^\d.]/g,""));if(v>0)t[k]=k==="o"?Math.round(v):r2(v);else delete t[k]}
  F[id]=t;await J.safe(()=>save({fills:F}),k==="o"?"Odometer saved":k==="r"?"Rate saved":"Vehicle saved");J.render()});
J.act("mlgOpt",async el=>{const k=el.dataset.k;await J.safe(()=>save({[k]:k==="alert"?+el.value:el.value}),"Saved");J.render()});
J.act("mlgVeh",()=>{const V=vehs();const F=doc().fills||{};const used=id=>Object.values(F).some(t=>(t.v||V[0].id)===id);
  J.drawer({title:"Vehicles",submit:"Save",body:`<div class="form">${V.map((v,i)=>fld("Vehicle "+(i+1)+(used(v.id)?" (has fills)":" — clear to remove"),txt("n_"+v.id,v.name,"Name, e.g. Scooty")+`<span class="hint">Repair entries naming it are marked.</span>`)).join("")}${fld("Add Vehicle",txt("n_new","","e.g. Delivery Bike"))}</div><p class="hint">Fills go to the first vehicle until you pick another in the Vehicle column (shown once there are two).</p>`,
    onSubmit:async fd=>{const out=[];for(const v of V){const n=String(fd["n_"+v.id]||"").trim();if(n)out.push({id:v.id,name:n});else if(used(v.id))return "“"+v.name+"” has fills — move them to another vehicle first."}
      const nn=String(fd.n_new||"").trim();if(nn)out.push({id:"v"+Date.now().toString(36),name:nn});if(!out.length)return "Keep at least one vehicle.";await save({veh:out});toast("Vehicles saved")}})});
J.act("mlgPrint",()=>{const h=document.querySelector(".mlg");if(!h)return;const c=h.cloneNode(true);c.querySelectorAll(".mlg-bar").forEach(x=>x.remove());c.querySelectorAll("input").forEach(i=>{const s=document.createElement("span");s.textContent=i.value||i.placeholder.replace(/^(Rate|Km)$/,"");i.replaceWith(s)});
  const v=vehs().find(x=>x.id===J.ui("mlg",{}).veh)||vehs()[0];J.printDoc("Vehicle Mileage "+v.name,`<style>${CSS}</style><h1>${esc(J.settings?.().business||"JCGG")} · Vehicle Mileage · ${esc(v.name)}</h1><div class="sub">${new Date().toLocaleString("en-IN")}</div>${c.innerHTML}`,true)});
const CSS=`.mlg-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin-bottom:6px}.mlg-bar .f{margin:0;min-width:0}.mlg-bar select{width:auto}.mlg-tiles{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}.mlg-t{border:1px solid #cbd2dc;border-radius:6px;padding:4px 10px;box-shadow:0 2px 0 #cbd2dc;background:linear-gradient(#fff,#f2f5f9);cursor:default}.mlg-h{font-size:10px;color:#666}.mlg-v{font-size:16px;font-weight:700}.mlg-ch{width:100%!important;max-width:none!important;height:auto!important;display:block;background:#fafbfc;border:1px solid #dde3ea;border-radius:6px}.mlg-tb td,.mlg-tb th{white-space:nowrap;padding:3px 6px}.mlg-tb td{vertical-align:middle}.mlg-tb input.mlg-in{width:80px!important;height:22px!important;min-height:0!important;line-height:20px!important;text-align:right;border:1px solid #1a56db!important;background:#f0f5ff!important;border-radius:3px;padding:0 4px!important;margin:0!important;font:inherit;box-shadow:none!important}.mlg-tb select{height:22px!important;min-height:0!important;padding:0 4px!important;width:auto!important}.mlg-car::placeholder{color:#888;font-style:italic}.mlg-warn{background:#fff4f2}.mlg-ev td{background:#eef2f7;color:#555}.ml-badge{display:flex;align-items:center;gap:7px;width:100%;border:1px solid #8a6a12;border-radius:10px;padding:7px 10px;font:600 12.5px/1.1 inherit;cursor:pointer;color:#3b2a00;background:linear-gradient(180deg,#ffe58a,#e0b23a 55%,#c9971f);box-shadow:0 2px 0 #7a5a0a,0 3px 6px rgba(0,0,0,.2);flex:none;margin-top:6px}.ml-badge i{margin-left:auto;font-style:normal;background:#fff8dc;color:#1a56db;border-radius:9px;padding:2px 7px;font-size:11.5px;font-weight:700}.ml-badge i.ml-low{color:#B3261E}.ml-badge.ml-m{display:none}@media(max-width:860px){.ml-badge.ml-m{display:flex;width:auto;margin:0 0 0 auto}.mtop:has(.ml-m){display:flex;gap:8px;align-items:center;flex-wrap:wrap}.rail .ml-badge{display:none}}`;
/* golden left-bar / top-bar badge: this week's km per litre (last 7 days); opens the page */
J.mileageWeek=()=>{const V=vehs(),D=doc();const v=V.find(x=>x.id===J.ui("mlg",{veh:V[0].id}).veh)||V[0];const rows=work(fillsAll().filter(f=>f.v===v.id),D.method==="full"?"full":"prev").filter(r=>r.kml);
  const ok=rows.filter(r=>r.kml);const km=ok.reduce((s,r)=>s+r.km,0),u=ok.reduce((s,r)=>s+r.used,0);const avg=u?km/u:null;
  const from=J.addDays(today(),-6);const wk=ok.filter(r=>r.date>=from);const wkm=wk.reduce((s,r)=>s+r.km,0),wu=wk.reduce((s,r)=>s+r.used,0);
  const last=ok.at(-1);const val=wu?wkm/wu:last?.kml??null;const lim=avg?avg*(1-(+D.alert||10)/100):null;
  return {v,val,week:!!wu,last,avg,low:val!=null&&lim!=null&&val<lim}};
function mlBadge(){const can=J.S.ready&&(!J.canSee||J.canSee("assets"));const old=[...document.querySelectorAll(".ml-badge")];if(!can){old.forEach(b=>b.remove());return}
  let w;try{w=J.mileageWeek()}catch(e){return}
  const h=`<span>⛽ ${esc(w.v.name)} Mileage</span><i${w.low?' class="ml-low"':""}>${w.val!=null?f2(w.val,1)+" km/L":"—"}</i>`;
  const tip=w.val==null?"Type the rate and odometer reading at each fill to see this week's km per litre":(w.week?"This week (last 7 days)":"No fill with a reading this week · last on "+dm(w.last.date))+" · avg "+(w.avg?f2(w.avg,1):"—")+" km/L"+(w.low?" · below the alert limit, check the scooty":"");
  for(const [host,after,cls] of [[document.querySelector(".rail"),".brand","ml-badge"],[document.querySelector(".mtop"),"","ml-badge ml-m"]]){if(!host)continue;let b=host.querySelector(".ml-badge");
    if(!b){b=document.createElement("button");b.type="button";b.className=cls;b.dataset.go="assets";b.dataset.tab="amlg";const a=after&&host.querySelector(after);a?a.after(b):host.appendChild(b)}
    if(b._h!==h){b.innerHTML=h;b._h=h}b.title=tip}}
J.afterRender?.push(mlBadge);
{const s=document.createElement("style");s.textContent=CSS;document.head.appendChild(s)}
{const m=J.MODS.find(x=>x.id==="assets");if(m&&!m.tabs.some(t=>t[0]==="mileage"))m.tabs.push(["mileage","Vehicle Mileage",view])}
})();
