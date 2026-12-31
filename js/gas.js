/* Gas Cylinders (Assets & Agreements → Gas Cylinders): every cylinder is one record that walks Booked → Received → Storage Room →
   Kitchen → Empty → Returned, each step with its date and who marked it. Steps are marked here or on the JCGG Store phone app (Gas tab,
   storeedits f.gas; js/storeapp.js hands them to J.gasFromStore). What was paid is read from the Gas / LPG ledger (cylinders, delivery
   charges, subsidy) and is never typed again; the page posts nothing. Records live in meta/gas: {types:[{id,n,kg}],
   cyl:{id:{id,no,sn,t,d:{b,r,s,k,e,x},m:{step:{h,a}},z}}, q:{"voucherId|line":cylinders}}. */
(()=>{
const J=window.J,{esc,r2,today,fld,toast}=J;
const LED="exp-gas",REF=3000;
const ST=[["b","Booked"],["r","Received"],["s","Storage Room"],["k","Kitchen"],["e","Empty"],["x","Returned"]],SN=Object.fromEntries(ST),SK=ST.map(x=>x[0]);
const TYPES=[{id:"c19",n:"Commercial 19 Kg",kg:19}];
const doc=()=>J.get("meta","gas")||{id:"gas"};
const types=()=>{const t=doc().types;return Array.isArray(t)&&t.length?t:TYPES};
const typeOf=c=>types().find(t=>t.id===c.t)||types()[0];
/* a save merges into the record, so a step taken back is kept as null: dropped again on reading */
const has=o=>Object.fromEntries(Object.entries(o||{}).filter(x=>x[1])),ALL=o=>Object.fromEntries(SK.map(k=>[k,o?.[k]||null]));
const one=id=>{const c=(doc().cyl||{})[id];return c?{...c,d:has(c.d),m:has(c.m)}:null};
const cyls=()=>Object.keys(doc().cyl||{}).map(one).filter(c=>c&&!c.z).sort((a,b)=>a.no-b.no);
const noOf=c=>"G-"+String(c.no).padStart(3,"0");
const cur=c=>SK.filter(s=>c.d?.[s]).at(-1)||"b";
const dm=d=>d?d.slice(8)+"-"+d.slice(5,7)+"-"+d.slice(2,4):"";
const f2=(n,d=2)=>n==null||!isFinite(n)?"":Number(n).toLocaleString("en-IN",{minimumFractionDigits:d,maximumFractionDigits:d});
const fyStart=d=>{const y=+d.slice(0,4);return (+d.slice(5,7)>=4?y:y-1)+"-04-01"},fyLbl=s=>"FY "+s.slice(0,4)+"-"+String(+s.slice(0,4)+1).slice(2);

/* one part at a time, so two open computers or a phone entry never overwrite each other's cylinders */
async function put(part,rec){if(part==="cyl")rec=Object.fromEntries(Object.entries(rec).map(([k,c])=>[k,{...c,d:ALL(c.d),m:ALL(c.m)}]));if(J.S.mode==="cloud"&&!(await J.whenSynced?.(["meta"],30000)))throw new Error("The book is still loading. Try again.");const o=J.get("meta","gas");const n={...(o||{}),id:"gas",[part]:part==="types"?rec:{...(o?.[part]||{}),...rec}};
  if(!o||J.S.mode!=="cloud")await J.store.put("meta",n);else await J.store.patch("meta","gas",{[part]:rec});
  J.S.c.meta.set("gas",n)}
/* dates must run in step order and never lie in the future */
function bad(d){let p="";for(const s of SK){const x=d[s];if(!x)continue;if(!/^\d{4}-\d\d-\d\d$/.test(x))return SN[s]+": date not valid";if(x>today())return SN[s]+" date is in the future";if(p&&x<d[p])return `${SN[s]} (${dm(x)}) is before ${SN[p]} (${dm(d[p])})`;p=s}return p?"":"Enter at least one date"}
function make(ids,x,who,at){let no=Math.max(0,...Object.values(doc().cyl||{}).map(c=>+c.no||0));const out={};
  for(const id of ids)out[id]={id,no:++no,sn:ids.length===1?String(x.sn||"").trim():"",t:x.t||types()[0].id,d:{[x.s]:x.d},m:{[x.s]:{h:who,a:at}}};return out}

/* an entry from the Store phone. The cylinder ids come from the entry, so the same entry is never saved twice */
J.gasFromStore=async e=>{const g=e.f.gas,who=e.hand||e.by||"",C=doc().cyl||{};const hold=t=>({held:[t],n:0});
  if(g.op==="new"){const q=Math.round(+g.q);if(!(q>=1&&q<=20)||!SN[g.s])return hold("Quantity or step not valid");const b=bad({[g.s]:g.d});if(b)return hold(b);
    const ids=Array.from({length:q},(_,i)=>"gc-"+e.id+"-"+i).filter(i=>!C[i]);if(ids.length)await put("cyl",make(ids,g,who,e.at));return {n:ids.length}}
  const c=one(g.id);if(!c||c.z)return hold("Cylinder not found");
  if(g.op==="undo"){if(!c.d[g.s])return {n:0};if(cur(c)!==g.s||Object.keys(c.d).length<2)return hold("Only the last step can be taken back");const d={...c.d},m={...c.m};delete d[g.s];delete m[g.s];await put("cyl",{[c.id]:{...c,d,m}});return {n:1}}
  if(!SN[g.s])return hold("Step not known");if(c.d[g.s])return c.d[g.s]===g.d?{n:0}:hold(`${noOf(c)} was already marked ${SN[g.s]} on ${dm(c.d[g.s])}`);
  const d={...c.d,[g.s]:g.d},b=bad(d);if(b)return hold(noOf(c)+": "+b);
  await put("cyl",{[c.id]:{...c,...(g.sn?{sn:g.sn}:{}),d,m:{...c.m,[g.s]:{h:who,a:e.at}}}});return {n:1}};
J.gasText=e=>{const g=e.f.gas,c=one(g.id);return g.op==="new"?`Add ${+g.q||0} cylinder${+g.q===1?"":"s"} · ${SN[g.s]||""} ${dm(g.d)}`:`${c?noOf(c):esc(g.no||"")} ${g.op==="undo"?"take back "+(SN[g.s]||""):"→ "+(SN[g.s]||"")+" "+dm(g.d)}`};
/* the copy for the phones: cylinders still here and those of the last 200 days, never an amount */
J.gasStoreCopy=()=>{const f=J.addDays(today(),-200);return {t:types().map(t=>({id:t.id,n:t.n})),no:Math.max(0,...Object.values(doc().cyl||{}).map(c=>+c.no||0)),
  c:cyls().filter(c=>cur(c)!=="x"||c.d.x>=f).map(c=>({i:c.id,n:c.no,sn:c.sn||"",t:c.t||"",d:c.d,m:Object.fromEntries(Object.entries(c.m||{}).map(([k,v])=>[k,{h:v.h||"",a:+v.a||0}]))}))}};

/* the Gas / LPG ledger: cylinders bought, delivery, subsidy */
function buys(){const Q=doc().q||{},svc=Object.fromEntries((J.get("accounts",LED)?.svc||[]).map(s=>[s.id,s.name]));const P=[],D=[],B=[];
  for(const v of J.all("vouchers"))(v.lines||[]).forEach((l,i)=>{if(l.a!==LED)return;const t=(svc[l.s]||"")+" "+(l.n||"");const a=r2((+l.dr||0)-(+l.cr||0));if(!a)return;
    if(a<0)B.push({date:v.date,amt:-a});else if(/deliver/i.test(t))D.push({date:v.date,amt:a});
    else{const o=(v.lines||[]).find(z=>z.a!==LED&&+z.cr>0);P.push({k:v.id+"|"+i,id:v.id,no:v.no||"",date:v.date,amt:a,text:String(l.n||v.narr||"").replace(/\s*·\s*Local$/i,"").split(" | ")[0].slice(0,60),from:o?.a||""})}});
  P.sort((a,b)=>a.date.localeCompare(b.date)||a.no.localeCompare(b.no));let ref=REF;
  for(const p of P){p.typed=Q[p.k]!=null;p.n=p.typed?+Q[p.k]:Math.round(p.amt/ref);p.each=p.n?r2(p.amt/p.n):null;if(p.each>ref*.6&&p.each<ref*1.6)ref=p.each}
  return {P,D,B}}
/* each cylinder takes its cost from the purchase nearest its arrival (10 days before to 15 days after), oldest first */
function link(P,C){const L=C.map(c=>({c,at:c.d.r||c.d.s||c.d.k||c.d.b||""})).filter(x=>x.at).sort((a,b)=>a.at.localeCompare(b.at)||a.c.no-b.c.no),by={};
  for(const p of P){p.got=0;for(const x of L){if(p.got>=p.n)break;if(by[x.c.id]||x.at<J.addDays(p.date,-10)||x.at>J.addDays(p.date,15))continue;by[x.c.id]=p;p.got++}}return by}
const days=c=>c.d.k?Math.max(1,J.daysBetween(c.d.k,c.d.e||today())):null;
J.gasCalc=()=>{const C=cyls(),{P,D,B}=buys(),by=link(P,C);const start=C.flatMap(c=>Object.values(c.d)).sort()[0]||"";
  const ms=[...P,...D,...B].map(x=>x.date.slice(0,7)).concat(C.flatMap(c=>Object.values(c.d)).map(d=>d.slice(0,7)),today().slice(0,7)).sort();const sum=(L,m)=>r2(L.filter(x=>x.date.slice(0,7)===m).reduce((s,x)=>s+x.amt,0));
  const M=J.monthsBetween(ms[0],ms.at(-1)).map(m=>{const n=s=>C.filter(c=>(c.d[s]||"").slice(0,7)===m).length;const E=C.filter(c=>(c.d.e||"").slice(0,7)===m),K=E.filter(c=>c.d.k);
    const o={m,buy:P.filter(p=>p.date.slice(0,7)===m).reduce((s,p)=>s+p.n,0),b:n("b"),r:n("r"),k:n("k"),e:E.length,kg:E.reduce((s,c)=>s+(+typeOf(c).kg||0),0),days:K.length?K.reduce((s,c)=>s+days(c),0)/K.length:null,cyl:sum(P,m),del:sum(D,m),sub:sum(B,m),track:!!start&&m>=start.slice(0,7)};o.net=r2(o.cyl+o.del-o.sub);return o});
  return {C,P,D,B,by,M,start}};

function view(){const U=J.ui("gas",{fy:"",f:"open"}),{C,P,by,M,start}=J.gasCalc();
  const fys=[...new Set(M.map(x=>fyStart(x.m+"-01")))].sort().reverse();const fy=U.fy==="all"?"all":fys.includes(U.fy)?U.fy:fys[0];const inP=d=>fy==="all"||(d>=fy&&d<=String(+fy.slice(0,4)+1)+"-03-31");
  const cnt=s=>C.filter(c=>cur(c)===s).length,full=cnt("r")+cnt("s"),kit=cnt("k"),mon=today().slice(0,7);
  const Ms=M.filter(x=>inP(x.m+"-01")),T=k=>r2(Ms.reduce((s,x)=>s+(+x[k]||0),0));
  /* usual use: emptied cylinders once 4 are on record, until then what the books show as bought */
  const E=C.filter(c=>c.d.e).map(c=>c.d.e).sort();const bq=P.filter(p=>p.n);const span=d=>Math.max(30,J.daysBetween(d,today()))/30.4;
  const own=E.length>=4,rate=own?E.length/span(E[0]):bq.length?bq.reduce((s,p)=>s+p.n,0)/span(bq[0].date):null;
  const K=C.filter(c=>c.d.k&&c.d.e),avgD=K.length?K.reduce((s,c)=>s+days(c),0)/K.length:null;const lasts=rate&&C.length?Math.round(full/rate*30.4):null,last=bq.at(-1);
  const miss=P.filter(p=>start&&p.date>=start&&p.n>p.got).reduce((s,p)=>s+p.n-p.got,0),noQ=P.filter(p=>!p.n).length;
  const tile=(h,v,t,c)=>`<div class="mlg-t" title="${esc(t)}"><div class="mlg-h">${esc(h)}</div><div class="mlg-v"${c?` style="color:${c}"`:""}>${v}</div></div>`;const RED="#B3261E";
  const L=C.filter(c=>U.f==="open"?cur(c)!=="x":U.f==="all"?Object.values(c.d).some(inP):cur(c)===U.f).sort((a,b)=>SK.indexOf(cur(a))-SK.indexOf(cur(b))||b.no-a.no);
  const col={b:"#777",r:"#1a56db",s:"#1a56db",k:"#C27A00",e:RED,x:"#777"};
  const rows=L.map(c=>{const s=cur(c),nx=SK[SK.indexOf(s)+1],p=by[c.id];return `<tr><td><button type="button" class="linkbtn" data-a="gasEdit" data-x="${esc(c.id)}">${noOf(c)}</button></td><td>${esc(c.sn||"")}</td><td>${esc(typeOf(c).n)}</td>${ST.map(([k,n])=>`<td title="${esc(c.d[k]?n+" · marked by "+(c.m?.[k]?.h||"—"):"Not marked")}">${c.d[k]?dm(c.d[k]):k===nx?`<button type="button" class="btn small" data-a="gasMark" data-x="${esc(c.id)}|${k}">Mark</button>`:'<span class="muted">—</span>'}</td>`).join("")}
    <td><b style="color:${col[s]}">${SN[s]}</b></td><td class="num">${days(c)??"—"}</td><td class="num">${p?f2(p.each):"—"}</td><td>${p?`<button type="button" class="linkbtn" data-a="editv" data-x="${esc(p.id)}">${esc(p.no||"Entry")}</button>`:"—"}</td></tr>`}).join("");
  const n0=(v,t)=>t?v||"0":"—";
  return `<div class="mlg gas"><div class="mlg-bar"><button type="button" class="btn small primary" data-a="gasNew">+ Book / Add Cylinder</button><button type="button" class="btn small" data-a="gasTypes">Cylinder Sizes</button>
    ${fld("Period",`<select data-ui="gas.fy">${fys.map(s=>`<option value="${s}" ${s===fy?"selected":""}>${fyLbl(s)}</option>`).join("")}<option value="all" ${fy==="all"?"selected":""}>All</option></select>`)}
    ${fld("Show",`<select data-ui="gas.f"><option value="open" ${U.f==="open"?"selected":""}>All Not Returned</option>${ST.map(([k,n])=>`<option value="${k}" ${U.f===k?"selected":""}>${n}</option>`).join("")}<option value="all" ${U.f==="all"?"selected":""}>All In Period</option></select>`)}<button type="button" class="btn small" data-a="gasPrint">Print / PDF</button></div>
  <div class="mlg-tiles">${tile("Booked",cnt("b"),"Booked, not received yet")}${tile("Full In Store",full,"Received or in the storage room, not opened"+(C.length&&!full?". Book the next one":""),C.length&&!full?RED:"")}${tile("In Kitchen",kit,"In use now")}${tile("Empty",cnt("e"),"Empty, not returned to the distributor yet")}${tile("Emptied This Month",C.filter(c=>(c.d.e||"").startsWith(mon)).length,"Cylinders marked Empty this month")}${tile("Usual / Month",rate?f2(rate,1):"—",own?"From the cylinders marked Empty":"From the cylinders bought in the books, until 4 cylinders are marked Empty")}${tile("Avg Days",avgD?f2(avgD,1):"—","Days in the kitchen, from Kitchen to Empty")}${tile("Stock Lasts",lasts==null?"—":lasts+" d","Full cylinders in store ÷ usual use a month",lasts!=null&&lasts<7?RED:"")}${tile("Last Price",last?"₹"+f2(last.each,0):"—",last?"Per cylinder on "+dm(last.date)+" · "+last.no:"No purchase in the books")}${tile("Gas Spend",`₹${f2(T("net"),0)}`,"Cylinders + delivery − subsidy in the period")}${miss?tile("Paid, Not Received",miss,"Bought in the books since tracking began, with no cylinder received near that date",RED):""}${noQ?tile("Qty To Type",noQ,"Purchases below whose number of cylinders is not clear from the amount",RED):""}</div>
  <section class="panel"><h2>Cylinders</h2><div class="tbl-wrap"><table class="sheet mlg-tb"><thead><tr><th>No.</th><th>Serial No.</th><th>Size</th>${ST.map(x=>`<th title="${x[1]}">${x[1].replace(" Room","")}</th>`).join("")}<th>Now</th><th class="num" title="Days in the kitchen">Days</th><th class="num">Cost ₹</th><th>Voucher</th></tr></thead><tbody>${rows||J.emptyRow(13,C.length?"No cylinder here":"No cylinder on record yet",C.length?"":"Press + Book / Add Cylinder. First add the ones already in the storage room and kitchen, each with the step it is in now.")}</tbody></table></div></section>
  <section class="panel"><h2>Month-Wise Consumption</h2><div class="tbl-wrap"><table class="sheet mlg-tb"><thead><tr><th>Month</th><th class="num">Bought (Books)</th><th class="num">Booked</th><th class="num">Received</th><th class="num">To Kitchen</th><th class="num">Emptied</th><th class="num">Gas Used Kg</th><th class="num">Avg Days</th><th class="num">Cylinders ₹</th><th class="num">Delivery ₹</th><th class="num">Subsidy ₹</th><th class="num">Net ₹</th></tr></thead><tbody>${Ms.slice().reverse().map(x=>`<tr><td>${J.monthLabel(x.m)}</td><td class="num">${x.buy||"—"}</td>${["b","r","k"].map(k=>`<td class="num">${n0(x[k],x.track)}</td>`).join("")}<td class="num"><b style="color:#1a56db">${n0(x.e,x.track)}</b></td><td class="num">${x.kg?f2(x.kg,1):"—"}</td><td class="num">${x.days?f2(x.days,1):"—"}</td><td class="num">${f2(x.cyl)}</td><td class="num">${f2(x.del)}</td><td class="num">${f2(x.sub)}</td><td class="num"><b>${f2(x.net)}</b></td></tr>`).join("")}</tbody>
    <tfoot><tr><td>Total</td>${["buy","b","r","k","e"].map(k=>`<td class="num">${T(k)}</td>`).join("")}<td class="num">${f2(T("kg"),1)}</td><td></td>${["cyl","del","sub","net"].map(k=>`<td class="num">${f2(T(k))}</td>`).join("")}</tr></tfoot></table></div></section>
  <section class="panel"><h2>Purchases In The Books</h2><div class="tbl-wrap"><table class="sheet mlg-tb"><thead><tr><th>Date</th><th>Voucher</th><th>Details</th><th>Paid From</th><th class="num">Amount ₹</th><th class="num">Cylinders ✎</th><th class="num">₹ / Cylinder</th><th class="num">Tracked</th></tr></thead><tbody>${P.filter(p=>inP(p.date)).reverse().map(p=>{const a=J.get("accounts",p.from),sh=start&&p.date>=start&&p.got<p.n;return `<tr><td>${dm(p.date)}</td><td><button type="button" class="linkbtn" data-a="editv" data-x="${esc(p.id)}">${esc(p.no||"Entry")}</button></td><td>${esc(p.text)}</td><td>${a?(J.ledLink?J.ledLink(a.id,a.name):esc(a.name)):""}</td><td class="num">${f2(p.amt)}</td><td class="num"><input class="mlg-in" inputmode="numeric" data-ach="gasQty" data-x="${esc(p.k)}" value="${p.typed?p.n:""}" placeholder="${p.n||"Type"}" title="${p.typed?"Typed":"Worked out from the amount. Type to change"}"></td><td class="num">${p.each?f2(p.each):"—"}</td><td class="num"${sh?` style="color:${RED}"`:""}>${start?p.got+" / "+p.n:"—"}</td></tr>`}).join("")||J.emptyRow(8,"No cylinder purchase in this period","They come from the Gas / LPG ledger.")}</tbody></table></div>
  <p class="hint" style="padding:0 12px">Payments come from the Gas / LPG ledger by themselves: book the bill or cash entry as usual, never here. A cylinder takes its cost from the purchase near its arrival date.</p></section></div>`}

const who=()=>J.S.me?.name||J.S.me?.email||"";
J.act("gasNew",()=>J.drawer({title:"Book / Add Cylinder",submit:"Save",body:`<div class="form">${fld("How Many",`<input name="q" type="number" min="1" max="20" step="1" value="1">`)}${fld("Size",J.selO("t",types().map(t=>[t.id,t.n]),types()[0].id))}${fld("Step It Is In Now",J.selO("s",ST.slice(0,5),"b"))}${fld("Date Of That Step",`<input type="date" name="d" value="${today()}" max="${today()}">`)}${fld("Serial No. (Optional, One Cylinder)",J.txt("sn",""))}</div><p class="hint">New booking: leave it on Booked. A cylinder that is already here: choose the step it is in.</p>`,
  onSubmit:async fd=>{const q=Math.round(+fd.q);if(!(q>=1&&q<=20))return "How many: 1 to 20.";const b=bad({[fd.s]:fd.d});if(b)return b;const k=J.uid();await put("cyl",make(Array.from({length:q},(_,i)=>"gc-"+k+"-"+i),fd,who(),Date.now()));toast(q+" cylinder"+(q===1?"":"s")+" added")}}));
J.act("gasMark",el=>{const [id,s]=el.dataset.x.split("|"),c=one(id);if(!c)return;J.drawer({title:noOf(c)+" → "+SN[s],submit:"Mark "+SN[s],body:`<div class="form">${fld("Date",`<input type="date" name="d" value="${today()}" max="${today()}">`)}${c.sn?"":fld("Serial No. (Optional)",J.txt("sn",""))}</div><p class="hint">Skipped a step? Press the cylinder number and type its date.</p>`,
  onSubmit:async fd=>{const x=one(id),d={...x.d,[s]:fd.d},b=fd.d?bad(d):"Enter the date.";if(b)return b;await put("cyl",{[id]:{...x,sn:x.sn||String(fd.sn||"").trim(),d,m:{...x.m,[s]:{h:who(),a:Date.now()}}}});toast(noOf(x)+" marked "+SN[s])}})});
J.act("gasEdit",el=>{const id=el.dataset.x,c=one(id);if(!c)return;J.drawer({title:"Cylinder "+noOf(c),submit:"Save",danger:`<button type="button" class="btn danger" data-a="gasDel" data-x="${esc(id)}">Delete</button>`,
  body:`<div class="form">${fld("Serial No.",J.txt("sn",c.sn||""))}${fld("Size",J.selO("t",types().map(t=>[t.id,t.n]),c.t))}</div><div class="tbl-wrap"><table><thead><tr><th>Step</th><th>Date</th><th>Marked By</th></tr></thead><tbody>${ST.map(([k,n])=>`<tr><td>${n}</td><td><input type="date" name="d_${k}" value="${esc(c.d[k]||"")}" max="${today()}"></td><td>${c.m?.[k]?esc(c.m[k].h||"")+" · "+new Date(c.m[k].a).toLocaleString("en-IN",{day:"2-digit",month:"short",hour:"numeric",minute:"2-digit"}):"—"}</td></tr>`).join("")}</tbody></table></div><p class="hint">Clear a date to take that step back.</p>`,
  onSubmit:async fd=>{const x=one(id),d={},m={};for(const s of SK){const v=fd["d_"+s];if(!v)continue;d[s]=v;m[s]=x.d[s]===v&&x.m?.[s]?x.m[s]:{h:who(),a:Date.now()}}const b=bad(d);if(b)return b;await put("cyl",{[id]:{...x,sn:String(fd.sn||"").trim(),t:fd.t,d,m}});toast("Saved")}})});
J.act("gasDel",async el=>{if(!el.dataset.armed){el.dataset.armed="1";el.textContent="Tap Again To Delete";setTimeout(()=>{if(el.isConnected){delete el.dataset.armed;el.textContent="Delete"}},4000);return}const c=one(el.dataset.x);if(!c)return;await J.safe(()=>put("cyl",{[c.id]:{...c,z:{h:who(),a:Date.now()}}}),noOf(c)+" deleted");J.closeDrawer();J.render()});
J.act("gasQty",async el=>{const v=String(el.value).trim(),n=v===""?null:Math.round(+v);if(n!=null&&!(n>=0&&n<=50)){toast("Type a whole number");return J.render()}await J.safe(()=>put("q",{[el.dataset.x]:n}),"Saved");J.render()});
J.act("gasTypes",()=>{const T=types(),used=id=>cyls().some(c=>(c.t||T[0].id)===id);J.drawer({title:"Cylinder Sizes",submit:"Save",body:[...T,{id:"new",n:"",kg:""}].map(t=>`<div class="form">${fld(t.id==="new"?"Add Size":"Name",J.txt("n_"+t.id,t.n,"e.g. Commercial 47.5 Kg"))}${fld("Gas In Kg",J.num("k_"+t.id,t.kg,"19"))}</div>`).join(""),
  onSubmit:async fd=>{const out=[];for(const t of [...T,{id:"new"}]){const n=String(fd["n_"+t.id]||"").trim(),kg=+fd["k_"+t.id]||0;if(!n){if(t.id!=="new"&&used(t.id))return "“"+t.n+"” is in use.";continue}if(!(kg>0))return n+": type the gas in kg.";out.push({id:t.id==="new"?"t"+Date.now().toString(36):t.id,n,kg})}if(!out.length)return "Keep at least one size.";await put("types",out);toast("Sizes saved")}})});
J.act("gasPrint",()=>{const h=document.querySelector(".gas");if(!h)return;const c=h.cloneNode(true);c.querySelectorAll(".mlg-bar,.hint").forEach(x=>x.remove());c.querySelectorAll("input").forEach(i=>i.replaceWith(document.createTextNode(i.value||i.placeholder.replace("Type","—"))));c.querySelectorAll("button").forEach(b=>b.replaceWith(document.createTextNode(b.dataset.a==="gasMark"?"—":b.textContent)));
  J.printDoc("Gas Cylinders",`<style>.mlg-tiles{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.mlg-t{border:1px solid #cbd2dc;border-radius:6px;padding:3px 8px}.mlg-h{font-size:9px;color:#666}.mlg-v{font-size:13px;font-weight:700}</style><h1>${esc(J.settings?.().business||"JCGG")} · Gas Cylinders</h1><div class="sub">${new Date().toLocaleString("en-IN")}</div>${c.innerHTML}`,true)});
{const m=J.MODS.find(x=>x.id==="assets");if(m&&!m.tabs.some(t=>t[0]==="gas"))m.tabs.push(["gas","Gas Cylinders",view])}
})();
