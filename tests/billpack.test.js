/* reading the pack on a bill line: vendor misprint "950 -1050 Kg" is gm, and "Pack of 12" pouches */
const a=require("assert"),fs=require("path"),src=require("fs").readFileSync(fs.join(__dirname,"../js/bills.js"),"utf8");
const cut=src.slice(src.indexOf("const PACK="),src.indexOf("const nameOf="));
const {PACK,perOf}=new Function("const r3=n=>Math.round(n*1000)/1000;"+cut+";return {PACK,perOf}")();
for(const d of ["Green Capsicum (Medium), 950 -1050 Kg","Green Capsicum (Medium), 950-1050 Kg","Green Capsicum (Medium), 950 - 1050 gm"])a.equal(perOf(PACK(d),"KG"),1.05);
a.equal(perOf(PACK("Green Capsicum, 1.9 - 2.1 Kg"),"KG"),2.1);a.equal(perOf(PACK("Onion, 10 Kg"),"KG"),10);a.equal(perOf(PACK("Rice, 100 Kg"),"KG"),100);
const oil=PACK("Refined Soyabean Oil, 750 gm Pouch (Pack of 12)");a.equal(perOf(oil,"LTR"),12);a.equal(perOf(oil,"KG"),9);a.equal(perOf(oil,"PCS"),1);a.equal(perOf(PACK("Lemon"),"KG"),1);
console.log("billpack ok");
