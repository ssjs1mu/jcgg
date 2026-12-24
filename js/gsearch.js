/* Search anything: one box at the top of the left bar (Ctrl+K or / from anywhere; 🔍 Search on the phone bar).
   Finds pages and sub-pages, entries by number (JV/2627/0548, JV 548, 0548), date, narration, ledger or amount,
   ledgers (Counter Cash, banks, cards, wallets, staff), supplier bills (vendor, invoice, order, item, amount),
   stock items, staff, To do rows and — once they are open in the app — contacts, assets and policies.
   It reads only what the app already holds (no extra downloads); each result opens its page or a popup with one tap. */
(()=>{
const J=window.J,{S,esc,fmtDate,today}=J;
const arr=x=>Array.isArray(x)?x:[];
const inr=x=>Number(x||0).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
const low=s=>String(s??"").toLowerCase();
const strip=h=>String(h||"").replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&[a-z#0-9]+;/g," ").replace(/\s+/g," ").trim();
const see=m=>{try{return J.canSee(m)}catch(e){return false}};
const amtK=x=>{x=Math.round((+x||0)*100)/100;if(!x)return "";const a=Math.abs(x);return " "+a+" "+a.toFixed(2)+" "+a.toLocaleString("en-IN")+" "};
/* voucher number variants: "JV/2627/0548" → jv/2627/0548 jv26270548 jv/0548 jv0548 jv/548 jv548 jv 548 */
const noK=no=>{no=low(no);const m=no.match(/^([a-z]+)\/(\d+)\/(\d+)$/);if(!m)return no;const n=String(+m[3]);return [no,m[1]+m[2]+m[3],m[1]+"/"+m[3],m[1]+m[3],m[1]+"/"+n,m[1]+n,m[1]+" "+n,m[1]+"-"+n].join(" ")};

/* ---------- index (rebuilt only when the books change) ---------- */
let IX=null;
function pages(){const out=[];for(const m of J.MODS||[]){if(m.merged||!see(m.id))continue;const T=m.tabs.filter(t=>!t[4]||t[4]());
  out.push({g:"Pages",t:m.label,s:"Module",h:low(m.label+" "+(typeof m.sub==="string"?m.sub:"")),go:[m.id,T[0]?.[0]]});
  for(const t of T){const sub=t._sub?t._sub():[];out.push({g:"Pages",t:t[1],s:m.label,h:low(m.label+" "+t[1]),go:[m.id,t[0]]});
    if(sub.length>1)for(const u of sub){const k=u.x.split("|");if(k[2]===t[0]&&u.l===t[1])continue;out.push({g:"Pages",t:u.l,s:m.label+" › "+t[1],h:low(m.label+" "+t[1]+" "+u.l),go:[m.id,t[0],u.x]})}}}
  return out}
function build(){const ref=[J.D.vs,S.c.accounts,S.c.items,J.loaded("bills")?S.c.bills:null,J.loaded("contacts")?S.c.contacts:null,J.loaded("assets")?S.c.assets:null,J.loaded("policies")?S.c.policies:null];
  if(IX&&IX.ref.every((x,i)=>x===ref[i])&&IX.np===(J.MODS||[]).length)return IX;
  const L=[];const AN=id=>J.accName(id);
  if(see("accounts")){
    for(const v of J.all("vouchers")){const T=J.TYPES?.[v.type]?.l||v.type||"";const led=arr(v.lines).map(l=>AN(l.a)).join(" ");
      L.push({g:"Entries",id:v.id,no:low(v.no),d:v.date,t:(v.no||"")+" · "+T,s:fmtDate(v.date)+" · "+[...new Set(arr(v.lines).filter(l=>+l.dr).map(l=>AN(l.a)))].slice(0,2).join(", ")+" ← "+[...new Set(arr(v.lines).filter(l=>+l.cr).map(l=>AN(l.a)))].slice(0,2).join(", ")+(v.narr?" · "+String(v.narr).slice(0,70):""),
        r:"₹"+inr(J.vAmount?J.vAmount(v):0),h:low(noK(v.no)+" "+T+" "+v.date+" "+fmtDate(v.date)+" "+(v.narr||"")+" "+(v.ref||"")+" "+led+" "+(v.src?.label||""))+amtK(J.vAmount?.(v))+arr(v.lines).map(l=>amtK(+l.dr||+l.cr)).join(""),run:()=>J.vPop(v.id)})}
    for(const a of J.all("accounts")){if(a.kind==="staff"&&see("staff"))continue;const K=J.KINDS?.[a.kind];const sh=J.accShort?.(a.id)||"";
      L.push({g:"Ledgers",id:a.id,t:a.name+(a.active===false?" (inactive)":""),s:[K?.l||a.kind,sh,a.code].filter(Boolean).join(" · "),r:J.bal?J.bal(J.balanceOf(a.id)):"",html:true,in:a.active===false,
        h:low(a.name+" "+(a.code||"")+" "+(K?.l||"")+" "+(K?.g||"")+" "+sh+" "+(a.cat||"")+" "+(a.note||"")),run:()=>J.ledPop(a.id)})}}
  if(see("staff"))for(const a of J.all("accounts").filter(x=>x.kind==="staff")){
    L.push({g:"Staff",id:a.id,t:a.name+(a.active===false?" (left)":""),s:[a.desig||a.sal?.desig,a.code].filter(Boolean).join(" · ")||"Staff",in:a.active===false,h:low(a.name+" "+(a.code||"")+" "+(a.desig||a.sal?.desig||"")+" staff"),
      run:()=>{J.go("staff");J.run("editStaff",a.id)},x:[["Ledger",()=>J.ledPop(a.id)]]})}
  if(see("inventory")){
    if(J.loaded("bills"))for(const b of J.all("bills")){if(J.divsSeen&&!J.divsSeen().has(b.div||"jcgg"))continue;const vn=AN(b.vendor);
      L.push({g:"Bills",id:b.id,d:b.date,t:vn+" · "+(b.invNo||"bill"),s:fmtDate(b.date)+(b.orderNo?" · order "+b.orderNo:"")+" · "+arr(b.lines).length+" items",r:"₹"+inr(b.total),
        h:low(vn+" "+(b.vendorName||"")+" "+(b.sellerName||"")+" "+(b.invNo||"")+" "+(b.orderNo||"")+" "+(b.docType||"")+" "+b.date+" "+fmtDate(b.date)+" bill "+arr(b.lines).map(l=>l.desc).join(" "))+amtK(b.total),run:()=>J.billPop(b.id),
        x:b.file?[["📄",()=>J.run("billFile",b.id)]]:null})}
    for(const it of J.all("items"))L.push({g:"Items",id:it.id,t:it.name+(it.active===false?" (inactive)":""),s:[it.cat,it.sub,it.unit].filter(Boolean).join(" › "),in:it.active===false,h:low(it.name+" "+(it.cat||"")+" "+(it.sub||"")+" "+(it.brand||"")+" "+(it.code||"")),
      run:()=>{J.go("inventory","items");J.run("editItem",it.id)}})}
  if(see("directory")&&J.loaded("contacts"))for(const c of J.all("contacts"))L.push({g:"Contacts",id:c.id,t:c.name||c.org||"Contact",s:[c.org,c.role||c.type].filter(Boolean).join(" · "),h:low([c.name,c.org,c.role,c.type,c.phone,c.email,c.note].join(" ")),run:()=>{J.go("directory");J.run("editContact",c.id)}});
  if(see("assets")&&J.loaded("assets"))for(const a of J.all("assets"))if(a.ent!=="mkj"||see("mkjassets"))L.push({g:"Assets",id:a.id,t:a.name||"Asset",s:[a.cat,a.loc].filter(Boolean).join(" · "),r:a.cost?"₹"+inr(a.cost):"",h:low([a.name,a.cat,a.loc,a.make,a.model,a.serial].join(" "))+amtK(a.cost),run:()=>J.openSrc.assets(a.id)});
  if(see("insurance")&&J.loaded("policies"))for(const p of J.all("policies"))L.push({g:"Policies",id:p.id,t:p.name||p.insurer||"Policy",s:[p.insurer,p.type].filter(Boolean).join(" · "),h:low([p.name,p.insurer,p.type,p.no].join(" ")),run:()=>J.openSrc.policies(p.id)});
  IX={ref,np:(J.MODS||[]).length,L};return IX}
function todoRows(){if(!see("home")||!J.todoItems||!J.loaded("ppday")||!J.loaded("bills"))return [];try{return J.todoItems().map(x=>({g:"To do",d:x.date,t:x.area,s:fmtDate(x.date)+" · "+strip(x.what).slice(0,110),r:x.amt==null?"":"₹"+inr(x.amt),h:low(x.area+" "+strip(x.what)+" "+x.date+" "+fmtDate(x.date)+" to do todo")+amtK(x.amt),run:()=>J.go("home","todo")}))}catch(e){return []}}

/* ---------- matching ---------- */
const ORDER=["Pages","Entries","Ledgers","Staff","Bills","Items","To do","Contacts","Assets","Policies"];
const CAP={Pages:8,Entries:15,Ledgers:10,Staff:6,Bills:12,Items:8,"To do":6,Contacts:6,Assets:6,Policies:6};
function find(q){q=low(q).trim();if(!q)return {groups:[],total:0};const ws=q.split(/\s+/).filter(Boolean);const one=q.replace(/\s+/g," ");
  const all=[...pages(),...build().L,...todoRows()];const hit=[];
  for(const r of all){const h=r.h;if(!ws.every(w=>h.includes(w)))continue;
    let sc=0;const t=low(r.t);if(r.no&&(r.no===one||noK(r.no).split(" ").includes(one)))sc+=100;if(t===one)sc+=60;else if(t.startsWith(one))sc+=30;else if(t.includes(one))sc+=15;if(/^\d[\d,.]*$/.test(one)&&h.includes(" "+one.replace(/,/g,"")+" "))sc+=20;if(r.in)sc-=10;hit.push({r,sc})}
  const by={};for(const x of hit)(by[x.r.g]??=[]).push(x);
  /* the group with the best match comes first (a ledger named "Counter Cash" before 400 entries that mention it); ties keep the usual order */
  const groups=ORDER.filter(g=>by[g]).map((g,o)=>{const l=by[g].sort((a,b)=>b.sc-a.sc||(b.r.d||"").localeCompare(a.r.d||"")||a.r.t.localeCompare(b.r.t));return {g,o,top:l[0].sc,n:l.length,rows:l.slice(0,CAP[g]).map(x=>x.r)}}).sort((a,b)=>b.top-a.top||a.o-b.o);
  return {groups,total:hit.length,q}}
const notLoaded=()=>[["bills","Bills","inventory"],["contacts","Contacts","directory"],["assets","Assets","assets"],["policies","Policies","insurance"],["ppday","To do","home"]].filter(([c,,m])=>see(m)&&!J.loaded(c));

/* ---------- results view ---------- */
let RES=[],sel=0;
function resHTML(q){const R=find(q);RES=[];if(!q.trim())return `<div class="gs-empty">Type a page, entry no. (JV/2627/0548 or JV 548), ledger (Counter Cash), bill, item, staff or amount.</div>`;
  let h="";for(const G of R.groups){h+=`<div class="gs-g">${esc(G.g)}<span>${G.n>G.rows.length?G.rows.length+" of "+G.n:G.n}</span></div>`;
    for(const r of G.rows){const i=RES.push(r)-1;h+=`<div class="gs-r${i===sel?" on":""}" data-i="${i}"><button type="button" class="gs-m" data-gsi="${i}"><b>${esc(r.t)}</b><small>${esc(r.s||"")}</small></button>${r.r?`<span class="gs-a">${r.html?r.r:esc(r.r)}</span>`:""}${(r.x||[]).map((x,k)=>`<button type="button" class="btn small" data-gsx="${i}|${k}">${esc(x[0])}</button>`).join("")}</div>`}
    if(G.g==="Entries"&&G.n>G.rows.length)h+=`<button type="button" class="linkbtn gs-more" data-gsbook="1">All ${G.n} entries in Day book →</button>`}
  if(!R.total)h=`<div class="gs-empty">Nothing found for “${esc(q)}”.</div>`;
  const nl=notLoaded();if(nl.length)h+=`<div class="gs-nl">Not open yet: ${nl.map(x=>x[1]).join(", ")} · <button type="button" class="linkbtn" data-gsload="1">Include them</button></div>`;
  return h}
let pop=null,inp=null,mob=false;
const close=()=>{pop?.remove();pop=null;if(mob){J.closeDrawer();mob=false}};
function paint(){const q=inp?.value||"";if(mob){const b=document.getElementById("gs-res");if(b)b.innerHTML=resHTML(q);return}
  if(!q.trim()){pop?.remove();pop=null;return}
  if(!pop){pop=document.createElement("div");pop.className="gs-pop";pop.setAttribute("role","listbox");pop.setAttribute("aria-label","Search results");document.body.appendChild(pop);wire(pop)}
  pop.innerHTML=resHTML(q);const r=inp.getBoundingClientRect(),rail=inp.closest(".rail")?.getBoundingClientRect()||r;pop.style.left=(rail.right+4)+"px";pop.style.top=Math.max(6,r.top-4)+"px";pop.style.maxHeight=(innerHeight-Math.max(6,r.top-4)-10)+"px"}
function act(i){const r=RES[i];if(!r)return;const q=inp?.value||"";close();if(inp&&!mob){inp.blur()}r.run();J.S.gsLast=q}
function wire(box){box.addEventListener("mousedown",e=>{if(e.target.closest("button"))e.preventDefault()});
  box.addEventListener("click",e=>{const m=e.target.closest("[data-gsi]");if(m){act(+m.dataset.gsi);return}
    const x=e.target.closest("[data-gsx]");if(x){const [i,k]=x.dataset.gsx.split("|");const r=RES[+i];close();r?.x?.[+k]?.[1]();return}
    if(e.target.closest("[data-gsbook]")){const q=inp?.value||"";close();J.setUI("acc.book.period","all");J.setUI("acc.book.type","");J.setUI("acc.book.acc","");J.setUI("acc.book.q",q.trim());J.go("accounts","book");return}
    if(e.target.closest("[data-gsload]")){for(const [c] of notLoaded())void S.c[c];J.toast("Opening them — results fill in as they arrive");setTimeout(paint,1500);setTimeout(paint,4000);return}})}
let tm=0;const later=()=>{clearTimeout(tm);tm=setTimeout(()=>{sel=0;paint()},120)};
function keys(e){const n=RES.length;if(e.key==="ArrowDown"){e.preventDefault();sel=Math.min(n-1,sel+1);hl()}else if(e.key==="ArrowUp"){e.preventDefault();sel=Math.max(0,sel-1);hl()}
  else if(e.key==="Enter"){e.preventDefault();if(n)act(sel)}else if(e.key==="Escape"){if(inp.value){inp.value="";paint()}else{close();inp.blur()}}}
function hl(){const root=mob?document.getElementById("gs-res"):pop;if(!root)return;root.querySelectorAll(".gs-r").forEach(x=>x.classList.toggle("on",+x.dataset.i===sel));root.querySelector(".gs-r.on")?.scrollIntoView({block:"nearest"})}
/* desktop: the box in the left bar */
function mountRail(){const rail=document.querySelector(".rail");if(!rail||document.getElementById("gsearch"))return;const w=document.createElement("div");w.className="gs-box";
  w.innerHTML=`<input id="gsearch" type="search" autocomplete="off" spellcheck="false" placeholder="Search anything · Ctrl+K" aria-label="Search pages, entries, ledgers, bills, items">`;
  const nav=document.getElementById("nav");rail.insertBefore(w,nav);inp=w.firstChild;
  inp.addEventListener("input",later);inp.addEventListener("keydown",keys);inp.addEventListener("focus",()=>{if(inp.value)paint()});
  inp.addEventListener("blur",()=>setTimeout(()=>{if(!mob&&document.activeElement!==inp)pop?.remove(),pop=null},180))}
/* phone: 🔍 Search opens a sheet with the box and the results */
J.gsOpen=()=>{const rail=document.querySelector(".rail");if(rail&&getComputedStyle(rail).display!=="none"){mountRail();inp=document.getElementById("gsearch");inp?.focus();inp?.select();return}
  mob=true;J.drawer({title:"Search",body:`<input id="gs-m" type="search" autocomplete="off" spellcheck="false" placeholder="Page, JV no., ledger, bill, item…" style="width:100%" value="${esc(S.gsLast||"")}"><div id="gs-res" class="gs-list"></div>`});
  inp=document.getElementById("gs-m");const f=document.getElementById("drawerForm");f.addEventListener("submit",e=>e.preventDefault(),true);wire(document.getElementById("gs-res"));
  inp.addEventListener("input",later);inp.addEventListener("keydown",keys);inp.focus();inp.select();paint()};
J.act("gsOpen",()=>J.gsOpen());
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&low(e.key)==="k"||(e.key==="/"&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||"")&&!document.activeElement?.isContentEditable)){e.preventDefault();J.gsOpen()}});
document.addEventListener("mousedown",e=>{if(pop&&!e.target.closest(".gs-pop")&&e.target!==inp){pop.remove();pop=null}});
J.afterRender.push(()=>{mountRail()});
setTimeout(mountRail,0);

/* ---------- entry popup: every line with its ledger (tap a ledger to open it) ---------- */
J.vPop=id=>{const v=J.all("vouchers").find(x=>x.id===id)||null;if(!v)return J.toast("This entry is not in the books you can see");const T=J.TYPES?.[v.type]?.l||v.type;let dr=0,cr=0;
  const rows=arr(v.lines).map(l=>{dr+=+l.dr||0;cr+=+l.cr||0;const a=J.get("accounts",l.a);const nm=J.accName(l.a);return `<tr><td>${a&&J.all("accounts").some(x=>x.id===l.a)?J.ledLink(l.a,nm):esc(nm)}</td><td class="hint">${esc([l.s,l.n].filter(Boolean).join(" · "))}</td><td class="num">${+l.dr?inr(l.dr):""}</td><td class="num">${+l.cr?inr(l.cr):""}</td></tr>`}).join("");
  J.drawer({title:(v.no||"Entry")+" · "+T,wide:true,body:`<div class="tbl-wrap"><table class="sheet"><tbody>
    <tr><th style="width:110px">Date</th><td>${fmtDate(v.date)}</td><th style="width:110px">Type</th><td>${esc(T)}</td></tr>
    <tr><th>Narration</th><td colspan="3">${esc(v.narr||"")}</td></tr>
    ${v.ref||v.src?`<tr><th>Ref</th><td class="mono">${esc(v.ref||"")}</td><th>Made by</th><td>${esc(v.src?.label||v.src?.col||"Hand entry")}</td></tr>`:""}</tbody></table></div>
    <div class="tbl-wrap"><table class="sheet"><thead><tr><th>Ledger</th><th>Line note</th><th class="num">Dr</th><th class="num">Cr</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td colspan="2">Total</td><td class="num">${inr(dr)}</td><td class="num">${inr(cr)}</td></tr></tfoot></table></div>
    <div class="row" style="gap:6px;flex-wrap:wrap">${see("accounts")?`<button type="button" class="btn small" data-a="gsEdit" data-x="${esc(v.id)}">${v.src?"Open where it was made":"Edit entry"}</button><button type="button" class="btn small" data-a="gsBook" data-x="${esc(v.no||"")}">Show in Day book</button>`:""}${J.docsBtn?J.docsBtn("vouchers",v,v.no):""}</div>`})};
J.act("gsEdit",el=>{J.closeDrawer();J.startEdit(el.dataset.x)});
J.act("gsBook",el=>{J.closeDrawer();J.setUI("acc.book.period","all");J.setUI("acc.book.type","");J.setUI("acc.book.acc","");J.setUI("acc.book.q",el.dataset.x);J.go("accounts","book")});
J.act("gsV",el=>J.vPop(el.dataset.x));

/* ---------- bill popup: every item in rows and columns with its mapping ---------- */
J.billPop=id=>{const b=J.get("bills",id);if(!b)return;const v=b.vid&&J.all("vouchers").find(x=>x.id===b.vid);let tot=0;
  const rows=arr(b.lines).map((l,i)=>{tot+=+l.total||0;return `<tr><td class="num">${i+1}</td><td>${esc(l.desc)}</td><td>${esc([l.cat,l.sub].filter(Boolean).join(" › ")||(l.map?.kind==="exp"?"Expense":l.map?.kind==="pers"?"Personal":""))}</td><td class="num">${esc(l.qty??"")}${l.uom?" "+esc(l.uom):""}</td><td class="num">${l.net||l.price?inr(l.net||l.price):""}</td><td class="num">${l.gstPct?esc(l.gstPct)+"%":""}</td><td class="num">${inr(l.total)}</td></tr>`}).join("");
  J.drawer({title:J.accName(b.vendor)+" · "+(b.invNo||"bill"),wide:true,body:`<div class="tbl-wrap"><table class="sheet"><tbody>
    <tr><th style="width:110px">Bill date</th><td>${fmtDate(b.date)}</td><th style="width:110px">Type</th><td>${esc(b.docType||"")}</td></tr>
    <tr><th>Invoice</th><td class="mono">${esc(b.invNo||"")}</td><th>Order</th><td class="mono">${esc(b.orderNo||"")}</td></tr>
    <tr><th>Entry</th><td>${v?`<button type="button" class="linkbtn vno" data-a="gsV" data-x="${esc(v.id)}">${esc(v.no)}</button>`:"—"}</td><th>Payment</th><td>${b.pay?esc((b.pay.no||"")+" · "+fmtDate(b.pay.date)+" · ₹"+inr(b.pay.amt)):esc(b.status||"")}</td></tr></tbody></table></div>
    <div class="tbl-wrap"><table class="sheet"><thead><tr><th class="num">#</th><th>Item</th><th>Category › sub</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">GST</th><th class="num">Amount</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td colspan="6">Total</td><td class="num">${inr(b.total||tot)}</td></tr></tfoot></table></div>
    <div class="row" style="gap:6px">${b.file?`<button type="button" class="btn small" data-a="billFile" data-x="${esc(b.id)}">📄 Bill PDF</button>`:""}<button type="button" class="btn small" data-a="gsBills" data-x="${esc(b.invNo||"")}">Open in Bills</button></div>`})};
J.act("gsBills",el=>{J.closeDrawer();J.setUI("bills.q",el.dataset.x);J.setUI("bills.st","");J.setUI("bills.vn","");J.go("inventory","bills")});
})();
