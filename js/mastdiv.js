/* Settings → Masters & lists: JCGG / MKJ / Family ticks per row.
   Expense and income categories: ticking one division moves the whole chain — the category name, all its ledgers (ledger.div) and so every entry on them —
   to that division, so it vanishes for logins without the right (js/personal.js hides ledgers and entries by division).
   Stored in meta/cats: div{"e|<name>"|"i|<name>": "mkj"|"fam"} (absent = JCGG); the legacy cats.personal list stays in step for MKJ.
   Other lists (stock categories, units, menu categories, designations) belong to the restaurant: JCGG only, other ticks locked. */
(()=>{
const arr=x=>Array.isArray(x)?x:[];const KEY=(k,n)=>k+"|"+n;
function catDivOf(doc,kind,name){const d=doc&&doc.div&&doc.div[KEY(kind,name)];if(d==="mkj"||d==="fam")return d;return kind==="e"&&arr(doc&&doc.personal).includes(name)?"mkj":"jcgg"}
function visibleCat(doc,kind,name,all,seen){if(all)return true;const d=catDivOf(doc,kind,name);return d==="jcgg"||seen.has(d)}
function accDiv(a,doc,catOf){if(!a)return "";if(a.div==="jcgg"||a.div==="mkj"||a.div==="fam")return a.div;if(a.kind!=="expense"&&a.kind!=="income")return "";const k=a.kind==="expense"?"e":"i";const c=catOf(a);const d=c?catDivOf(doc,k,c):"jcgg";return d==="jcgg"?"":d}
function nextCats(doc,kind,name,div){const o={...(doc||{})};const m={...(o.div||{})};const p=arr(o.personal).filter(x=>!(kind==="e"&&x===name));
  if(div==="mkj"||div==="fam")m[KEY(kind,name)]=div;else delete m[KEY(kind,name)];if(kind==="e"&&div==="mkj")p.push(name);o.div=m;o.personal=p;return o}
const _md={catDivOf,visibleCat,accDiv,nextCats};
if(typeof window==="undefined"){module.exports={_md};return}
const J=window.J,{S,esc,toast}=J;if(J._mdOn)return;J._mdOn=true;J._md=_md;
const cats=()=>J.get("meta","cats")||{id:"cats"};const ctx=()=>({all:J.seePersonal(),seen:J.divsSeen()});
for(const [fn,kind] of [["expCats","e"],["incCats","i"]]){const o=J[fn];if(!o)continue;J[fn]=()=>{const l=o();const c=ctx();return c.all?l:l.filter(n=>visibleCat(cats(),kind,n,c.all,c.seen))}}
const dv=J.divOf;J.divOf=a=>{if(a&&!a.div&&(a.kind==="expense"||a.kind==="income")){const d=accDiv(a,cats(),x=>x.kind==="expense"?J.expCatOf?.(x):J.incCatOf?.(x));if(d)return d}return dv(a)};
const DL=Object.fromEntries(J.DIVS);const ledgersOf=(kind,name)=>J.allRaw("accounts").filter(a=>a.kind===(kind==="e"?"expense":"income")&&(kind==="e"?J.expCatOf(a):J.incCatOf(a))===name);
J.setCatDiv=async(kind,name,div)=>{const nx=nextCats(cats(),kind,name,div);await J.store.put("meta",{...nx,id:"cats"});S.c.meta.set("cats",{...nx,id:"cats"});const L=ledgersOf(kind,name);for(const a of L)await J.store.patch("accounts",a.id,{div});return L.length};
const rowsFor=()=>{const out=[];for(const [k,l,list] of [["e","Expense",()=>J.expCats()],["i","Income",()=>J.incCats()]])for(const n of list())out.push({k,l,n,d:catDivOf(cats(),k,n),c:ledgersOf(k,n).length});return out};
function section(){if(!S.me.owner&&J.myRole()!=="Super Admin")return "";const R=rowsFor();
  return `<section class="panel"><div class="row" style="padding:10px 12px"><h2 style="padding:0">Expense &amp; income categories — who uses them</h2></div><p class="hint" style="margin:0 12px 6px">Tick JCGG (business logins), MKJ (Personal) or Family (Personal). The whole chain — category, its ledgers and their entries — moves to the division you tick and vanishes for logins without that right.</p>
  <div class="tbl-wrap"><table class="fit"><thead><tr><th>JCGG</th><th>MKJ</th><th>Family</th><th>Type</th><th>Category</th><th class="num">Ledgers</th></tr></thead><tbody>${R.map(r=>`<tr>${["jcgg","mkj","fam"].map(d=>`<td><input type="checkbox" data-ach="mdTick" data-k="${r.k}" data-x="${esc(r.n)}" data-d="${d}" ${r.d===d?"checked":""} aria-label="${DL[d]}"></td>`).join("")}<td>${r.l}</td><td>${esc(r.n)}</td><td class="num">${r.c}</td></tr>`).join("")}</tbody></table></div></section>`}
J.act("mdTick",el=>{const k=el.dataset.k,n=el.dataset.x;const d=el.checked?el.dataset.d:"jcgg";const cur=catDivOf(cats(),k,n);if(d===cur){J.render();return}const cnt=ledgersOf(k,n).length;
  J.drawer({title:"Move “"+n+"” to "+DL[d],submit:"Move",body:`<p>The category and its <b>${cnt}</b> ledger${cnt===1?"":"s"} (with every entry on them) will belong to <b>${DL[d]}</b>. Logins without that right will no longer see any of it.</p>`,onSubmit:async()=>{const c=await J.setCatDiv(k,n,d);toast("“"+n+"” and "+c+" ledger"+(c===1?"":"s")+" moved to "+DL[d])}});J.render()});
{let n=0;const add=()=>{const st=J.MODS.find(m=>m.id==="settings");const t=st?.tabs.find(x=>x[0]==="masters");if(t){if(!t._md){const o=t[2];t[2]=()=>section()+o();t._md=1}return}if(++n<60)setTimeout(add,250)};add()}
})();
