const assert=require("assert");const {_bd}=require("../js/billdiv.js");
const seen=new Set(["jcgg"]);const R=(id,div)=>({id,name:id,...(div?{div}:{})});
// restricted login: hides personal and unmarked
const dues={id:"dues",items:[R("a","jcgg"),R("b","mkj"),R("c")],emis:[R("e1","fam")],lics:[R("l1","jcgg")]};
let f=_bd.filterDoc(dues,false,seen);
assert.deepStrictEqual(f.items.map(x=>x.id),["a"],"restricted keeps only visible items");
assert.deepStrictEqual(f.emis,[],"personal emi hidden");assert.deepStrictEqual(f.lics.map(x=>x.id),["l1"]);
// super admin sees everything including unmarked
assert.strictEqual(_bd.filterDoc(dues,true,seen),dues,"seeAll returns doc unchanged");
// a login granted mkj sees mkj but not fam or unmarked
f=_bd.filterDoc(dues,false,new Set(["jcgg","mkj"]));assert.deepStrictEqual(f.items.map(x=>x.id),["a","b"]);
// single-record docs
assert.strictEqual(_bd.filterDoc({id:"cc-1234",div:"mkj"},false,seen),null,"personal card hidden");
assert.strictEqual(_bd.filterDoc({id:"ebill-9",div:"jcgg"},false,seen).id,"ebill-9");
assert.strictEqual(_bd.filterDoc({id:"settings"},false,seen).id,"settings","other docs untouched");
// save guard: restricted login saved the filtered doc; hidden records must survive
let next={...f=_bd.filterDoc(dues,false,seen),items:[R("a","jcgg"),R("n","jcgg")]};
let m=_bd.mergeHidden(next,dues,false,seen);
assert.deepStrictEqual(m.items.map(x=>x.id).sort(),["a","b","c","n"],"hidden b,c re-added; new n kept");
assert.deepStrictEqual(m.emis.map(x=>x.id),["e1"],"hidden emi survives untouched field");
// visible item deleted by the user stays deleted
next={...f,items:[]};m=_bd.mergeHidden(next,dues,false,seen);
assert.deepStrictEqual(m.items.map(x=>x.id).sort(),["b","c"],"deleted visible item is gone, hidden remain");
// restricted login cannot overwrite a hidden single record
const raw={id:"cc-1234",div:"mkj",x:1};assert.strictEqual(_bd.mergeHidden({id:"cc-1234",x:2},raw,false,seen),raw);
assert.ok(_bd.isBillDoc("dues")&&_bd.isBillDoc("telecom")&&_bd.isBillDoc("ebill-5")&&_bd.isBillDoc("cc-0495")&&!_bd.isBillDoc("settings"));
console.log("billdiv tests passed");
// merging into a doc that already holds the hidden record does not duplicate it
m=_bd.mergeHidden(dues,dues,false,seen);assert.strictEqual(m.items.length,3,"no duplicates");
console.log("billdiv dedupe passed");
// pre-mark from the linked ledger
const divFor=id=>({L1:"jcgg",L2:"mkj",L3:"fam"})[id]||"";
let p=_bd.premarkDoc({id:"dues",items:[{id:"a",exp:"L2"},{id:"b",party:"L1"},{id:"c",exp:"zz"},{id:"d",exp:"L1",div:"fam"},{id:"e",exp:"",cled:"L3"}],emis:[{id:"m",exp:"L2"}],lics:[]},divFor);
assert.deepStrictEqual(p.doc.items.map(x=>x.div),["mkj","jcgg",undefined,"fam","fam"],"linked ledger sets div; marked kept; unlinked left");
assert.strictEqual(p.doc.emis[0].div,"mkj");assert.deepStrictEqual(p.set,4,"counts records newly marked");assert.strictEqual(p.left,1);
p=_bd.premarkDoc({id:"cc-1",ledger:"L2"},divFor);assert.strictEqual(p.doc.div,"mkj");
p=_bd.premarkDoc({id:"ebill-1",ledger:"nope"},divFor);assert.strictEqual(p.doc.div,undefined);assert.strictEqual(p.left,1);
console.log("billdiv premark passed");
assert.strictEqual(_bd.divCheck({div:""}),"Mark it JCGG or Personal.");assert.strictEqual(_bd.divCheck({}),"Mark it JCGG or Personal.");assert.strictEqual(_bd.divCheck({div:"mkj"}),null);assert.strictEqual(_bd.divCheck({div:"x"}),"Mark it JCGG or Personal.");
console.log("billdiv check passed");
