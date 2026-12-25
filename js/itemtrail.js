/* Item trail and usage audit — pure functions first (node-tested), screens below. */
(()=>{
const r3=n=>Math.round((n+Number.EPSILON)*1000)/1000,r2=n=>Math.round((n+Number.EPSILON)*100)/100;
const isCount=mv=>/count/i.test(mv.note||"");
/* what happened to one line of one move: [bucket, signed quantity in stock] */
let moved=null; /* store-app outs to the kitchen that recipes already take out: shown, never deducted again */
function kindOf(mv,l){const q=+l.qty||0;
  if(mv.type==="purchase")return ["in",q];
  if(mv.type==="adjust")return q>=0?[isCount(mv)?"countIn":"adjIn",q]:[isCount(mv)?"countOut":"waste",q];
  if(mv.type==="return")return ["ret",-Math.abs(q)];
  if(mv.type==="consume"){const a=mv.auto;if(a==="asset"||a==="personal"||a==="expense")return [a,-Math.abs(q)];if(mv.rcp||mv.ppc)return ["sales",-Math.abs(q)];if(moved&&moved(mv,l))return ["moved",-Math.abs(q)];return ["issue",-Math.abs(q)]}
  return null}
const OUT=["sales","issue","waste","countOut","ret","asset","personal","expense"],IN=["in","adjIn","countIn"];
/* Per item, for from..to (inclusive): opening, every inflow and end-of-life bucket, closing. open + inflows − outflows = close, always. */
function trail(moves,itemIds,from,to){const want=new Set(itemIds),R={};
  const row=id=>R[id]||(R[id]={item:id,open:0,close:0,in:0,adjIn:0,countIn:0,sales:0,issue:0,moved:0,waste:0,countOut:0,ret:0,asset:0,personal:0,expense:0,issueBy:{},depts:{},buys:[],lastCount:"",by:{}});
  for(const id of want)row(id);
  for(const mv of moves){if(mv.date>to)continue;for(const l of mv.lines||[]){if(!want.has(l.item))continue;const k=kindOf(mv,l);if(!k)continue;const [b,q]=k,x=row(l.item);if(b==="moved"){if(mv.date>=from){x.moved=r3(x.moved-q);const d="Moved To Kitchen";x.depts[d]=r3((x.depts[d]||0)-q)}continue}
    if(mv.date<from){x.open+=q;continue}
    x.close+=0;if(b==="in"||b==="adjIn"||b==="countIn")x[b]+=q;else x[b]+=-q;
    if(b==="issue"||b==="sales"||b==="waste"||b==="countOut"){const d=mv.dept||"Other";x.depts[d]=r3((x.depts[d]||0)-q)}
    if(b==="in")x.buys.push({date:mv.date,vendor:mv.vendor||"",inv:mv.inv||"",qty:+l.qty||0,rate:+l.rate||0,gst:+l.gst||0,q:l.q||"",exp:l.exp||"",mfg:l.mfg||"",batch:l.batch||"",move:mv.id,line:(mv.lines||[]).indexOf(l)});
    if(isCount(mv)&&mv.date>x.lastCount)x.lastCount=mv.date;
    if((b==="issue"||b==="waste"||b==="countOut"||b==="in")&&(mv.hand||mv.by)){const hk=mv.hand||mv.by;const w=x.by[hk]||(x.by[hk]={n:0,qty:0});w.n++;w.qty=r3(w.qty+Math.abs(q))}}}
  for(const x of Object.values(R)){x.open=r3(x.open);for(const k of [...IN,...OUT])x[k]=r3(x[k]);x.close=r3(x.open+IN.reduce((t,k)=>t+x[k],0)-OUT.reduce((t,k)=>t+x[k],0))}
  return R}
/* tolerance by sub-category / item name: staples 2%, oils 3%, fresh produce 8%, everything else 5% — overridden by `over` (name → %) */
function tolOf(label,over){const s=String(label||"").toLowerCase();for(const [k,v] of Object.entries(over||{}))if(s.includes(k.toLowerCase()))return +v;
  if(/oil|ghee|butter|fat/.test(s))return 3;if(/rice|dal|pulse|atta|flour|sugar|salt|grain|staple/.test(s))return 2;if(/veg|fruit|onion|potato|tomato|fresh|herb|greens/.test(s))return 8;return 5}
/* Usage audit of one item's trail row: actual (from stock movement) against expected (what sales' recipes should have taken) and reported (what staff logged). */
function audit(x,{rate=0,tol=5,hasRecipe=true}={}){const expected=x.sales,reported=r3(x.issue+x.waste+(x.moved||0)),actual=r3(x.open+IN.reduce((t,k)=>t+x[k],0)-x.ret-x.asset-x.personal-x.expense-x.close);
  const flags=[];if(!hasRecipe&&!expected)flags.push("cannot");
  const vA=r3(actual-expected),vR=r3(reported-expected),base=expected||Math.max(actual,reported)||1;
  const pA=expected?r2(vA/base*100):null,pR=expected&&reported?r2(vR/base*100):null;
  const lvl=p=>p==null?"":Math.abs(p)>2*tol?"red":Math.abs(p)>tol?"amber":"";
  if(!flags.includes("cannot")){const a=lvl(pA),b=lvl(pR);if(a)flags.push("actual-"+a);if(b)flags.push("reported-"+b);if(x.countOut>0)flags.push("count-short");if(expected>0&&!reported)flags.push("unreported")}
  return {expected,reported,actual,vA,vR,pA,pR,vAval:r2(vA*rate),vRval:r2(vR*rate),flags}}
const api={setMoved:f=>{moved=f},kindOf,trail,tolOf,audit};
if(typeof window==="undefined"){module.exports={_it:api};return}
const J=window.J,{S,esc,toast}=J;if(J._itOn)return;J._itOn=true;J._it=api;api.setMoved((m,l)=>!!J.kitMoved?.(m,l));
/* who entered it: every hand-entered stock movement carries by / at (auto ones from sales do not) */
{const put=J.store.put;J.store.put=async function(col,rec,...r){if(col==="moves"&&rec&&!rec.by&&!rec.auto&&!rec.rcp&&!rec.ppc&&!rec.imp&&S.me?.email)rec={...rec,by:S.me.email,at:Date.now()};return put.call(this,col,rec,...r)}}
const money=n=>J.money?J.money(n):"₹"+n;const U=()=>J.ui("trail",{from:new Date(Date.now()-29*864e5).toISOString().slice(0,10),to:new Date().toISOString().slice(0,10),q:"",pick:""});
const tolOver=()=>(S.c.meta.get("audittol")||{}).v||{};
const label=it=>{const a=it.ledger?J.get("accounts",it.ledger):null;const m=a&&it.svc?(a.svc||[]).find(c=>c.id===it.svc):null;return {sub:a?.name||it.cat||"",micro:m?.name||"",brand:it.brand||"",pack:it.packQty?it.packQty+" "+(it.packUnit||""):""}};
const calc=()=>{const u=U(),its=J.all("items").filter(i=>i.active!==false);const moves=J.all("moves");const rec=new Set();for(const m of moves)if(m.rcp||m.ppc)for(const l of m.lines||[])rec.add(l.item);
  const T=trail(moves,its.map(i=>i.id),u.from,u.to);const q=(u.q||"").toLowerCase();
  const rows=its.map(i=>({it:i,L:label(i),x:T[i.id]})).filter(r=>(!q||(r.it.name+" "+r.L.sub+" "+r.L.micro+" "+r.L.brand).toLowerCase().includes(q))&&(r.x.open||r.x.in||r.x.adjIn||r.x.countIn||r.x.sales||r.x.issue||r.x.waste||r.x.countOut||r.x.ret||r.x.asset||r.x.personal||r.x.expense||r.x.close));
  return {u,rows,rec}};
const bar=u=>`<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px"><label>From <input type="date" data-ui="trail.from" value="${esc(u.from)}"></label><label>To <input type="date" data-ui="trail.to" value="${esc(u.to)}"></label><input data-ui="trail.q" value="${esc(u.q)}" placeholder="Item, micro-category, brand" style="width:220px"></div>`;
const n=v=>v?String(v):"";
function vTrail(){const {u,rows}=calc();const pick=rows.find(r=>r.it.id===u.pick);
  const head=`<div class="tbl-wrap"><table class="fit"><thead><tr><th>Item</th><th>Sub-category › Micro</th><th>Brand / pack</th><th class="num">Opening</th><th class="num">Bought</th><th class="num">Sales use</th><th class="num">Issued</th><th class="num">Wastage</th><th class="num">Count short</th><th class="num">Returned</th><th class="num">Asset / Personal</th><th class="num">Closing</th></tr></thead><tbody>${rows.map(({it,L,x})=>`<tr><td><button class="linkbtn" data-set="trail.pick=${esc(it.id)}">${esc(it.name)}</button></td><td>${esc(L.sub)}${L.micro?" › "+esc(L.micro):""}</td><td>${esc(L.brand)} ${esc(L.pack)}</td><td class="num">${x.open}</td><td class="num">${n(x.in+x.adjIn+x.countIn)}</td><td class="num">${n(x.sales)}</td><td class="num">${n(x.issue)}</td><td class="num">${n(x.waste)}</td><td class="num">${n(x.countOut)}</td><td class="num">${n(x.ret)}</td><td class="num">${n(r3(x.asset+x.personal+x.expense))}</td><td class="num"><b>${x.close}</b></td></tr>`).join("")||'<tr><td colspan="12" class="muted">No movement in this period.</td></tr>'}</tbody></table></div>`;
  const chain=pick?`<h3 style="margin:14px 0 6px">${esc(pick.it.name)} — where it was bought, and where it went</h3><div class="tbl-wrap"><table class="fit"><thead><tr><th>Date</th><th>Vendor</th><th>Bill</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">GST %</th><th>Quality</th><th>Mfg</th><th>Expiry</th></tr></thead><tbody>${pick.x.buys.map(b=>`<tr><td>${esc(b.date)}</td><td>${esc(J.get("accounts",b.vendor)?.name||b.vendor)}</td><td>${esc(b.inv)}</td><td class="num">${b.qty}</td><td class="num">${money(b.rate)}</td><td class="num">${b.gst}</td><td><select data-ach="trQual" data-x="${esc(b.move)}|${b.line}" aria-label="Quality">${["","A","B","C","Rejected"].map(g=>`<option ${g===b.q?"selected":""}>${g}</option>`).join("")}</select></td><td>${esc(b.mfg)}</td><td>${esc(b.exp)}</td></tr>`).join("")||'<tr><td colspan="9" class="muted">No purchases in this period.</td></tr>'}</tbody></table></div>
    <p class="hint" style="margin:8px 0 0">Went to: ${Object.entries(pick.x.depts).map(([d,q])=>esc(d)+" "+q).join(" · ")||"nothing issued"}${pick.x.asset?" · Asset "+pick.x.asset:""}${pick.x.personal?" · Personal "+pick.x.personal:""}${pick.x.expense?" · Expense "+pick.x.expense:""}${pick.x.ret?" · Returned to vendor "+pick.x.ret:""}. Opening ${pick.x.open} + bought ${r3(pick.x.in+pick.x.adjIn+pick.x.countIn)} − all of the above = closing ${pick.x.close}.</p>`:"";
  return `<p class="hint" style="margin-top:0">One chain for any item: opening + bought − sales use − issued − wastage − count shortfall − returned − asset / personal = closing. Click an item to see each purchase and where its units went. Grade the quality of each purchase here (it can be changed any time).</p>${bar(u)}${head}${chain}`}
J.act("trQual",async el=>{const [id,i]=el.dataset.x.split("|");const m=J.get("moves",id);if(!m)return;const lines=(m.lines||[]).map((l,k)=>k===+i?{...l,q:el.value}:l);await J.safe(()=>J.store.patch("moves",id,{lines}),"Quality saved");J.render()});
const cls={red:"bad",amber:"warn"};
const flagChips=f=>f.map(k=>k==="cannot"?'<span class="chip">Cannot be checked — no recipe link</span>':k==="count-short"?'<span class="chip warn">Count short</span>':k==="unreported"?'<span class="chip warn">Staff logged nothing</span>':'<span class="chip '+cls[k.split("-")[1]]+'">'+(k.startsWith("actual")?"Actual vs sales":"Reported vs sales")+"</span>").join(" ");
function vAudit(){const {u,rows,rec}=calc();const over=tolOver();
  const A=rows.map(r=>{const tol=tolOf(r.L.sub+" "+r.L.micro+" "+r.it.name,over);const rate=J.D?.inv?.items[r.it.id]?.avg||0;return {...r,tol,a:audit(r.x,{rate,tol,hasRecipe:rec.has(r.it.id)})}}).sort((p,q)=>q.a.flags.filter(f=>/red/.test(f)).length-p.a.flags.filter(f=>/red/.test(f)).length||Math.abs(q.a.vAval)-Math.abs(p.a.vAval));
  const stale=r=>!r.x.lastCount||r.x.lastCount<u.from;
  const who=r=>Object.entries(r.x.by).filter(([k])=>k).map(([e,w])=>esc(e.split("@")[0])+" ×"+w.n).join(", ");
  const ppl={};for(const r of A)if(r.a.flags.some(f=>/red|amber|short/.test(f)))for(const e of Object.keys(r.x.by))ppl[e]=(ppl[e]||0)+1;
  return `<p class="hint" style="margin-top:0">Actual use = opening + bought − returned − asset / personal − closing. Expected = what the dishes and drinks sold should have taken (recipes). Reported = what staff logged as issued or wasted. A variance beyond the tolerance shows amber; beyond twice it, red. Only a recent physical count makes a variance trustworthy.</p>${bar(u)}
  <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><span class="chip bad">Red: <b>${A.filter(r=>r.a.flags.some(f=>/-red/.test(f))).length}</b></span><span class="chip warn">Not counted in period: <b>${A.filter(stale).length}</b></span><span class="chip">Cannot be checked: <b>${A.filter(r=>r.a.flags.includes("cannot")).length}</b></span>${Object.entries(ppl).filter(([,c])=>c>1).map(([e,c])=>`<span class="chip warn">${esc(e.split("@")[0])}: flagged items ${c}</span>`).join("")}</div>
  <div class="tbl-wrap"><table class="fit"><thead><tr><th>Item</th><th>Sub-category › Micro</th><th class="num">Tol %</th><th class="num">Expected</th><th class="num">Reported</th><th class="num">Actual</th><th class="num">Actual − Exp</th><th class="num">%</th><th class="num">₹</th><th>Last count</th><th>Entered by</th><th>Flags</th></tr></thead><tbody>${A.map(r=>`<tr><td>${esc(r.it.name)}</td><td>${esc(r.L.sub)}${r.L.micro?" › "+esc(r.L.micro):""}</td><td class="num"><input value="${r.tol}" style="width:44px" data-ach="trTol" data-x="${esc(r.L.sub||r.it.name)}"></td><td class="num">${r.a.expected}</td><td class="num">${r.a.reported}</td><td class="num">${r.a.actual}</td><td class="num">${r.a.vA}</td><td class="num">${r.a.pA==null?"":r.a.pA+"%"}</td><td class="num">${r.a.vAval?money(r.a.vAval):""}</td><td>${r.x.lastCount?esc(r.x.lastCount):'<span class="chip warn">Never</span>'}</td><td>${who(r)}</td><td>${flagChips(r.a.flags)}${stale(r)?' <span class="chip warn">Not counted</span>':""}</td></tr>`).join("")||'<tr><td colspan="12" class="muted">No movement in this period.</td></tr>'}</tbody></table></div>`}
J.act("trTol",async el=>{const v={...tolOver(),[el.dataset.x]:+el.value||0};await J.store.put("meta",{id:"audittol",v});S.c.meta.set("audittol",{id:"audittol",v});J.render()});
{let k=0;const add=()=>{const m=J.MODS.find(x=>x.id==="inventory");if(m){if(!m.tabs.some(t=>t[0]==="trail")){const i=m.tabs.findIndex(t=>t[0]==="retag");m.tabs.splice(i<0?m.tabs.length:i+1,0,["trail","Item trail",vTrail],["audit","Usage audit",vAudit])}return}if(k++<50)setTimeout(add,200)};add()}
})();
