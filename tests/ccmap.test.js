/* Card statement re-posting never undoes an entry moved by hand (made-up figures) */
const a=require("assert");const C={accounts:new Map(),meta:new Map(),vouchers:new Map()};const acts={};let sheet;
for(const [id,k] of [["card","card"],["tel","expense"],["amz","vendor"],["food","expense"],["sus","suspense"]])C.accounts.set(id,{id,name:id,kind:k});
const cc=(tx)=>({id:"c",kind:"cc",last4:"1111",ledger:"card",name:"T",autoPost:true,stmts:{"2026-05":{date:"2026-05-13",tx}}});
const J={S:{c:C},esc:x=>x,money:x=>x,money0:x=>x,fmtDate:x=>x,toast(){},fld:()=>"",act:(n,f)=>acts[n]=f,drawer:o=>sheet=o,selA:()=>"",render(){},all:c=>[...C[c].values()],get:(c,i)=>C[c].get(i),bulk:f=>f(),ensureAcc:async()=>"sus",vAmount:v=>v.lines.reduce((t,l)=>t+l.dr,0),
 store:{put:async(c,d)=>C[c].set(d.id,d),patch:async(c,i,p)=>Object.assign(C[c].get(i),p)},postVoucher:async v=>C.vouchers.set(v.id,v),deleteVoucher:async i=>C.vouchers.delete(i),
 _cc:{docs:()=>[C.meta.get("c")],getDoc:()=>C.meta.get("c"),mkey:d=>d.toLowerCase(),mkeyOld:d=>d.toLowerCase(),ui:()=>({id:"c"}),save:async d=>C.meta.set("c",d)}};
global.window={J};global.document={addEventListener(){}};require("../js/ccmap.js");const V=()=>J.all("vouchers"),led=v=>v.lines.find(l=>l.a!=="card").a;
(async()=>{C.meta.set("c",cc([{d:"2026-05-01",amt:10,desc:"SHOP X"},{d:"2026-05-02",amt:20,desc:"SHOP X"},{d:"2026-05-03",amt:30,desc:"NEW ONE"}]));
  C.meta.set("maprules",{id:"maprules",rules:{"shop x":{a:"tel",own:"biz"}}});await J._ccAutoPost();a.equal(V().length,3);const [p,q,n]=V();a.equal(led(p),"tel");a.equal(led(n),"sus");
  C.vouchers.set(q.id,{...q,narr:"moved by hand",lines:q.lines.map(l=>l.a==="tel"?{...l,a:"amz"}:l)});await J._ccAutoPost();
  a.equal(led(J.get("vouchers",q.id)),"amz","moved by hand stays");a.equal(J.get("vouchers",q.id).narr,"moved by hand");a.equal(led(J.get("vouchers",p.id)),"tel");
  /* the map dialog moves what still stands on the old rule */
  acts.ccMap({dataset:{x:"2026-05|0"}});await sheet.onSubmit({own:"biz",head:"food",scope:"all"});a.equal(led(J.get("vouchers",p.id)),"food");a.equal(led(J.get("vouchers",q.id)),"amz");
  acts.ccMap({dataset:{x:"2026-05|1"}});await sheet.onSubmit({own:"biz",head:"tel",scope:"one"});a.equal(led(J.get("vouchers",q.id)),"tel","one spend, asked for");a.equal(led(J.get("vouchers",p.id)),"food");
  acts.ccMap({dataset:{x:"2026-05|2"}});await sheet.onSubmit({own:"biz",head:"food",scope:"all"});a.equal(led(J.get("vouchers",n.id)),"food","to classify takes the new rule");/* a bill entry on the card keeps its remark */
  C.vouchers.set("bill",{id:"bill",date:"2026-05-05",narr:"Card …1111 · SHOP Y [moved from x — matched to bill]",lines:[{a:"amz",dr:44,cr:0},{a:"card",dr:0,cr:44}]});const c=C.meta.get("c");c.stmts["2026-05"].tx.push({d:"2026-05-05",amt:44,desc:"SHOP Y"});const nV=V().length;await J._ccAutoPost();a.equal(V().length,nV);a.ok(/matched to bill/.test(J.get("vouchers","bill").narr));a.ok(J.get("vouchers","bill").cardStmt);/* rules are learnt only from a merchant standing twice on the same ledger */
  for(const [d,m] of [["2026-05-06","ONE TIME"],["2026-05-07","TEST BANK"],["2026-05-08","TEST BANK"],["2026-05-09","REAL SHOP"],["2026-05-10","REAL SHOP"]])c.stmts["2026-05"].tx.push({d,amt:5,desc:m});await J._ccAutoPost();
  for(const v of V())if(led(v)==="sus")C.vouchers.set(v.id,{...v,lines:v.lines.map(l=>l.a==="sus"?{...l,a:"amz"}:l)});await J._ccAutoPost();const R=C.meta.get("maprules").rules;a.ok(R["real shop"]&&!R["one time"]&&!R["test bank"]);console.log("ccmap ok")})().catch(e=>{console.error(e);process.exit(1)});
