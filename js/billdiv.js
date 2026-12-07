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
const _bd={isBillDoc,filterDoc,mergeHidden};
if(typeof window==="undefined"){module.exports={_bd};return}
const J=window.J,{S}=J;if(J._bdOn)return;J._bdOn=true;J._bd=_bd;
const ctx=()=>({all:J.seePersonal(),seen:J.divsSeen()});
J.billVisible=r=>{const c=ctx();return vis(r,c.all,c.seen)};
const g=J.get;J.get=(col,id)=>{const d=g(col,id);if(col!=="meta"||!d||!isBillDoc(id))return d;const c=ctx();return filterDoc(d,c.all,c.seen)};
const a=J.all;J.all=col=>{const l=a(col);if(col!=="meta")return l;const c=ctx();if(c.all)return l;return l.map(d=>isBillDoc(d.id)?filterDoc(d,c.all,c.seen):d).filter(Boolean)};
const st=J.store,put=st.put.bind(st),patch=st.patch.bind(st);
st.put=async(col,doc)=>{if(col==="meta"&&doc&&isBillDoc(doc.id)){const c=ctx();const raw=S.c.meta.get(doc.id);if(raw&&!c.all){const m=mergeHidden(doc,raw,c.all,c.seen);if(m===raw)return;doc=m}}return put(col,doc)};
st.patch=async(col,id,p)=>{if(col==="meta"&&isBillDoc(id)){const c=ctx();const raw=S.c.meta.get(id);if(raw&&!c.all){const m=mergeHidden({...p,id},raw,c.all,c.seen);if(m===raw)return;p=m}}return patch(col,id,p)};
})();
