/* Gas cylinders: steps, phone entries, purchases and month-wise use (made-up figures) */
const a=require("assert");const C={meta:new Map(),accounts:new Map([["exp-gas",{id:"exp-gas",svc:[{id:"d",name:"Gas Delivery Charges"}]}]]),vouchers:new Map()};
const iso=d=>d.toISOString().slice(0,10),ad=(d,n)=>iso(new Date(Date.parse(d+"T12:00:00Z")+n*864e5));
const mg=(a,b)=>{const o={...a};for(const k in b)o[k]=b[k]&&typeof b[k]==="object"&&!Array.isArray(b[k])?mg(o[k]||{},b[k]):b[k];return o};
const J={S:{c:C,mode:"cloud",me:{name:"Boss"}},MODS:[{id:"assets",tabs:[]}],esc:String,r2:x=>Math.round(x*100)/100,today:()=>"2027-01-20",fld:()=>"",toast(){},act(){},addDays:ad,daysBetween:(x,y)=>Math.round((Date.parse(y)-Date.parse(x))/864e5),
  monthsBetween:(x,y)=>{const o=[];let [Y,M]=x.split("-").map(Number);while(`${Y}-${String(M).padStart(2,"0")}`<=y){o.push(`${Y}-${String(M).padStart(2,"0")}`);if(++M>12){M=1;Y++}}return o},
  monthLabel:x=>x,ui:(k,d)=>d,emptyRow:()=>"",get:(c,i)=>C[c].get(i),all:c=>[...C[c].values()],store:{put:async(c,d)=>C[c].set(d.id,JSON.parse(JSON.stringify(d))),/* as the live database: a patch merges, dots in a name mean nothing */patch:async(c,i,p)=>C[c].set(i,mg(C[c].get(i),JSON.parse(JSON.stringify(p))))},whenSynced:async()=>true};
global.window={J};require("../js/gas.js");
/* what is on screen must be what was saved: the page's own copy is ignored */const set0=C.meta.set.bind(C.meta);let own=false;for(const k of ['put','patch']){const f=J.store[k];J.store[k]=async(...x)=>{own=true;try{return await f(...x)}finally{own=false}}}C.meta.set=(k,v)=>own?set0(k,v):C.meta;
const V=(id,date,lines)=>C.vouchers.set(id,{id,no:id,date,lines});const g=(dr,n,s)=>({a:"exp-gas",dr,cr:0,n,s});
V("v1","2026-11-10",[g(3100,"Cylinder"),g(20,"x","d"),{a:"cash",dr:0,cr:3120}]);V("v2","2027-01-02",[g(6100,"UPI"),{a:"bank",dr:0,cr:6100}]);V("v3","2027-01-05",[{a:"bank",dr:19.5,cr:0},{a:"exp-gas",dr:0,cr:19.5}]);V("v0","2026-10-01",[g(400,"odd"),{a:"cash",dr:0,cr:400}]);
const E=(id,gas,at=1)=>({id,at,hand:"Tara",f:{gas}});
(async()=>{let r=await J.gasFromStore(E("se-1",{op:"new",q:2,t:"c19",s:"b",d:"2027-01-01"}));a.equal(r.n,2);a.equal((await J.gasFromStore(E("se-1",{op:"new",q:2,t:"c19",s:"b",d:"2027-01-01"}))).n,0,"never saved twice");
  const id="gc-se-1-0",M=(s,d,op="mark")=>J.gasFromStore(E("m",{op,id,s,d}));
  a.equal((await M("r","2027-01-03")).n,1);a.ok(/before/.test((await M("s","2027-01-02")).held[0]));a.ok(/future/.test((await M("s","2027-02-02")).held[0]));a.ok(/already/.test((await M("r","2027-01-04")).held[0]));a.equal((await M("r","2027-01-03")).n,0);
  await M("s","2027-01-03");await M("k","2027-01-05");a.ok(/last step/.test((await M("s","","undo")).held[0]));await M("k","","undo");a.ok(!C.meta.get("gas").cyl[id].d.k);await M("k","2027-01-06");await M("e","2027-01-16");
  a.ok((await J.gasFromStore(E("m",{op:"mark",id:"zz",s:"r",d:"2027-01-03"}))).held);
  const X=J.gasCalc();a.deepEqual(X.P.map(p=>p.n),[0,1,2]);a.equal(X.by[id].id,"v2");a.equal(X.P[2].each,3050);a.equal(X.P[2].got,2);
  const j=X.M.find(m=>m.m==="2027-01");a.deepEqual([j.buy,j.b,j.r,j.k,j.e,j.kg,j.days,j.net],[2,2,1,1,1,19,10,6080.5]);a.equal(X.M.find(m=>m.m==="2026-11").del,20);
  const S=J.gasStoreCopy();a.equal(S.c.length,2);a.equal(S.no,2);a.ok(!/3050|6100/.test(JSON.stringify(S)),"no amounts on the phones");a.ok(/G-001/.test(J.MODS[0].tabs[0][2]()));console.log("gas ok")})().catch(e=>{console.error(e);process.exit(1)});
