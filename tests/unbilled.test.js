/* Card / wallet spends from alert mails (made-up figures) */
const a=require("assert");const C={accounts:new Map(),meta:new Map(),vouchers:new Map()};
const acc=(id,name,kind,opening=0)=>C.accounts.set(id,{id,name,kind,opening});acc("c1","Test Card - 1111","card");acc("w1","PayZapp Wallet","wallet");acc("w2","Amazon Pay Balance","wallet");acc("sus","Card spends to classify","suspense");
const post=new Map();const rebuild=()=>{post.clear();for(const v of C.vouchers.values())for(const l of v.lines){if(!post.has(l.a))post.set(l.a,[]);post.get(l.a).push({date:v.date,dr:l.dr,cr:l.cr,v})}};
const J={S:{c:C},esc:x=>String(x),inr:{format:x=>Number(x).toFixed(2)},r2:x=>Math.round(x*100)/100,fmtDate:x=>x,today:()=>"2026-12-30",toast(){},act(){},render(){},D:{post},get:(c,i)=>C[c].get(i),all:c=>[...C[c].values()],accName:i=>C.accounts.get(i)?.name,
  bulk:f=>f(),ensureAcc:async()=>"sus",postVoucher:async v=>{C.vouchers.set(v.id,v);rebuild()},store:{put:async(c,d)=>C[c].set(d.id,d)},balanceOf:i=>(post.get(i)||[]).reduce((t,p)=>t+p.dr-p.cr,0),drawer(){}};
global.window={J};global.document={};require("../js/unbilled.js");
C.meta.set("cc",{id:"cc",kind:"cc",last4:"1111",ledger:"c1",billDay:15,stmts:{"2026-12":{from:"2026-11-16",to:"2026-12-15",date:"2026-12-15",due:"2027-01-04",total:50,tx:[{d:"2026-12-14",amt:50,desc:"SHOP"}]}}});
const x=(k,d,amt,desc="SHOP",o={})=>({k,card:"1111",d,amt,dir:"out",desc,...o});
(async()=>{await J.postVoucher({id:"cct-1111-s",date:"2026-12-14",lines:[{a:"sus",dr:50,cr:0},{a:"c1",dr:0,cr:50}]});
  let r=await J.alertIngest([x("m0","2026-12-14",50)]);a.equal(r.billed,1,"on the statement");
  r=await J.alertIngest([x("m1","2026-12-16",50)]);a.equal(r.posted,1,"after the statement closed: a new spend");
  r=await J.alertIngest([x("m2","2026-12-20",70)]);a.equal(r.posted,1);r=await J.alertIngest([x("m3","2026-12-21",70)]);a.equal(r.posted,1,"the same amount next day from another mail is a second spend");
  r=await J.alertIngest([x("m3","2026-12-21",70)]);a.equal(r.dup,1,"one mail is taken once");
  await J.postVoucher({id:"hand",date:"2026-12-22",lines:[{a:"sus",dr:33,cr:0},{a:"c1",dr:0,cr:33}]});r=await J.alertIngest([x("m4","2026-12-22",33)]);a.equal(r.booked,1,"typed by hand before: not doubled");
  r=await J.alertIngest([x("m5","2026-12-23",40,"PAYZAPP WALLET"),x("m6","2026-12-23",60,"AMAZON PAY",{toWallet:"Amazon Pay Balance"})]);a.equal(r.posted,2);a.equal(J.balanceOf("w1"),40);a.equal(J.balanceOf("w2"),60);
  acc("exp-fuel-petrol","Petrol & diesel","expense");for(const [i,d,m] of [[1,"2026-11-20",500.5],[2,"2026-11-27",480.2],[3,"2026-12-04",520.3]])await J.postVoucher({id:"pf"+i,date:d,lines:[{a:"exp-fuel-petrol",dr:m,cr:0},{a:"c1",dr:0,cr:m}]});C.meta.set("mileage",{id:"mileage",fills:{pf1:{r:110.5}}});
  const f0=J.balanceOf("exp-fuel-petrol");const to=k=>C.meta.get("alerts").items.find(i=>i.k===k).to;
  await J.alertIngest([x("f1","2026-12-23",505.32-7.41,"UPI 1111@pty"),x("f2","2026-12-24",497.25,"UPI 1111@pty"),x("f3","2026-12-25",500,"UPI 2222@pineaxis"),x("f4","2026-12-26",512.37,"UPI 2222@pineaxis"),x("f5","2026-12-26",55.25,"UPI 3333@pty")]);
  a.equal(to("f1"),"sus","not a whole number of 0.01 litres");a.equal(to("f2"),"exp-fuel-petrol","4.50 L at the typed rate");a.equal(to("f3"),"sus","round amount");a.equal(to("f4"),"exp-fuel-petrol","pump machine id");a.equal(to("f5"),"sus","too small for a fill");a.equal(Math.round((J.balanceOf("exp-fuel-petrol")-f0)*100),100962);
  const b=J.r2(-J.balanceOf("c1"));await J.alertSeen({last:"2026-12-23 10:00",n:7,chk:[{card:"1111",d:"2026-12-21",amt:J.r2(b-133-2062.78)}]});
  const row=J._ubRows().find(q=>q.a.id==="c1");a.equal(row.owe,b);a.equal(J.r2(row.bill+row.sp-row.cr),row.owe,"bill unpaid + unbilled = owe now");a.ok(row.chk.ok,"tallies with the bank's figure");
  const h=J._ubView();a.ok(/Owe Now/.test(h)&&/Mails Read/.test(h)&&/Tallies With Bank/.test(h)&&!/undefined|NaN/.test(h));console.log("unbilled ok",row.owe,row.bill)})().catch(e=>{console.error(e);process.exit(1)});
