/* JCGG Store app — the Suite side (owner / admin sessions only).
   The store phone app (store/, also wrapped as an Android APK) never reads the books. It reads:
     storestock/c0…cN  a masked copy of the JCGG stock items only (qty in hand, batches with bill no., MFG, expiry, MRP,
                       rack, reorder level, 30-day use, picture link) — no purchase rates, no Personal / MKJ / Family items;
     storestock/kot, krate, kotday, kamt   for Staff KOT: who takes staff food, the staff dishes, their rates, the KOTs of the last 7 days and their line rates (the phone totals by itself);
     storestock/meta   when the copy was made, the bills that just added stock, and the store outs already counted in it.
   This file keeps that copy up to date: after every derive (a bill upload, a stock out, any change) only the changed
   parts are written, so the phones see new stock within seconds and each change costs a few database reads.
   A stock out from the phone is a normal Consumption entry (moves, type consume, src "store") written by the phone itself;
   detail edits and stock counts come as storeedits and are applied here (printed bill values are never overwritten
   without the Super Admin). Wrong-looking input is checked on the phone; anything saved despite a warning carries flags
   (fl) and shows in Inventory → Usage → Store app → Alerts, with a left-bar badge for the Super Admin. */
(()=>{
const J=window.J,{S,esc,qf,r3,fmtDate,today,toast}=J;
const arr=x=>Array.isArray(x)?x:[];
const isAdmin=()=>!!S.me&&(S.me.owner||["Super Admin","Admin"].includes(J.myRole()));
const sa=()=>!!S.me&&(S.me.owner||J.myRole()==="Super Admin");
const F=()=>J.fdb?.();
const CHUNK=120,VER=1;
const APP_URL="https://ssjs1mu.github.io/jcgg/store/";
const APK_URL="https://github.com/ssjs1mu/jcgg/releases/download/store-apk-latest/JCGG-Store.apk";
let on=false,SU=new Map(),SE=new Map(),SS=new Map(),ssGot=false,PH=new Map();
const cloud=()=>S.ready&&S.mode==="cloud"&&!J.limited()&&!J.isCC()&&isAdmin()&&!J.readOnly?.();

/* ---------- batch details entered on the store phone (items.bx) fill blanks / estimated dates ---------- */
J.onDerive(D=>{const inv=D.inv;if(!inv)return;
  for(const it of J.all("items")){const bx=it.bx;if(!bx||typeof bx!=="object")continue;const I=inv.items[it.id];if(!I)continue;let ch=false;
    for(const b of I.batches){const o=bx[b.batch];if(!o)continue;
      if(o.exp&&(!b.exp||b.auto||o.force)){b.exp=o.exp;b.auto=false;b.st=1;ch=true}
      if(o.mfg&&(!b.mfg||b.auto||o.force)){b.mfg=o.mfg;b.st=1;ch=true}
      if(o.mrp&&(!b.mrp||o.force)){b.mrp=+o.mrp;b.st=1}}
    if(ch)I.nextExp=I.batches.filter(b=>b.exp).map(b=>b.exp).sort()[0]||""}});

/* ---------- listeners (admin sessions) ---------- */
function listen(){if(on||!cloud()||!F())return;on=true;const f=F();const err=n=>e=>console.warn("store "+n,e?.code||e);
  f.collection("storeusers").onSnapshot(s=>{SU=new Map(s.docs.map(d=>[d.id,{id:d.id,...d.data()}]));J.softRender?.()},err("users"));
  f.collection("storeedits").where("open","==",true).onSnapshot(s=>{SE=new Map(s.docs.map(d=>[d.id,{id:d.id,...d.data()}]));setTimeout(applyEdits,1500);J.softRender?.()},err("edits"));
  f.collection("storestock").onSnapshot({includeMetadataChanges:true},s=>{if(s.metadata.fromCache&&!s.size)return;SS=new Map(s.docs.map(d=>[d.id,{id:d.id,...d.data()}]));ssGot=!s.metadata.fromCache||ssGot;if(!s.metadata.hasPendingWrites)sched()},err("stock"))}

/* ---------- the masked stock copy ---------- */
const lineOf=(mv,key)=>{const L=arr(mv?.lines);const i=L.findIndex((l,j)=>(l.batch||mv.id+"-"+j)===key);return i<0?null:L[i]};
const imgOf=it=>it.imgSp?"sp:"+it.imgSp:(/^https?:\/\//.test(it.img||"")?it.img:"");
const isJ=a=>!a||J.divOf(a)==="jcgg";
/* one Beverages tag: the kitchen ledger that also holds bakery items is split by the item's own category */
const tagOf=(it,L)=>L&&/^beverages\b/i.test(L.name)?(it.cat==="Beverages"?"Beverages":"Bakery"):(L?L.name:"")||it.cat||"Other";J.stockTag=tagOf;
function build(){const inv=J.D?.inv;if(!inv)return null;const out=[];const CI=J.countInfo?.();const t3=Date.now()-3*864e5,d7=J.addDays(today(),-7);const bills=new Map();
  for(const it of J.all("items")){if(it.active===false)continue;const I=inv.items[it.id];if(!I||I.off||!I.inInv)continue;
    const L=it.ledger?J.get("accounts",it.ledger):null;if(L&&!isJ(L))continue;
    const bs=[];let pq=0,nb=0,lm=0;
    for(const b of I.batches){const mv=b.move?J.get("moves",b.move):null;const ln=mv?lineOf(mv,b.batch):null;if(ln&&(ln.grp||ln.personal)){pq+=b.qty;continue}
      const V=b.vendor?J.get("accounts",b.vendor):null;const vn=V&&isJ(V)?J.accName(b.vendor):"";
      bs.push({k:b.batch,q:r3(b.qty),d:b.date||"",mfg:b.mfg||"",exp:b.exp||"",mrp:+b.mrp||0,a:b.auto?1:0,p:b.auto?0:(ln&&(ln.exp||ln.mfg)?1:0),bl:((vn||"Bill")+(mv?.inv?" "+mv.inv:"")).slice(0,40)});
      if(+b.mrp)lm=+b.mrp;const ca=mv&&mv.type==="purchase"&&mv.date>=d7?(+mv.createdAt||0):0;if(ca>nb)nb=ca;
      if(mv&&ca>t3&&vn){const k=mv.id;const x=bills.get(k)||{at:ca,l:(vn+(mv.inv?" · "+mv.inv:"")).slice(0,50),n:0,d:mv.date};x.n++;bills.set(k,x)}}
    const ne=bs.filter(b=>b.exp&&b.q>0).map(b=>b.exp).sort()[0]||"";
    out.push({id:it.id,n:it.name||"",c:tagOf(it,L),s:(L&&it.svc?(arr(L.svc).find(x=>x.id===it.svc)?.name||""):"")||it.sub||"",mi:"",u:it.unit||"",q:r3((I.qty||0)-pq),ro:+it.reorder||0,ne,sh:it.shelf||"",u30:r3(I.used30||0),img:imgOf(it),nb,lm,g:(window.STOCKFAM?.F.find(f=>window.STOCKFAM.isItem(f,it.name))||[])[1]||"",lc:CI?.lc(it.id)||"",ci:CI?.ci(it.id)||30,b:bs.slice(-8)})}
  out.sort((a,b)=>a.n.localeCompare(b.n));
  const t5=J.addDays(today(),-5);const so=J.all("moves").filter(m=>m.src==="store"&&m.date>=t5).map(m=>m.id);
  return {items:out,bills:[...bills.values()].sort((a,b)=>b.at-a.at).slice(0,6),so}}
let tm=null,busy=false,lastSig="";
const sched=()=>{if(!cloud())return;clearTimeout(tm);tm=setTimeout(()=>{sync();kotCopy();gasCopy()},3500)};
async function sync(){if(busy||!cloud()||!ssGot)return;busy=true;
  try{if(!(await J.whenSynced?.(["items","moves","accounts"],60000)))return;const B=build();if(!B)return;const OB=J.openBottles?.()||null;
    const chunks=[];for(let i=0;i<B.items.length;i+=CHUNK)chunks.push(B.items.slice(i,i+CHUNK));
    const sig=JSON.stringify(chunks)+JSON.stringify(B.bills)+B.so.join()+JSON.stringify(OB);if(sig===lastSig)return;
    const f=F();const b=f.batch();let n=0;
    chunks.forEach((c,i)=>{const id="c"+i;const cur=SS.get(id);if(!cur||JSON.stringify(cur.i)!==JSON.stringify(c)){b.set(f.collection("storestock").doc(id),{id,i:c,at:Date.now()});n++}});
    for(const [id] of SS)if(/^c\d+$/.test(id)&&+id.slice(1)>=chunks.length){b.delete(f.collection("storestock").doc(id));n++}
    if(OB&&!(SS.get("open")&&same(SS.get("open").b,OB.b)&&same(SS.get("open").s,OB.s))){b.set(f.collection("storestock").doc("open"),{id:"open",...OB,at:Date.now()});n++}
    const M=SS.get("meta")||{};const meta={id:"meta",v:VER,n:B.items.length,chunks:chunks.length,bills:B.bills,so:B.so};
    const sameM=M.v===meta.v&&M.n===meta.n&&M.chunks===meta.chunks&&JSON.stringify(M.bills)===JSON.stringify(meta.bills)&&arr(M.so).join()===meta.so.join();
    if(n||!sameM){b.set(f.collection("storestock").doc("meta"),{...meta,at:Date.now(),by:S.me.email});n++}
    if(n){await b.commit();J.dbCount?.("w",n)}lastSig=sig}
  catch(e){console.warn("store copy",e)}finally{busy=false}}
J.onDerive(()=>{listen();sched()});setInterval(()=>{listen();sched();if(SE.size)J.matchApply?.()},60000);

/* ---------- Staff KOT copy: names, dishes, staff rates and the last 7 days.  ---------- */
/* f.kot = new entry, f.kx = change / delete of one KOT (its own name, so an older open Suite can never take it for a new entry) */
const isKot=e=>!!(e.f?.kot||e.f?.kx),kf=e=>e.f?.kot||e.f?.kx||{};
let kbusy=false;
/* last working days (60 days back, and those ahead): the phone drops the name by itself at midnight, even when no Suite is open */
const leaveMap=()=>{const o={},f=J.addDays(today(),-60);for(const s of J.staffList(true)){const c=J.H.current(s);if(c?.exit&&c.exit>=f)o[s.id]=c.exit}return o};
async function kotCopy(force){if(kbusy&&!force||!cloud()||!ssGot||!J.skStoreRef)return;kbusy=true;
  try{const f=F(),b=f.batch();let n=0;const day=today();
    const put=(id,x)=>{const o=SS.get(id);if(o&&o.day===day&&Object.keys(x).every(k=>same(o[k],x[k])))return;const z={id,...x,day,chk:Date.now()};b.set(f.collection("storestock").doc(id),z);SS.set(id,z);n++};
    const fresh=(...L)=>L.every(k=>SS.get(k)&&Date.now()-(+SS.get(k).chk||0)<20*36e5);
    /* the KOTs and their amounts need the KOT book only (loaded at every opening); names, dishes and rates also need the Kitchen menu: loaded for this once a day, or when it is open anyway */
    const kd=force||J.loaded("kotday")||!fresh("kotday","kamt"),mn=force||J.loaded("menu")||!fresh("kot","krate");
    if(kd&&await J.whenSynced?.(["accounts","kotday"],60000)){if(J.matchedMap&&S.synced.has("meta"))put("matched",{m:J.matchedMap()});put("kotday",{k:J.skStoreDays()});const lv=leaveMap();if(Object.keys(lv).length||SS.get("leave"))put("leave",{x:lv});put("kamt",{a:J.skStoreAmts()})}
    if(mn&&await J.whenSynced?.(["accounts","meta","menu","kotday"],60000)){const R=J.skStoreRef();if(R.menu.length){put("kot",R);put("krate",{r:J.skStoreRates()})}}
    if(n){await b.commit();J.dbCount?.("w",n)}}
  catch(e){console.warn("staff kot copy",e)}finally{kbusy=false}}
/* the database gives the fields of an object back in another order, so they are compared field by field */
const same=(a,b)=>{if(a===b)return true;if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;const k=Object.keys(a);return k.length===Object.keys(b).length&&k.every(x=>same(a[x],b[x]))};
/* Gas cylinders (js/gas.js): the phones get the cylinders and their steps, never an amount */
/* f.gcyl since 20270101d: a Suite window still on 20270101a / b would refuse f.gas (it passes f.gcyl by as unknown, and this one takes it) */const isGas=e=>!!(e.f?.gcyl||e.f?.gas);
async function gasCopy(){if(!cloud()||!ssGot||!J.gasStoreCopy)return;try{if(!(await J.whenSynced?.(["meta"],60000)))return;const x=J.gasStoreCopy(),o=SS.get("gas");if(o&&same(o.x,x))return;const z={id:"gas",x,at:Date.now()};await F().collection("storestock").doc("gas").set(z);SS.set("gas",z);J.dbCount?.("w",1)}catch(e){console.warn("gas copy",e)}}
async function applyGas(e){if(["done","held"].includes(e.st)||!J.gasFromStore)return;if(!(await J.whenSynced?.(["meta"],60000)))return;const ref=F().collection("storeedits").doc(e.id);const c=(await ref.get()).data();if(!c||["done","held"].includes(c.st)||!c.open&&c.st!=="gone")return;
  const r=await J.gasFromStore(e);if(!r.held)await gasCopy();const at={appliedAt:Date.now(),appliedBy:S.me.email};
  await ref.set(r.held?{applied:true,st:"held",held:r.held,open:true,...at}:{applied:true,st:"done",held:[],open:!!arr(e.fl).length,...at},{merge:true})}
async function applyKot(e,o){if(["done","held","undone"].includes(e.st))return;const ref=F().collection("storeedits").doc(e.id);
  if(!(await J.whenSynced?.(["accounts","meta","menu","kotday"],60000)))return;/* read once more: another open computer may have done it already */const c=(await ref.get()).data();if(!c||(["done","undone"].includes(c.st)))return;const r=await J.skFromStore(e,o);if(r.wait)return;
  if(r.held){await ref.set({applied:true,st:"held",held:r.held,open:true},{merge:true});return}
  const fl=[...new Set([...arr(e.fl),...r.fl])];await kotCopy(true);
  await ref.set({applied:true,st:"done",held:[],fl,open:!!fl.length,kn:r.n,...(r.prev?{prev:{kot:r.prev}}:{}),appliedAt:Date.now(),appliedBy:S.me.email},{merge:true})}

/* ---------- detail edits and counts from the phone ---------- */
let abusy=false;
async function applyEdits(){if(abusy||!cloud())return;abusy=true;const f=F();
  try{if(!(await J.whenSynced?.(["items","moves"],60000)))return;
  for(const e of [...SE.values()].sort((a,b)=>(a.at||0)-(b.at||0))){if(isKot(e)){try{await applyKot(e)}catch(x){console.warn("staff kot entry",x)}continue}if(isGas(e)){try{await applyGas(e)}catch(x){console.warn("gas entry",x)}continue}if(e.applied)continue;const it=J.get("items",e.item);const ref=f.collection("storeedits").doc(e.id);
    if(!it&&!(e.kind==="count"&&e.f?.v===2)){await ref.set({applied:true,st:"gone",open:true},{merge:true});continue}
    if(e.f?.flat){if(!(await J.whenSynced?.(["meta"],60000)))continue;await J.flatConfirm(e.f.flat,e.hand||e.by,e.at);const no=e.f.flat.op==="none";await ref.set({applied:true,st:"done",open:no,appliedAt:Date.now(),appliedBy:S.me.email},{merge:true});continue}
    if(e.kind==="count"&&e.f?.v===2&&e.f.mt)continue;if(e.kind==="count"&&e.f?.v===2){await ref.set({applied:true,st:"held",held:["count"],open:true},{merge:true});J.softRender?.();continue}
    if(e.kind==="count"){await ref.set({applied:true,st:"held",held:["count"],open:true},{merge:true});continue}
    const prev={},patch={},held=[];const x=e.f||{};
    if("shelf" in x){prev.shelf=it.shelf||"";patch.shelf=String(x.shelf||"").slice(0,30)}
    if("reorder" in x){prev.reorder=+it.reorder||0;patch.reorder=Math.max(0,+x.reorder||0)}
    if(x.sp){prev.imgSp=it.imgSp||"";patch.imgSp=x.sp}
    if(e.batch&&e.batch.k){const bk=e.batch.k;const I=J.D?.inv?.items[it.id];const b=I?.batches.find(z=>z.batch===bk);const mv=b?.move?J.get("moves",b.move):null;const ln=mv?lineOf(mv,bk):null;
      const bx={...(it.bx||{})};const o={...(bx[bk]||{})};prev.bx=it.bx?JSON.parse(JSON.stringify(it.bx)):{};
      for(const k of ["mfg","exp","mrp"]){const v=e.batch[k];if(!v)continue;const printed=k==="mrp"?(+ln?.mrp||0):(ln?.[k]||"");
        if(printed&&String(printed)!==String(v)){held.push(k);continue}o[k]=k==="mrp"?+v:v}
      o.by=e.by;o.at=e.at;bx[bk]=o;patch.bx=bx}
    if(Object.keys(patch).length)await J.store.patch("items",it.id,patch);
    const needs=held.length||arr(e.fl).length;
    await ref.set({applied:true,st:held.length?"held":"done",held,prev,open:!!needs,appliedAt:Date.now(),appliedBy:S.me.email},{merge:true})}}
  catch(err){console.warn("store edits",err)}finally{abusy=false}J.matchApply?.()}

/* ---------- alerts ---------- */
const flagged=()=>J.all("moves").filter(m=>m.src==="store"&&arr(m.fl).length&&!m.rv).sort((a,b)=>(b.at||0)-(a.at||0));
const isSheet=e=>e.kind==="count"&&e.f?.v===2;J.storeEdits=()=>[...SE.values()];J.storeEditSet=(id,p)=>F().collection("storeedits").doc(id).set(p,{merge:true});
const edits=()=>[...SE.values()].filter(e=>e.applied&&!isSheet(e)&&!((isKot(e)||isGas(e))&&e.st==="gone")).sort((a,b)=>(b.at||0)-(a.at||0));
J.storeAlertCount=()=>flagged().length+edits().length+(J.countWaiting?.()||0);
const iname=id=>J.get("items",id)?.name||"(item removed)";
const when=ms=>ms?new Date(ms).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",hour12:true}):"";
const btn=(a,l,x,c)=>`<button class="btn small ${c||""}" data-a="${a}" data-x="${esc(x)}">${l}</button>`;
const kotText=e=>{const x=kf(e),by=new Map();const wl=x.was?`<br><span class="hint">Before: ${esc(x.was.sn||"")} · ${arr(x.was.l).map(l=>esc(l.n)+" × "+qf.format(+l.q||0)).join(", ")}</span>`:"";if(x.op==="del")return `${fmtDate(x.d)}<br><b>Delete ${esc(x.no||"KOT")}</b>${wl}`;for(const l of arr(x.lines)){if(!by.has(l.s))by.set(l.s,{n:l.sn||J.get("accounts",l.s)?.name||"",l:[]});by.get(l.s).l.push(esc(l.n)+" × "+qf.format(+l.q||0)+(l.r?" @₹"+qf.format(l.r):""))}return fmtDate(x.d)+(x.op?`<br><b>Change ${esc(x.no||"KOT")}</b>`:"")+"<br>"+[...by.values()].map(p=>`<b>${esc(p.n)}</b>: ${p.l.join(", ")}`).join("<br>")+(x.note?`<br><span class="hint">${esc(x.note)}</span>`:"")+wl};
function editText(e){const x=e.f||{};if(isKot(e))return kotText(e);if(isGas(e))return esc(J.gasText?.(e)||"");const p=[];if(x.flat)p.push(`Open bottle of ${fmtDate(x.flat.d)}, ${qf.format(+x.flat.ml||0)} ml left: ${x.flat.op==="none"?"not found":"thrown away"}`);if("shelf" in x)p.push("Rack → "+esc(x.shelf||"—"));if("reorder" in x)p.push("Reorder at → "+qf.format(+x.reorder||0));if(x.sp)p.push("New picture");
  if(e.batch){for(const k of ["mfg","exp","mrp"])if(e.batch[k])p.push(k.toUpperCase()+" → "+esc(k==="mrp"?"₹"+e.batch[k]:fmtDate(e.batch[k])));p.push('<span class="hint">batch '+esc(e.batch.bl||e.batch.k)+"</span>")}
  if(e.kind==="count")p.push("Counted "+qf.format(+e.counted||0)+" "+esc(e.u||"")+" (app showed "+qf.format(+e.shown||0)+")");return p.join("<br>")}
function vAlerts(){const A=flagged(),E=edits(),n=J.countWaiting?.()||0;const cs=n?`<p style="margin:6px 0"><button class="btn small primary" data-go="inventory" data-tab="stockcount">${n} count sheet${n===1?"":"s"} waiting → Stock Count</button></p>`:"";return cs+vAl2(A,E,n)}
function vAl2(A,E,n){if(!A.length&&!E.length)return n?"": `<p class="hint" style="margin:6px 0">No store alerts. Wrong-looking entries from the store phone show here.</p>`;
  return `<div class="tbl-wrap"><table class="fit"><thead><tr><th>When</th><th>By</th><th>Item</th><th>Entry</th><th>Why Flagged</th><th>Action</th></tr></thead><tbody>
  ${A.map(m=>{const l=arr(m.lines)[0]||{};return `<tr><td style="white-space:nowrap">${when(m.at||m.createdAt)}</td><td>${esc(m.hand||m.by||"")}</td><td>${esc(iname(l.item))}</td><td>Stock out ${qf.format(+l.qty||0)} ${esc(J.get("items",l.item)?.unit||"")} · ${esc(m.dept||"")} · ${esc(m.note||"")}</td><td>${arr(m.fl).map(x=>`<span class="chip warn">${esc(x)}</span>`).join(" ")}</td><td><div class="row" style="gap:4px;flex-wrap:wrap">${btn("stOk","OK",m.id,"")}${sa()?btn("stUndo","Undo (delete)",m.id,"danger"):""}</div></td></tr>`}).join("")}
  ${E.map(e=>`<tr><td style="white-space:nowrap">${when(e.at)}</td><td>${esc(e.hand||e.by||"")}</td><td>${isKot(e)?"Staff KOT":isGas(e)?"Gas Cylinder":esc(iname(e.item))}</td><td>${isKot(e)||isGas(e)?"":e.kind==="count"?"Stock count<br>":"Detail edit<br>"}${editText(e)}</td><td>${arr(e.fl).map(x=>`<span class="chip warn">${esc(x)}</span>`).join(" ")}${isGas(e)&&arr(e.held).length?`<span class="chip bad" style="white-space:normal">Not marked: ${esc(e.held.join("; "))}</span>`:isKot(e)&&arr(e.held).length?`<span class="chip bad" style="white-space:normal">${e.f.kx?"Not changed":"Not added"}: ${esc(e.held.join("; "))}</span>`:arr(e.held).length?`<span class="chip bad">${e.kind==="count"?"Needs your OK to adjust stock":"Bill shows other "+e.held.map(h=>h.toUpperCase()).join(", ")+" — not applied"}</span>`:""}${e.st==="gone"?'<span class="chip">Item removed</span>':""}</td>
    <td><div class="row" style="gap:4px;flex-wrap:wrap">${isKot(e)?btn("steOk",e.st==="held"?"Dismiss":"OK",e.id,"")+(e.st==="held"?(kf(e).d<today()&&!sa()?"":btn("steKot",e.f.kx?"Apply Now":"Add Now",e.id,"primary")):sa()?btn("steKotUndo","Undo (delete)",e.id,"danger"):""):""}${isKot(e)?"":btn("steOk",isGas(e)?(e.st==="held"?"Dismiss":"OK"):arr(e.held).length?"Keep bill value":"OK",e.id,"")}${!isKot(e)&&!isGas(e)&&sa()&&arr(e.held).length?btn("steAccept",e.kind==="count"?"Adjust stock":"Use staff value",e.id,"primary"):""}${sa()&&e.st==="done"&&e.prev&&Object.keys(e.prev).length?btn("steUndo","Undo",e.id,"danger"):""}</div></td></tr>`).join("")}
  </tbody></table></div>`}
J.act("stOk",async el=>{await J.safe(()=>J.store.patch("moves",el.dataset.x,{rv:{by:S.me.email,at:Date.now(),ok:true}}),"Marked as checked")});
J.act("stUndo",el=>{const m=J.get("moves",el.dataset.x);if(!m)return;const l=arr(m.lines)[0]||{};
  J.drawer({title:"Undo this stock out",submit:"Delete entry",danger:true,body:`<p>${esc(iname(l.item))}: ${qf.format(+l.qty||0)} ${esc(J.get("items",l.item)?.unit||"")} by ${esc(m.hand||m.by||"")} on ${when(m.at)}. The quantity goes back into stock.</p>`,onSubmit:async()=>{await J.store.del("moves",m.id);toast("Stock out deleted; stock restored")}})});
const eref=id=>F().collection("storeedits").doc(id);
J.act("steOk",async el=>{await J.safe(()=>eref(el.dataset.x).set({open:false,rv:{by:S.me.email,at:Date.now()}},{merge:true}),"Checked")});
J.act("steKot",async el=>{const e=SE.get(el.dataset.x);if(!e)return;const r=await J.safe(async()=>{await applyKot({...e,st:""},{force:true});return true});if(r)J.softRender?.()});
J.act("steKotUndo",el=>{const e=SE.get(el.dataset.x);if(!e)return;J.drawer({title:"Undo this Staff KOT entry",submit:e.f.kx?"Put Back":"Delete KOTs",danger:true,body:`<p>${kotText(e)}</p><p class="hint">${e.f.kx?"The KOT goes back to what it was before this change.":"The KOTs made from this phone entry are deleted from the Daily KOT Book."}</p>`,
  onSubmit:async()=>{const n=await J.skStoreUndo(e);await eref(e.id).set({open:false,st:"undone",rv:{by:S.me.email,at:Date.now(),undo:true}},{merge:true});toast(e.f.kx?(n?"KOT put back":"Nothing to put back"):n+" KOT"+(n===1?"":"s")+" deleted")}})});
J.act("steAccept",el=>{const e=SE.get(el.dataset.x);if(!e)return;const it=J.get("items",e.item);if(!it)return;
  if(e.kind==="count"){const diff=r3((+e.counted||0)-(+J.D?.inv?.items[it.id]?.qty||0));
    J.drawer({title:"Adjust stock to the count",submit:"Adjust",body:`<p>${esc(it.name)}: counted <b>${qf.format(+e.counted||0)} ${esc(it.unit||"")}</b>, the books show ${qf.format(+J.D?.inv?.items[it.id]?.qty||0)}. A stock adjustment of <b>${diff>0?"+":""}${qf.format(diff)}</b> is saved (Usage → Adjustments).</p>${diff>0?'<p class="hint">Stock added back is valued at the last purchase rate.</p>':""}`,
      onSubmit:async()=>{if(Math.abs(diff)<0.0005)return "Nothing to adjust: the count equals the books now.";const I=J.D.inv.items[it.id];const id=J.uid?J.uid():Date.now().toString(36);
        await J.store.put("moves",{id,type:"adjust",date:today(),m:today().slice(0,7),note:"Store count by "+(e.hand||e.by||""),lines:[{item:it.id,qty:diff,rate:diff>0?(I.last||I.avg||0):0}],hand:e.hand||"",noPhoto:true,src:"storecount",ref:e.id,createdAt:Date.now()});
        await eref(e.id).set({open:false,st:"adjusted",rv:{by:S.me.email,at:Date.now(),move:id}},{merge:true});toast("Stock adjusted")}});return}
  const bk=e.batch?.k;const bx={...(it.bx||{})};const o={...(bx[bk]||{})};for(const k of arr(e.held))if(e.batch?.[k])o[k]=k==="mrp"?+e.batch[k]:e.batch[k];o.force=true;o.by=e.by;o.at=e.at;bx[bk]=o;
  J.safe(async()=>{await J.store.patch("items",it.id,{bx});await eref(e.id).set({open:false,st:"done",held:[],rv:{by:S.me.email,at:Date.now(),force:true}},{merge:true})},"Staff value used")});
J.act("steUndo",el=>{const e=SE.get(el.dataset.x);if(!e)return;const it=J.get("items",e.item);if(!it)return;
  J.safe(async()=>{const p={...e.prev};await J.store.patch("items",it.id,p);await eref(e.id).set({open:false,st:"undone",rv:{by:S.me.email,at:Date.now(),undo:true}},{merge:true})},"Edit undone")});

/* ---------- logins of people who leave: the closing time is written as soon as the last working day is known, and the login is switched off after it ---------- */
J.leaverAccess=async()=>{if(!cloud()||!F()||!isAdmin())return;const f=F(),roles=J.get("meta","roles")?.map||{};const st=J.staffList(true);
  const end=id=>{if(id===S.me.email||roles[id])return undefined;const L=st.filter(s=>String(s.email||"").trim().toLowerCase()===id);if(!L.length)return undefined;const E=L.map(s=>J.H.current(s)?.exit||"");return E.some(x=>!x)?null:Date.parse(E.sort().at(-1)+"T23:59:59+05:30")};
  const go=async(col,u,set)=>{if(!u.active)return;const t=end(u.id);if(t===undefined)return;const over=t!=null&&t<Date.now();if(!over&&(u.until||null)===t)return;
    await set({until:t,...(over?{active:false,why:"Left",closedAt:Date.now()}:{})});if(over)J.logLogin?.("access-revoked",{for:u.id,forName:u.name||"",reason:"Left: "+col})};
  for(const u of SU.values())await go("Store app",u,p=>f.collection("storeusers").doc(u.id).set(p,{merge:true}));
  if(S.synced?.has("ccusers"))for(const u of J.all("ccusers").filter(x=>x.google))await go("Customer Care",u,p=>J.store.patch("ccusers",u.id,p))};

/* ---------- store logins ---------- */
function vLogins(){const K=J.all("kitchenusers").filter(k=>k.active).sort((a,b)=>(a.name||"").localeCompare(b.name||""));const extra=[...SU.values()].filter(u=>!K.some(k=>k.id===u.id));
  const row=(id,name,kind,ok)=>{const u=SU.get(id);return `<tr><td><input type="checkbox" data-ach="stUser" data-x="${esc(id)}" data-n="${esc(name)}" ${u?.active?"checked":""} ${isAdmin()?"":"disabled"} aria-label="Store access for ${esc(name)}"></td><td>${esc(name)}</td><td>${esc(id)}</td><td>${kind}</td><td>${ok?'<span class="chip ok">Active</span>':'<span class="chip bad">Closed</span>'}</td><td>${u?.active?when(u.at):""}</td></tr>`};
  return `<div class="tbl-wrap"><table class="fit"><thead><tr><th>Store</th><th>Name</th><th>Login</th><th>Sign-In</th><th>Login Status</th><th>Given On</th></tr></thead><tbody>
  ${K.map(k=>row(k.id,k.name||k.id,"Gmail ID + PAN (kitchen login)",true)).join("")}${extra.map(u=>row(u.id,u.name||u.id,"Google account",u.active)).join("")}
  ${K.length||extra.length?"":`<tr><td colspan="6" class="muted">No kitchen logins yet. Staff get one from Staff → Team.</td></tr>`}</tbody></table></div>
  ${isAdmin()?`<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><input id="st-gmail" placeholder="Add a Google account (Gmail)" style="min-width:240px"><button class="btn small" data-a="stAddG">Give store access</button></div>`:""}`}
J.act("stUser",async el=>{const id=el.dataset.x;const f=F();if(!f)return;await J.safe(()=>f.collection("storeusers").doc(id).set({email:id,name:el.dataset.n||id,active:el.checked,...(el.checked?{until:null,why:""}:{}),by:S.me.email,at:Date.now()},{merge:true}),el.checked?"Store access given":"Store access closed")});
J.act("stAddG",async()=>{const v=String(document.getElementById("st-gmail")?.value||"").trim().toLowerCase();if(!/^[^@\s]+@gmail\.com$/.test(v))return toast("Enter a Gmail address");
  await J.safe(()=>F().collection("storeusers").doc(v).set({email:v,name:v.split("@")[0],active:true,google:true,by:S.me.email,at:Date.now()},{merge:true}),"Store access given")});

/* ---------- the tab ---------- */
function vOuts(){const t7=J.addDays(today(),-7);const L=J.all("moves").filter(m=>m.src==="store"&&m.date>=t7).sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,200);
  return `<div class="tbl-wrap"><table class="fit"><thead><tr><th>When</th><th>Item</th><th class="num">Qty</th><th>To</th><th>Reason</th><th>By</th><th>Check</th></tr></thead><tbody>${L.map(m=>{const l=arr(m.lines)[0]||{};const it=J.get("items",l.item);
    return `<tr><td style="white-space:nowrap">${when(m.at||m.createdAt)}</td><td>${esc(it?.name||"")}</td><td class="num">${qf.format(+l.qty||0)} ${esc(it?.unit||"")}</td><td>${esc(m.dept||"")}</td><td>${esc(m.note||"")}</td><td>${esc(m.hand||m.by||"")}</td><td>${arr(m.fl).length?(m.rv?'<span class="chip ok">Checked</span>':'<span class="chip warn">Flagged</span>'):'<span class="chip ok">Clean</span>'}</td></tr>`}).join("")||'<tr><td colspan="7" class="muted">No store outs in the last 7 days.</td></tr>'}</tbody></table></div>`}
function vStore(){listen();const M=SS.get("meta");const n=J.storeAlertCount();
  return `<div class="kpis">${J.kpi("Store alerts",String(n),n?"to check":"all clear")}${J.kpi("Items on the phones",String(M?.n??"—"),M?.at?"copied "+when(M.at):"not copied yet")}${J.kpi("Store logins",String([...SU.values()].filter(u=>u.active).length),"with store access")}</div>
  <section class="panel"><h2 class="ph">Alerts</h2><div class="pb">${vAlerts()}</div></section>
  <section class="panel"><h2 class="ph">Store Outs (7 Days)</h2><div class="pb">${vOuts()}</div></section>
  <section class="panel"><h2 class="ph">Store Logins</h2><div class="pb"><p class="hint" style="margin-top:0">Tick who may use the store app. Kitchen staff sign in with their Gmail ID and PAN; their store access closes by itself when their kitchen login closes.</p>${vLogins()}</div></section>
  <section class="panel"><h2 class="ph">Install On The Store Phone</h2><div class="pb"><div class="tbl-wrap"><table class="fit"><tbody>
   <tr><td><b>Android app</b></td><td><a href="${APK_URL}" target="_blank" rel="noopener">Download JCGG-Store.apk</a></td><td class="hint">Open on the phone, allow install from this source once, then sign in.</td></tr>
   <tr><td><b>Web app</b></td><td><a href="${APP_URL}" target="_blank" rel="noopener">${APP_URL}</a></td><td class="hint">Open in Chrome → ⋮ → Add to Home screen.</td></tr></tbody></table></div></div></section>`}
const inv=J.MODS.find(m=>m.id==="inventory");if(inv&&!inv.tabs.some(t=>t[0]==="storeapp"))inv.tabs.push(["storeapp","Store app",vStore]);

/* ---------- left-bar badge for the Super Admin while alerts wait ---------- */
function badge(){const old=[...document.querySelectorAll(".st-badge")];const n=S.ready&&sa()?J.storeAlertCount():0;if(!n){old.forEach(b=>b.remove());return}
  const h=`<span>📦 Store Alerts</span><i>${n}</i>`;
  for(const [host,after,cls] of [[document.querySelector(".rail"),".brand","sc-badge st-badge"],[document.querySelector(".mtop"),"","sc-badge sc-m st-badge"]]){if(!host)continue;let b=host.querySelector(".st-badge");
    if(!b){b=document.createElement("button");b.type="button";b.className=cls;b.dataset.a="stOpen";const a=after&&host.querySelector(after);a?a.after(b):host.appendChild(b)}
    if(b._h!==h){b.innerHTML=h;b._h=h}b.title=n+" store entr"+(n===1?"y":"ies")+" to check"}}
J.act("stOpen",()=>J.go("inventory",!flagged().length&&!edits().length&&J.countWaiting?.()?"stockcount":"storeapp"));
J.afterRender.push(badge);
})();
