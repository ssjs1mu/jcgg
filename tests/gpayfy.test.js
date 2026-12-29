/* Google Pay payments dated before the books start (last financial year) are kept in the file but never listed as "no Petpooja bill" — made-up data */
const a=require("assert");const META={"gpay-2026-03":{id:"gpay-2026-03",txns:[
 {id:"M1",n:"Old Payer",via:"",ty:"",d:"2026-03-20",t:"10:00",a:100,net:100,u:"2026-03-21 02:00"},{id:"M2",n:"Late Settle",via:"",ty:"",d:"2026-03-31",t:"21:00",a:60,net:60,u:"2026-04-01 02:00"}]},
 "gpay-2026-04":{id:"gpay-2026-04",txns:[{id:"A1",n:"New Payer",via:"",ty:"",d:"2026-04-01",t:"10:00",a:50,net:50,u:"2026-04-01 23:00"},{id:"A2",n:"No Bill",via:"",ty:"",d:"2026-04-02",t:"10:00",a:70,net:70,u:"2026-04-03 02:00"}]}};
const PD=[{id:"2026-04-01",at:1,orders:[{no:"1",time:"09:58",name:"New Payer",status:"",pays:[{m:"upi",amt:50}]}]}];
const G={id:"g",kind:"aggregator",name:"Google Pay (UPI settlements)"},K={id:"k",kind:"bank",name:"Bank"};let set={},dlg=null;const acts={};
const cr={date:"2026-04-02",cr:110,dr:0,v:{id:"v1",no:"RC/1",lines:[{a:"k",dr:110,cr:0},{a:"g",dr:0,cr:110}]}};
const J={S:{c:{meta:new Map()}},D:{post:new Map([["g",[cr]]])},MONEY:["bank"],esc:String,inr:new Intl.NumberFormat("en-IN"),inr0:new Intl.NumberFormat("en-IN"),money0:x=>"₹"+x,r2:n=>Math.round((+n||0)*100)/100,fmtDate:x=>x,today:()=>"2026-04-20",toast(){},
 addDays:(d,n)=>new Date(Date.parse(d+"T12:00:00Z")+n*864e5).toISOString().slice(0,10),all:c=>c==="accounts"?[G,K]:c==="ppday"?PD:c==="meta"?Object.values(META):[],get:(c,id)=>c==="accounts"?{g:G,k:K}[id]:c==="ppday"?PD.find(p=>p.id===id):c==="meta"?META[id]:null,
 act:(n,f)=>acts[n]=f,settings:()=>set,ui:(k,d)=>d,kpi:(l,v)=>l+" "+v,monthLabel:x=>x,daysBetween:()=>1,drawer:x=>dlg=x,store:{put:async()=>{},patch:async()=>{}}};
global.window={J};global.document={getElementById:()=>null};require("../js/gpay.js");
let r=J.gpay.run();
a.deepEqual(r.colls.map(c=>c.k),["A1","A2"],"last year's payments are not in the match list");a.equal(r.lo,"2026-04-01");a.deepEqual(Object.keys(r.days),["2026-04-01","2026-04-02"]);
a.ok(r.B.every(b=>b.d>="2026-04-01"),"no settlement of last year");a.equal(r.B[0].net,110,"a settlement paid in April keeps its 31 March payment");a.ok(r.B[0].bank,"and still ties to the bank");
a.equal(r.preFy,2);a.equal(J.gpay.txns().length,4,"nothing is deleted");
META.gpayFiles={id:"gpayFiles",items:[{name:"f.csv",from:"2026-03-20",to:"2026-04-02",n:4,added:0}]};acts.gpPopLast();
a.ok(!/Old Payer|Late Settle/.test(dlg.body));a.match(dlg.body,/No Bill/,"this year's open payment still shows");a.match(dlg.body,/2 of last year/);a.match(J.gpayView(),/2 payments before 2026-04-01/);
set={booksFrom:"2026-03-01"};a.equal(J.gpay.run().colls.length,4,"follows the books start date");
console.log("gpayfy ok");
