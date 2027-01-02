// An entry ruled a separate payment (unmatched) is never joined to a bank line again; an undone auto-match stays undone.
const a=require("assert");const V=new Map();const A={k:{id:"k",kind:"bank",name:"Bank"},c:{id:"c",kind:"cash",name:"Cash"},x:{id:"x",kind:"expense",name:"Coal"}};
global.window={J:{MODS:[],MONEY:["cash","bank","card"],afterRender:[],esc:x=>x,fmtDate:x=>x,toast(){},inr:{format:String},r2:x=>Math.round(x*100)/100,get:(c,id)=>c==="accounts"?A[id]:c==="vouchers"?V.get(id):M.get(id),all:c=>c==="vouchers"?[...V.values()]:c==="meta"?[...M.values()]:Object.values(A),accsOf:()=>[],accName:x=>x,S:{me:{email:"t"},c:{vouchers:V,get meta(){return M}}},D:{post:new Map()},act(){},on(){},
 store:{put:async(c,v)=>{(c==="meta"?M:V).set(v.id,v)},del:async(c,id)=>{V.delete(id)},patch:async()=>{}}}};const M=new Map();global.document={addEventListener(){}};const J=window.J;
J.postVoucher=async s=>{V.set(s.id,{...s});return s};
require("../js/bankmatch.js");require("../js/matchall.js");require("../js/automatch.js");
const hand={id:"h",no:"EX/1",type:"expense",date:"2026-04-01",lines:[{a:"x",dr:440,cr:0},{a:"c",dr:0,cr:440}],narr:"Cash book",rec:{}},bank={id:"b",no:"PY/1",type:"payment",date:"2026-04-05",imp:"i1",lines:[{a:"x",dr:440,cr:0},{a:"k",dr:0,cr:440}],narr:"IMPS Coal",rec:{k:"2026-04-05"}};
(async()=>{V.set("h",hand);V.set("b",bank);a.equal(J.matchAllPlan().length,1,"normal pair is still found");
 V.set("h",{...hand,unmatched:{why:"separate"}});a.equal(J.matchAllPlan().length,0,"separate payment is left alone");
 V.clear();M.set("amlog-1",{id:"amlog-1",kind:"amlog",items:[{tag:"Hand + bank",before:[hand,bank]}]});await J.amUndo("amlog-1",0);
 a.equal(V.get("h").lines[1].a,"c");a.equal(V.size,2);a.equal(J.matchAllPlan().length,0,"undone match is not applied again");console.log("unmatched ok")})().catch(e=>{console.error(e);process.exit(1)});
