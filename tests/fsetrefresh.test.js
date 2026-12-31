// Final Settlement → Refresh Figures: old attendance changed after posting reaches the report. Usage: python3 -m http.server 8765, then node tests/fsetrefresh.test.js
const {chromium}=require('playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});p.on('pageerror',e=>console.log('pageerror',e.message));p.on('console',m=>/fset|salary entry/.test(m.text())&&console.log(m.text()));
  await p.route(/gstatic|googleapis|firebase|cdnjs|jsdelivr|unpkg/,r=>r.abort());await p.goto('http://localhost:8765/index.html',{waitUntil:'load'});
  const r=await p.evaluate(async()=>{const J=window.J,S=J.S,z=t=>new Promise(r=>setTimeout(r,t));S.mode="local";S.me={owner:true,name:"Test",email:"t@local",role:"owner"};S.ready=true;try{J.gate()}catch(e){}
    const m=J.H.lastClosedMonth(),out={role:J.myRole()};const cash=J.sysAcc("cash")?.id||await J.ensureAcc("Cash in Hand","cash","cash");
    await J.store.put("meta",{...J.settings(),id:"settings",startMonth:m,payrollFrom:m});
    const mk=(id,n)=>J.store.put("accounts",{id,kind:"staff",name:n,code:"JCGG-9"+n.length,active:false,sal:{gross:15000},doj:m+"-01",dor:m+"-20",stints:[{join:m+"-01",exit:m+"-20",exitReason:"Resigned",startSal:15000,endSal:15000}]});await mk("t-a","Leaver One");await mk("t-b","Other");
    const days={};for(let i=1;i<=20;i++)days[i]={"t-a":{s:"P",in:"11:30",out:"22:00"},"t-b":{s:"P",in:"11:30",out:"22:00"}};await J.store.put("attendance",{id:m,days});
    out.sync=await J.H.syncMonth(m,"post");await z(100);J.derive();const T=()=>J.finalSettle(J.get("accounts","t-a")).total;out.t0=T();
    J.go("staff","fset");await z(100);out.pageBtn=!!document.querySelector('#view [data-a="fsRefresh"]');J.run("fsOpen","t-a");await z(100);out.mon=document.querySelectorAll("#fs-mon tbody tr").length;out.chg0=!!document.getElementById("fs-chg");
    // 1 attendance corrected, nothing re-posted
    const patch=async(d,s)=>{const a=JSON.parse(JSON.stringify(J.get("attendance",m)));a.days[d]["t-a"]={s};await J.store.put("attendance",a)};
    await patch(5,"A");await patch(6,"A");await z(600);out.stale=T();
    const btn=()=>document.querySelector('#overlay [data-a="fsRefresh"]');btn().click();await z(1500);out.t1=T();out.shown1=+document.getElementById("fs-live").dataset.t;out.chg=document.getElementById("fs-chg")?.innerText;
    // 2 posted elsewhere while the report is open: chip appears
    await patch(7,"A");await J.H.syncMonth(m,"attendance changed for Leaver One on 07 Nov 26");J.derive();await z(700);out.chip=!document.getElementById("fs-live").hidden;btn().click();await z(900);out.t2=T();out.shown2=+document.getElementById("fs-live").dataset.t;out.chipAfter=!document.getElementById("fs-live").hidden;
    // 3 processed month: password asked, unlock written, wrong password refused
    const sha=async t=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,"0")).join("");
    await J.store.put("meta",{id:"hrKey",salt:"s",hash:await sha("ssecret1")});await J.store.put("meta",{id:"attLock",months:{},staff:{},dbl:[m]});const un=[];J.fdb=()=>({collection:c=>({doc:d=>({set:async()=>{un.push(c+"/"+d)}})})});
    await patch(8,"A");await z(300);btn().click();await z(700);const f=()=>document.getElementById("drawerForm");out.ask=f().innerText.slice(0,400);const go=async pw=>{f().querySelector('[name=pw]').value=pw;f().requestSubmit();await z(1500)};await go("bad");out.bad=document.getElementById("drawerErr")?.innerText;out.t3bad=T();await go("secret1");out.un=un;out.t3=T();out.shown3=+document.getElementById("fs-live")?.dataset.t;out.others=J.get("vouchers","salm-"+m).lines.filter(l=>l.a==="t-b").reduce((t,l)=>t+l.cr-l.dr,0);out.expB=J.payCalc(J.get("accounts","t-b"),m,{}).net;
    btn().click();await z(700);out.toast=document.body.innerText.match(/Refreshed[^\n]*/)?.[0];return out});
  await p.screenshot({path:'/tmp/fset.png'});console.log(JSON.stringify(r,null,1));
  assert(r.pageBtn&&r.mon===1&&!r.chg0);assert.equal(r.stale,r.t0);assert(r.t1<r.t0);assert.equal(r.shown1,r.t1);assert(r.chg);assert(r.chip&&!r.chipAfter);assert(r.t2<r.t1);assert.equal(r.shown2,r.t2);assert(/Wrong/.test(r.bad));assert.equal(r.t3bad,r.t2);assert(r.un.length===1);assert(r.t3<r.t2);assert.equal(r.shown3,r.t3);assert.equal(r.others,r.expB);
  console.log("ok");await b.close()})().catch(e=>{console.error(e);process.exit(1)});
