/* Fewer tabs (owner's rule: minimum menu space, one place per job). Related sections are grouped under one tab; inside it a
   small section bar switches between them. Old section ids (links, Back, saved hashes, the left-bar flyout) still work: they
   open the group with that section chosen. Nothing is removed, only regrouped.
   Accounts also gets the Weekly reconcile page: one screen per week with every bank / card / wallet, its latest statement
   line, the tallied mark, what is still in Suspense, and the log of what Auto-match did (with Undo). */
(()=>{
const J=window.J,{S,esc,inr,fmtDate,today}=J;
const arr=x=>Array.isArray(x)?x:[];
S.sub=S.sub||{};
const ALIAS={};               /* "mod|oldTab" → group id */
const GROUPS={};              /* "mod|group" → [tabs] */
const SPEC={};                /* "mod|tabId" → group id, for tabs that arrive late */
function group(modId,spec){const m=J.MODS.find(x=>x.id===modId);if(!m)return;const old=m.tabs.slice();const byId=Object.fromEntries(old.map(t=>[t[0],t]));const placed=new Set();const out=[];
  for(const [gid,label,ids,home] of spec){for(const i of ids)SPEC[modId+"|"+i]=gid;const tabs=ids.map(i=>byId[i]).filter(Boolean);if(home)tabs.unshift(home);tabs.forEach(t=>placed.add(t[0]));
    GROUPS[modId+"|"+gid]=tabs;for(const t of tabs)if(t[0]!==gid)ALIAS[modId+"|"+t[0]]=gid;
    if(ids.length===1&&!home){if(tabs[0])out.push(tabs[0]);continue}
    const vis=()=>tabs.filter(t=>!t[4]||t[4]());
    const cur=()=>{const V=vis();const k=modId+"|"+gid;return V.find(t=>t[0]===S.sub[k])||V[0]};
    const view=()=>{const V=vis(),c=cur();if(!c)return "";const k=modId+"|"+gid;
      const bar=V.length>1?`<nav class="subbar" aria-label="${esc(label)} sections">${V.map(t=>`<button type="button" data-a="subGo" data-x="${esc(k+"|"+t[0])}" ${t[0]===c[0]?'aria-current="true"':""}>${esc(t[1])}</button>`).join("")}</nav>`:"";
      return bar+c[2]()};
    {const gt=[gid,label,view,()=>cur()?.[3]?.(),()=>vis().length>0];gt._sub=()=>vis().map(t=>({l:t[1],x:modId+"|"+gid+"|"+t[0]}));out.push(gt)}}
  /* anything not named in the spec stays as its own tab, so a module added later is never lost */
  for(const t of old)if(!placed.has(t[0]))out.push(t);
  m.tabs.length=0;m.tabs.push(...out)}
/* tabs some files add a moment after loading: put each into its group (or move it) as it appears */
function absorb(){for(const m of J.MODS){for(let i=m.tabs.length-1;i>=0;i--){const t=m.tabs[i];const k=m.id+"|"+t[0];
    if(m.id==="dues"&&t[0]==="bdiv"){m.tabs.splice(i,1);const sm=J.MODS.find(x=>x.id==="settings");if(sm&&!sm.tabs.some(x=>x[0]==="bdiv"))sm.tabs.push(t);continue}
    if(m.id==="dues"&&t[0]==="remap"){m.tabs.splice(i,1);continue}
    const g=SPEC[k];if(!g||g===t[0])continue;const arr2=GROUPS[m.id+"|"+g];if(!arr2)continue;if(!arr2.some(x=>x[0]===t[0])){arr2.push(t);ALIAS[k]=g}m.tabs.splice(i,1)}}}
J.subIs=(mod,tab)=>S.route?.mod===mod&&(S.route.tab===tab||(ALIAS[mod+"|"+tab]===S.route.tab&&(S.sub[mod+"|"+S.route.tab]||GROUPS[mod+"|"+S.route.tab]?.[0]?.[0])===tab));
const resolve=(mod,tab)=>{const g=ALIAS[mod+"|"+tab];if(g){S.sub[mod+"|"+g]=tab;return g}return tab};
const go=J.go;J.go=(mod,tab,isBack)=>go(mod,tab?resolve(mod,tab):tab,isBack);
const boot=J.boot;J.boot=(...a)=>{if(S.route?.mod&&S.route.tab)S.route.tab=resolve(S.route.mod,S.route.tab);return boot(...a)};
J.act("subGo",el=>{const [mod,g,t]=el.dataset.x.split("|");S.sub[mod+"|"+g]=t;J.render();try{history.replaceState(null,"","#"+mod+"-"+g)}catch(e){}});

/* ---------- Weekly reconcile (Accounts) ---------- */
const iso=d=>{const x=new Date(d);return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0")};
const monday=s=>{const d=new Date(s+"T00:00:00");const w=(d.getDay()+6)%7;d.setDate(d.getDate()-w);return iso(d)};
const addD=(s,n)=>{const d=new Date(s+"T00:00:00");d.setDate(d.getDate()+n);return iso(d)};
const kind=a=>J.get("accounts",a)?.kind;
const W=()=>{const u=(S.ui=S.ui||{});u.wrec=u.wrec||{};if(!u.wrec.wk)u.wrec.wk=monday(today());return u.wrec};
J.act("wrecWk",el=>{W().wk=monday(addD(W().wk,+el.dataset.x*7));J.render()});
J.act("wrecClose",async()=>{const wk=W().wk;const d={...(J.get("meta","weekClose")||{id:"weekClose",kind:"weekClose",weeks:{}})};d.weeks={...(d.weeks||{}),[wk]:{at:Date.now(),by:S.me?.email||""}};
  await J.safe(async()=>{await J.store.put("meta",d);S.c.meta.set("weekClose",d)},"Week "+fmtDate(wk)+" closed");J.render()});
J.act("wrecSusp",()=>{J.go("accounts","suspense")});
function vWeek(){const U=W(),from=U.wk,to=addD(from,6);const V=J.all("vouchers");const tally=J.get("meta","tally")?.acc||{};
  const accs=J.all("accounts").filter(a=>["bank","card","wallet"].includes(a.kind)&&a.active!==false).sort((a,b)=>a.kind.localeCompare(b.kind)||a.name.localeCompare(b.name));
  const last={},inWk={},susp={};const SP=[];
  for(const v of V){const L=arr(v.lines);const m=L.find(l=>["bank","card","wallet"].includes(kind(l.a)));if(!m)continue;
    if(v.imp&&(!last[m.a]||v.date>last[m.a]))last[m.a]=v.date;if(v.date>=from&&v.date<=to)inWk[m.a]=(inWk[m.a]||0)+1;
    if(v.date<=to&&L.some(l=>kind(l.a)==="suspense")){susp[m.a]=(susp[m.a]||0)+1;if(v.date>=from)SP.push({v,m})}}
  const stale=d=>!d||d<to;
  const rows=accs.map(a=>{const bal=J.balanceOf?.(a.id)||0,t=tally[a.id];
    return `<tr><td><button type="button" class="linkbtn" data-a="ledPop" data-x="${esc(a.id)}|${from}|${to}">${esc(a.name)}</button></td><td style="${stale(last[a.id])?"color:#c0392b;font-weight:600":""}">${last[a.id]?fmtDate(last[a.id]):"—"}</td><td class="num">${inWk[a.id]||""}</td><td class="num">${J.bal?J.bal(bal):inr.format(bal)}</td><td>${t?fmtDate(t.date):"—"}</td><td class="num">${susp[a.id]?`<span class="chip warn">${susp[a.id]}</span>`:`<span class="chip ok">0</span>`}</td></tr>`}).join("");
  const logs=(J.amLogs?.()||[]).filter(l=>{const d=iso(new Date(l.at));return d>=from});
  const logRows=logs.flatMap(l=>arr(l.items).map((it,i)=>`<tr><td style="white-space:nowrap">${fmtDate(iso(new Date(l.at)))}</td><td><span class="chip">${esc(it.tag)}</span></td><td>${esc(it.title)}<div class="hint">${esc(it.what||"")}</div></td><td>${it.undone?`<span class="muted">Undone</span>`:`<button class="btn small" data-a="amUndo" data-x="${esc(l.id+"|"+i)}">Undo</button>`}</td></tr>`)).join("");
  let left=[];try{left=(J.matchAllPlan?.()||[])}catch(e){}
  const closed=J.get("meta","weekClose")?.weeks?.[from];
  const stmtMissing=accs.filter(a=>inWk[a.id]||susp[a.id]).filter(a=>stale(last[a.id])).length;
  const ready=!SP.length&&!left.length&&!stmtMissing;
  return `<section class="panel"><div class="pb row" style="gap:8px;align-items:center;flex-wrap:wrap">
     <button class="btn small" data-a="wrecWk" data-x="-1" aria-label="Previous week">←</button><b>Week ${fmtDate(from)} – ${fmtDate(to)}</b><button class="btn small" data-a="wrecWk" data-x="1" aria-label="Next week">→</button>
     ${closed?`<span class="chip ok">Closed ${fmtDate(iso(new Date(closed.at)))}</span>`:ready?`<button class="btn small w primary" data-a="wrecClose">Close week</button>`:`<span class="chip warn">Open</span>`}
     <span class="muted" style="margin-left:auto">${logs.reduce((s,l)=>s+arr(l.items).length,0)} auto-matched</span><button class="btn small" data-a="amRun">Match now</button></div>
   <div class="tbl-wrap"><table class="sheet"><thead><tr><th>Account</th><th>Last statement line</th><th class="num">Lines this week</th><th class="num">Books balance</th><th>Tallied on</th><th class="num">In Suspense</th></tr></thead><tbody>${rows}</tbody></table></div>
   <p class="hint pb" style="margin:0">Red date = statement not uploaded up to ${fmtDate(to)}. Upload it in Import statement; matching then runs by itself.</p></section>
  <section class="panel"><h2>To decide (${SP.length+left.length})</h2><div class="pb">${SP.length||left.length?`<div class="tbl-wrap"><table class="fit"><tbody>
     ${SP.map(({v,m})=>`<tr><td style="white-space:nowrap">${fmtDate(v.date)}</td><td>${esc(J.accName(m.a))}</td><td class="num">${inr.format(+m.dr||+m.cr)}</td><td class="hint">${esc((v.narr||v.bank?.narr||"").slice(0,70))}</td><td><button class="btn small" data-a="wrecSusp">Classify</button></td></tr>`).join("")}
     ${left.map(o=>`<tr><td colspan="3"><span class="chip">${esc(o.tag)}</span> ${esc(o.title)}</td><td class="hint">${esc(o.what)}</td><td><span class="muted">Frozen — unlock to apply</span></td></tr>`).join("")}</tbody></table></div>`:`<span class="chip ok">Nothing to decide</span>`}</div></section>
  ${logRows?`<section class="panel"><h2>Done by Auto-match</h2><div class="tbl-wrap"><table class="fit"><tbody>${logRows}</tbody></table></div></section>`:""}`}

/* ---------- groupings ---------- */
const home=(id,label,fn)=>[id,label,fn];
function apply(){
  group("accounts",[
    ["overview","Overview",["overview"]],
    ["book","Day book",["book","entry"]],
    ["ledger","Ledgers",["ledger","divisions","loans"]],
    ["wrec","Weekly reconcile",["recon","suspense","dups","remap","pending","register","wreg","controls","paylinks","brules"],home("wrec","This week",vWeek)],
    ["cats","Categories",["cats"]],
    ["reports","Reports",["reports","gst","rewards"]]]);
  group("dues",[
    ["month","This month",["month","pay"]],
    ["bills","Bills",["elec","cc","tel","plans","subs","emi","lic"]],
    ["list","Commitments",["list"]],
    ["grid","Month-wise",["grid"]],
    ["budget","Budget",["budget"]]]);
  /* Bills & dues: "Reconcile & map" is the same screen as Accounts → Weekly reconcile; "Mark JCGG / Personal" moves to Settings (absorb) */
  group("sales",[
    ["todo","To do",["todo"]],
    ["daily","Daily sales",["daily","log","cash"]],
    ["upi","Receipts",["upi","gpreg","berr","agg","dues"]],
    ["fam","Family",["fam","shak"]],
    ["rep","Reports",["rep","aggr","items"]]]);
  group("inventory",[
    ["stock","Stock",["stock","reuse","expiry","trail"]],
    ["bills","Purchases",["bills","purchases","returns","retag","best"]],
    ["consumption","Usage",["consumption","salesstock","recipestock","stockcount","adjust","audit","storeapp"]],
    ["items","Items",["items","etree","masterlists","pics"]],
    ["recipes","Costing",["recipes"]]]);
}
apply();absorb();
J.afterRender.unshift(()=>absorb());
const boot0=J.boot;J.boot=(...a)=>{absorb();return boot0(...a)};
setTimeout(absorb,600);setTimeout(absorb,2500);
/* moved tabs: dues → settings / accounts */
const go2=J.go;J.go=(mod,tab,isBack)=>{if(mod==="dues"&&tab==="bdiv")return go2("settings","bdiv",isBack);if(mod==="dues"&&tab==="remap")return go2("accounts","remap",isBack);return go2(mod,tab,isBack)};
})();
