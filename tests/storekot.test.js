/* Staff KOT entered on the Store phone (made-up names and rates): priced here, one KOT per person, saved once */
const a=require("assert");const C={kots:new Map(),accounts:new Map(),meta:new Map(),vouchers:new Map(),ppday:new Map()};
const T="2026-12-30",AT=Date.parse("2026-12-30T08:00:00Z");
for(const [i,n,k] of [["s1","Asha","staff"],["s2","Bimal","staff"],["x1","Shop","vendor"]])C.accounts.set(i,{id:i,name:n,kind:k});
const menu=[{id:"m1",name:"Rice",cat:"STAFF",r:{staff:20}},{id:"m2",name:"Dal",cat:"STAFF",r:{staff:15}},{id:"m3",name:"Cake",cat:"X",r:{}}];
const J={S:{c:C,me:{}},esc:String,r2:x=>Math.round(x*100)/100,inr:{format:String},inr0:{format:String},money:String,money0:String,fmtDate:x=>x,today:()=>T,uid:()=>"u",fld:()=>"",num:Number,toast(){},monthLabel:x=>x,pad:x=>String(x).padStart(2,"0"),
  ui:(k,d)=>d,act(){},mod(){},settings:()=>({kotStaff:{s1:true,s2:true}}),daysInMonth:()=>31,get:(c,i)=>C[c].get(i),all:c=>[...C[c].values()],addDays:(d,n)=>new Date(Date.parse(d+"T12:00:00Z")+n*864e5).toISOString().slice(0,10),
  store:{put:async(c,d)=>{if(c==="kots")J.skGuard(d);C[c].set(d.id,d)},del:async(c,i)=>C[c].delete(i)},monthLocked:(m,s)=>J.lock===s,staffList:()=>[C.accounts.get("s1"),C.accounts.get("s2")],menuItems:()=>menu,menuRate:(m,k)=>m.r[k]||null,allRates:m=>Object.entries(m.r).map(([k,v])=>[k,k,v]),staffPrice:m=>({rate:m.r.staff||0,basis:"staff"}),RATE_LABEL:{}};
global.window={J,_skCr:1};global.localStorage={getItem:()=>null,setItem(){}};global.document={};require("../js/mod-staffkot.js");
const E=(id,lines,o={})=>({id,at:AT,hand:"Tara",by:"t@x",f:{kot:{v:1,d:T,lines}},...o});const L=(s,m,q)=>({s,m,q,n:m,sn:s});
(async()=>{const e=E("se-1",[L("s1","m1",2),L("s1","m2",1),L("s2","m1",1)]);let r=await J.skFromStore(e);a.deepEqual([r.n,r.total,r.fl.length],[2,75,0]);
  const k=C.kots.get("sk-se-1-0");a.equal(k.total,55);a.equal(k.staffName,"Asha");a.equal(k.by,"Tara");a.equal(k.no,"SK-2612-001");a.equal(C.kots.get("sk-se-1-1").no,"SK-2612-002");
  await J.skFromStore(e);a.equal(C.kots.size,2,"the same entry is never saved twice");
  r=await J.skFromStore(E("se-2",[L("s2","m1",1)],{at:AT+600000}));a.equal(r.fl.length,1,"same food within the hour is flagged");a.equal(C.kots.get("sk-se-2-0").no,"SK-2612-003");
  r=await J.skFromStore(E("se-3",[L("s2","m1",1)],{at:AT+5*36e5}));a.equal(r.fl.length,0,"dinner after lunch is normal");
  const n=C.kots.size;for(const [x,re] of [[[L("s1","m3",1)],/No staff rate/],[[L("s1","zz",1),L("s2","m1",1)],/Not on the menu/],[[L("x1","m1",1)],/Staff not found/],[[],/No quantities/]]){r=await J.skFromStore(E("se-h",x));a.ok(re.test(r.held[0]),r.held)}
  const old=E("se-o",[L("s1","m1",1)]);old.f.kot.d="2026-12-20";a.ok(/last 7 days/.test((await J.skFromStore(old)).held.join()));old.f.kot.d="2026-12-31";a.ok((await J.skFromStore(old)).held);
  /* daily lock */old.f.kot.d="2026-12-29";a.ok(/Day locked/.test((await J.skFromStore(old)).held[0]),"yesterday is closed for staff");
  old.f.kot.u={toMillis:()=>Date.parse("2026-12-30T00:30:00Z")};old.at=Date.parse("2026-12-29T10:00:00Z");a.ok(/Day locked/.test((await J.skFromStore(old)).held[0]),"a phone clock set back does not help");
  a.ok(/Day locked/.test((await J.skFromStore(old,{force:true})).held[0]),"an Admin cannot force it");
  const Y={id:"sk-y",kind:"staff",date:"2026-12-29",items:[]};C.kots.set("sk-y",Y);a.throws(()=>J.skGuard(Y),/locked/);a.throws(()=>J.skGuard({...Y,date:T}),/locked/);J.skGuard({...Y,id:"n",date:T});J.skGuard({...Y,kind:"pos",id:"p"});
  J.S.me.owner=true;J.skGuard(Y);J.S.me.owner=false;C.kots.delete("sk-y");
  C.meta.set("roles",{map:{"boss@x":"Super Admin"}});r=await J.skFromStore({...old,id:"se-b",by:"boss@x"});a.equal(r.n,1,"the Super Admin may add a past day from the phone");
  const late=E("se-t",[L("s2","m2",1)]);late.at=Date.parse("2026-12-29T18:00:00Z");late.f.kot.d="2026-12-29";a.equal((await J.skFromStore(late)).n,1,"sent before midnight, saved the next morning");C.kots.delete("sk-se-b-0");C.kots.delete("sk-se-t-0");
  J.lock="s1";a.ok(/locked/.test((await J.skFromStore(E("se-l",[L("s1","m1",1)]))).held[0]));J.lock="";a.equal(C.kots.size,n,"nothing is saved from a held entry");
  const R=J.skStoreRef();a.deepEqual(R.menu.map(m=>m.n),["Dal","Rice"]);a.ok(!/rate|"r"/.test(JSON.stringify(R)),"no rates go to the phones");a.equal(R.staff.length,2);const D=J.skStoreDays();a.equal(D.length,n);a.deepEqual(J.skStoreAmts()["sk-se-1-0"].length,C.kots.get("sk-se-1-0").items.length);a.deepEqual(J.skStoreRates().m1,[20,"staff"]);a.ok(!("total" in D[0]));
  /* the rate shown on the phone */menu[0].r.gr=30;r=await J.skFromStore(E("se-r1",[{...L("s1","m1",1),r:30,b:"gr"}],{at:AT+9*36e5}));a.equal(C.kots.get("sk-se-r1-0").total,30);a.equal(r.fl.length,0);
  r=await J.skFromStore(E("se-r2",[{...L("s1","m1",1),r:17,b:"staff"}],{at:AT-9*36e5}));a.equal(C.kots.get("sk-se-r2-0").total,20);a.ok(/was ₹17/.test(r.fl[0]));C.kots.delete("sk-se-r1-0");C.kots.delete("sk-se-r2-0");delete menu[0].r.gr;
  /* change and delete from the phone */const K=(id,kx,o={})=>({id,at:AT,hand:"Tara",by:"t@x",f:{kx:{v:1,d:T,...kx}},...o});const was={s:"s1",l:[{n:"Rice",q:2},{n:"Dal",q:1}]};
  C.kots.get("sk-se-1-0").items[0].rate=18;r=await J.skStoreChange(K("se-c1",{op:"edit",id:"sk-se-1-0",s:"s2",was,lines:[{x:0,n:"Rice",q:3},{m:"m2",n:"Dal",q:2}]}));
  const ch=C.kots.get("sk-se-1-0");a.equal(ch.staff,"s2");a.equal(ch.total,84,"the line that stays keeps its rate, the new one takes the staff rate");a.equal(ch.editedBy,"Tara");a.equal(ch.no,"SK-2612-001");a.equal(r.prev.total,55);
  a.ok(/changed by someone else/.test((await J.skFromStore(K("se-c2",{op:"edit",id:"sk-se-1-0",s:"s1",was,lines:[{x:0,n:"Rice",q:1}]}))).held[0]),"based on an old picture of the KOT");
  C.kots.set("sk-y",{id:"sk-y",kind:"staff",date:"2026-12-29",staff:"s1",items:[{name:"Rice",qty:1,rate:20}],total:20});
  a.ok(/Day locked/.test((await J.skFromStore(K("se-c3",{op:"del",id:"sk-y",d:T}))).held[0]),"the KOT's own date counts, not the date sent");a.ok(C.kots.has("sk-y"));
  a.equal((await J.skFromStore(K("se-c4",{op:"del",id:"sk-y"},{by:"boss@x"}))).n,1);a.ok(!C.kots.has("sk-y"),"the Super Admin may delete any day");
  const far=E("se-far",[L("s1","m1",1)],{by:"boss@x"});far.f.kot.d="2026-11-02";a.equal((await J.skFromStore(far)).n,1,"and add any day");C.kots.delete("sk-se-far-0");
  J.storeEdits=()=>[{id:"se-w",f:{kot:{}},st:""}];a.ok((await J.skFromStore(K("se-c5",{op:"del",id:"sk-se-w-0"}))).wait,"its entry is still on the way");J.storeEdits=null;
  C.kots.set("sk-b",{id:"sk-b",kind:"staff",date:T,staff:"s1",bill:"77",items:[]});a.ok(/bill #77/.test((await J.skFromStore(K("se-c6",{op:"del",id:"sk-b"}))).held[0]));C.kots.delete("sk-b");
  a.equal(await J.skStoreUndo({...K("se-c1",{op:"edit"}),prev:{kot:r.prev}}),1);a.equal(C.kots.get("sk-se-1-0").staff,"s1");
  a.equal(await J.skStoreUndo(e),2);a.equal(C.kots.size,n-2);console.log("store kot ok")})().catch(e=>{console.error(e);process.exit(1)});
