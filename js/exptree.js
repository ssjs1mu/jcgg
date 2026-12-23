/* JCGG expense tree — Category (marked JCGG) › Sub-category (expense ledger) › Micro-category (ledger.svc[]) › Item = brand + pack size.
   Inventory → Item tree: derives the tree from the items already in the app (name, brand, pack, old inventory category), shows it for review,
   and writes nothing until you press Apply. An item is unique by micro-category + brand + pack size, so a duplicate shows up as one group. */
(()=>{
const arr=x=>Array.isArray(x)?x:[];
const UNIT={kg:"kg",kgs:"kg",g:"g",gm:"g",gms:"g",gram:"g",grams:"g",ml:"ml",l:"l",ltr:"l",ltrs:"l",litre:"l",litres:"l",liter:"l",liters:"l",pc:"pc",pcs:"pc",piece:"pc",pieces:"pc",nos:"pc",no:"pc",pkt:"pkt",pkts:"pkt",packet:"pkt",packets:"pkt",dozen:"dozen"};
const SIZE=/(\d+(?:\.\d+)?)\s*(kgs?|gms?|grams?|g|ml|ltrs?|litres?|liters?|l|pcs?|pieces?|nos?|pkts?|packets?|dozen)\b/ig;
function parseSize(s){const m=[...String(s||"").matchAll(SIZE)];if(!m.length)return null;const x=m[m.length-1];return {qty:+x[1],unit:UNIT[x[2].toLowerCase()]}}
const OLD={"Vegetables":["Vegetables & Fruits","Vegetables"],"Fruits":["Vegetables & Fruits","Fruits"],"Dairy":["Groceries","Dairy Products"],"Grains & Pulses":["Groceries","Pulses & Grains"],"Flour & Atta":["Groceries","Flour & Atta"],"Spices & Masala":["Groceries","Spices & Masala"],"Oils & Ghee":["Groceries","Edible Oils & Ghee"],"Dry Fruits":["Groceries","Dry Fruits & Nuts"],"Sweeteners":["Groceries","Sugar & Sweeteners"],"Bakery Inputs":["Groceries","Bakery Inputs"],"Beverages":["Groceries","Beverages"],"Packaging":["Packaging & Disposables","Packaging"],"Cleaning":["Cleaning & Housekeeping","Cleaning Supplies"],"Gas & Fuel":["Gas & Fuel","Gas & Fuel"]};
const rxEsc=s=>String(s).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const title=s=>s.toLowerCase().replace(/(^|[\s(\-/])([a-z])/g,(m,a,b)=>a+b.toUpperCase());
const norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"");
function deriveItem(it){const flags=[];const [category,sub]=OLD[it.cat]||(flags.push("category"),["Needs review",""]);
  const brand=String(it.brand||"").trim();const sz=parseSize(it.name)||parseSize(it.pack)||parseSize(it.variant);
  let packQty=1,packUnit=UNIT[String(it.unit||"").toLowerCase()]||String(it.unit||"").toLowerCase();if(sz){packQty=sz.qty;packUnit=sz.unit}else if(!packUnit)flags.push("pack");
  let m=String(it.name||"").replace(SIZE," ");if(brand)m=m.replace(new RegExp("\\b"+rxEsc(brand)+"\\b","ig")," ");m=m.replace(/\bpack of\b/ig," ").replace(/[-,()]+/g," ").replace(/\s+/g," ").trim();
  return {id:it.id,name:it.name,category,sub,micro:title(m||it.name||""),brand,packQty,packUnit,flags}}
const itemKey=d=>[norm(d.micro),norm(d.brand),d.packQty,d.packUnit].join("|");
function dupGroups(list){const g=new Map();for(const d of list){const k=itemKey(d);(g.get(k)||g.set(k,[]).get(k)).push(d)}return [...g.values()].filter(x=>x.length>1)}
const stem=s=>{const n=norm(s);return n.endsWith("ies")?n.slice(0,-3)+"y":n.endsWith("oes")?n.slice(0,-2):n.endsWith("s")&&!n.endsWith("ss")?n.slice(0,-1):n};
function lookAlikes(list){const by=new Map();for(const d of list){const s=stem(d.micro);const set=by.get(s)||by.set(s,new Set()).get(s);set.add(d.micro)}return [...by.values()].filter(x=>x.size>1).map(x=>[...x])}
const r2=n=>Math.round((n+Number.EPSILON)*100)/100;
/* Debit side of a stock purchase: one debit per item's sub-category ledger + micro-category tag; items not placed in the tree, and lines marked Expense / Asset / Personal (moved out by their own journal), stay on the old head.
   The debits always add up to `target` (the original single debit): any rounding difference goes to the largest line. */
function purchDebits(lines,itemOf,head,reg,target){const g=new Map();
  for(const l of lines){const it=(l.grp||l.personal)?{}:(itemOf(l.item)||{});const a=it.ledger||head,sv=it.ledger&&it.svc?it.svc:"";const k=a+"|"+sv;const amt=l.qty*l.rate*(reg?1:1+(+l.gst||0)/100);const x=g.get(k)||g.set(k,{a,s:sv,v:0}).get(k);x.v+=amt}
  const out=[...g.values()].map(x=>({a:x.a,...(x.s?{s:x.s}:{}),dr:r2(x.v),cr:0}));const diff=r2(target-out.reduce((t,x)=>t+x.dr,0));
  if(diff&&out.length){const big=out.reduce((m,x)=>x.dr>m.dr?x:m,out[0]);big.dr=r2(big.dr+diff)}return out}
/* Month-end stock valuation, split by sub-category ledger. valueByLedger: closing value of mapped items per ledger; priorByLedger: what earlier valuation journals
   already credited to each ledger; cur: stock balance in the books; val: closing value now. Unmapped stock is the remainder on the old head. */
function stockSplit(valueByLedger,priorByLedger,head,cur,val,stockAcc){const V=valueByLedger||{},P=priorByLedger||{};const mapped=Object.values(V).reduce((t,x)=>t+x,0),priorMapped=Object.values(P).reduce((t,x)=>t+x,0);
  const keys=[...new Set([...Object.keys(V),...Object.keys(P)])];const lines=[];
  for(const k of keys){const d=r2((V[k]||0)-(P[k]||0));if(Math.abs(d)>=0.005)lines.push(d>0?{a:k,dr:0,cr:d}:{a:k,dr:-d,cr:0})}
  const dh=r2((val-mapped)-(cur-priorMapped));if(Math.abs(dh)>=0.005)lines.push(dh>0?{a:head,dr:0,cr:dh}:{a:head,dr:-dh,cr:0});
  const tot=r2(val-cur);if(Math.abs(tot)>=0.005)lines.push(tot>0?{a:stockAcc,dr:tot,cr:0}:{a:stockAcc,dr:0,cr:-tot});return {lines}}
/* Re-tag a past purchase voucher: its single debit on the old head becomes per-item sub-category debits. Returns {lines,D} or null when nothing would change.
   The total is kept exactly; whether the voucher was booked before or after GST is read from which weighting fits its head debit. */
function retagPurchase(v,mv,itemOf,head){if(!v||!mv||mv.type!=="purchase"||!(mv.lines||[]).length)return null;
  const hd=(v.lines||[]).filter(l=>l.a===head&&l.dr>0&&!l.s);if(!hd.length)return null;const D=r2(hd.reduce((t,l)=>t+l.dr,0));
  const fit=reg=>mv.lines.reduce((t,l)=>t+l.qty*l.rate*(reg?1:1+(+l.gst||0)/100),0);const reg=Math.abs(fit(true)-D)<=Math.abs(fit(false)-D);
  const nd=purchDebits(mv.lines,itemOf,head,reg,D);if(!nd.some(x=>x.a!==head))return null;
  const first=v.lines.findIndex(l=>hd.includes(l));const rest=v.lines.filter(l=>!hd.includes(l));rest.splice(first,0,...nd);return {lines:rest,D}}
const _et={retagPurchase,stockSplit,purchDebits,parseSize,deriveItem,itemKey,dupGroups,lookAlikes,OLD,title};
if(typeof window==="undefined"){module.exports={_et};return}
const J=window.J,{S,esc,toast}=J;if(J._etOn)return;J._etOn=true;J._et=_et;
const ED=new Map(),TICK=new Set();
const items=()=>J.all("items").filter(i=>i.active!==false);
const rows=()=>{const base=items().map(i=>{const d=deriveItem(i);const e=ED.get(i.id)||{};return {...d,...e,flags:[...d.flags]}});
  const dup=new Set();for(const g of dupGroups(base))g.slice(1).forEach(x=>dup.add(x.id));const la=new Set(lookAlikes(base).flat());
  for(const r of base){if(dup.has(r.id))r.flags.push("duplicate");if(la.has(r.micro))r.flags.push("lookalike");if(!r.sub)r.flags.push("sub");if(!r.micro)r.flags.push("micro")}return base};
const status=r=>r.flags.includes("duplicate")?'<span class="chip bad">Duplicate</span>':r.flags.some(f=>f==="category"||f==="sub"||f==="micro")?'<span class="chip warn">Needs review</span>':r.flags.includes("lookalike")?'<span class="chip warn">Look-alike</span>':'<span class="chip ok">OK</span>';
const ready=r=>!r.flags.includes("duplicate")&&!r.flags.some(f=>f==="category"||f==="sub"||f==="micro");
const inp=(r,f,w)=>`<input value="${esc(r[f]??"")}" data-ach="etEdit" data-x="${esc(r.id)}" data-f="${f}" style="width:${w}px" aria-label="${f}">`;
function vTree(){const R=rows();const n=R.filter(r=>TICK.has(r.id)).length;const ok=R.filter(ready).length;
  return `<p class="hint" style="margin-top:0">One JCGG expense tree: Category › Sub-category (the expense ledger) › Micro-category › Brand and pack size. Check each row, correct what is wrong, tick and press Apply. Nothing is saved before you apply. Duplicates (same micro-category, brand and pack) must be merged in Item master first.</p>
  <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px"><span class="chip ok">Ready: <b>${ok}</b></span><span class="chip warn">To review: <b>${R.length-ok}</b></span><button class="btn small" data-a="etAll">Tick all ready</button><button class="btn small" data-a="etNone">Clear</button><button class="btn small primary" data-a="etApply" ${n?"":"disabled"}>Apply ${n} ticked</button></div>
  <div class="tbl-wrap"><table class="fit"><thead><tr><th></th><th>Item as entered</th><th>Category</th><th>Sub-category</th><th>Micro-category</th><th>Brand</th><th>Pack</th><th>Unit</th><th>Status</th></tr></thead><tbody>${R.map(r=>`<tr><td><input type="checkbox" data-ach="etTick" data-x="${esc(r.id)}" ${TICK.has(r.id)?"checked":""} ${ready(r)?"":"disabled"}></td><td>${esc(r.name)}</td><td>${r.category==="Needs review"?inp(r,"category",150):"JCGG - "+inp(r,"category",150)}</td><td>${inp(r,"sub",150)}</td><td>${inp(r,"micro",150)}</td><td>${inp(r,"brand",100)}</td><td>${inp(r,"packQty",50)}</td><td>${inp(r,"packUnit",50)}</td><td>${status(r)}</td></tr>`).join("")||'<tr><td colspan="9" class="muted">No items yet.</td></tr>'}</tbody></table></div>`}
J.act("etEdit",el=>{const id=el.dataset.x,f=el.dataset.f;const e={...(ED.get(id)||{})};e[f]=f==="packQty"?(+el.value||1):String(el.value||"").trim();ED.set(id,e);J.render()});
J.act("etTick",el=>{el.checked?TICK.add(el.dataset.x):TICK.delete(el.dataset.x);J.render()});
J.act("etAll",()=>{rows().filter(ready).forEach(r=>TICK.add(r.id));J.render()});J.act("etNone",()=>{TICK.clear();J.render()});
J.act("etApply",async()=>{const R=rows().filter(r=>TICK.has(r.id)&&ready(r));if(!R.length)return;
  await J.safe(async()=>{for(const r of R){const name=r.category+" – "+r.sub;const id=await J.ensureAcc(name,"expense");let a=J.get("accounts",id);const svc=arr(a.svc).slice();let m=svc.find(c=>norm(c.name)===norm(r.micro));
    if(!m){m={id:"svc-"+J.uid(),name:r.micro,no:"",provider:"",words:r.micro,active:true};svc.push(m)}
    const patch={svc};if(!a.cat)patch.cat=r.category;await J.store.patch("accounts",id,patch);
    await J.store.patch("items",r.id,{ledger:id,svc:m.id,brand:r.brand,packQty:r.packQty,packUnit:r.packUnit,tree:true})}},R.length+" items placed in the expense tree");
  R.forEach(r=>{TICK.delete(r.id);ED.delete(r.id)});J.render()});
const RT=new Set();const headId=()=>J.sysAcc("purch")?.id;
const rtList=()=>{const h=headId();if(!h)return [];const out=[];for(const v of J.all("vouchers")){if(v.type!=="purchase"||!["moves","bills"].includes(v.src?.col))continue;const mv=v.src.col==="moves"?J.get("moves",v.src.id):(J.get("moves",J.get("bills",v.src.id)?.moveId||("mv-"+v.src.id))||null);const p=retagPurchase(v,mv,id=>J.get("items",id),h);if(p)out.push({v,p})}return out.sort((a,b)=>a.v.date<b.v.date?1:-1)};
function vRetag(){const L=rtList();const n=L.filter(x=>RT.has(x.v.id)).length;
  return `<p class="hint" style="margin-top:0">Old purchases and supplier bills were booked entirely to Kitchen Purchases. Here each one is split to the sub-category ledgers of the items bought. Only the debit side moves: the total, vendor, GST and date stay as they are. Nothing changes until you tick and apply.</p>
  <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px"><span class="chip warn">To re-tag: <b>${L.length}</b></span><button class="btn small" data-a="rtAll">Tick all</button><button class="btn small" data-a="rtNone">Clear</button><button class="btn primary" data-a="rtApply" ${n?"":"disabled"}>Apply to ${n} voucher${n===1?"":"s"}</button></div>
  <div class="tbl-wrap"><table class="fit"><thead><tr><th></th><th>Voucher</th><th>Date</th><th>Vendor</th><th class="num">On Kitchen Purchases</th><th>Will be split to</th></tr></thead><tbody>${L.map(({v,p})=>`<tr><td><input type="checkbox" data-ach="rtTick" data-x="${esc(v.id)}" ${RT.has(v.id)?"checked":""}></td><td>${esc(v.no||"")}</td><td>${esc(v.date)}</td><td>${esc(J.get("accounts",v.party)?.name||v.party||"")}</td><td class="num">${J.money(p.D)}</td><td>${p.lines.filter(l=>l.dr>0&&!(v.lines||[]).some(o=>o===l)).map(l=>esc(J.get("accounts",l.a)?.name||l.a)+(l.s?" › "+esc((arr(J.get("accounts",l.a)?.svc).find(c=>c.id===l.s)||{}).name||""):"")+" "+J.money(l.dr)).join("<br>")}</td></tr>`).join("")||'<tr><td colspan="6" class="muted">Nothing to re-tag.</td></tr>'}</tbody></table></div>`}
J.act("rtTick",el=>{el.checked?RT.add(el.dataset.x):RT.delete(el.dataset.x);J.render()});J.act("rtAll",()=>{rtList().forEach(x=>RT.add(x.v.id));J.render()});J.act("rtNone",()=>{RT.clear();J.render()});
J.act("rtApply",async()=>{const L=rtList().filter(x=>RT.has(x.v.id));if(!L.length)return;
  await J.safe(async()=>{for(const {v,p} of L)await J.postVoucher({id:v.id,type:v.type,date:v.date,lines:p.lines,party:v.party,narr:v.narr,ref:v.ref,f:v.f,gst:v.gst,src:v.src,imp:v.imp,bank:v.bank,rec:v.rec})},L.length+" purchases re-tagged");
  L.forEach(x=>RT.delete(x.v.id));J.render()});
{let k=0;const add=()=>{const m=J.MODS.find(x=>x.id==="inventory");if(m){if(!m.tabs.some(t=>t[0]==="etree")){const i=m.tabs.findIndex(t=>t[0]==="items");m.tabs.splice(i<0?m.tabs.length:i+1,0,["etree","Item tree",vTree])}if(!m.tabs.some(t=>t[0]==="retag")){const i=m.tabs.findIndex(t=>t[0]==="etree");m.tabs.splice(i+1,0,["retag","Re-tag purchases",vRetag])}return}if(k++<50)setTimeout(add,200)};add()}
})();
