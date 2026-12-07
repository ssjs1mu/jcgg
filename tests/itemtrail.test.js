const assert=require("assert");const {_it}=require("../js/itemtrail.js");
const mv=[
 {id:"m0",type:"adjust",date:"2026-11-30",note:"Opening stock",lines:[{item:"a",qty:10,rate:50}]},
 {id:"m1",type:"purchase",date:"2026-12-02",vendor:"V1",inv:"B1",by:"x@j",lines:[{item:"a",qty:20,rate:52,gst:5,q:"A"}]},
 {id:"m2",type:"consume",date:"2026-12-03",dept:"Main Kitchen",by:"cook@j",lines:[{item:"a",qty:6}]},
 {id:"m3",type:"consume",date:"2026-12-03",rcp:1,dept:"Sales (Recipes)",lines:[{item:"a",qty:5}]},
 {id:"m4",type:"adjust",date:"2026-12-04",note:"Wastage — spilt",by:"cook@j",lines:[{item:"a",qty:-1}]},
 {id:"m5",type:"return",date:"2026-12-05",lines:[{item:"a",qty:2}]},
 {id:"m6",type:"consume",auto:"asset",date:"2026-12-05",lines:[{item:"a",qty:1}]},
 {id:"m7",type:"adjust",date:"2026-12-06",note:"Physical count",lines:[{item:"a",qty:-3}]},
 {id:"m8",type:"purchase",date:"2026-12-20",lines:[{item:"a",qty:99,rate:1}]}];
const T=_it.trail(mv,["a","zz"],"2026-12-01","2026-12-10").a;
assert.strictEqual(T.open,10,"opening = everything before the period");assert.strictEqual(T.in,20);assert.strictEqual(T.sales,5);assert.strictEqual(T.issue,6);
assert.strictEqual(T.waste,1);assert.strictEqual(T.ret,2);assert.strictEqual(T.asset,1);assert.strictEqual(T.countOut,3,"a count shortfall is its own bucket, not wastage");
assert.strictEqual(T.close,10+20-5-6-1-2-1-3,"open + in − every end = close (later purchases ignored)");
assert.deepStrictEqual(T.buys.map(b=>[b.vendor,b.inv,b.qty,b.rate,b.q]),[["V1","B1",20,52,"A"]],"purchase chain keeps vendor, bill, rate, quality");
assert.strictEqual(T.lastCount,"2026-12-06");assert.deepStrictEqual(T.by["cook@j"],{n:2,qty:7},"who issued / wasted, how often, how much");
assert.strictEqual(_it.trail(mv,["zz"],"2026-12-01","2026-12-10").zz.close,0,"item with no moves is all zero");
const A=_it.audit(T,{rate:50,tol:2,hasRecipe:true});
assert.strictEqual(A.expected,5);assert.strictEqual(A.reported,7);assert.strictEqual(A.actual,5+6+1+3,"actual use = open + in − returns − assets − closing");
assert.strictEqual(A.vA,10);assert.strictEqual(A.pA,200);assert.ok(A.flags.includes("actual-red")&&A.flags.includes("reported-red")&&A.flags.includes("count-short"));assert.strictEqual(A.vAval,500);
const N=_it.audit({...T,sales:0},{hasRecipe:false});assert.deepStrictEqual(N.flags,["cannot"],"no recipe link and no sales use: listed as cannot be checked, never passed");
const ok=_it.audit({open:10,in:0,adjIn:0,countIn:0,sales:5,issue:0,waste:0,countOut:0,ret:0,asset:0,personal:0,expense:0,close:5},{tol:3,hasRecipe:true});assert.deepStrictEqual(ok.flags,["unreported"],"within tolerance: no variance flag; staff logged nothing against sales use, so it says so");
assert.strictEqual(_it.tolOf("Edible Oils"),3);assert.strictEqual(_it.tolOf("Basmati Rice"),2);assert.strictEqual(_it.tolOf("Onion"),8);assert.strictEqual(_it.tolOf("Lighters"),5);assert.strictEqual(_it.tolOf("Basmati Rice",{rice:4}),4,"editable override wins");
console.log("itemtrail tests passed");
