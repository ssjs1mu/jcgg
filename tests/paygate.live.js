/* Automatic cuts (CESC, billing errors), change of amount, final settlement gate, in the real app, made-up data. Needs: python3 -m http.server 8765, playwright */
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.route(/gstatic|googleapis|firebase|cdnjs|jsdelivr|unpkg/,r=>r.abort());await p.goto('http://localhost:8765/index.html',{waitUntil:'load'});
const res=await p.evaluate(async()=>{const J=window.J,S=J.S,out=[];const ok=(n,c,x)=>out.push((c?'ok   ':'FAIL ')+n+(x!==undefined?' '+JSON.stringify(x):''));
S.mode="local";S.me={owner:true,name:"T",email:"t@local",role:"owner"};S.ready=true;try{J.gate()}catch(e){}
ok('role',J.myRole()==="Super Admin",J.myRole());
const put=(c,o)=>J.store.put(c,o);
const mk=(id,code,exit)=>put("accounts",{id,kind:"staff",name:"Staff "+id.toUpperCase(),code,active:!exit,sal:{gross:12000},doj:"2026-04-01",join:"2026-04-01",stints:[{join:"2026-04-01",exit:exit||"",startSal:12000,endSal:12000}],exit:exit||""});
await mk("a","JCGG-101");await mk("b","JCGG-102");await mk("c","JCGG-103","2026-12-20");await mk("d","JCGG-104","2026-12-22");
const all=J.staffList(true);ok('stints',true,J.H.stints(J.get("accounts","c")));
await put("attendance",{id:"2026-12",days:{"10":{a:{s:"P",in:"11:30",out:"23:30"},b:{s:"A"},c:{s:"P",in:"06:05",out:"22:00"},d:{s:"P",in:"11:30"}}}});
await put("accounts",{id:"exp-staffmeals",kind:"expense",name:"Staff Welfare & Meals"});
await put("accounts",{id:"esc-c",kind:"escrow",name:"Salary held — C",staff:"c"});
await J.postVoucher({type:"journal",date:"2026-12-21",lines:[{a:"c",dr:500,cr:0},{a:"esc-c",dr:0,cr:500}],narr:"held"});
await put("meta",{id:"finalSet",items:{"c|2026-12-20":{at:1}}});
const o=(no,net,pays,x={})=>({no,time:"20:10",name:"Guest "+no,phone:"",items:["Paneer Tikka","Butter Naan"],ch:"dine",amt:net,disc:0,deliv:0,cont:0,tax:0,round:0,net,status:"Printed",pays,...x});
await put("ppday",{id:"2026-12-10",m:"2026-12",vid:"",at:1,orders:[o("501",900,[{m:"cash",amt:900}]),o("502",400,[{m:"due",amt:400}]),o("503",700,[{m:"upi",amt:700}]),o("504",300,[],{status:"Cancelled"}),o("505",600,[{m:"upi",amt:600}])]});
await J.ppRepost("2026-12-10");
J.render();const bal=id=>J.balanceOf(id);const BE=()=>J.billErrAcc();const tr=async f=>{try{await f();return ""}catch(e){return e.message}};
const z=t=>new Promise(r=>setTimeout(r,t)),near=(a,b)=>Math.abs(a-b)<1;
const A=()=>J.get("accounts","a"),pc=(k,m)=>J.payCalc(J.get("accounts",k),m,{}),row=(k,m)=>J.otPlan(J.get("accounts",k)).find(x=>x.m===m);
const cm=J.today().slice(0,7),pm=J.H.lastClosedMonth(),p2=J.addDays(pm+"-01",-1).slice(0,7),D=pm+"-10";
await put("meta",{...J.settings(),id:"settings",startMonth:p2,payrollFrom:p2});
const days=()=>{const o={};for(let i=1;i<=28;i++)o[i]={a:{s:"P",in:"11:30",out:"23:30"},b:{s:"P",in:"11:30",out:"21:30"}};return o};for(const m of [p2,pm,cm])await put("attendance",{id:m,days:days()});
for(const k of ["a","b"])await put("accounts",{...J.get("accounts",k),qtr:true});
await put("meta",{id:"master",utils:[{no:"q",conn:"Staff quarter",util:"Electricity",prov:"CESC"}]});
const mk2=(p,bd,a)=>({period:p,billDate:bd,roundNet:a,billNo:"N/"+p});
await put("meta",{id:"ebill-q",bills:{x:mk2(p2,pm+"-20",300)}});
await put("ppday",{id:D,m:pm,vid:"",at:1,orders:[o("501",900,[{m:"cash",amt:900}]),o("502",400,[{m:"due",amt:400}])]});await J.ppRepost(D);
const n0=pc("a",pm).net;
await J.staffDebitPost(D,"501",{sid:"a",amt:300,rt:"rcash",why:"Client Complaint",note:"cold food"});
ok("no approval: debit and CESC cut",near(pc("a",pm).berr,300)&&near(pc("a",pm).cesq,150)&&near(n0-pc("a",pm).net,300),[n0,pc("a",pm).net,pc("a",pm).cesq]);
ok("CESC from salary even without OT",pc("b",pm).finalOT<1&&near(pc("b",pm).cesq,150),[pc("b",pm).finalOT,pc("b",pm).cesq]);
await J.H.syncMonth(pm,"t");await z(200);ok("posted to ledgers",near(bal(J.billErrAcc()),0)&&near(bal(J.sysAcc("qtrrec").id),-300),[bal(J.billErrAcc()),bal(J.sysAcc("qtrrec").id)]);
/* pay = month frozen; a later debit must go to the next month and leave the paid one alone */
const net=pc("a",pm).net;const cash=await J.ensureAcc("Cash in Hand","cash","cash");await J.postVoucher({type:"payment",date:J.today(),lines:[{a:"a",dr:net,cr:0},{a:cash,dr:0,cr:net}],party:"a",narr:"paid",src:{col:"payroll",id:pm,label:"Payroll"}});
const v=await J.staffDebitPost(D,"502",{sid:"a",amt:400,rt:"due",why:"Wrong Order"});ok("paid month not chosen",v.f.pm===cm,v.f.pm);
await put("vouchers",{...J.get("vouchers",v.id),f:{...v.f,pm}});await z(20);ok("paid month untouched, goes on",near(pc("a",pm).net,net)&&near(pc("a",cm).berr,Math.min(400,pc("a",cm).finalOT))&&near(row("a",pm).cfb,400),[pc("a",pm).net,net,pc("a",cm).berr,pc("a",cm).finalOT]);
await J.H.syncMonth(pm,"again");ok("salary entry of the paid month same",near(J.r2(J.get("vouchers","salm-"+pm).lines.filter(l=>l.a==="a").reduce((t,l)=>t+l.cr-l.dr,0)),net));
/* change of amount = the only approval */
J.S.ui.otadjSid="";J.go("staff","otadj");await z(200);const V=()=>document.getElementById("view");ok("page names bill and reason",/Bill #501/.test(V().innerText)&&/Client Complaint/.test(V().innerText)&&/cold food/.test(V().innerText)&&!/Approve/.test(V().innerText));
V().querySelector('[data-a="sdView"][data-x*="|501|"]').click();await z(200);ok("bill opens",/Paneer Tikka/.test(document.getElementById("drawerForm").innerText)&&/cold food/.test(document.getElementById("drawerForm").innerText));J.closeDrawer();
const bn=pc("b",pm).cesq;J.run("otChange","b|"+pm);await z(200);let f=document.getElementById("drawerForm");f.querySelector("[name=cesq]").value="100";f.requestSubmit();await z(200);ok("reason needed",near(pc("b",pm).cesq,150));f=document.getElementById("drawerForm");f.querySelector("[name=why]").value="was on leave";f.requestSubmit();await z(300);ok("changed amount used, rest not carried",near(pc("b",pm).cesq,100)&&near(row("b",cm)?.cesq||0,0),[bn,pc("b",pm).cesq]);
await z(2500);
/* working and payslip name the bill */
J.run("psMonth","a|"+pm+"|");await z(200);ok("salary working links",!!document.querySelector('#drawerForm [data-a="sdView"]')&&!!document.querySelector('#drawerForm [data-a="ceView"]'));document.querySelector('#drawerForm [data-a="ceView"]').click();await z(150);ok("CESC bill opens",/N\//.test(document.getElementById("drawerForm").innerText));J.closeDrawer();
J.run("payslip","a",{m:pm});await z(200);ok("payslip names bill",/Bill #501/.test(document.getElementById("drawerForm").innerText));J.closeDrawer();
/* locked, unpaid last month can be taken with the password */
const sha=async t=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,"0")).join("");await put("meta",{id:"hrKey",salt:"s",hash:await sha("ssecret1")});
await J.H.syncMonth(pm,"t");await put("meta",{id:"attLock",months:{},staff:{["b"+"|"+pm]:1,[pm+"|b"]:{by:"t",at:1}}});await J.staffDebitPost(D,"502",{sid:"b",amt:0.01,rt:"due"}).catch(()=>{});
await put("meta",{...J.get("meta","ebill-q"),bills:{x:mk2(p2,pm+"-20",300),y:mk2(pm,pm+"-25",200)}});await z(20);ok("late bill skips the locked month",near(pc("b",pm).cesq,100)&&near(pc("b",cm).cesq,100),[pc("b",pm).cesq,pc("b",cm).cesq]);
J.go("staff","otadj");await z(150);J.run("otTake","b|"+pm);await z(200);f=document.getElementById("drawerForm");f.querySelector("[name=pw]").value="secret1";f.requestSubmit();await z(1500);ok("taken with password",near(pc("b",pm).cesq,200)&&near(pc("b",cm).cesq,0),[pc("b",pm).cesq,pc("b",cm).cesq]);
/* leaver: bill not raised */
const ex=J.today();await put("accounts",{...J.get("accounts","b"),stints:[{...J.get("accounts","b").stints[0],exit:ex,exitReason:"Resigned"}]});await z(20);const X=row("b",cm);ok("leaver: highest of last 6, his share",near(X.qtr,150),[X.qtr,X.E]);
const fs=J.finalSettle(J.get("accounts","b"));ok("in the final settlement",fs.R.some(r=>/estimate/i.test(r.t)&&near(r.less,150)),fs.R.map(r=>[r.t,r.plus,r.less]));
ok("gate for a leaver",J.payGate(["b"],pm,()=>{})===true&&/Final Settlement Pending/.test(document.body.innerText));J.closeDrawer();ok("no gate for others",J.payGate(["a"],pm,()=>{})===false);
/* rejoined: old debit belongs to the earlier service */
const od=p2+"-20";await put("accounts",{...J.get("accounts","d"),stints:[{join:"2026-04-01",exit:od,startSal:12000,endSal:12000,exitReason:"Absconded"},{join:cm+"-01",exit:"",startSal:12000,endSal:12000}],active:true,exit:""});await put("ppday",{id:p2+"-12",m:p2,vid:"",at:1,orders:[o("601",500,[{m:"cash",amt:500}])]});
await put("meta",{...J.get("meta","attLock"),staff:{...J.get("meta","attLock").staff,[p2+"|d"]:{by:"t",at:1}}});await J.H.syncMonth(p2,"t");await J.staffDebitPost(p2+"-12","601",{sid:"d",amt:105,rt:"cash",pm:p2});await z(20);
const fd=J.finalSettle(J.get("accounts","d"));ok("rejoined: debit in the old settlement, not the new salary",near(pc("d",cm).berr,0)&&!row("d",cm)?.tb&&fd.R.some(r=>r.t==="Billing error"&&near(r.less,105))&&J.leavers().some(f=>f.s.id==="d"),fd.R.map(r=>[r.t,r.h,r.plus,r.less]));
J.go("staff","payroll");await z(200);ok("blinks",!!V().querySelector(".apbar .apblink"));
ok("all balance",J.all("vouchers").every(v=>Math.abs(v.lines.reduce((t,l)=>t+l.dr-l.cr,0))<.01));const t0=performance.now();for(let i=0;i<5;i++)J.render();ok("ms per render",true,Math.round((performance.now()-t0)/5));
return out});
console.log(res.join('\n'));
await b.close();if(res.some(x=>x.startsWith('FAIL')))process.exit(1)})().catch(e=>{console.error(e);process.exit(1)});
