/* Beverage recipes in ml, scaled to the glass or cup chosen. Pure functions first (node-tested), screens below. */
(()=>{
const UF={"½":.5,"¼":.25,"¾":.75,"⅓":1/3,"⅔":2/3,"⅛":.125};
const NUM="(\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d*[½¼¾⅓⅔⅛]|\\d+(?:\\.\\d+)?)";
const RE=new RegExp("^\\s*(?:about |approx\\.? )?"+NUM+"\\s*(cups?|glass(?:es)?|mugs?|tbsp|tablespoons?|tsp|teaspoons?|ltr|litres?|liters?|l)\\b\\.?\\s*(?:of\\s+)?(.+)$","i");
const LIQ=/\b(milk|water|cream|coffee|tea|decoction|syrup|juice|soda|cola|essence|concentrate|squash|lassi|buttermilk|sauce|brew|espresso|liquor|nectar)\b/i;
const num=s=>{s=s.trim();let m;if((m=s.match(/^(\d+)\s+(\d+)\/(\d+)$/)))return +m[1]+m[2]/m[3];if((m=s.match(/^(\d+)\/(\d+)$/)))return m[1]/m[2];if((m=s.match(/^(\d*)([½¼¾⅓⅔⅛])$/)))return (+m[1]||0)+UF[m[2]];return parseFloat(s)};
const DEFAULT_VESSELS=[{id:"cup",name:"Cup as written in recipes",ml:240},{id:"teacup",name:"Tea cup",ml:150},{id:"coffeecup",name:"Coffee cup",ml:180},{id:"mug",name:"Mug",ml:250},{id:"glass",name:"Glass",ml:250},{id:"tall",name:"Tall glass",ml:350}];
/* "1 cup milk" → "240 ml milk". Only liquids, only cup / glass / spoon / litre units; null when nothing changes. */
function rewriteLine(line,{cupMl=240}={}){const m=String(line).match(RE);if(!m)return null;const rest=m[3].trim();if(!LIQ.test(rest)||/\bice\b/i.test(rest))return null;
  const q=num(m[1]);if(!(q>0))return null;const u=m[2].toLowerCase();const per=/^tb/.test(u)?15:/^t/.test(u)?5:/^(l|ltr|lit)/.test(u)?1000:cupMl;
  return Math.round(q*per)+" ml "+rest}
const isBeverage=m=>/\b(tea|chai|coffee|latte|cappuccino|espresso|mocha|shake|smoothie|juice|lassi|mojito|mocktail|soda|lemonade|cooler|milk|frappe|cold drink|beverage|drink|squash|sharbat|sherbet|badam)s?\b/i.test((m?.name||"")+" "+(m?.cat||m?.category||""));
/* factor from the serve the recipe was written for (serveMl) to the chosen glass / cup */
function scale(m,vessels){const v=(vessels||[]).find(x=>x.id===m?.size);const b=+m?.serveMl;return v&&v.ml>0&&b>0?v.ml/b:1}
/* weights and volumes follow the glass; counted pieces do not */
const applySize=(lines,f)=>f===1?lines:lines.map(l=>l.base==="pc"?l:{...l,amt:l.amt*f});
const liquidMl=lines=>lines.reduce((t,s)=>{const m=String(s).match(/^\s*(\d+(?:\.\d+)?)\s*ml\b/i);return m?t+ +m[1]:t},0);
/* Recipe versions: the live fields run from m.rcpFrom ("" = since the beginning); earlier versions sit in m.rcpVer. */
const snap=m=>({ing:m.recipe?.en?.ing||"",serves:m.serves??"",serveMl:+m.serveMl||0,size:m.size||""});
const verList=m=>[...(m.rcpVer||[]),{from:m.rcpFrom||"",...snap(m)}].sort((a,b)=>a.from<b.from?-1:a.from>b.from?1:0);
const pickVer=(list,day)=>{let k=0;list.forEach((v,i)=>{if(v.from<=day)k=i});return k};
const asItem=(m,v)=>({...m,recipe:{...(m.recipe||{}),en:{...(m.recipe?.en||{}),ing:v.ing}},serves:v.serves,serveMl:v.serveMl,size:v.size});
/* Saving a changed recipe, serve volume or size "from <date>": the version that was live is kept for the days before it. {} when there is nothing to version; {error} when the date is too early. */
function archivePatch(old,next,from){if(!from)return {};const a=snap(old),b=snap(next);if(JSON.stringify(a)===JSON.stringify(b))return {};const cur=old.rcpFrom||"";
  if(from===cur)return {};if(from<cur)return {error:"The new version must start after "+cur+", when the current one began."};
  return {rcpVer:[...(old.rcpVer||[]).filter(v=>v.from!==cur),{from:cur,...a}],rcpFrom:from}}
const api={verList,pickVer,asItem,archivePatch,rewriteLine,isBeverage,scale,applySize,liquidMl,DEFAULT_VESSELS};
if(typeof window==="undefined"){module.exports={_bv:api};return}
const J=window.J,{S,esc,toast}=J;if(J._bvOn)return;J._bvOn=true;J._bv=api;
J.vessels=()=>{const v=S.c.meta.get("vessels")?.v;return Array.isArray(v)&&v.length?v:DEFAULT_VESSELS};
J.cupMl=()=>(J.vessels().find(x=>x.id==="cup")||{ml:240}).ml;
const hasEn=m=>(m.recipe?.en?.ing||"").trim();
const rows=()=>J.all("menu").filter(m=>m.active!==false&&isBeverage(m)&&hasEn(m)).sort((a,b)=>a.name.localeCompare(b.name)).map(m=>{const old=String(m.recipe.en.ing).split("\n");const nu=old.map(l=>rewriteLine(l,{cupMl:J.cupMl()})||l);const changes=old.filter((l,i)=>l!==nu[i]).length;
  return {m,old,nu,changes,sug:liquidMl(nu)}});
const TICK=new Set();const from=()=>J.ui("bv",{from:""}).from||"";
const patchWith=async(m,change)=>{const vp=archivePatch(m,{...m,...change},from());if(vp.error){toast(vp.error);return false}await J.store.patch("menu",m.id,{...vp,...change});return true};
function vDrinks(){const V=J.vessels(),R=rows();const n=R.filter(r=>TICK.has(r.m.id)).length;
  return `<p class="hint" style="margin-top:0">Cups and glasses differ from kitchen to kitchen, so set your own sizes first. Drinks are then written in ml for one serve; pick the glass or cup a drink is served in and every liquid and powder in it scales to that size, and so does the stock it takes out. Nothing is rewritten until you tick and apply.</p>
  <h3 style="margin:0 0 6px">Our cups and glasses</h3><div class="tbl-wrap"><table class="fit"><thead><tr><th>Name</th><th class="num">ml</th></tr></thead><tbody>${V.map(v=>`<tr><td>${esc(v.name)}</td><td class="num"><input value="${v.ml}" style="width:64px" data-ach="bvMl" data-x="${esc(v.id)}" aria-label="ml"></td></tr>`).join("")}</tbody></table></div>
  <div class="row" style="gap:8px;margin:6px 0 14px"><input id="bvNew" placeholder="New size, e.g. Kulhad" style="width:200px"><input id="bvNewMl" type="number" placeholder="ml" style="width:80px"><button class="btn small" data-a="bvAdd">Add size</button></div>
  <h3 style="margin:0 0 6px">Drinks</h3><div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><label>Changes below apply from <input type="date" data-ui="bv.from" value="${esc(from())}"></label><span class="hint">Empty = correct the recipe for all dates. With a date, earlier sales keep the old recipe and size.</span><button class="btn primary" data-a="bvRefresh">Refresh stock from recipes</button></div><div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><span class="chip warn">Recipes to rewrite in ml: <b>${R.filter(r=>r.changes).length}</b></span><button class="btn small" data-a="bvAll">Tick all to rewrite</button><button class="btn small" data-a="bvNone">Clear</button><button class="btn primary" data-a="bvApply" ${n?"":"disabled"}>Rewrite ${n} in ml</button></div>
  <div class="tbl-wrap"><table class="fit"><thead><tr><th></th><th>Drink</th><th>Ingredients now → in ml</th><th class="num">Written for (ml)</th><th>Served in</th></tr></thead><tbody>${R.map(({m,old,nu,changes,sug})=>`<tr><td>${changes?`<input type="checkbox" data-ach="bvTick" data-x="${esc(m.id)}" ${TICK.has(m.id)?"checked":""}>`:""}</td><td>${esc(m.name)}</td><td>${old.map((l,i)=>l===nu[i]?esc(l):`<s>${esc(l)}</s> → <b>${esc(nu[i])}</b>`).join("<br>")}</td><td class="num"><input value="${m.serveMl||""}" placeholder="${sug||""}" style="width:64px" data-ach="bvBase" data-x="${esc(m.id)}" aria-label="Written for ml"></td><td><select data-ach="bvSize" data-x="${esc(m.id)}" aria-label="Served in"><option value="">As written</option>${V.filter(v=>v.id!=="cup").map(v=>`<option value="${esc(v.id)}" ${m.size===v.id?"selected":""}>${esc(v.name)} ${v.ml} ml</option>`).join("")}</select></td></tr>`).join("")||'<tr><td colspan="5" class="muted">No drink recipes found.</td></tr>'}</tbody></table></div>`}
const saveV=async v=>{await J.store.put("meta",{id:"vessels",v});S.c.meta.set("vessels",{id:"vessels",v});J.render()};
J.act("bvMl",async el=>{const ml=+el.value;if(!(ml>0))return toast("Enter the size in ml");await saveV(J.vessels().map(v=>v.id===el.dataset.x?{...v,ml}:v))});
J.act("bvAdd",async()=>{const name=(document.getElementById("bvNew").value||"").trim(),ml=+document.getElementById("bvNewMl").value;if(!name||!(ml>0))return toast("Give the size a name and its ml");if(J.vessels().some(v=>v.name.toLowerCase()===name.toLowerCase()))return toast("That size already exists");await saveV([...J.vessels(),{id:"v"+Date.now().toString(36),name,ml}])});
J.act("bvTick",el=>{el.checked?TICK.add(el.dataset.x):TICK.delete(el.dataset.x);J.render()});J.act("bvAll",()=>{rows().filter(r=>r.changes).forEach(r=>TICK.add(r.m.id));J.render()});J.act("bvNone",()=>{TICK.clear();J.render()});
J.act("bvBase",async el=>{const m=J.get("menu",el.dataset.x);await J.safe(()=>patchWith(m,{serveMl:+el.value||0}),"Saved");J.render()});
J.act("bvSize",async el=>{const m=J.get("menu",el.dataset.x);await J.safe(()=>patchWith(m,{size:el.value}),"Saved");J.render()});
J.act("bvRefresh",async()=>{const r=await J.recipeToStock?.();toast(r?`Stock refreshed from recipes: ${r.put} day${r.put===1?"":"s"} updated, ${r.del} removed`:"Turn on Daily Stock Out (Inventory) and choose its from date first, or wait for sales to load");J.render()});
J.act("bvApply",async()=>{const L=rows().filter(r=>TICK.has(r.m.id)&&r.changes);if(!L.length)return;
  await J.safe(async()=>{for(const r of L){const m=r.m;const patch={recipe:{...m.recipe,en:{...m.recipe.en,ing:r.nu.join("\n")}}};if(!m.serveMl&&r.sug)patch.serveMl=r.sug;await patchWith(m,patch)}},L.length+" drink recipes rewritten in ml");L.forEach(r=>TICK.delete(r.m.id));J.render()});
{let k=0;const add=()=>{const m=J.MODS.find(x=>x.id==="kitchen");if(m){if(!m.tabs.some(t=>t[0]==="drinks"))m.tabs.splice(Math.min(2,m.tabs.length),0,["drinks","Drinks in ml",vDrinks,null,()=>!J.limited()]);return}if(k++<50)setTimeout(add,200)};add()}
})();
