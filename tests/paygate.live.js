/* Approval popup before salary payment, in the real app, made-up data. Needs: python3 -m http.server 8765, playwright */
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
J.render();const D="2026-12-10";const bal=id=>J.balanceOf(id);const BE=()=>J.billErrAcc();const tr=async f=>{try{await f();return ""}catch(e){return e.message}};
const z=t=>new Promise(r=>setTimeout(r,t));const title=()=>document.querySelector("#drawerForm h2,.drawer h2")?.textContent||"";const txt=()=>document.getElementById("drawerForm")?.innerText||"";
/* make December pay something with OT, then a debit on A */
const days={};for(let i=1;i<=31;i++)days[i]={a:{s:"P",in:"11:30",out:"23:30"},b:{s:"P",in:"11:30",out:"22:00"}};days[10].c={s:"P"};await put("attendance",{id:"2026-12",days});
await J.staffDebitPost(D,"501",{sid:"a",amt:300,rt:"rcash"});await J.H.syncMonth("2026-12","t");await z(300);
J.ui("staff",{}).wm="2026-12";J.go("staff","payroll");await z(200);const V=()=>document.getElementById("view");
ok("bar blinks",!!V().querySelector(".apbar .apblink"),V().querySelector(".apbar")?.innerText);ok("left bar badge",!!document.querySelector('nav .apblink,.nav .apblink'));ok("home alert",J.homeAlerts().some(x=>/need your approval/.test(x.text)));
J.run("paySalaries");await z(300);ok("popup before pay",/Approve Before Payment/.test(txt()+document.body.innerText)&&/Pay Without Approving/.test(document.body.innerText));
J.run("payAnyway");await z(300);ok("continue without",!!document.querySelector('input[name^="amt-a"]'),+document.querySelector('input[name="amt-a"]')?.value);if(!document.querySelector("input[name=amt-a]")){out.push("DBG "+document.body.innerText.slice(-600)+JSON.stringify(J.get("vouchers","salm-2026-12")?.lines));return out}const before=+document.querySelector('input[name="amt-a"]').value;J.closeDrawer();
J.run("settle","b",{m:"2026-12"});await z(300);ok("no popup for a clean person",!/Approve Before/.test(document.getElementById("drawerForm")?.innerText||""));J.closeDrawer();
J.run("settle","a",{m:"2026-12"});await z(300);ok("settle gated",/Pay Without Approving/.test(document.body.innerText));J.closeDrawer();
J.run("payStaffDue","a",{fy:"2026-04-01"});await z(300);ok("balances gated",/Pay Without Approving/.test(document.body.innerText));J.closeDrawer();
J.run("neft");await z(300);ok("neft gated",/Pay Without Approving/.test(document.body.innerText));J.closeDrawer();
const role=J.myRole;J.myRole=()=>"Manager";J.render();await z(100);ok("manager sees no bar",!V().querySelector(".apbar"));J.run("paySalaries");await z(300);ok("manager told only",/approval is pending/.test(document.body.innerText)&&!/Billing Error/i.test(document.getElementById("drawerForm").innerText)&&!/Pay Without/.test(document.body.innerText));J.myRole=role;J.closeDrawer();
J.run("paySalaries");await z(300);document.getElementById("drawerForm").requestSubmit();await z(4000);ok("approved and pay form reopened",!!document.querySelector('input[name="amt-a"]'),[before,+document.querySelector('input[name="amt-a"]')?.value]);ok("salary lower by 300",Math.abs(before-document.querySelector('input[name="amt-a"]').value-300)<1);J.closeDrawer();J.render();await z(200);ok("bar gone",!V().querySelector(".apbar"));
const t0=performance.now();J.otTodo();ok("ms",true,Math.round(performance.now()-t0));
return out});
console.log(res.join('\n'));
await b.close();if(res.some(x=>x.startsWith('FAIL')))process.exit(1)})().catch(e=>{console.error(e);process.exit(1)});
