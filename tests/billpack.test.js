/* reading the pack on a bill line: vendor misprint "950 -1050 Kg" is gm, and "Pack of 12" pouches */
const a=require("assert"),fs=require("path"),src=require("fs").readFileSync(fs.join(__dirname,"../js/bills.js"),"utf8");
const cut=src.slice(src.indexOf("const PACK="),src.indexOf("const nameOf="));
const {PACK,perOf}=new Function("const r3=n=>Math.round(n*1000)/1000;"+cut+";return {PACK,perOf}")();
for(const d of ["Green Capsicum (Medium), 950 -1050 Kg","Green Capsicum (Medium), 950-1050 Kg","Green Capsicum (Medium), 950 - 1050 gm"])a.equal(perOf(PACK(d),"KG"),1.05);
a.equal(perOf(PACK("Green Capsicum, 1.9 - 2.1 Kg"),"KG"),2.1);a.equal(perOf(PACK("Onion, 10 Kg"),"KG"),10);a.equal(perOf(PACK("Rice, 100 Kg"),"KG"),100);
const oil=PACK("Refined Soyabean Oil, 750 gm Pouch (Pack of 12)");a.equal(perOf(oil,"LTR"),12);a.equal(perOf(oil,"KG"),9);a.equal(perOf(oil,"PCS"),1);a.equal(perOf(PACK("Lemon"),"KG"),1);
/* an item counted in single bottles: a pack of 24 is 24; merged and other printed names lead to the item that stays */
{const c2=src.slice(src.indexOf("const norm="),src.indexOf("const SUBRE="));const I=[{id:"a",name:"Kinley Soda Plastic Bottle (750 ml)",unit:"PCS",each:1,aka:["Kinley - Soda, 750 ml (Pack of 24)"]},{id:"b",name:"Soda (Kinley)",unit:"LTR",active:false,mergedInto:"a"},{id:"c",name:"Oil Pouch",unit:"PCS"}];
const J={all:()=>I,get:(_,i)=>I.find(x=>x.id===i)};const {matchItem,perIt}=new Function("J","PACK","perOf",c2+";return {matchItem,perIt}")(J,PACK,perOf);
a.equal(matchItem("Soda (Kinley)").id,"a");a.equal(matchItem("Kinley - Soda, 750 ml (Pack of 24)").id,"a");a.equal(matchItem("Lemon"),null);a.equal(perIt("Kinley - Soda, 750 ml (Pack of 24)",I[0]),24);a.equal(perIt("Kinley Soda 750 ml",I[0]),1);a.equal(perIt("Oil, 750 gm Pouch (Pack of 12)",I[2]),1)}
console.log("billpack ok");
