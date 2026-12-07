const assert=require("assert");const {_et}=require("../js/exptree.js");
// pack sizes
assert.deepStrictEqual(_et.parseSize("Amul Milk 2 Ltr"),{qty:2,unit:"l"});assert.deepStrictEqual(_et.parseSize("Keventer 500ml"),{qty:500,unit:"ml"});
assert.deepStrictEqual(_et.parseSize("Basmati Rice 5kg"),{qty:5,unit:"kg"});assert.deepStrictEqual(_et.parseSize("Ghee 200 gm"),{qty:200,unit:"g"});
assert.deepStrictEqual(_et.parseSize("Lighter pack of 10 pcs"),{qty:10,unit:"pc"});assert.strictEqual(_et.parseSize("Onion"),null);
// derive: brand and size stripped from the name to get the micro-category
let d=_et.deriveItem({id:"1",name:"Amul Milk 2 Ltr",cat:"Dairy",brand:"Amul",unit:"pkt"});
assert.deepStrictEqual([d.category,d.sub,d.micro,d.brand,d.packQty,d.packUnit],["Groceries","Dairy Products","Milk","Amul",2,"l"]);
d=_et.deriveItem({id:"2",name:"Onion",cat:"Vegetables",unit:"kg"});assert.deepStrictEqual([d.category,d.sub,d.micro,d.brand,d.packQty,d.packUnit],["Vegetables & Fruits","Vegetables","Onion","",1,"kg"],"loose item: pack = 1 of its unit");
d=_et.deriveItem({id:"3",name:"Soyabean Refined Oil 1 L",cat:"Oils & Ghee",brand:"Fortune"});assert.strictEqual(d.sub,"Edible Oils & Ghee");assert.strictEqual(d.micro,"Soyabean Refined Oil");
d=_et.deriveItem({id:"4",name:"Mystery thing",cat:"Zzz"});assert.strictEqual(d.category,"Needs review","unknown old category is flagged, not guessed");assert.ok(d.flags.includes("category"));
// keys, duplicates, look-alikes
const L=[{id:"a",name:"Amul Milk 2 Ltr",cat:"Dairy",brand:"Amul"},{id:"b",name:"AMUL milk 2L",cat:"Dairy",brand:"amul"},{id:"c",name:"Amul Milk 500 ml",cat:"Dairy",brand:"Amul"},{id:"e",name:"Tomato",cat:"Vegetables"},{id:"f",name:"Tomatoes",cat:"Vegetables"}].map(_et.deriveItem);
assert.strictEqual(_et.itemKey(L[0]),_et.itemKey(L[1]),"same item typed two ways has one key");assert.notStrictEqual(_et.itemKey(L[0]),_et.itemKey(L[2]));
assert.deepStrictEqual(_et.dupGroups(L).map(g=>g.map(x=>x.id)),[["a","b"]]);
assert.deepStrictEqual(_et.lookAlikes(L).map(p=>p.sort()),[["Tomato","Tomatoes"]]);
console.log("exptree tests passed");
