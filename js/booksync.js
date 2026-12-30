/* Book sync + database meter. Purpose: open the app with few database reads (free plan: 50,000 a day, shared by all devices).
   Entries (vouchers) and stock movements of closed months are kept on this device; from the server come only the current month
   and what changed since the last visit. How a change is found: every save stamps the record with the server's time (field u) and every
   delete leaves a marker in `tomb`, in the same write. Safety: the closed-month record count is compared with the server once a day, and the
   whole book is downloaded again every few days, so a save made by an old version of the app cannot stay unseen.
   Items, bills and Petpooja days (flat: no month) work the same way since 30 Dec 2026, and the current month is no longer read again at every opening:
   its record count is compared once a day and it is listened to in full only when the counts differ. Cause: 74,000-83,000 reads a day, so the runs before
   the daily reset (1:30 PM) could not load the book and card / wallet spends stayed unposted.
   Meter: the reads Google charges, counted per Google day (it starts at midnight Pacific time) and per device, in meta/usage. */
(()=>{
const J=window.J,{S}=J;
const DELTA=J.DELTA=new Set(["vouchers","moves","items","bills","ppday"]);const FLAT=J.FLAT=new Set(["items","bills","ppday"]);
/* the flat ones are loaded in full more often for the first two weeks: a device still on the old version saves them without the time stamp */
const FULL_DAYS=c=>FLAT.has(c)&&Date.now()<Date.UTC(2027,0,14)?2:7;
/* ---- small store on this device ---- */
let dbp=null;
const idb=()=>dbp||(dbp=new Promise((ok,no)=>{const r=indexedDB.open("jcgg-book",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));
const tx=async(mode,fn)=>{const d=await idb();return new Promise((ok,no)=>{const t=d.transaction("kv",mode);const q=fn(t.objectStore("kv"));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error)})};
const kv=J.kv={get:k=>tx("readonly",s=>s.get(k)),put:(k,v)=>tx("readwrite",s=>s.put(v,k)),del:k=>tx("readwrite",s=>s.delete(k)),clear:()=>tx("readwrite",s=>s.clear())};
/* ---- meter ---- */
const LIM={r:50000,w:20000},RK="jcgg-rd";
let last={};try{last=JSON.parse(localStorage.getItem(RK)||"{}")}catch(e){}
const live={};const cnt={r:0,w:0};let cntAt=Date.now();
const ptDay=t=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Los_Angeles",year:"numeric",month:"2-digit",day:"2-digit"}).format(t||Date.now());
/* next midnight in Pacific time */
const resetAt=()=>{const d=ptDay();let lo=Date.now(),hi=lo+26*36e5;while(hi-lo>1000){const m=(lo+hi)/2;ptDay(m)===d?lo=m:hi=m}return Math.round(hi/6e4)*6e4};
const count=J.dbCount=(k,n)=>{cnt[k]+=n;if(window.JCVC)JCVC.fb(k,n)};
/* a listener that comes back within 30 minutes is charged only for changes; later it is charged for every record again */
J.dbTrack=key=>{let synced=false;return {see(fromCache,size,ch){if(fromCache){if(synced){synced=false;delete live[key];last[key]=Date.now()}return false}
    if(!synced){synced=true;const gap=Date.now()-(last[key]||0);count("r",live[key]||gap<18e5?ch:Math.max(1,size));live[key]=1;last[key]=Date.now();return true}
    if(ch)count("r",ch);return false},stop(){if(live[key]){delete live[key];last[key]=Date.now()}}}};
const saveLast=()=>{const t=Date.now();for(const k in live)last[k]=t;for(const k in last)if(t-last[k]>864e5)delete last[k];try{localStorage.setItem(RK,JSON.stringify(last))}catch(e){}};
const dev=()=>{let id="",n="";try{id=localStorage.getItem("jcgg-device-id")||"";n=localStorage.getItem("jcgg-device-name")||""}catch(e){}
  const ua=navigator.userAgent;const os=/Android/.test(ua)?"Android":/iPhone|iPad/.test(ua)?"iPhone":/Windows/.test(ua)?"Windows":/Mac/.test(ua)?"Mac":"Other";const br=/Edg\//.test(ua)?"Edge":/Claude|Electron/.test(ua)?"Claude":/Chrome\//.test(ua)?"Chrome":/Safari/.test(ua)?"Safari":"Browser";
  return {id:(id||"x").replace(/[^\w]/g,"").slice(0,8)||"x",n:(n||os+" "+br)+" · "+String(S.me?.name||"").split(" ")[0]}};
async function flush(force){saveLast();const n=cnt.r+cnt.w;const f=J.fdb?.();if(!n||!f||S.mode!=="cloud"||S.me.kitchen||S.me.cc||J.readOnly())return;if(!force&&n<25&&Date.now()-cntAt<18e5)return;
  const r=cnt.r,w=cnt.w;cnt.r=cnt.w=0;cntAt=Date.now();const I=firebase.firestore.FieldValue.increment,d=dev();
  const days={[ptDay()]:{r:I(r),w:I(w+1),by:{[d.id]:{n:d.n,r:I(r),w:I(w+1)}}}};
  const old=Object.keys(J.get("meta","usage")?.d||{}).sort().slice(0,-10);for(const k of old)days[k]=firebase.firestore.FieldValue.delete();
  try{await f.collection("meta").doc("usage").set({id:"usage",d:days},{merge:true})}catch(e){cnt.r+=r;cnt.w+=w}}
setInterval(()=>flush(false),6e4);addEventListener("pagehide",()=>flush(true));
J.dbUsage=()=>{const day=ptDay(),u=J.get("meta","usage")?.d?.[day]||{};const r=(+u.r||0)+cnt.r,w=(+u.w||0)+cnt.w;const at=resetAt();const p=x=>Math.round(x*10)/10;
  return {r,w,rl:LIM.r,wl:LIM.w,rp:p(r/LIM.r*100),wp:p(w/LIM.w*100),reset:new Date(at).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",hour12:false}),left:Math.max(0,Math.round((at-Date.now())/6e4)),
    by:Object.values(u.by||{}).map(x=>({n:x.n||"",r:+x.r||0,w:+x.w||0})).sort((a,b)=>b.r-a.r)}};
J.clearDevice=async()=>{last={};for(const k in live)delete live[k];try{localStorage.removeItem(RK)}catch(e){}try{await kv.clear()}catch(e){}};
/* ---- closed months on the device ---- */
const ms=u=>u&&u.toMillis?u.toMillis():0;
const merge=(t,p)=>{for(const k in p){if(p[k]&&typeof p[k]==="object"&&!Array.isArray(p[k])){t[k]=t[k]&&typeof t[k]==="object"&&!Array.isArray(t[k])?t[k]:{};merge(t[k],p[k])}else t[k]=p[k]}return t};
const copy=o=>JSON.parse(JSON.stringify(o));
const serverNow=async()=>{try{const r=await fetch("manifest.webmanifest?_="+Date.now(),{method:"HEAD",cache:"no-store"});const t=Date.parse(r.headers.get("date"));if(t)return t}catch(e){}return Date.now()-36e5};
const row=d=>{const y=d.data({serverTimestamps:"estimate"});const u=ms(y.u);/* read the time before decoding: decoding would turn it into a plain object */delete y.u;const x=J.dec(y);return {d:{id:d.id,...x},u,pw:d.metadata.hasPendingWrites}};
const gen={};J.bookState={};
/* full(done) = the old way of loading (every month from the server); called with a function that must get the finished, confirmed book */
J.deltaSub=({col,months,flat,full,show,stop})=>{const g=gen[col]=(gen[col]||0)+1,dead=()=>gen[col]!==g;const f=J.fdb(),key=S.me.id+"|"+col,from=flat?"0":months[0],end=flat?"9":months.at(-1),cur=J.monthId(0);const un=[];stop(()=>{gen[col]++;un.forEach(x=>x());un.length=0});
  const st=J.bookState[col]={mode:"start"};
  const listen=(q,name,cb)=>{const t=J.dbTrack(name);const u=q.onSnapshot({includeMetadataChanges:true},s=>{if(dead())return;const ch=s.docChanges().length;const flip=t.see(s.metadata.fromCache,s.size,ch);if(!ch&&!flip&&cb.seen&&!s.docChanges({includeMetadataChanges:true}).length)return;cb.seen=1;cb(s)},e=>J.onDbErr?.(e));un.push(()=>{t.stop();u()})};
  const goFull=async()=>{st.mode="full";const wm=await serverNow()-36e5;if(dead())return;let tm=0;
    full(docs=>{if(dead())return;clearTimeout(tm);tm=setTimeout(()=>{if(!dead())kv.put(key,{v:1,from,wm,fullAt:wm,docs:docs(),us:{}}).then(()=>{st.saved=Date.now()}).catch(()=>{})},4000)})};
  const goDelta=rec=>{st.mode="delta";const base=new Map(rec.docs.map(d=>[d.id,d]));const us=rec.us||{};let L=null,live=false,liveDocs=[],chg=[],tomb=[],dSync=false,tSync=false,shown=false,tm=0,checked=false;
    const uOf=id=>us[id]||0;
    const compose=conf=>{const R=new Map(),U={...us};for(const [id,d] of base)R.set(id,d);
      for(const x of chg){if(conf&&x.pw)continue;const o=R.get(x.d.id);R.set(x.d.id,x.pw&&o?merge(copy(o),x.d):x.d);U[x.d.id]=x.u}
      for(const t of tomb){if(conf&&t.pw)continue;if(R.has(t.id)&&(U[t.id]||0)<t.u){R.delete(t.id);delete U[t.id]}}
      if(L&&!flat){for(const [id,d] of R)if(d.m>=cur)R.delete(id)}
      for(const x of liveDocs){if(conf&&x.pw){const b=base.get(x.d.id);if(b)R.set(x.d.id,b);continue}const o=!L&&x.pw?R.get(x.d.id):null;R.set(x.d.id,o?merge(copy(o),x.d):x.d);if(x.u)U[x.d.id]=x.u}
      return {R,U}};
    const paint=()=>{if(dead())return;shown=true;const {R}=compose(false);show(flat?[...R.values()]:[...R.values()].filter(d=>d.m>=from&&d.m<=end))};
    const save=()=>{clearTimeout(tm);tm=setTimeout(async()=>{if(dead()||live&&!L||!dSync||!tSync)return;const {R,U}=compose(true);let wm=rec.wm;for(const x of [...chg,...tomb])if(!x.pw&&x.u-6e5>wm)wm=x.u-6e5;
        const u2={};for(const id in U)if(R.has(id)&&U[id]>wm-864e5)u2[id]=U[id];
        try{await kv.put(key,{v:1,from,wm,fullAt:rec.fullAt,docs:[...R.values()],us:u2});st.saved=Date.now()}catch(e){}check(R)},3000)};
    /* once a day: do the closed months hold as many records here as on the server? (a count costs 1 read per 1,000 records) */
    const check=async R=>{if(checked)return;checked=true;const ck="chk|"+key;try{const d=await kv.get(ck);if(d===J.today())return;const mine=[...R.values()].filter(x=>flat||x.m>=from&&x.m<cur).length;const srv=await J.dbCountDocs(col,flat?"":from,cur);if(srv==null||dead())return;
        const now=flat?0:[...R.values()].filter(x=>x.m>=cur&&x.m<=end).length,srvNow=flat?0:await J.dbCountDocs(col,cur,end+"~");if(srvNow==null||dead())return;await kv.put(ck,J.today());st.check=[mine,srv,now,srvNow];if(now!==srvNow)goLive();
        if(mine!==srv&&!chg.some(x=>x.pw)&&!tomb.some(x=>x.pw)){console.warn("book check: "+col+" "+mine+" here, "+srv+" on the server — loading again");await kv.del(key);J.resub?.(col)}}catch(e){}};
    const done=()=>{paint();if((!live||L)&&dSync&&tSync)S.synced.add(col);save()};paint();
    const T=firebase.firestore.Timestamp.fromMillis(rec.wm);
    const a=s=>{const syn=!s.metadata.fromCache;if(syn)L=true;if(syn||s.size)liveDocs=s.docs.map(row);done()};const goLive=()=>{if(live||flat||dead())return;live=true;listen(f.collection(col).where("m",">=",cur).where("m","<=",end),col+"|live|"+cur,a)};
    const b=s=>{if(!s.metadata.fromCache)dSync=true;chg=s.docs.map(row);st.changed=s.size;done()};listen(f.collection(col).where("u",">",T),col+"|chg|"+rec.wm,b);
    const c=s=>{if(!s.metadata.fromCache)tSync=true;tomb=s.docs.map(row).filter(x=>x.d.c===col).map(x=>({id:x.d.k,u:x.u,pw:x.pw}));done()};listen(f.collection("tomb").where("u",">",T),"tomb|"+col+"|"+rec.wm,c)};
  kv.get(key).catch(()=>null).then(rec=>{if(dead())return;if(rec&&rec.v===1&&rec.from<=from&&Date.now()-rec.fullAt<FULL_DAYS(col)*864e5&&rec.docs?.length)goDelta(rec);else goFull()})};
J.dbCountDocs=async(col,from,to)=>{const o=firebase.app().options,u=firebase.auth().currentUser;if(!u)return null;const base=(window.JCGG_EMU||"https://firestore.googleapis.com")+"/v1/projects/"+o.projectId+"/databases/(default)/documents:runAggregationQuery";
  const fl=(op,v)=>({fieldFilter:{field:{fieldPath:"m"},op,value:{stringValue:v}}});
  const r=await fetch(base,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await u.getIdToken()},body:JSON.stringify({structuredAggregationQuery:{structuredQuery:{from:[{collectionId:col}],...(from?{where:{compositeFilter:{op:"AND",filters:[fl("GREATER_THAN_OR_EQUAL",from),fl("LESS_THAN",to)]}}}:{})},aggregations:[{alias:"n",count:{}}]}})});
  if(!r.ok)return null;const j=await r.json();const n=+j[0]?.result?.aggregateFields?.n?.integerValue;count("r",Math.max(1,Math.ceil(n/1000)));return Number.isFinite(n)?n:null};
})();
