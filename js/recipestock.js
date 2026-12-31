/* Inventory → Daily Stock Out: every dish sold in Petpooja (with its quantity, J.ppLines) that has a recipe in the Kitchen takes its ingredients
   out of stock, one consumption entry per day ("Sales (Recipes)"), quantity only — no vouchers, so the books are not touched.
   An ingredient ("medium onions") stands for a family (js/stockfam.js): all brands and pack sizes of it are one pool, oldest purchase first, and
   stock never goes below nil — what the recipes needed beyond the stock is listed under Needs You. You can fix an ingredient to one stock item.
   Drinks already handled by Sales → stock are skipped, so nothing goes out twice. Store app outs to the kitchen of items the recipes take out are
   shown as Moved To Kitchen and not deducted again (J.kitMoved). Runs after every Petpooja upload and whenever Inventory is open. */
(()=>{
const J=window.J,{S,esc,toast,fmtDate}=J;
const arr=x=>Array.isArray(x)?x:[];
const r3=n=>Math.round(n*1000)/1000;
const norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"");
const base=s=>String(s||"").replace(/\[[^\]]*\]/g,"").replace(/-e\s*$/i,"").replace(/\bstaff\b/gi,"").replace(/\s+/g," ").trim();
const live=o=>!/cancel|saved|void|deleted/i.test(o.status||"");
const cfg=()=>({on:false,from:"",ing:{},dish:{},...(J.get("meta","rcStock")||{})});
const saveCfg=async patch=>{const c=J.get("meta","rcStock")||{id:"rcStock"};await J.store.put("meta",{...c,id:"rcStock",...patch})};
// dishes sold, with counts per day (beverages handled by Sales → stock are left out)
function sold(){const c={},cov={};for(const d of J.all("ppday"))for(const o of arr(d.orders)){if(!live(o))continue;for(const [i,q] of J.ppLines(d.id,o)){const b=base(i);if(!b)continue;const k=norm(b);if(!(k in cov))cov[k]=!!J.ssCovers?.(b);if(cov[k])continue;const e=c[k]??={name:b,n:0,days:{}};e.n+=q;e.days[d.id]=(e.days[d.id]||0)+q}}return c}
// recipe of a sold dish (menu item with a recipe, or the built-in library recipe of the same name), read once per sync
function recipeOf(name,cache){if(cache.has(name))return cache.get(name);let r=null;try{const m=J.KIT?.itemOf(name);if(m){const L=J.recipeStock(m);if(L.length)r={m,L}}}catch(e){console.warn("recipe",name,e)}cache.set(name,r);return r}
const ikey=n=>norm(n);
// strict automatic match: every word of the ingredient must be a whole word of exactly one best stock item, and the item may not be a different
// product form (powder / paste / sauce / oil / flakes … the ingredient did not ask for). Anything less clear is left for you to choose.
const STOP=new Set(["fresh","chopped","sliced","diced","whole","raw","boiled","ripe","small","big","medium","large","fine","thick","thin","the","and","with","for","finely","roughly"]);
const FORM=new Set(["powder","paste","sauce","oil","flake","sprinkler","masala","mix","seasoning","cream","puree","essence","syrup","cube","ketchup","vinegar","juice","pickle","chutney","soup","biscuit","cake","chip"]);
const tok=s=>String(s||"").toLowerCase().replace(/[^a-z ]+/g," ").split(/\s+/).filter(w=>w.length>2&&!STOP.has(w)).map(w=>w.replace(/chilly/,"chilli").replace(/ies$/,"y").replace(/oes$/,"o").replace(/s$/,w.length>3?"":"s"));
const mcache=new Map();
const NOTSTOCK=/^(hot |cold |warm |lukewarm |boiling |ice |crushed )*(water|ice)$|^ice( cubes?)?$/i;   // tap water and ice are never a stock item
const PACKX=/\b(sachet|combo|sample|assorted|trial)\b/i;                                          // portion sachets and mixed packs are not recipe ingredients
function strict(name){const k=ikey(name);if(mcache.has(k))return mcache.get(k);const w=tok(name);let res={id:null,n:0};
  if(w.length&&!NOTSTOCK.test(String(name).trim())){const D=J.D?.inv?.items||{};const cand=[];
    for(const it of J.all("items")){if(it.active===false||PACKX.test(it.name||""))continue;const t=tok(it.name);if(!w.every(x=>t.includes(x)))continue;
      if(t.some(x=>FORM.has(x)&&!w.includes(x)))continue;cand.push({id:it.id,x:t.filter(y=>!w.includes(y)).length,b:arr(D[it.id]?.buys).length})}
    const stocked=cand.filter(c=>c.b>0);const pool=stocked.length?stocked:cand;pool.sort((a,b)=>a.x-b.x);
    res={id:pool.length&&(pool.length===1||pool[1].x>pool[0].x)?pool[0].id:null,n:pool.length}}
  mcache.set(k,res);return res}
const FAM=window.STOCKFAM;
/* stock items an ingredient may use: kitchen (JCGG) items that were bought, never personal ones */
const isJ=it=>{const a=it.ledger?J.get("accounts",it.ledger):null;return !a||!J.divOf||J.divOf(a)==="jcgg"};
function stockable(){const D=J.D?.inv?.items||{};return J.all("items").filter(it=>{const I=D[it.id];return it.active!==false&&I&&I.buys.length&&!I.off&&I.inInv&&isJ(it)})}
/* pool of one ingredient: your choice, else its family, else a single clear name match */
function pools(c){const its=stockable(),memo=new Map(),fams=new Map();
  return name=>{const f=FAM.ingFam(name);const key=f?"f:"+f[0]:ikey(name);if(memo.has(key))return memo.get(key);const u=c.ing[key];let ids,by="auto",n=0;
    if(u){by="you";ids=u.item&&u.item!=="-"?[u.item]:[]}else if(f)ids=its.filter(it=>FAM.isItem(f,it.name)).map(it=>it.id);else{const r=strict(name);n=r.n;ids=r.id&&J.D.inv.items[r.id]?.buys.length?[r.id]:[]}
    const r={key,fam:f,label:f?f[1]:String(name).replace(/\b[a-z]/g,x=>x.toUpperCase()),ids,by,n,water:NOTSTOCK.test(String(name).trim())||(!f&&/\bwater\b/i.test(name)),off:!!u&&(!u.item||u.item==="-")};memo.set(key,r);return r}}
/* "1 portion Veg Manchurian with gravy", "2 rotis": a line that is another dish of the kitchen brings that dish's own ingredients */
function expand(L,cache,depth=0){const out=[];for(const l of L){if(l.base==="pc"&&depth<2&&!FAM.ingFam(l.name)){const nm=String(l.name).replace(/^(portion|bowl|plate|serve|serving|piece)s?\s+(of\s+)?/i,"").replace(/\s+(with|in)\s+.*$/i,"").trim();const r=recipeOf(/^rotis?$/i.test(nm)?"Tava Roti":nm,cache)||recipeOf(nm+" - Dry/Gravy",cache);if(r&&r.L.length){for(const x of expand(r.L,cache,depth+1))out.push({...x,amt:x.amt*l.amt});continue}}out.push(l)}return out}
/* learned from the stock counts: real use ÷ recipe use of an ingredient, from its date on (Stock Count → Learning) */
const facOf=(c,key,d)=>{let k=1;for(const f of arr(c.fac?.[key]))if(d>=f.f)k=+f.k||1;return k};
function compute(){const c=cfg(),S0=sold(),cache=new Map(),dishes=[],ings={},need={},dayDish={};const pool=pools(c);
  for(const [k,e] of Object.entries(S0)){const rc=recipeOf(c.dish[k]?.as||e.name,cache);const per=+(c.dish[k]?.per)||1;const row={k,name:e.name,n:e.n,per,as:c.dish[k]?.as||"",rc,mapped:0,total:0,days:e.days};dishes.push(row);
    const vers=rc&&J._bv?J._bv.verList(rc.m):[];const multi=vers.length>1;const VL=rc?(multi?vers.map(v=>J.recipeStock(J._bv.asItem(rc.m,v))):[rc.L]).map(L=>expand(L,cache)):[];
    if(rc)for(const l of VL.at(-1)){const p=pool(l.name);if(p.water)continue;row.total++;if(p.ids.length||p.off)row.mapped++}
    for(const [d,n] of Object.entries(e.days)){(dayDish[d]??=[]).push({name:e.name,n,k,rc:!!rc});if(!rc||(c.from&&d<c.from))continue;
      for(const l of VL[multi?J._bv.pickVer(vers,d):0].concat(arr(c.dish[k]?.add).map(x=>({...x,amt:x.amt/per})))){const p=pool(l.name);if(p.water||p.off)continue;const pc=p.fam?.[5]?.pc;let amt=l.amt*n*per*FAM.factor(p.fam,l.name),b=l.base;if(b==="pc"&&pc){amt*=pc;b="g"}else if(b==="ml"){amt*=p.fam?.[5]?.d||1;b="g"}
        amt*=facOf(c,p.key,d);const g=ings[p.key]??={key:p.key,label:p.label,fam:p.fam,base:b,amt:0,out:0,short:0,shortDays:[],ids:p.ids,by:p.by,n:p.n,dishes:new Set(),names:new Set()};g.amt+=amt;g.dishes.add(e.name);g.names.add(l.name);const N=((need[d]??={})[p.key+"|"+b]??={g,b,amt:0});N.amt+=amt}}}
  /* give out, day by day, oldest purchase first */
  const L=FAM.ledger(J.all("moves"),m=>m.rcp,(m,l)=>moved(m,l,null),J.countAnchors?.());const byDay={};let units=0;const buys={},est={};
  /* price per gram of each pool, from the items whose weight is known: gives the size of packs that do not print it */
  for(const g of Object.values(ings)){let v=0,w=0;const un=[];for(const id of g.ids){const it=J.get("items",id);const u=FAM.units(1,"g",it,g.fam);const bs=J.D.inv.items[id].buys;const q=bs.reduce((t,x)=>t+x.qty,0),val=bs.reduce((t,x)=>t+x.qty*x.rate,0);if(u>0){v+=val;w+=q/u}else if(q>0)un.push([id,val/q])}if(w>0)for(const [id,r] of un){const e=FAM.guess(r,v/w);if(e)est[id]=e}}
  const open={};for(const k in c.open||{})open["f:"+k]={ml:0,day:"",flat:[],...c.open[k]};
  const oldest=(id,d)=>{const b=buys[id]??=arr(J.D.inv.items[id]?.buys).slice().sort((x,y)=>x.date<y.date?-1:1);const inHand=L.free(id,d);let q=0;for(let i=b.length-1;i>=0;i--){if(b[i].date>d)continue;q+=b[i].qty;if(q>=inHand-1e-6)return b[i].date}return b[0]?.date||""};
  for(const d of Object.keys(need).sort())for(const {g,b,amt} of Object.values(need[d])){let left=amt;
    const cand=g.ids.map(id=>{const free=L.free(id,d);if(!(free>0.0005))return null;const it=J.get("items",id);const u=it?FAM.units(1,b,it,g.fam,est[id]):null;return u>0?{id,free,u,o:oldest(id,d)}:null}).filter(Boolean).sort((x,y)=>x.o<y.o?-1:x.o>y.o?1:x.id<y.id?-1:1);
    const O=open[g.key];if(O&&d>=O.from){left=FAM.pour(O,d,amt,O.days,()=>{const x=cand.find(x=>L.free(x.id,d)>=0.999)||cand.find(x=>L.free(x.id,d)>0.0005);if(!x)return 0;const q=Math.min(1,L.free(x.id,d));L.use(x.id,q,d);(byDay[d]??={})[x.id]=(byDay[d][x.id]||0)+q;units+=q;O.item=x.id;O.size=1/x.u;return q/x.u})}
    else for(const x of cand){if(left<=1e-6)break;const q=Math.min(x.free,left*x.u);L.use(x.id,q,d);(byDay[d]??={})[x.id]=(byDay[d][x.id]||0)+q;units+=q;left-=q/x.u}
    g.out+=amt-Math.max(0,left);if(left>Math.max(0.5,amt*0.01)){g.short+=left;g.shortDays.push(d)}}
  for(const O of Object.values(open))FAM.goFlat(O,J.today(),O.days);
  const covIds=[...new Set(Object.values(ings).flatMap(g=>g.ids))].sort();
  return {c,dishes,ings,byDay,units,dayDish,need,est,open,cov:covIds}}
let mem=null;const plan=()=>{const sig=[J.all("moves").length,J.all("ppday").length,J.all("menu").length,J.all("items").length].join()+"|"+(S.rev||"")+"|"+Math.floor(Date.now()/4000);if(mem?.sig!==sig)mem={sig,P:compute()};return mem.P};
/* a Store app "Kitchen usage" out of an item the recipes take out: only moved from the store to the kitchen, not used a second time */
function moved(m,l,cov){if(m.src!=="store"||m.type!=="consume"||!/^kitchen usage/i.test(m.note||"")||/staff|housekeeping/i.test(m.dept||""))return false;const c=J.get("meta","rcStock");return !!(c?.on&&c.from&&m.date>=c.from&&arr(cov||c.cov).includes(l.item))}
J.kitMoved=(m,l)=>moved(m,l,null);

let busy=null;
const sync=()=>busy||(busy=run().finally(()=>{busy=null}));
/* version of the stock rules: when a newer app version has worked the stock out, an older window that is still open must not write its own figures back */
const RV=2;
/* open bottles and those gone flat, for the Store phone: the phone asks to throw the rest away and confirm once `due` has come */
J.openBottles=()=>{if(!["ppday","moves","menu"].every(k=>J.loaded(k))||!J.D?.inv||!cfg().on)return null;const c=cfg(),out=[],ids=[];for(const [key,O] of Object.entries(plan().open||{})){const k=key.slice(2);ids.push(...(plan().ings[key]?.ids||[]));const add=(d,ml,i)=>{const id=k+"|"+d,due=J.addDays(d,O.days);if(i&&ml>0.5&&due>="2026-12-31"&&!c.conf?.[id])out.push({k:id,i,ml:Math.round(ml),d,due,days:O.days})};for(const f of O.flat)add(f.d,f.ml,f.i);add(O.day,O.ml,O.item)}return {b:out,s:ids}};
J.flatConfirm=async(x,by,at)=>{const c=cfg();await saveCfg({conf:{...(c.conf||{}),[x.k]:{op:x.op,ml:+x.ml||0,by:by||"",at:at||Date.now()}}})};
async function run(){try{
  const c=cfg();if((+c.rv||0)>RV)return null;void J.all("ppday");void J.all("moves");void J.all("menu");if(!(J.loaded("ppday")&&J.loaded("moves")&&J.loaded("menu")&&J.D?.inv))return null;
  if((+c.rv||0)<RV)await saveCfg({rv:RV});
  if(c.on&&c.from){const v=compute().cov;if(JSON.stringify(v)!==JSON.stringify(arr(c.cov)))await saveCfg({cov:v})}
  const have=new Map(J.all("moves").filter(m=>m.rcp).map(m=>[m.id,m]));let put=0,del=0,days=0,units=0;
  if(c.on&&c.from){const P=compute();units=r3(P.units);days=Object.keys(P.byDay).length;
    for(const [d,items] of Object.entries(P.byDay)){const id="rcp-"+d;const lines=Object.entries(items).map(([item,qty])=>({item,qty:Math.floor(qty*1000+1e-6)/1000})).filter(l=>l.qty>0).sort((a,b)=>a.item<b.item?-1:1);if(!lines.length)continue;const old=have.get(id);have.delete(id);
      if(old&&JSON.stringify(arr(old.lines).map(l=>({item:l.item,qty:l.qty})).sort((a,b)=>a.item<b.item?-1:1))===JSON.stringify(lines))continue;
      await J.store.put("moves",{id,type:"consume",date:d,m:d.slice(0,7),dept:"Sales (Recipes)",note:"Auto — recipes of dishes sold in Petpooja",rcp:1,lines,createdAt:old?.createdAt||Date.now()+3000});put++}}
  for(const id of have.keys()){await J.store.del("moves",id);del++}
  mem=null;return {days,units,put,del}
}catch(e){console.error("recipe→stock",e);return null}}
J.recipeToStock=sync;J.rcPlan=()=>compute();
let t=null;J.afterRender.push(mid=>{if(mid!=="inventory"||!cfg().on||J.readOnly?.())return;clearTimeout(t);t=setTimeout(async()=>{const r=await sync();if(r&&(r.put||r.del))toast(`Stock updated from recipes: ${r.put} day${r.put===1?"":"s"} refreshed${r.del?`, ${r.del} removed`:""}`)},2500)});

J.act("rcOn",async el=>{const on=el.checked;const c=cfg();if(on&&!c.from){el.checked=false;return toast("Choose the \"from\" date first — consumption is posted from that day onwards")}
  await saveCfg({on});await busy;const r=await sync();toast(on?"Recipe consumption is on":`Recipe consumption is off — ${r?.del||0} day entr${(r?.del||0)===1?"y":"ies"} removed, stock restored`);J.render()});
J.act("rcFrom",async el=>{if(!el.value)return;await saveCfg({from:el.value});if(cfg().on)await sync();J.render()});
J.act("rcRefresh",async()=>{const r=await sync();toast(r?`Recipes read: ${r.days} days, ${r.units} units out of stock · ${r.put} updated, ${r.del} removed`:"Turn it on and choose the from date first, or wait for sales to load");J.render()});
J.act("rcPer",async el=>{const q=+el.value;if(!(q>0))return toast("Enter a quantity above 0");const c=cfg();await saveCfg({dish:{...c.dish,[el.dataset.x]:{...c.dish[el.dataset.x],per:q}}});if(c.on)await sync();J.render()});
J.act("rcAs",async el=>{const c=cfg();await saveCfg({dish:{...c.dish,[el.dataset.x]:{...c.dish[el.dataset.x],as:el.value}}});if(c.on)await sync();J.render()});
J.act("rcOpen",async el=>{const n=Math.round(+el.value);if(!(n>=1&&n<=60))return toast("Enter 1 to 60 days");const c=cfg(),k=el.dataset.x;await saveCfg({open:{...c.open,[k]:{...c.open[k],days:n}}});if(c.on)await sync();J.render()});
J.act("rcItem",async el=>{const c=cfg();const ing={...c.ing};if(el.value==="auto")delete ing[el.dataset.x];else ing[el.dataset.x]={item:el.value};await saveCfg({ing});if(c.on)await sync();J.render()});

const openCell=(O,key,ro)=>O?`<div class="row" style="gap:6px;margin-top:4px"><label class="row" style="gap:4px" title="A bottle leaves the stock whole when it is opened. What is left after these days is counted as flat wastage. From ${fmtDate(O.from)}">Open Bottle Good For <input type="number" min="1" max="60" value="${O.days}" data-ach="rcOpen" data-x="${esc(key.slice(2))}" style="width:58px" ${ro?"disabled":""}> Days</label><span class="chip">${O.ml>0?"Open: "+Math.round(O.ml)+" ml since "+fmtDate(O.day):"No Open Bottle"}</span>${O.flat.slice(-1).map(f=>{const k=key.slice(2)+"|"+f.d,cf=cfg().conf?.[k];return `<span class="chip ${cf?(cf.op==="none"?"bad":"ok"):""}" title="${cf?esc(cf.by):""}">Flat ${Math.round(f.ml)} ml, opened ${fmtDate(f.d)}${cf?(cf.op==="none"?" · Bottle Not Found":" · Thrown Away ✓"):J.addDays(f.d,O.days)>="2026-12-31"?" · Not Confirmed Yet":""}</span>`}).join("")}</div>`:"";
const ui=()=>J.ui("rs",{m:J.today().slice(0,7),q:"",v:"days"});
const fmtB=(a,b)=>b==="pc"?r3(a)+" pc":a>=1000?r3(a/1000)+" kg":Math.round(a)+" g";
const money=n=>"₹"+Math.round(n).toLocaleString("en-IN");
const dayCost=d=>arr(J.D.inv?.issue?.get("rcp-"+d)).concat(arr(J.D.inv?.issue?.get("ppc-"+d))).reduce((s,x)=>s+x,0);
/* purchase lines that do not agree with what the bill prints: every detail needed to find and verify them */
J.lineChecks=()=>{const ok=cfg().okb||{},out=[];for(const b of J.all("bills")){const L=arr(b.lines).filter(l=>l.map?.kind==="stock"),T=arr(b.stock);if(!L.length||L.length!==T.length)continue;L.forEach((l,i)=>{const it=J.get("items",T[i].item);if(!it||ok[b.id+"|"+i])return;const x=FAM.lineIssue(l,T[i],it);if(x)out.push({key:b.id+"|"+i,b,l,s:T[i],it,...x})})}return out.sort((a,b)=>a.b.date<b.b.date?1:-1)};
function needs(P){const N=[];const c=P.c;const miss=J.ppqMissing?.()||[];const mm=miss.filter(x=>!c.from||x.d>=c.from);
  if(mm.length)N.push(["Item Quantities",`${mm.reduce((s,x)=>s+x.n,0)} bills on ${mm.length} day${mm.length===1?"":"s"} (latest ${fmtDate(mm.at(-1).d)}) without the Petpooja item report: each dish is counted once`,"Upload Report","sales"]);
  for(const x of J.lineChecks())N.push([x.it.name,`${fmtDate(x.b.date)} · ${J.accName(x.b.vendor)||x.b.vendorName||""} · Bill ${x.b.invNo||"—"}${x.b.orderNo?" · Order "+x.b.orderNo:""} · Printed: ${x.l.desc}, Qty ${x.l.qty} ${x.l.uom||""}, ₹${x.l.total} · In app: ${r3(x.s.qty)} ${x.it.unit||""} at ₹${r3(x.s.rate)} · Suggested: ${x.suggest}`,"Check Bill","bad",x.key]);
  for(const d of P.dishes.filter(d=>!d.rc).sort((a,b)=>b.n-a.n))N.push([d.name,`Sold ${r3(d.n)}, no recipe: nothing is taken out`,"Add Recipe","dish"]);
  const big=(v,b)=>b==="pc"?v>=10:v>=200; /* a pinch here and there is not worth your time; everything is in the Ingredients list */
  for(const g of Object.values(P.ings).filter(g=>!g.ids.length&&g.by!=="you"&&big(g.amt,g.base)).sort((a,b)=>b.amt-a.amt))N.push([g.label,`${fmtB(g.amt,g.base)} needed by ${g.dishes.size} dish${g.dishes.size===1?"":"es"}, no such item bought`,"Link Item","link"]);
  for(const g of Object.values(P.ings).filter(g=>g.ids.length&&g.short>g.amt*0.05&&big(g.short,g.base)).sort((a,b)=>b.short-a.short))N.push([g.label,`Recipes needed ${fmtB(g.amt,g.base)}, only ${fmtB(g.out,g.base)} was in stock`,"Check Bill / Recipe","short"]);
  const sh=J.ssShort?.()||{};for(const [id,q] of Object.entries(sh).sort((a,b)=>b[1]-a[1]))N.push([J.get("items",id)?.name||"",`Sold ${q} ${J.get("items",id)?.unit||""} more than was bought`,"Check Bill","short"]);
  return N}
J.act("rsDay",el=>{const d=el.dataset.x,P=plan();const dl=arr(P.dayDish[d]).slice().sort((a,b)=>b.n-a.n);const row=(id,auto)=>{const m=J.get("moves",id);const cs=arr(J.D.inv?.issue?.get(id));return arr(m?.lines).map((l,i)=>`<tr><td>${esc(J.get("items",l.item)?.name||"")}</td><td class="num">${r3(l.qty)}</td><td>${esc(J.get("items",l.item)?.unit||"")}</td><td class="num">${money(cs[i]||0)}</td><td>${auto}</td></tr>`).join("")};
  const sh=Object.values(P.ings).filter(g=>g.shortDays.includes(d)).map(g=>g.label);
  J.drawer({title:"Stock Out · "+fmtDate(d),body:`<h3 style="margin:0 0 6px">Dishes Sold</h3><div class="tbl-wrap"><table class="grid-x fit"><thead><tr><th>Dish</th><th class="num">Qty</th><th>Recipe</th></tr></thead><tbody>${dl.map(x=>`<tr><td>${esc(x.name)}</td><td class="num">${r3(x.n)}</td><td>${x.rc?'<span class="chip ok">Yes</span>':'<span class="chip warn">No Recipe</span>'}</td></tr>`).join("")}</tbody></table></div>
  <h3 style="margin:12px 0 6px">Stock Items Out</h3><div class="tbl-wrap"><table class="grid-x fit"><thead><tr><th>Item</th><th class="num">Qty</th><th>Unit</th><th class="num">Cost</th><th>By</th></tr></thead><tbody>${row("ppc-"+d,"Drink Sold")}${row("rcp-"+d,"Recipe")||""}</tbody></table></div>${sh.length?`<p class="hint">Not enough in stock that day: ${esc(sh.join(", "))}</p>`:""}`})});
J.act("rsOk",async el=>{await saveCfg({okb:{...(cfg().okb||{}),[el.dataset.x]:Date.now()}});toast("Marked as right");J.render()});
J.act("rsGo",el=>{const [k]=el.dataset.x.split("|");if(k==="bad"){const x=J.get("bills",el.dataset.x.split("|")[2]);const B=J.ui("bills",{q:"",st:"recon",vn:""});if(x){B.q=x.invNo||x.orderNo||"";B.st="";B.vn=""}return J.go("inventory","bills")}if(k==="sales")return J.run?J.run("ppUpload"):J.go("sales","daily");if(k==="dish"){ui().v="dish";return J.render()}if(k==="link"||k==="short"){ui().v="ing";return J.render()}J.go("inventory","purchases")});
function vRS(){const U=ui(),P=plan(),c=P.c,ro=J.readOnly?.(),m=U.m;const N=needs(P);
  const inM=d=>d.startsWith(m)&&(!c.from||d>=c.from);const ds=Object.keys(P.dayDish).filter(inM).sort().reverse();const mv=id=>arr(J.get("moves",id)?.lines).length;
  const sum=(f)=>ds.reduce((s,d)=>s+f(d),0);const dq=d=>P.dayDish[d].reduce((s,x)=>s+x.n,0);const io=d=>mv("rcp-"+d)+mv("ppc-"+d);
  const tab=(v,l)=>`<button class="btn small" data-set="rs.v=${v}" aria-pressed="${U.v===v}">${l}</button>`;
  const q=x=>!U.q||String(x).toLowerCase().includes(U.q.toLowerCase());
  const head=`<div class="filters"><label class="row" style="gap:6px"><input type="checkbox" data-ach="rcOn" ${c.on?"checked":""} ${ro?"disabled":""}> <b>Automatic</b></label><label class="row" style="gap:6px">From <input type="date" value="${esc(c.from||"")}" max="${J.today()}" data-ach="rcFrom" ${ro?"disabled":""} style="width:150px"></label><input type="month" value="${esc(m)}" data-ui="rs.m" style="width:150px" aria-label="Month"><input data-ui="rs.q" value="${esc(U.q)}" placeholder="Search" style="max-width:150px"><button class="btn w" data-a="ppUpload" title="Petpooja → Reports → Item Wise Report With Bill No. → Excel">Upload Item Report</button><button class="btn primary w" data-a="rcRefresh">Refresh</button></div>
  <div class="kpis">${J.kpi("Dishes Sold",String(r3(sum(dq))),ds.length+" days")}${J.kpi("Cost Out",money(sum(dayCost)),"at purchase rate")}${J.kpi("Needs You",String(N.length),"see the list")}</div>
  <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0">${tab("days","Day Wise")}${tab("need","Needs You ("+N.length+")")}${tab("ing","Ingredients")}${tab("dish","Dishes")}${tab("use","Consumption & Wastage")}</div>`;
  let body="";const rn=U.v==="dish"?[...new Set(J.all("menu").filter(x=>x.active!==false&&(x.recipe?.en?.ing||"").trim()).map(x=>x.name))].sort():[];
  if(U.v==="need")body=`<div class="panel"><div class="tbl-wrap"><table class="grid-x fit"><thead><tr><th>Item / Dish</th><th>What Is Wrong</th><th>Action</th></tr></thead><tbody>${N.filter(x=>q(x[0])).map(x=>`<tr><td>${esc(x[0])}</td><td>${esc(x[1])}</td><td><button class="btn small" data-a="rsGo" data-x="${esc(x[3]+"|"+x[0].replace(/\|/g," ")+(x[4]?"|"+x[4]:""))}">${esc(x[2])}</button>${x[4]&&!ro?` <button class="btn small" data-a="rsOk" data-x="${esc(x[4])}" title="The entry is right as it is: do not list it again">It Is Right</button>`:""}</td></tr>`).join("")||'<tr><td colspan="3" class="muted">Nothing needs you.</td></tr>'}</tbody></table></div></div>`;
  else if(U.v==="ing"){const items=stockable().sort((a,b)=>a.name.localeCompare(b.name));const opts=sel=>`<option value="auto" ${sel==="auto"?"selected":""}>Automatic</option><option value="-" ${sel==="-"?"selected":""}>Not a stock item</option>`+items.map(i=>`<option value="${esc(i.id)}" ${sel===i.id?"selected":""}>${esc(i.name)} (${esc(i.unit||"")})</option>`).join("");
    const offs=Object.keys(c.ing).filter(k=>!P.ings[k]).map(k=>({key:k,label:k.startsWith("f:")?(FAM.F.find(f=>f[0]===k.slice(2))||[])[1]||k:k,base:"g",amt:0,out:0,short:0,ids:[],by:"you",dishes:new Set(),names:new Set()}));
    body=`<div class="panel"><div class="tbl-wrap"><table class="grid-x fit"><thead><tr><th>Ingredient</th><th class="num">Dishes</th><th class="num">Needed</th><th class="num">Taken Out</th><th class="num">Short</th><th>Stock Items Used</th><th>Change To</th></tr></thead><tbody>${Object.values(P.ings).sort((a,b)=>b.amt-a.amt).concat(offs).filter(g=>q(g.label+" "+[...g.names].join(" "))).map(g=>{const nm=g.ids.map(i=>J.get("items",i)?.name||"");return `<tr><td title="${esc([...g.names].join(", "))}">${esc(g.label)}</td><td class="num">${g.dishes.size}</td><td class="num">${fmtB(g.amt,g.base)}</td><td class="num">${fmtB(g.out,g.base)}</td><td class="num">${g.short>0?fmtB(g.short,g.base):""}</td><td title="${esc(nm.join(" · "))}">${nm.length?`<span class="chip ok">${nm.length} item${nm.length===1?"":"s"}</span> <span class="hint">${esc(nm[0].slice(0,34))}${nm.length>1?" …":""}</span>`:g.by==="you"?'<span class="chip">Not stock</span>':'<span class="chip warn">None bought</span>'}${openCell(P.open?.[g.key],g.key,ro)}</td><td><select data-ach="rcItem" data-x="${esc(g.key)}" style="width:190px" aria-label="Stock item for ${esc(g.label)}" ${ro?"disabled":""}>${opts(c.ing[g.key]?.item||"auto")}</select></td></tr>`}).join("")||'<tr><td colspan="7" class="muted">Nothing yet.</td></tr>'}</tbody></table></div></div>`}
  else if(U.v==="dish")body=`<div class="panel"><div class="tbl-wrap"><table class="grid-x fit"><thead><tr><th>Dish</th><th class="num">Qty Sold</th><th class="num" title="Recipe serves used by one piece sold: 0.5 when one sold piece is half a recipe serve">Serves Per Qty</th><th>Ingredients Linked</th><th>Recipe Used</th></tr></thead><tbody>${P.dishes.slice().sort((a,b)=>b.n-a.n).filter(d=>q(d.name)).map(d=>`<tr><td>${esc(d.name)}${arr(c.dish[d.k]?.add).map(x=>` <span class="hint">+ ${esc(x.name)} ${x.amt} ${esc(x.base)} each</span>`).join("")}</td><td class="num">${r3(d.n)}</td><td class="num">${d.rc?`<input type="number" step="any" min="0" value="${d.per}" data-ach="rcPer" data-x="${esc(d.k)}" style="width:70px" aria-label="Serves per qty" ${ro?"disabled":""}>`:""}</td><td>${d.rc?`<span class="chip ${d.mapped===d.total?"ok":"warn"}">${d.mapped} of ${d.total}</span>`:'<span class="chip warn">No Recipe</span>'}</td><td>${!d.rc||d.as?`<select data-ach="rcAs" data-x="${esc(d.k)}" style="width:190px" aria-label="Recipe for ${esc(d.name)}" ${ro?"disabled":""}><option value="">Choose a recipe</option>${rn.map(n=>`<option ${n===d.as?"selected":""}>${esc(n)}</option>`).join("")}</select>`:""}</td></tr>`).join("")}</tbody></table></div></div>`;
  else if(U.v==="use"){const R={};const add=(id,k,x)=>{(R[id]??={rc:0,bev:0,man:0,mov:0,adj:0})[k]+=x};
    for(const x of J.all("moves")){if(!(x.date||"").startsWith(m)||x.cnt)continue;if(x.type==="consume"){if(x.auto)continue;for(const l of arr(x.lines))add(l.item,x.rcp?"rc":x.ppc?"bev":J.kitMoved(x,l)?"mov":"man",+l.qty||0)}else if(x.type==="adjust"){for(const l of arr(x.lines))if((+l.qty||0)<0)add(l.item,"adj",-(+l.qty))}}
    for(const O of Object.values(plan().open||{}))for(const f of O.flat)if(f.d.startsWith(m)&&R[f.i]&&O.size){const q=Math.min(R[f.i].rc,f.ml/O.size);R[f.i].rc-=q;R[f.i].adj+=q}
    const rows=Object.entries(R).map(([id,v])=>({id,it:J.get("items",id),...v,tot:v.rc+v.bev+v.man+v.adj})).filter(r=>r.it&&(r.tot>0||r.mov>0)&&q(r.it.name)).sort((a,b)=>(J.itemCost(b.id,b.tot)||0)-(J.itemCost(a.id,a.tot)||0));const cell=x=>x?`<td class="num">${r3(x)}</td>`:'<td class="num muted">–</td>';
    body=`<div class="panel"><div class="tbl-wrap"><table class="grid-x fit"><thead><tr><th>Item</th><th>Unit</th><th class="num">Recipes</th><th class="num">Drinks Sold</th><th class="num" title="Store app outs to the kitchen: for comparison, not deducted again">Moved To Kitchen</th><th class="num">Logged By Hand</th><th class="num">Wastage / Adjust</th><th class="num">Total Out</th><th class="num">Value</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.it.name)}</td><td>${esc(r.it.unit||"")}</td>${cell(r.rc)}${cell(r.bev)}${r.mov>r.rc*1.25+0.05&&r.mov?`<td class="num"><span class="chip warn" title="More was moved to the kitchen than the recipes used">${r3(r.mov)}</span></td>`:cell(r.mov)}${cell(r.man)}${cell(r.adj)}<td class="num"><b>${r3(r.tot)}</b></td><td class="num">${money(J.itemCost(r.id,r.tot)||0)}</td></tr>`).join("")||'<tr><td colspan="9" class="muted">No stock went out this month.</td></tr>'}</tbody></table></div></div>`}
  else body=`<div class="panel"><div class="tbl-wrap"><table class="grid-x fit"><thead><tr><th>Date</th><th class="num">Dishes Sold</th><th class="num">Items Out</th><th class="num">Cost Out</th><th>Quantity From</th><th>Not Enough Stock</th></tr></thead><tbody>${ds.map(d=>{const os=arr(J.get("ppday",d)?.orders).filter(live);const ok=os.every(o=>!arr(o.items).length||J.ppHasQty(d,o));const sh=Object.values(P.ings).filter(g=>g.shortDays.includes(d)).length;return `<tr><td><button class="linkbtn" data-a="rsDay" data-x="${d}">${fmtDate(d)}</button></td><td class="num">${r3(dq(d))}</td><td class="num">${io(d)}</td><td class="num">${money(dayCost(d))}</td><td>${ok?'<span class="chip ok">Petpooja</span>':'<span class="chip warn">Count Only</span>'}</td><td>${sh?`<span class="chip warn">${sh} ingredient${sh===1?"":"s"}</span>`:""}</td></tr>`}).join("")||`<tr><td colspan="6" class="muted">${c.on?"No sales in this month.":"Tick Automatic and choose the from date to start."}</td></tr>`}</tbody></table></div></div>`;
  return head+body}
const inv=J.MODS.find(m=>m.id==="inventory");if(inv){const i=inv.tabs.findIndex(t=>t[0]==="salesstock");inv.tabs.splice(i<0?inv.tabs.length:i+1,0,["recipestock","Daily Stock Out",vRS])}
})();
