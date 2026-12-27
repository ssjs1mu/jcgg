/* extra received: tip / refunded to client, linking and unlinking the refund payment, and the day check — made-up data */
const a=require("assert");const A={g:{id:"g",kind:"aggregator",name:"Google Pay (UPI settlements)"},t:{id:"t",kind:"income",sys:"tips",name:"Tips"},b:{id:"b",kind:"asset",sys:"billerr",name:"Billing Error"},s:{id:"s",kind:"suspense",name:"Suspense"},k:{id:"k",kind:"bank",name:"Bank"}};
const V=new Map();const acts={};let dlg=null;const r2=n=>Math.round((+n||0)*100)/100;
const PD=[{id:"2026-12-02",at:1,orders:[{no:"7",time:"10:00",name:"Test",status:"",pays:[{m:"upi",amt:40}]}]}];
const META={"gpay-2026-12":{id:"gpay-2026-12",txns:[{id:"C1",n:"Payer X",via:"",ty:"",d:"2026-12-02",t:"10:05",a:140,net:140,u:""}]},gpayMan:{id:"gpayMan",at:1,links:{"2026-12-02#7":"C1"},info:{},block:{}}};
const J={S:{c:{vouchers:V,meta:new Map()}},D:{post:new Map()},MODS:[{id:"sales",tabs:[["dues"]]}],MONEY:["cash","bank","card","wallet"],esc:x=>String(x),inr:new Intl.NumberFormat("en-IN"),inr0:new Intl.NumberFormat("en-IN"),money0:x=>"₹"+x,r2,fmtDate:x=>x,today:()=>"2026-12-20",toast(){},addDays:(s,n)=>{const d=new Date(s+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)},
 all:c=>c==="accounts"?Object.values(A):c==="vouchers"?[...V.values()]:c==="ppday"?PD:c==="meta"?Object.values(META):[],get:(c,id)=>c==="accounts"?A[id]:c==="vouchers"?V.get(id):c==="ppday"?PD.find(p=>p.id===id):META[id],
 act:(n,f)=>acts[n]=f,settings:()=>({}),ui:(k,d)=>d,kpi:(l,v)=>l+" "+v,bal:x=>x,balanceOf:id=>r2([...V.values()].flatMap(v=>v.lines).filter(l=>l.a===id).reduce((t,l)=>t+l.dr-l.cr,0)),closeDrawer(){},render(){},drawer:x=>dlg=x,
 store:{patch:async()=>{},put:async()=>{}},postVoucher:async s=>{const id=s.id||s.newId;const v={...s,id,no:"JV/"+id};V.set(id,v);return v},deleteVoucher:async id=>V.delete(id)};
global.window={J};global.document={addEventListener(){},getElementById:()=>null};global.confirm=()=>true;require("../js/gpay.js");require("../js/billerr.js");
const pay=()=>V.set("p",{id:"p",no:"PY/1",type:"payment",date:"2026-12-02",narr:"UPI/Bill7 Ex",f:{to:"s"},lines:[{a:"s",dr:100,cr:0},{a:"k",dr:0,cr:100}]});
const o={date:"2026-12-02",no:"7",t:"10:00",n:"Test",a:40},c={d:"2026-12-02",t:"10:05",n:"Payer X",a:140,k:"C1"};const id="be-2026-12-02-7";
(async()=>{pay();
 a.equal(J.billErrRefunds(o,c,100)[0].sure,true,"bill number in the bank wording is a sure refund");a.equal(J.billErrRefunds({...o,no:"71"},{...c,n:"Zed"},100)[0].sure,false);
 a.equal(J.billErrDay(o.date),0,"nothing posted yet: the day still warns");
 J.billErrDlg(o,c);a.match(dlg.body,/value="refund" selected/);a.match(dlg.body,/value="p" selected/);
 await dlg.onSubmit({how:"refund",rv:"p",note:""});
 a.equal(J.balanceOf("b"),0);a.equal(J.balanceOf("s"),0);a.equal(J.balanceOf("t"),0);a.equal(J.balanceOf("g"),100);a.equal(V.get("p").f.to,"b");a.equal(J.billErrDay(o.date),-100);
 a.equal(r2(40-140-J.billErrDay(o.date)),0,"posted day no longer differs");a.ok(!/refund to link/.test(J.vBillErr()));
 await J.billErrPost(o,c,"","","refund","p");a.equal(J.balanceOf("b"),0,"saving again changes nothing");
 await J.billErrPost(o,c,"","","tip");a.equal(J.balanceOf("s"),100,"back to where it was");a.equal(J.balanceOf("t"),-100);a.equal(J.balanceOf("b"),0);
 await J.billErrPost(o,c,"","","refund","p");await acts.beDel({dataset:{x:id}});a.equal(J.balanceOf("b"),0);a.equal(J.balanceOf("s"),100);a.equal(J.billErrDay(o.date),0);
 await J.billErrPost(o,c,"","","refund","");a.equal(J.balanceOf("b"),-100);a.match(J.vBillErr(),/refund to link/);
 await a.rejects(J.billErrPost(o,{...c,a:150},"","","refund","p"));
 V.set("h",{id:"h",no:"JV/h",date:"2026-12-03",src:{col:"billerr"},lines:[{a:"b",dr:5,cr:0},{a:"g",dr:0,cr:5}],narr:"hand"});a.ok(!/NaN|undefined/.test(J.vBillErr()),"hand entries show without NaN");
 console.log("billerr ok")})().catch(e=>{console.error(e);process.exit(1)});
