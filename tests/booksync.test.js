/* Book sync against a mock database (made-up records): a second opening reads only what changed, deletes arrive, and a wrong count loads again. */
const a=require("assert");const store=new Map();
global.indexedDB={open(){const r={};setTimeout(()=>{r.result={transaction(){const t={objectStore:()=>({get:k=>({result:store.get(k)&&JSON.parse(store.get(k))}),put:(v,k)=>{store.set(k,JSON.stringify(v));return{}},delete:k=>{store.delete(k);return{}},clear:()=>{store.clear();return{}}})};setTimeout(()=>t.oncomplete&&t.oncomplete(),0);return t}};r.onsuccess()},0);return r}};
global.localStorage={getItem:()=>null,setItem(){},removeItem(){}};global.addEventListener=()=>{};global.setInterval=()=>0;Object.defineProperty(global,"navigator",{value:{userAgent:"x"},configurable:true});
const TS=t=>({toMillis:()=>t});let DB={vouchers:new Map(),items:new Map(),tomb:new Map()},reads=[];let counts=true;
global.firebase={app:()=>({options:{projectId:"p"}}),auth:()=>({currentUser:{getIdToken:async()=>"t"}}),firestore:{Timestamp:{fromMillis:t=>TS(t)},FieldValue:{}}};
const val=v=>v&&v.toMillis?v.toMillis():v;
const q=(c,F)=>({where:(f,o,v)=>q(c,[...F,[f,o,v]]),onSnapshot(o,cb){const docs=[...DB[c]].filter(([,d])=>F.every(([f,op,v])=>{const x=val(d[f]),y=val(v);return x!=null&&(op===">"?x>y:op===">="?x>=y:op==="<="?x<=y:x===y)}));
  reads.push([c,F.map(x=>x[0]+x[1]).join(","),docs.length]);setTimeout(()=>cb({size:docs.length,metadata:{fromCache:false},docChanges:()=>docs,docs:docs.map(([id,d])=>({id,data:()=>({...d}),metadata:{hasPendingWrites:false}}))}),1);return()=>{}}});
global.fetch=async(u,o)=>{if(o?.method==="HEAD")return{headers:{get:()=>new Date().toUTCString()}};const b=JSON.parse(o.body);const sq=(b.structuredAggregationQuery||b).structuredQuery;const c=sq.from[0].collectionId;const fl=sq.where?.compositeFilter?.filters||[];
  const n=[...DB[c].values()].filter(d=>fl.every(({fieldFilter:x})=>x.op==="LESS_THAN"?d.m<x.value.stringValue:d.m>=x.value.stringValue)).length+(counts?0:1);return{ok:true,json:async()=>[{result:{aggregateFields:{n:{integerValue:String(n)},count:{integerValue:String(n)},c:{integerValue:String(n)}}}}]}};
const M="2026-12";global.window={J:{S:{me:{id:"u",name:"T"},synced:new Set(),mode:"cloud"},monthId:()=>M,today:()=>global.DAY,dec:x=>x,get:()=>null,readOnly:()=>false,fdb:()=>({collection:c=>q(c,[])})}};const J=window.J;global.DAY="2026-12-30";let re=[];J.resub=c=>re.push(c);
require("../js/booksync.js");const wait=t=>new Promise(r=>setTimeout(r,t));
const open=async(col,flat)=>{let shown=[],stop,fullUsed=false;reads=[];J.S.synced.clear();J.deltaSub({col,flat,months:["2026-11",M],stop:u=>stop=u,show:d=>shown=d,full:done=>{fullUsed=true;const all=[...DB[col]].map(([id,d])=>{const x={id,...d};delete x.u;return x});reads.push([col,"full",all.length]);shown=all;J.S.synced.add(col);done(()=>all)}});await wait(80);return{shown:()=>shown,full:fullUsed,stop:()=>stop(),reads:()=>reads.reduce((t,r)=>t+r[2],0),names:()=>reads.map(r=>r[1])}};
(async()=>{const old=Date.now()-5*864e5;
  for(let i=0;i<300;i++)DB.vouchers.set("v"+i,{m:i<200?"2026-11":M,n:i,u:TS(old)});for(let i=0;i<100;i++)DB.items.set("i"+i,{name:"x"+i});
  for(const [col,flat,n] of [["vouchers",false,300],["items",true,100]]){
    let o=await open(col,flat);a.ok(o.full,col+": first opening loads all");await wait(4200);o.stop();
    o=await open(col,flat);a.ok(!o.full);a.equal(o.shown().length,n);a.equal(o.reads(),0,col+": nothing changed, nothing read");a.ok(J.S.synced.has(col),col+": counts as loaded");o.stop();
    /* a change today, a new one, a delete */
    const p=flat?"i":"v",now=Date.now();DB[col].set(p+"5",{...(DB[col].get(p+"5")),n:999,u:TS(now)});DB[col].set("new",{m:M,n:1,u:TS(now)});DB[col].delete(p+"7");DB.tomb.set(col+"__"+p+"7",{c:col,k:p+"7",u:TS(now)});
    o=await open(col,flat);const ids=new Map(o.shown().map(d=>[d.id,d]));a.equal(ids.size,n);a.equal(ids.get(p+"5").n,999);a.ok(ids.has("new")&&!ids.has(p+"7"));a.ok(o.reads()<=4,col+": reads "+o.reads());a.ok(!o.names().includes("m>=,m<="),"the month is not read again");
    await wait(3300);o.stop();DB.tomb.clear()}
  /* a save without a time stamp (old app version) in this month: the count differs, so the month is listened to in full */
  global.DAY="2026-12-31";DB.vouchers.set("silent",{m:M,n:7});let o=await open("vouchers",false);a.ok(!o.shown().some(d=>d.id==="silent"));await wait(3400);a.ok(o.names().includes("m>=,m<="),"month read after a count difference");a.ok(o.shown().some(d=>d.id==="silent"));o.stop();
  DB.items.set("silent",{name:"q"});re=[];o=await open("items",true);await wait(3400);a.deepEqual(re,["items"],"items load again after a count difference");o.stop();
  console.log("booksync ok");process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
