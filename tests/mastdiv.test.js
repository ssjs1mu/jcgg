const assert=require("assert");const {_md}=require("../js/mastdiv.js");
const doc={id:"cats",div:{"e|Personal care":"mkj","e|Family trips":"fam","i|Rent received":"mkj"},personal:["Legacy"]};
assert.strictEqual(_md.catDivOf(doc,"e","Personal care"),"mkj");assert.strictEqual(_md.catDivOf(doc,"e","Legacy"),"mkj","legacy personal list = mkj");
assert.strictEqual(_md.catDivOf(doc,"e","Rent received"),"jcgg","kind matters");assert.strictEqual(_md.catDivOf(doc,"i","Rent received"),"mkj");assert.strictEqual(_md.catDivOf(null,"e","x"),"jcgg");
const seen=new Set(["jcgg"]);
assert.strictEqual(_md.visibleCat(doc,"e","Family trips",false,seen),false);assert.strictEqual(_md.visibleCat(doc,"e","Food",false,seen),true);
assert.strictEqual(_md.visibleCat(doc,"e","Family trips",true,seen),true,"super admin");assert.strictEqual(_md.visibleCat(doc,"e","Family trips",false,new Set(["jcgg","fam"])),true);
// ledger created later in a Family category inherits it; explicit div wins
assert.strictEqual(_md.accDiv({kind:"expense",cat:"Family trips"},doc,a=>a.cat),"fam");assert.strictEqual(_md.accDiv({kind:"expense",cat:"Family trips",div:"jcgg"},doc,a=>a.cat),"jcgg");
assert.strictEqual(_md.accDiv({kind:"bank",cat:"Family trips"},doc,a=>a.cat),"","only expense/income inherit");
// next doc: choosing mkj stores it and keeps the legacy list; choosing jcgg removes both
let n=_md.nextCats(doc,"e","Groceries","mkj");assert.strictEqual(n.div["e|Groceries"],"mkj");assert.ok(n.personal.includes("Groceries")&&n.personal.includes("Legacy"));
n=_md.nextCats(n,"e","Groceries","fam");assert.strictEqual(n.div["e|Groceries"],"fam");assert.ok(!n.personal.includes("Groceries"),"fam is not in the legacy mkj list");
n=_md.nextCats(n,"e","Legacy","jcgg");assert.ok(!n.personal.includes("Legacy")&&!("e|Legacy" in n.div));
console.log("mastdiv tests passed");
