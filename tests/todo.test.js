const a=require("assert");global.window={J:{}};
require("../js/bankrules.js");require("../js/todo.js");const T=window.TODO,B=window.BANKRULES;
const V="v1",bank="b",pay=(id,date,dr)=>({id,date,lines:[{a:V,dr,cr:0},{a:bank,dr:0,cr:dr}],narr:"UPI shop"}),ret=(id,date,dr)=>({id,date,lines:[{a:V,dr,cr:0},{a:"hold",dr:0,cr:dr}],narr:"Shop return/refund 1"});
const isMoney=x=>x===bank,run=(adv,pays,o={})=>T.awaiting({adv,pays,vend:V,isMoney,closed:o.closed||(()=>false),received:o.received||(()=>false)});
// a return / refund is never a payment waiting for a bill
a.deepEqual(run(300,[ret("r","2026-11-12",300)]).map(x=>x.refund),[true]);
// a real payment without a bill is still asked for
a.deepEqual(run(300,[pay("p","2026-11-12",300)]).map(x=>[x.v.id,x.pend,x.refund]),[["p",300,false]]);
// an open refund, or a row he closed, must not be blamed on a newer, settled payment
a.deepEqual(run(300,[pay("new","2026-12-10",500),ret("r","2026-11-12",300)]).map(x=>x.v.id),["r"]);
a.deepEqual(run(120,[pay("new","2026-12-10",500),pay("old","2026-10-03",120)],{closed:v=>v.id==="old"}).map(x=>x.v.id),["old"]);
// a refund whose money has come in holds nothing back: the unbilled payment still shows
a.deepEqual(run(300,[pay("p","2026-12-10",300),ret("r","2026-11-12",300)],{received:v=>v.id==="r"}).map(x=>x.v.id),["p"]);
// closing a day's purchases: a new purchase of the same day is asked for alone
const S=T.split([{id:"x"},{id:"y"}],{k1:{ids:["x"]}});a.deepEqual([S.open.map(m=>m.id),S.shut.map(s=>[s.key,s.list.map(m=>m.id)])],[["y"],[["k1",["x"]]]]);
// money loaded to the Amazon Pay wallet
a.equal(B.topUp("UPI-AMAZON PAY-****LOAD@APL-UTIB0000100-REQUEST"),true);a.equal(B.topUp("UPI/AMAZON INDIA/AMAZON@APL/x"),false);a.equal(B.topUp("AMAZONPAYLATERREPAYMENTSHFC@RAPL"),false);
console.log("todo ok");
