const a=require("assert");let V=[];global.window={J:{MODS:[],esc:x=>x,toast(){},fmtDate:x=>x,act(){},get:()=>null,all:()=>V,vAmount:v=>v.lines[0].dr}};global.document={addEventListener(){}};
require("../js/dupes.js");const v=(no,imp,narr)=>({id:no,no,date:"2026-06-11",type:"payment",imp,narr,lines:[{a:"d",dr:10000,cr:0},{a:"b",dr:0,cr:10000}]});
const n=(...x)=>{V=x;return window.J.dupGroups().length};
a.equal(n(v("1","p","ATM 20:13"),v("2","p","ATM 20:14")),0,"two ATM draws in one statement are real");
a.equal(n(v("1","p","ATM 20:13"),v("2","p","ATM 20:13")),1);a.equal(n(v("1","p","ATM 20:13"),v("2","q","ATM x")),1);a.equal(n(v("1","","a"),v("2","","b")),1);console.log("dupes ok");
