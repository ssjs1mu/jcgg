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
// purchases split by the item's sub-category ledger and micro tag; unmapped items stay on the old head
const items={a:{ledger:"L-dairy",svc:"s-milk"},b:{ledger:"L-dairy",svc:"s-curd"},c:{ledger:"L-oil",svc:"s-soy"},d:{}};
const lines=[{item:"a",qty:2,rate:60,gst:5},{item:"a",qty:3,rate:60,gst:5},{item:"b",qty:1,rate:45.5,gst:5},{item:"c",qty:1,rate:150.33,gst:5},{item:"d",qty:4,rate:25,gst:0}];
const tax=Math.round(lines.reduce((s,l)=>s+Math.round(l.qty*l.rate*l.gst)/100,0)*100)/100;const taxable=Math.round(lines.reduce((s,l)=>s+l.qty*l.rate,0)*100)/100;
for(const reg of [true,false]){const target=reg?taxable:Math.round((taxable+tax)*100)/100;const D=_et.purchDebits(lines,id=>items[id],"HEAD",reg,target);
 assert.strictEqual(Math.round(D.reduce((s,x)=>s+x.dr,0)*100)/100,target,"debits add up exactly to the original single debit (reg="+reg+")");
 assert.deepStrictEqual(D.map(x=>[x.a,x.s||""]).sort(),[["HEAD",""],["L-dairy","s-curd"],["L-dairy","s-milk"],["L-oil","s-soy"]],"one debit per ledger and micro-category");
 assert.ok(D.every(x=>x.cr===0));}
assert.deepStrictEqual(_et.purchDebits([{item:"d",qty:1,rate:10,gst:0}],id=>items[id],"HEAD",true,10),[{a:"HEAD",dr:10,cr:0}],"no mapped item = exactly the old posting");
assert.deepStrictEqual(_et.purchDebits([{item:"a",qty:1,rate:10,gst:0,grp:"asset"},{item:"a",qty:1,rate:20,gst:0,personal:true}],id=>items[id],"HEAD",true,30),[{a:"HEAD",dr:30,cr:0}],"asset / personal lines stay on the head — their own journal moves them out");
console.log("purchDebits tests passed");
// month-end stock valuation split by sub-category
const sp=_et.stockSplit({"L-dairy":300,"L-oil":150},{"L-dairy":200},"HEAD",900,1000,"STOCK");
// value 1000, books 900: targets dairy 300, oil 150, head 550; priors dairy 200, oil 0, head 700 (=900-200) → +100, +150, −150
assert.deepStrictEqual(sp.lines.filter(x=>x.a!=="STOCK").map(x=>[x.a,x.dr,x.cr]).sort(),[["HEAD",150,0],["L-dairy",0,100],["L-oil",0,150]].sort(),"each ledger moves by its own closing value less what earlier valuations already booked to it");
assert.strictEqual(Math.round((sp.lines.reduce((t,x)=>t+x.dr-x.cr,0))*100)/100,0,"journal balances");assert.deepStrictEqual(sp.lines.find(x=>x.a==="STOCK"),{a:"STOCK",dr:100,cr:0});
const dn=_et.stockSplit({},{},"HEAD",900,700,"STOCK");assert.deepStrictEqual(dn.lines,[{a:"HEAD",dr:200,cr:0},{a:"STOCK",dr:0,cr:200}],"nothing mapped = exactly the old two-line journal");
assert.strictEqual(_et.stockSplit({},{},"HEAD",900,900,"STOCK").lines.length,0,"no difference, no journal");
const mv=_et.stockSplit({"L-a":100},{},"HEAD",100,100,"STOCK");assert.deepStrictEqual(mv.lines.map(l=>[l.a,l.dr,l.cr]).sort(),[["HEAD",100,0],["L-a",0,100]].sort(),"value unchanged but now held under a ledger: the cost moves from the head to the ledger, no stock line");
console.log("stockSplit tests passed");
// re-tag of past purchase vouchers
const itm={a:{ledger:"L-dairy",svc:"s-milk"},b:{ledger:"L-oil",svc:"s-soy"},c:{}};
const mv1={type:"purchase",lines:[{item:"a",qty:2,rate:50,gst:5},{item:"b",qty:1,rate:100,gst:0},{item:"c",qty:1,rate:10,gst:0}]};
const v1={lines:[{a:"HEAD",dr:210,cr:0},{a:"IGST",dr:5,cr:0},{a:"VEN",dr:0,cr:215}]};
const rt=_et.retagPurchase(v1,mv1,id=>itm[id],"HEAD");
assert.deepStrictEqual(rt.lines.map(l=>[l.a,l.s||"",l.dr,l.cr]),[["L-dairy","s-milk",100,0],["L-oil","s-soy",100,0],["HEAD","",10,0],["IGST","",5,0],["VEN","",0,215]],"head debit replaced by per-ledger debits, other lines untouched");
assert.strictEqual(rt.lines.reduce((t,l)=>t+l.dr-l.cr,0),0,"still balances");
assert.strictEqual(_et.retagPurchase(v1,{...mv1,lines:[{item:"c",qty:1,rate:210,gst:0}]},id=>itm[id],"HEAD"),null,"nothing mapped: no change");
assert.strictEqual(_et.retagPurchase({lines:[{a:"L-dairy",s:"s-milk",dr:215,cr:0},{a:"VEN",dr:0,cr:215}]},mv1,id=>itm[id],"HEAD"),null,"already re-tagged: no change");
const v2={lines:[{a:"HEAD",dr:215,cr:0},{a:"VEN",dr:0,cr:215}]};
const rt2=_et.retagPurchase(v2,mv1,id=>itm[id],"HEAD");assert.strictEqual(rt2.lines.reduce((t,l)=>t+l.dr,0),215,"unregistered: GST inside the debits, total kept");
assert.strictEqual(_et.retagPurchase(v1,{type:"consume",lines:[]},id=>itm[id],"HEAD"),null,"not a purchase");
console.log("retagPurchase tests passed");
