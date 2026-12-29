/* EazyDiner on the Aggregator page: both files read the same, days are not swapped with months, bill and payout are matched — made-up data */
const a=require("assert");const r2=n=>Math.round((+n||0)*100)/100;const PD={"2026-07-05":{id:"2026-07-05",orders:[{no:"10",net:500,amt:500,name:"X",pays:[{m:"upi",amt:500}]},{no:"11",net:220,name:"Y",pays:[{m:"upi",amt:220}]}]}};
const V={"be-2026-07-05-10":{id:"be-2026-07-05-10",f:{kind:"nopay"}},"r1":{id:"r1",no:"RC/1",date:"2026-07-16",narr:"NEFT UTRTEST1 EAZYDINER",lines:[{a:"k",dr:366.76},{a:"e",cr:366.76}]}};
const A={e:{id:"e",kind:"aggregator",name:"Eazydiner Private Limited"},k:{id:"k",kind:"bank",name:"Bank"}};const META={};const U={agg:"all",g:"month",from:"",to:"",tab:"sum"};const inr=new Intl.NumberFormat("en-IN");
const J={S:{},MONEY:["bank"],MODS:[{id:"sales",tabs:[["agg"]]}],D:{post:new Map([["e",[{date:"2026-07-16",dr:0,cr:366.76,v:V.r1}]]])},esc:x=>String(x),inr,inr0:inr,r2,money0:x=>"₹"+x,fmtDate:x=>x,today:()=>"2026-08-20",toast(){},act(){},ui:()=>U,kpi:(l,v)=>l+" "+v,bal:x=>x,balanceOf:()=>0,daysBetween:(x,y)=>(new Date(y)-new Date(x))/864e5,
 all:c=>c==="meta"?Object.values(META):c==="ppday"?Object.values(PD):c==="accounts"?Object.values(A):Object.values(V),get:(c,i)=>c==="meta"?META[i]:c==="ppday"?PD[i]:c==="accounts"?A[i]:V[i],store:{put:async(c,x)=>{META[x.id]=x}}};
global.window={J};require("../js/aggr.js");const P=J._aggParse;
const csv='Invoice_Full_No,Transaction_No,Type,Purchase_Date,Diner_Name,Pax,Total_Amount,Commission,CGST,SGST,IGST,TDS,Net_Payable,UTR_No,Payment_Date\nEPI-1,90001,COMPLETED,05-07-2026,"Doe, J",2,400.00,28.00,0.00,0.00,5.04,0.20,366.76,UTRTEST1,16-07-2026';
const x1=[["S.No","Transaction Id/UTRN","Type","Date of Txn","Payeazy ID","Date of Payment","Amount","Commission","GST","TDS"],[1,"p1","Payeazy Transaction","05/07/2026","90001","16/07/2026",400,28,5.04,.2],[2,"UTRTEST1","Payout","16/07/2026","","16/07/2026","","","",""]];
const c=P.parseEazy(P.csvRows(csv)),d=P.parseEazy(x1);[...c.recs,...d.recs].forEach(P.finish);
for(const r of [c,d]){a.equal(r.recs.length,1);const o=r.recs[0];a.equal(o.date,"2026-07-05");a.equal(o.sdate,"2026-07-16");a.equal(o.payout,366.76);a.equal(o.utr,"UTRTEST1");a.equal(o.oth,0);a.ok(o.settled)}a.equal(c.recs[0].name,"Doe, J");
a.deepEqual(P.cycle("eazydiner","2026-12-20"),{from:"2026-12-16",to:"2026-12-31",pay:"2027-01-05"});a.equal(P.cycle("eazydiner","2026-07-05").pay,"2026-07-17");
(async()=>{await J.aggSave(c.recs);const R=J._agg.unify().rows;a.equal(R.length,1);a.equal(R[0].pp.no,"10");a.equal(R[0].st.disc,100,"EazyDiner discount");a.equal(R[0].state,"settled");
 const p=J._aggView.payouts(R);a.equal(p.list[0].bank.no,"RC/1");a.equal(p.extra.length,0);const D=J._agg.deductions(R);a.equal(D.gross,500);a.equal(r2(D.cost),133.24);
 for(const t of ["sum","ded","per","rec","ord","ret"]){U.tab=t;const h=J.aggrView();a.match(h,/EazyDiner/);a.ok(!/undefined|NaN/.test(h),t)}
 META["aggs-eazydiner-2026-07"].orders["90001"].bill="11";await J.aggSave(c.recs);a.equal(META["aggs-eazydiner-2026-07"].orders["90001"].bill,"11","hand link kept");console.log("eazydiner ok")})().catch(e=>{console.error(e);process.exit(1)});
