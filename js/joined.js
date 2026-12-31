/* Joined pages (owner's pick, 15 Dec: page merges 3 to 9). Only where a screen sits in the menu changes: no record, rule or
   view is removed. Related sections open as one tab with a small section bar (the same bar the 15 Dec slim tabs use).
   Customer Care and Directory are one entry (Clients & Care), Agreements and Fixed Assets are one entry (Assets & Agreements),
   the three MKJ entries are one (MKJ, Super Admin only as before). Each moved section keeps its own module's right, so a
   login sees in the joined entry only what it could open before. Old links, Back and saved #hashes open the new place. */
(()=>{
const J=window.J,{S,esc}=J;
const raw=J.canSee;
const MOD=id=>J.MODS.find(m=>m.id===id);
/* modules that leave the menu (they still exist, so their links keep working) → where they open now */
const GONE={care:["directory","cbills"],agreements:["assets","agr"],mkjinv:["mkjacc","mpur"],mkjassets:["mkjacc","mast"]};
const HOST={
  directory:{label:"Clients & Care",sub:"Clients with points and history, rewards, birthdays, thank-you messages, reviews, feedback, Menu Visits and all contacts.",from:["care"]},
  assets:{label:"Assets & Agreements",sub:"Signed agreements, equipment and fit-out, repairs and service plans, depreciation.",from:["agreements"]},
  mkjacc:{label:"MKJ",sub:"Personal instruments, capital, settling business spends, personal purchases and personal assets.",from:["mkjinv","mkjassets"]}};
const g=(id,label,mem,cond)=>({g:id,label,mem,cond});
/* full: the module's tab list is rebuilt in this order (anything not named stays, at the end). Otherwise the groups are placed and their members leave. */
const PLAN={
  home:{full:1,order:["todo","home","mis",g("checks","Checks",["home:baudit","home:ccattn"])]},
  directory:{full:1,order:[g("cl","Clients",["directory:clients","directory:rewards","directory:occasions"]),g("cbills","Bills & thanks",["care:bills"]),g("ctop","Top clients",["care:top"]),g("cfb","Feedback",["care:feedback"]),g("cmv","Menu Visits",["care:menu"]),g("call","Contacts",["directory:all"]),
    /* the Customer Care login cannot open Staff & Payroll, so its masked staff profiles and attendance stay here for it */
    g("cstaff","Staff & attendance",["care:staff","care:attendance"],()=>!raw("staff")),
    g("csnap","Morning snapshot",["directory:snap"],()=>!raw("jdash"))]},
  jdash:{order:[g("snap","Morning snapshot",["directory:snap"])]},
  kitchen:{full:1,order:[g("kmenu","Menu",["kitchen:menu","kitchen:pics"]),g("krec","Recipes",["kitchen:masala","kitchen:new","kitchen:drinks"]),g("kcost","Costing",["kitchen:cost","inventory:recipes"])]},
  staff:{full:1,order:[g("steam","Team",["staff:team","staff:terms"]),g("satt","Attendance",["staff:attendance","staff:wifiatt","staff:empatt"]),g("spay","Payroll",["staff:payroll","staff:fset","staff:lateok","staff:otadj","staff:qtr","staff:escrow"]),"advances","notebook","policy"]},
  assets:{full:1,order:[g("agr","Agreements",["agreements:list","agreements:cmp"]),g("areg","Asset register",["assets:register"]),g("rep","Repairs & service",["assets:repairs","assets:plans"]),g("adep","Depreciation",["assets:schedule"]),g("amlg","Vehicle Mileage",["assets:mileage"]),g("agas","Gas Cylinders",["assets:gas"])]},
  settings:{order:[g("biz","Business",["settings:business","promo:brand"])],at:0},
  mkjacc:{full:1,order:["over",g("mbook","Day book",["mkjacc:book","mkjacc:settle"]),g("mpur","Purchases",["mkjinv:purch"]),g("mast","Assets",["mkjassets:register","mkjassets:schedule"])]}};
const DROP={"sales|todo":["home","todo"]};            /* the same screen lives at the target */
const KEEP={"promo:brand":()=>!raw("settings")};       /* stays in its old place only for logins that cannot open the new one */

const STORE={},GT={},RT={},MEM=new Set();
for(const [host,p] of Object.entries(PLAN))for(const it of p.order)if(typeof it!=="string")for(const k of it.mem){MEM.add(host+"|"+k);const [src,tid]=k.split(":");(RT[src+"|"+tid]=RT[src+"|"+tid]||[]).push({host,gid:it.g,sub:k,it})}
const findTab=(src,tid)=>MOD(src)?.tabs.find(t=>t[0]===tid&&!t._j);
function grab(k){if(STORE[k])return STORE[k];const [src,tid]=k.split(":");const t=findTab(src,tid);if(t)STORE[k]=t;return t}
function grp(host,it){const key=host+"|"+it.g;if(GT[key])return GT[key];
  const vis=()=>it.mem.map(k=>[k,grab(k)]).filter(([k,t])=>t&&(!t[4]||t[4]())&&raw(k.split(":")[0]));
  const cur=()=>{const V=vis();return V.find(([k])=>k===S.sub[key])||V[0]};
  const view=()=>{const V=vis(),c=cur();if(!c)return "";
    const bar=V.length>1?`<nav class="subbar" aria-label="${esc(it.label)} sections">${V.map(([k,t])=>`<button type="button" data-a="subGo" data-x="${esc(key+"|"+k)}" ${k===c[0]?'aria-current="true"':""}>${esc(t[1])}</button>`).join("")}</nav>`:"";
    return bar+c[1][2]()};
  const tab=[it.g,it.label,view,()=>cur()?.[1]?.[3]?.(),()=>(!it.cond||it.cond())&&vis().length>0];tab._j=1;tab._sub=()=>vis().map(([k,t])=>({l:t[1],x:key+"|"+k}));
  return GT[key]={tab,cur,host}}
function sweep(){
  for(const [host,p] of Object.entries(PLAN)){const m=MOD(host);if(!m)continue;
    for(const it of p.order)if(typeof it!=="string")it.mem.forEach(grab);
    const own=id=>m.tabs.find(t=>t[0]===id&&!t._j)||STORE[host+":"+id];
    if(p.full){const named=new Set(p.order.filter(x=>typeof x==="string"));
      const out=p.order.map(it=>typeof it==="string"?own(it):grp(host,it).tab).filter(Boolean);
      for(const t of m.tabs)if(!t._j&&!named.has(t[0])&&!MEM.has(host+"|"+host+":"+t[0])&&!out.includes(t))out.push(t);
      if(out.length!==m.tabs.length||out.some((t,i)=>t!==m.tabs[i])){m.tabs.length=0;m.tabs.push(...out)}}
    else{for(const it of p.order){const T=grp(host,it).tab;
        for(let i=m.tabs.length-1;i>=0;i--){const t=m.tabs[i];if(!t._j&&it.mem.includes(host+":"+t[0])){STORE[host+":"+t[0]]=t;m.tabs.splice(i,1)}}
        if(!m.tabs.includes(T))m.tabs.splice(p.at==null?m.tabs.length:Math.min(p.at,m.tabs.length),0,T)}}}
  /* members taken from other modules leave them (modules that left the menu keep theirs, unseen) */
  for(const key of MEM){const k=key.split("|")[1];const [src,tid]=k.split(":");if(PLAN[src]?.full||GONE[src])continue;const m=MOD(src);if(!m)continue;
    const i=m.tabs.findIndex(t=>t[0]===tid&&!t._j);if(i<0)continue;const t=m.tabs[i];STORE[k]=t;
    if(KEEP[k]){const c=[t[0],t[1],t[2],t[3],()=>(!t[4]||t[4]())&&KEEP[k]()];c._j=1;m.tabs.splice(i,1,c)}else m.tabs.splice(i,1)}
  for(const k of Object.keys(DROP)){const [src,tid]=k.split("|");const m=MOD(src);const i=m?m.tabs.findIndex(t=>t[0]===tid):-1;if(i>=0)m.tabs.splice(i,1)}}
/* where an old (module, tab) opens now */
function tr(mod,tab){const m=MOD(mod);
  if(!GONE[mod]&&m&&(!tab||m.tabs.some(t=>t[0]===tab&&(!t[4]||t[4]()))))return [mod,tab];
  if(tab){const d=DROP[mod+"|"+tab];if(d&&J.canSee(d[0]))return d;
    const r=(RT[mod+"|"+tab]||[]).find(r=>J.canSee(r.host)&&(!r.it.cond||r.it.cond()));
    if(r){S.sub[r.host+"|"+r.gid]=r.sub;return [r.host,r.gid]}}
  if(GONE[mod]&&J.canSee(GONE[mod][0]))return GONE[mod];
  return [mod,tab]}
J.curMod=()=>{const r=S.route;if(!r)return "";const G=GT[r.mod+"|"+r.tab];const c=G?.cur();return c?c[0].split(":")[0]:r.mod};
J.canSee=mod=>raw(mod)||(HOST[mod]?.from||[]).some(raw);
for(const [id,h] of Object.entries(HOST)){const m=MOD(id);if(m){m.label=h.label;m.sub=h.sub}}
for(const id of Object.keys(GONE)){const m=MOD(id);if(m){m.rail=false;m.merged=true}}
const go=J.go;J.go=(mod,tab,isBack)=>{sweep();const [m,t]=tr(mod,tab);return go(m,t,isBack)};
const fix=()=>{const r=S.route;if(!r?.mod)return;const m=MOD(r.mod);if(GONE[r.mod]||(r.tab&&m&&!m.tabs.some(t=>t[0]===r.tab&&(!t[4]||t[4]())))){const [a,b]=tr(r.mod,r.tab);r.mod=a;r.tab=b||MOD(a)?.tabs[0]?.[0]}};
const render=J.render;J.render=(...a)=>{sweep();fix();return render(...a)};
const boot=J.boot;J.boot=(...a)=>{sweep();fix();return boot(...a)};
sweep();[300,1200,3000,8000].forEach(ms=>setTimeout(()=>{sweep();if(S.ready)J.render()},ms));
})();
