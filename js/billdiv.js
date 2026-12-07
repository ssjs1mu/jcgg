/* Bills & taxes — every record is JCGG, Personal (MKJ) or Personal (Family); a login only receives the records of divisions it may see.
   Covered: meta/dues (items, emis, lics), meta/telecom (items), meta/ebill-* and meta/cc-* (one record per doc).
   Unmarked records (no `div`) are hidden from everyone except the Super Admin until marked (Bills, taxes & dues → Mark JCGG / Personal).
   Read: J.get / J.all("meta") return a filtered copy. Save: hidden records are merged back so a restricted login can never erase them. */
(()=>{
const ARR={dues:["items","emis","lics"],telecom:["items"]};
const isBillDoc=id=>!!ARR[id]||/^(ebill|cc)-/.test(String(id||""));
const vis=(r,all,seen)=>all||(!!r&&!!r.div&&seen.has(r.div));
const arr=x=>Array.isArray(x)?x:[];
function filterDoc(doc,all,seen){if(!doc||all||!isBillDoc(doc.id))return doc;const f=ARR[doc.id];
  if(!f)return vis(doc,all,seen)?doc:null;
  const o={...doc};for(const k of f)if(k in o)o[k]=arr(o[k]).filter(r=>vis(r,all,seen));return o}
function mergeHidden(next,raw,all,seen){if(!next||!raw||all||!isBillDoc(raw.id||next.id))return next;const f=ARR[raw.id||next.id];
  if(!f)return vis(raw,all,seen)?next:raw;
  const o={...next};for(const k of f){if(!(k in o))continue;const have=new Set(arr(o[k]).map(r=>r&&r.id));o[k]=arr(o[k]).concat(arr(raw[k]).filter(r=>!vis(r,all,seen)&&!have.has(r.id)))}return o}
const LINK=["ledger","exp","party","cled","svc"];
function premarkDoc(doc,divFor){let set=0,left=0;const one=r=>{if(r.div)return r;const d=LINK.map(k=>r[k]?divFor(r[k]):"").find(Boolean);if(d){set++;return {...r,div:d}}left++;return r};
  const f=ARR[doc.id];if(!f)return {doc:one(doc),set,left};const o={...doc};for(const k of f)if(k in o)o[k]=arr(o[k]).map(one);return {doc:o,set,left}}
const divCheck=fd=>/^(jcgg|mkj|fam)$/.test(String(fd&&fd.div||""))?null:"Mark it JCGG or Personal.";
const _bd={isBillDoc,filterDoc,mergeHidden,premarkDoc,divCheck};
if(typeof window==="undefined"){module.exports={_bd};return}
const J=window.J,{S}=J;if(J._bdOn)return;J._bdOn=true;J._bd=_bd;
const ctx=()=>({all:J.seePersonal(),seen:J.divsSeen()});
const esc=J.esc,SEL=new Set();const DL=d=>(J.DIVS.find(x=>x[0]===d)||[0,"Unmarked"])[1];
const divFor=id=>{const a=J.allRaw("accounts").find(x=>x.id===id);return a?J.divOf(a):""};
const KEYS=[["dues","items","Commitment"],["dues","emis","EMI"],["dues","lics","Tax / licence"],["telecom","items","Mobile / internet"]];
function rows(){const out=[];const raw=id=>S.c.meta.get(id);const nm=r=>r.name||r.item||r.consumerNo||r.id;const led=r=>{const k=LINK.map(x=>r[x]).find(Boolean);const a=k&&J.allRaw("accounts").find(x=>x.id===k);return a?a.name:""};
  for(const [d,f,t] of KEYS)for(const r of arr(raw(d)?.[f]))out.push({k:d+"|"+f+"|"+r.id,t,n:nm(r),l:led(r),d:r.div||""});
  for(const m of J.allRaw("meta")){if(/^ebill-/.test(m.id))out.push({k:m.id+"||",t:"Electricity",n:nm(m),l:led(m),d:m.div||""});else if(/^cc-/.test(m.id))out.push({k:m.id+"||",t:"Credit card",n:nm(m),l:led(m),d:m.div||""})}return out}
async function setDiv(keys,d){const by={};for(const k of keys){const [id,f,rid]=k.split("|");(by[id]=by[id]||[]).push([f,rid])}
  for(const id of Object.keys(by)){let doc={...S.c.meta.get(id)};for(const [f,rid] of by[id]){if(!f)doc.div=d;else doc[f]=arr(doc[f]).map(r=>r.id===rid?{...r,div:d}:r)}await st.put("meta",doc);S.c.meta.set(id,doc)}}
J.billPremark=async()=>{let set=0,left=0;for(const m of J.allRaw("meta")){if(!isBillDoc(m.id))continue;const r=premarkDoc(m,divFor);set+=r.set;left+=r.left;if(r.set){await st.put("meta",r.doc);S.c.meta.set(m.id,r.doc)}}return {set,left}};
function vBdiv(){if(!S.me.owner&&J.myRole()!=="Super Admin")return '<p class="hint">Only the Super Admin marks bills as JCGG or Personal.</p>';
  const U=J.ui("bdiv",{q:"",t:"",d:""});const q=String(U.q||"").toLowerCase();const all=rows();const L=all.filter(r=>(!U.t||r.t===U.t)&&(!U.d||(U.d==="none"?!r.d:r.d===U.d))&&(!q||(r.n+" "+r.l).toLowerCase().includes(q)));const n=L.filter(r=>SEL.has(r.k)).length;
  const cnt={};for(const r of all)cnt[r.d||"none"]=(cnt[r.d||"none"]||0)+1;const opt=(v,l,c)=>`<option value="${v}" ${c===v?"selected":""}>${l}</option>`;
  return `<p class="hint" style="margin-top:0">Mark every bill, EMI, licence, electricity account, card and mobile / internet connection as JCGG or Personal. Personal ones are visible only to the Super Admin and logins given that division (Settings → Users &amp; roles). Unmarked ones are hidden from every other login.</p>
  <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">${J.DIVS.map(([d,l])=>`<span class="chip plain">${l}: <b>${cnt[d]||0}</b></span>`).join("")}<span class="chip ${cnt.none?"warn":"ok"}">Unmarked: <b>${cnt.none||0}</b></span><button class="btn small" data-a="bdPre">Pre-mark from linked ledgers</button></div>
  <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px"><input data-ui="bdiv.q" value="${esc(U.q)}" placeholder="Search by word…" style="max-width:200px" aria-label="Search bills"><select data-ui="bdiv.t"><option value="">All types</option>${[...new Set(all.map(r=>r.t))].map(t=>opt(t,t,U.t)).join("")}</select><select data-ui="bdiv.d"><option value="">All divisions</option>${opt("none","Unmarked",U.d)}${J.DIVS.map(([d,l])=>opt(d,l,U.d)).join("")}</select><button class="btn small" data-a="bdAll">Tick all ${L.length} shown</button><button class="btn small" data-a="bdNone">Clear</button></div>
  <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px"><b>${n} ticked →</b>${J.DIVS.map(([d,l])=>`<button class="btn small w" data-a="bdSet" data-x="${d}" ${n?"":"disabled"}>${l}</button>`).join("")}</div>
  <div class="tbl-wrap"><table class="fit"><thead><tr><th></th><th>Type</th><th>Name</th><th>Linked ledger</th><th>Division</th></tr></thead><tbody>${L.map(r=>`<tr><td><input type="checkbox" data-ach="bdTick" data-x="${esc(r.k)}" ${SEL.has(r.k)?"checked":""}></td><td>${esc(r.t)}</td><td>${esc(r.n)}</td><td>${esc(r.l)}</td><td>${r.d?esc(DL(r.d)):'<span class="chip warn">Unmarked</span>'}</td></tr>`).join("")||'<tr><td colspan="5" class="muted">Nothing here.</td></tr>'}</tbody></table></div>`}
J.act("bdTick",el=>{el.checked?SEL.add(el.dataset.x):SEL.delete(el.dataset.x);J.render()});
J.act("bdAll",()=>{const U=J.ui("bdiv",{q:"",t:"",d:""});const q=String(U.q||"").toLowerCase();rows().filter(r=>(!U.t||r.t===U.t)&&(!U.d||(U.d==="none"?!r.d:r.d===U.d))&&(!q||(r.n+" "+r.l).toLowerCase().includes(q))).forEach(r=>SEL.add(r.k));J.render()});
J.act("bdNone",()=>{SEL.clear();J.render()});
J.act("bdSet",async el=>{const ids=[...SEL];if(!ids.length)return;await J.safe(()=>setDiv(ids,el.dataset.x),ids.length+" marked "+DL(el.dataset.x));SEL.clear();J.render()});
J.act("bdPre",async()=>{const r=await J.billPremark();J.toast(r.set+" marked from their ledgers · "+r.left+" still unmarked");J.render()});
{let k=0;const add=()=>{const m=J.MODS.find(x=>x.id==="dues");if(m){if(!m.tabs.some(t=>t[0]==="bdiv"))m.tabs.push(["bdiv","Mark JCGG / Personal",vBdiv]);return}if(k++<50)setTimeout(add,200)};add()}
J.billDivCheck=divCheck;J.billDivField=cur=>`<label class="f ">Belongs to<select name="div" required><option value="">Choose…</option>${J.DIVS.map(([d,l])=>`<option value="${d}" ${cur===d?"selected":""}>${l}</option>`).join("")}</select></label>`;
J.billVisible=r=>{const c=ctx();return vis(r,c.all,c.seen)};
const g=J.get;J.get=(col,id)=>{const d=g(col,id);if(col!=="meta"||!d||!isBillDoc(id))return d;const c=ctx();return filterDoc(d,c.all,c.seen)};
const a=J.all;J.all=col=>{const l=a(col);if(col!=="meta")return l;const c=ctx();if(c.all)return l;return l.map(d=>isBillDoc(d.id)?filterDoc(d,c.all,c.seen):d).filter(Boolean)};
const st=J.store,put=st.put.bind(st),patch=st.patch.bind(st);
st.put=async(col,doc)=>{if(col==="meta"&&doc&&isBillDoc(doc.id)){const c=ctx();const raw=S.c.meta.get(doc.id);if(raw&&!c.all){const m=mergeHidden(doc,raw,c.all,c.seen);if(m===raw)return;doc=m}}return put(col,doc)};
st.patch=async(col,id,p)=>{if(col==="meta"&&isBillDoc(id)){const c=ctx();const raw=S.c.meta.get(id);if(raw&&!c.all){const m=mergeHidden({...p,id},raw,c.all,c.seen);if(m===raw)return;p=m}}return patch(col,id,p)};
})();
