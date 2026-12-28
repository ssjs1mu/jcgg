/* Digital POD (delivery challan) of a Hyperpure order: a proof of delivery, never a purchase. It is recognised in the bill upload, attached to the
   invoices of the same order, and remembered in meta/pods, so an order whose POD is in is not asked for again. Pure helpers are tested in tests/pod.test.js. */
(()=>{
const r2=n=>Math.round((n+Number.EPSILON)*100)/100;const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
function read(text,forced){const t=String(text||"");const inv=/invoice number/i.test(t)&&/\b(tax invoice|bill of supply)\b/i.test(t);   /* Hyperpure's invoices mention the "delivery challan" in their declaration: they are bills (28 Dec 2026) */
  const is=/challan verified by|purpose of the movement of goods|proof of delivery/i.test(t)||(!inv&&/delivery challan/i.test(t));if(!is&&!forced)return null;
  const order=(t.match(/\b([A-Z0-9]+-OR-\d+)\b/)||[])[1]||"";let total=0;for(const l of t.split("\n")){const m=l.trim().match(/^Total\s+([\d.,\s]+)$/i);if(m){const n=m[1].trim().split(/\s+/).map(x=>+x.replace(/,/g,""));total=n[n.length-1]||0}}
  const d=t.match(/\((\d{1,2}) ([A-Za-z]{3})[a-z]* ['‘’`]?(\d{2,4}) at/);const date=d&&MON[d[2].toLowerCase()]?`${d[3].length===2?"20"+d[3]:d[3]}-${String(MON[d[2].toLowerCase()]).padStart(2,"0")}-${d[1].padStart(2,"0")}`:"";
  return {order,total:r2(total),date}}
/* a supplier payment needs no bill when the bills tied to it, or the POD of its order, cover it */
function covered(amt,bills,pods){const b=r2(bills.reduce((s,x)=>s+(+x.total||0),0));if(bills.length&&b>=amt-0.5)return "bills";if(pods.some(p=>Math.abs(p.total-amt)<=0.5))return "pod";return ""}
window.POD={read,covered};const J=window.J;if(!J?.store)return;const {esc}=J;
const doc=()=>J.get("meta","pods")||{id:"pods",m:{}};J.podList=()=>Object.values(doc().m||{});
const billsOf=o=>J.all("bills").filter(b=>o&&b.orderNo===o);
J.podRow=p=>{const B=billsOf(p.order),t=r2(B.reduce((s,b)=>s+b.total,0));return !p.order?{c:"bad",t:"Order number not found on this POD"}:!B.length?{c:"warn",t:"Kept. The invoices of this order are not in yet"}:Math.abs(t-p.total)>0.5?{c:"warn",t:`Invoices ${J.inr.format(t)}, POD ${J.inr.format(p.total)}: check the difference`}:{c:"ok",t:`Matches ${B.length} invoice${B.length>1?"s":""} already in the app`}};
J.podSave=async(p,file)=>{if(!p.order)return "no order number";const B=billsOf(p.order);const has=b=>(b.docs||[]).some(d=>d.cat==="Digital POD"||/pod/i.test(d.name||"")&&(d.name||"").includes(p.order));const old=doc().m?.[p.order];
  let meta=old?.file||null;if(!B.length&&!meta)meta=await J.fileSave(file,"files");
  for(const b of B)if(!has(b))await J.attachFiles("bills",b.id,[file],"Digital POD");
  const d=doc(),n={...d,id:"pods",m:{...(d.m||{}),[p.order]:{order:p.order,total:p.total,date:p.date,at:old?.at||Date.now(),by:J.S.me?.email||"",...(meta?{file:meta}:{})}}};await J.store.put("meta",n);J.S.c.meta.set("pods",n);return B.length?"attached":"kept"};
J.podBox=(p,name)=>{const s=J.podRow(p);return `<section class="bill-rv"><div class="row" style="gap:8px;flex-wrap:wrap"><b>Digital POD</b><span class="mono">${esc(p.order||name)}</span><span>${p.date?J.fmtDate(p.date):""}</span><b>${p.total?J.inr.format(p.total):""}</b><span class="chip ${s.c}">${esc(s.t)}</span></div><p class="hint" style="margin:4px 0 0">Proof of delivery only: no stock and no expense is posted from it.</p></section>`};
})();
