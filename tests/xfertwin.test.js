// Two transfers of the same amount between own banks within a few days are two entries: one booked transfer is matched to one statement line only.
const a=require("assert");const V=[];const A={u1:{id:"u1",kind:"bank",upi:"x@upi",ifsc:"UCBA0000001"},u2:{id:"u2",kind:"bank",ifsc:"UCBA0000002"},i1:{id:"i1",kind:"bank",ifsc:"INDB0000001"},k1:{id:"k1",kind:"bank",ifsc:"KKBK0000001"}};
global.window={J:{MODS:[],MONEY:["cash","bank","card"],get:(c,id)=>A[id],all:c=>c==="vouchers"?V:Object.values(A),accsOf:()=>Object.values(A),accName:x=>x,S:{c:{}},D:{post:new Map()},store:{},act(){},on(){},r2:x=>Math.round(x*100)/100}};global.document={addEventListener(){}};
require("../js/bankmatch.js");const J=window.J;
V.push({id:"t1",date:"2026-12-21",imp:"p1",narr:"TRTR635511995019 21/12",lines:[{a:"u2",dr:10000,cr:0},{a:"u1",dr:0,cr:10000}],rec:{u2:"2026-12-21"}});
a.equal(J.xferTwin("u1","out",10000,"2026-12-21","p2")?.id,"t1","not ticked yet: same transfer");
V[0].rec.u1="2026-12-21";
a.equal(J.xferTwin("u1","out",10000,"2026-12-21","p2")?.id,"t1","same line uploaded again");
a.equal(J.xferTwin("u1","out",10000,"2026-12-25","p2",null,"UPITRTR635990001111"),null,"already ticked by the line of 21 Dec: another transfer");
V[0].rec={};a.equal(J.xferTwin("u1","out",10000,"2026-12-25","p2",new Set(["t1"])),null,"claimed in this upload");
a.equal(J.ownUpiBank("UPI/152/CR/SELF/UCBA/x@upi/Self","x@upi","i1"),"u1","own UPI id = own bank");
a.equal(J.ownUpiBank("UPI/152/CR/SELF/UCBA/x@upi/Self","x@upi","u1"),null,"not to itself");
a.equal(J.ownUpiBank("/KKBK0006562/SHOP/x@upi/UPI","x@upi","i1"),null,"another bank's code: not this bank");
a.equal(J.ownUpiBank("UPI/1/y@upi","y@upi","i1"),null);a.equal(J.ownUpiBank("UPI/1/CR/MANO/KKBK/x@upi","x@upi","i1"),null);console.log("xfertwin ok");
