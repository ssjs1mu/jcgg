/* Wallets — Amazon Pay, PayZapp, Flipkart, BigBasket, Zepto, Hyperpure, CRED (and any ledger of kind "wallet").
   Owner's rule: cashback and refunds are credited INTO a wallet and that balance is used later, alone or together with a
   card / bank / UPI payment, to pay a bill. So a wallet is a real balance, not instant income.
     Cashback received   Dr Wallet / Cr Cashback & Rewards, cleared at once Dr Cashback & Rewards / Cr Card Reward & Cashback
                         (J.postReward — the one Cashback & Rewards register, nil after each pair)
     Refund / cancelled  Dr Wallet / Cr the head the purchase was booked to (traced automatically, else chosen)
     Spent from wallet   Dr vendor / expense (micro-category when the note names a connection) / Cr Wallet
     Added (top-up)      Dr Wallet / Cr bank / card / UPI
   A bill paid card + wallet links both through the vendor ledger; Bills → Match payments pairs them (js/bills.js). A short payment with no wallet debit is an instant discount (Cashback & Rewards), not wallet.
   Accounts → Wallets: balances, Wallet entry (manual) and Upload wallet sheet (Date, Mode, Debit, Credit, Category,
   Sub-Category, Description — the owner's register layout), previewed row by row before anything posts. */
(()=>{
const J=window.J,{S,esc,inr,fmtDate,today,toast}=J;
const r2=x=>Math.round((+x||0)*100)/100;const arr=x=>Array.isArray(x)?x:[];
const kind=a=>J.get("accounts",a)?.kind;
const NOTW=/cashback\s*&\s*rewards|escrow/i;
J.isWallet=a=>{const x=J.get("accounts",a);return !!x&&x.kind==="wallet"&&!NOTW.test(x.name||"")};
const DEF=[
  {k:"amazonpay",name:"Amazon Pay Balance",re:/amazon\s*pay|amazonpay|^amazon$/i,v:/amazon/i,div:"mkj"},
  {k:"payzapp",name:"PayZapp Wallet",re:/pay\s*zapp/i,v:/payzapp/i,div:"mkj"},
  {k:"flipkart",name:"Flipkart Wallet",re:/flipkart/i,v:/flipkart/i,div:"mkj"},
  {k:"bigbasket",name:"BigBasket Wallet",re:/big\s*basket|bbnow/i,v:/big\s*basket/i,div:"mkj"},
  {k:"zepto",name:"Zepto Wallet",re:/zepto|zapto/i,v:/zepto/i,div:"mkj"},
  {k:"hyperpure",name:"Hyperpure Wallet",re:/hyperpure/i,v:/hyperpure/i,div:"jcgg"},
  {k:"cred",name:"CRED Wallet",re:/\bcred\b/i,v:/\bcred\b/i,div:"mkj"}];
const findW=d=>J.all("accounts").find(a=>a.kind==="wallet"&&!NOTW.test(a.name)&&(a.walletKey===d.k||d.re.test(a.name)));
/* created only when first used; kept in memory before the (slow) save so a second request never makes a twin */
const INFL={};
function ensureW(d){const ex=findW(d);if(ex)return Promise.resolve(ex.id);if(J.readOnly())return Promise.resolve("");if(INFL[d.k])return INFL[d.k];
  const id="wallet-"+d.k;const rec={id,name:d.name,kind:"wallet",opening:0,active:true,walletKey:d.k,...(d.div==="mkj"?{mkj:true,personal:true,div:"mkj"}:{})};
  S.c.accounts.set(id,rec);INFL[d.k]=J.store.put("accounts",rec).then(()=>id).finally(()=>{delete INFL[d.k]});return INFL[d.k]}
J.walletFor=async vend=>{const n=J.accName(vend)||"";const d=DEF.find(x=>x.v.test(n));return d?ensureW(d):""};
const wallets=()=>J.all("accounts").filter(a=>J.isWallet(a.id)&&a.active!==false).sort((a,b)=>a.name.localeCompare(b.name));
const defFor=txt=>DEF.find(d=>d.re.test(String(txt||"")));
const crw=()=>J.all("accounts").find(a=>/^cashback & rewards$/i.test(a.name))?.id;

/* ---- posting ---- */
/* a connection named by its number (Airtel-6639, CESC-22947, Jio-F-2254): the micro-category whose number or name ends with it */
const svcByNo=txt=>{const ds=(String(txt||"").match(/\d{4,}/g)||[]);if(!ds.length)return null;const hit=[];
  for(const a of J.all("accounts"))for(const c of arr(a.svc))if(c.active!==false&&ds.some(d=>String(c.no||"").endsWith(d)||new RegExp("(^|\\D)"+d+"(\\D|$)").test(c.name||"")))hit.push({a:a.id,svc:c.id,by:c.name});
  return hit.length===1?hit[0]:null};
const svcOf=txt=>svcByNo(txt)||J.svcMatch?.(txt||"")||null;
const svcLine=(a,txt)=>{const m=svcOf(txt);return m&&m.a===a?{s:m.svc}:{}};
async function post(o){const W=o.w,A=r2(o.amt);if(!(A>0))throw new Error("Enter the amount.");if(!W)throw new Error("Choose the wallet.");
  const note=String(o.note||"").trim();const src={col:"wallet",id:W,label:"Wallet entry"};
  if(o.type==="cashback"){const by=o.by||(J.accName(W)||"").replace(/ (balance|wallet)$/i,"");
    const r=await J.postReward({date:o.date,by,kind:"Cashback to wallet",target:W,amt:A,txn:note.slice(0,60)});return r?.u}
  if(!o.led)throw new Error("Choose the other ledger.");
  const nm=(t)=>t+(note?" · "+note:"");
  if(o.type==="refund")return J.postVoucher({type:"receipt",date:o.date,lines:[{a:W,dr:A,cr:0,n:nm("Refund")},{a:o.led,dr:0,cr:A,n:nm("Refund"),...svcLine(o.led,note)}],party:o.led,narr:nm("Refund to "+J.accName(W)),src,f:{wallet:"refund"}});
  if(o.type==="spend")return J.postVoucher({type:"payment",date:o.date,lines:[{a:o.led,dr:A,cr:0,n:nm("Paid from wallet"),...svcLine(o.led,note)},{a:W,dr:0,cr:A,n:nm("Paid from wallet")}],party:o.led,narr:nm("Paid from "+J.accName(W)),src,f:{wallet:"spend"}});
  if(o.type==="topup")return J.postVoucher({type:"contra",date:o.date,lines:[{a:W,dr:A,cr:0,n:nm("Added to wallet")},{a:o.led,dr:0,cr:A,n:nm("Added to wallet")}],narr:nm("Added to "+J.accName(W)),src,f:{wallet:"topup"}});
  throw new Error("Choose the type.")}
J.walletPost=post;

/* ---- Wallets drawer ---- */
const TYPES=[["cashback","Cashback received (into wallet)"],["refund","Refund / cancelled order (into wallet)"],["spend","Spent from wallet (bill / purchase)"],["topup","Added to wallet (top-up)"]];
const HEADS=["vendor","expense","customer","suspense","income","bank","card","cash","asset","liability"];
const selW=(n,v)=>`<select name="${n}">${wallets().map(a=>`<option value="${esc(a.id)}" ${a.id===v?"selected":""}>${esc(a.name)}</option>`).join("")}${DEF.filter(d=>!findW(d)).map(d=>`<option value="new:${d.k}">${esc(d.name)} (new)</option>`).join("")}</select>`;
const f=(l,i)=>`<label class="f">${l}${i}</label>`;
async function openWallets(){const missing=DEF.filter(d=>!findW(d));
  const rows=wallets().map(a=>{const V=J.all("vouchers").filter(v=>arr(v.lines).some(l=>l.a===a.id));const last=V.map(v=>v.date).sort().at(-1);const b=J.balanceOf(a.id)||0;
    return `<tr><td><button type="button" class="linkbtn" data-a="ledPop" data-x="${esc(a.id)}">${esc(a.name)}</button></td><td class="num">${J.bal?J.bal(b):inr.format(b)}</td><td>${last?fmtDate(last):"—"}</td><td class="num">${V.length}</td><td><button class="btn small" data-a="walNew" data-x="${esc(a.id)}">Entry</button></td></tr>`}).join("");
  J.drawer({title:"Wallets",wide:true,submit:"Close",body:`<div class="tbl-wrap"><table class="sheet"><thead><tr><th>Wallet</th><th class="num">Balance</th><th>Last entry</th><th class="num">Entries</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    ${missing.length?`<p class="hint">Not created yet (made on first entry): ${missing.map(d=>esc(d.name)).join(", ")} <button type="button" class="btn small" data-a="walMake">Create now</button></p>`:""}<div class="row" style="gap:8px;margin-top:10px"><button class="btn primary" data-a="walNew">New wallet entry</button><label class="btn">Upload wallet sheet<input type="file" accept=".xlsx,.xls,.csv" data-ach="walFile" hidden></label></div>
    <p class="hint">A wallet must never go Cr: a Cr balance means a cashback, refund or top-up is not in the books yet. Cashback goes through the one Cashback & Rewards register (nil after each entry). A bill paid card + wallet is linked by Bills → Match payments.</p>`,onSubmit:async()=>true})}
J.act("walOpen",()=>openWallets());
J.act("walMake",async el=>{el.disabled=true;J.busy?.start?.("Creating wallets");try{await Promise.all(DEF.map(d=>ensureW(d)))}finally{J.busy?.end?.()}openWallets()});
J.act("walNew",el=>{const w0=el.dataset.x||wallets()[0]?.id;
  J.drawer({title:"Wallet entry",submit:"Post",body:`<div class="form">${f("Wallet",selW("w",w0))}${f("Date",`<input type="date" name="date" value="${today()}">`)}
    ${f("Type",`<select name="type">${TYPES.map(([k,l])=>`<option value="${k}">${esc(l)}</option>`).join("")}</select>`)}${f("Amount ₹",`<input type="number" step="0.01" min="0" name="amt" inputmode="decimal">`)}
    ${f("Other ledger — refund: the vendor / head of the purchase · spend: the vendor or expense · top-up: the bank / card",J.selA("led",HEADS,"","— not needed for cashback —"))}
    ${f("Given by (cashback)",`<input name="by" placeholder="Amazon, Zepto, Jio bill pay…">`)}${f("Order / item / note",`<input name="note" placeholder="Item, order no., connection (e.g. Airtel-6639)">`)}</div>
    <table class="fit"><tbody><tr><td>Cashback</td><td class="hint">Dr wallet · Cr Cashback & Rewards → cleared to Card Reward & Cashback</td></tr><tr><td>Refund</td><td class="hint">Dr wallet · Cr the ledger chosen</td></tr><tr><td>Spent</td><td class="hint">Dr the ledger chosen · Cr wallet</td></tr><tr><td>Top-up</td><td class="hint">Dr wallet · Cr the bank / card</td></tr></tbody></table>`,
    onSubmit:async fd=>{try{const w=String(fd.w||"").startsWith("new:")?await ensureW(DEF.find(d=>"new:"+d.k===fd.w)):fd.w;await post({w,date:fd.date,type:fd.type,amt:fd.amt,led:fd.led,by:fd.by,note:fd.note});toast("Wallet entry posted");J.autoMatchSoon?.();J.render();return true}catch(e){return e.message}}})});

/* ---- wallet sheet upload ---- */
const num=x=>{const n=typeof x==="number"?x:parseFloat(String(x||"").replace(/[₹,\s]/g,""));return isFinite(n)?r2(n):0};
const dIso=x=>{if(x instanceof Date&&!isNaN(x))return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0");
  if(typeof x==="number"){const d=new Date(Math.round((x-25569)*864e5));return d.toISOString().slice(0,10)}
  const m=String(x||"").trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);if(m){const y=m[3].length===2?"20"+m[3]:m[3];return y+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0")}
  const t=Date.parse(x);return isNaN(t)?"":new Date(t).toISOString().slice(0,10)};
const addD=(s,n)=>{const d=new Date(s+"T00:00:00");d.setDate(d.getDate()+n);return dIso(d)};
const words=s=>String(s||"").toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>=4);
let PREV=null;
async function readSheet(file){const XL=await J.loadXLSX();const wb=XL.read(await file.arrayBuffer(),{type:"array",cellDates:true});const ws=wb.Sheets[wb.SheetNames[0]];
  const aoa=XL.utils.sheet_to_json(ws,{header:1,raw:true,defval:null});const hi=aoa.findIndex(r=>r&&r.some(c=>/^date$/i.test(String(c||"").trim()))&&r.some(c=>/debit|credit/i.test(String(c||""))));
  if(hi<0)throw new Error("No header row with Date, Debit and Credit found.");const H=aoa[hi].map(c=>String(c||"").trim().toLowerCase());
  const col=re=>H.findIndex(h=>re.test(h));const ci={d:col(/^date/),m:col(/mode|wallet|account/),dr:col(/debit|withdraw|paid/),cr:col(/credit|deposit|received/),cat:col(/^category/),sub:col(/sub/),desc:col(/desc|narr|particular|remark/)};
  return aoa.slice(hi+1).filter(r=>r&&r.some(c=>c!==null&&c!=="")).map((r,i)=>({i,date:dIso(r[ci.d]),mode:ci.m>=0?String(r[ci.m]||""):"",dr:ci.dr>=0?num(r[ci.dr]):0,cr:ci.cr>=0?num(r[ci.cr]):0,cat:ci.cat>=0?String(r[ci.cat]||"").trim():"",sub:ci.sub>=0?String(r[ci.sub]||"").trim():"",desc:ci.desc>=0?String(r[ci.desc]||"").trim():""}))}
function plan(rows,wSel){const claimed=new Set();const V=J.all("vouchers");const out=[];const td=today();
  for(const r of rows){const d=defFor(r.mode);const w=(d&&findW(d)?.id)||wSel;const amt=r.cr||r.dr,inn=r.cr>0;const txt=[r.cat,r.sub,r.desc].join(" ");const o={...r,w,amt,inn,act:"",led:"",why:"",on:true};
    if(!r.date||!(amt>0)){o.act="skip";o.why="No date or amount";o.on=false;out.push(o);continue}
    if(r.date>td){o.act="skip";o.why="Date after today — check the date";o.on=false;out.push(o);continue}
    if(/op\.?\s*bal|opening/i.test(txt)){o.act="opening";o.why="Opening balance of the wallet (FY start)";out.push(o);continue}
    /* already in the books: same wallet, same side, same amount, within 3 days */
    const ex=V.find(v=>!claimed.has(v.id)&&v.date>=addD(r.date,-3)&&v.date<=addD(r.date,3)&&arr(v.lines).some(l=>l.a===w&&Math.abs((inn?+l.dr:+l.cr)-amt)<0.01&&!(inn?+l.cr:+l.dr)));
    if(ex){claimed.add(ex.id);o.act="have";o.ex=ex.id;o.why="Already in the books: "+ex.no;o.on=false;out.push(o);continue}
    if(inn&&/cash\s*back|cashback|reward/i.test(r.cat+" "+r.sub)){o.act="cashback";o.by=/^(cash\s*back|cashback)$/i.test(r.sub)?"":r.sub;o.why="Cashback → Cashback & Rewards register";out.push(o);continue}
    if(inn){o.act="refund";
      /* the purchase it reverses: a sheet row just before with the same amount, else a book entry paid out before with the same amount */
      const pr=out.slice().reverse().find(p=>!p.inn&&p.amt===amt&&p.date<=r.date&&p.date>=addD(r.date,-45)&&p.led&&!p.paired);
      if(pr){pr.paired=true;o.led=pr.led;o.why="Reverses the purchase on "+fmtDate(pr.date)}
      else{const pv=V.filter(v=>v.date<=r.date&&v.date>=addD(r.date,-60)).map(v=>{const L=arr(v.lines);const m=L.find(l=>["bank","card","wallet"].includes(kind(l.a))&&Math.abs(+l.cr-amt)<0.01);const h=m&&L.find(l=>l!==m&&+l.dr>0);return h&&{v,h}}).filter(Boolean)
          .map(x=>({...x,sc:words(x.v.narr+" "+arr(x.v.lines).map(l=>l.n||"").join(" ")).filter(w=>words(r.desc).includes(w)).length})).filter(x=>x.sc>0).sort((a,b)=>b.sc-a.sc||b.v.date.localeCompare(a.v.date))[0];
        if(pv){o.led=pv.h.a;o.why="Reverses "+pv.v.no+" ("+fmtDate(pv.v.date)+")"}
        else{const vd=J.all("accounts").find(a=>a.kind==="vendor"&&words(r.sub).some(w=>a.name.toLowerCase().includes(w))&&(a.div==="mkj"||/personal/i.test(a.name)))||J.all("accounts").find(a=>a.kind==="vendor"&&words(r.sub).some(w=>a.name.toLowerCase().includes(w)));
          o.led=vd?.id||J.sysAcc("suspense")?.id||"";o.why=vd?"Purchase not found — credited to "+vd.name:"Purchase not found — Suspense"}}
      out.push(o);continue}
    /* spend */
    o.act="spend";const sv=svcOf(r.sub+" "+r.desc);const hasNo=/\d{4,}/.test(r.sub+" "+r.desc);
    if(sv&&J.get("accounts",sv.a)){o.led=sv.a;o.why="Connection "+String(sv.by||"").replace(/^connection · /,"").replace(/\d{6,}/g,"…")}
    else if(hasNo){o.led=J.sysAcc("suspense")?.id||"";o.why="Connection number not found — Suspense"}
    else{const vd=J.all("accounts").filter(a=>a.kind==="vendor"&&words(r.sub+" "+r.desc).some(w=>a.name.toLowerCase().includes(w)));const pick=vd.find(a=>a.div==="mkj"||/personal/i.test(a.name))&&!/^jcgg/i.test(r.cat)?vd.find(a=>a.div==="mkj"||/personal/i.test(a.name)):vd.find(a=>!(a.div==="mkj"||/personal/i.test(a.name)))||vd[0];
      if(pick){o.led=pick.id;o.why="Vendor "+pick.name}else{const ea=J.all("accounts").find(a=>a.kind==="expense"&&(words(r.sub).some(w=>a.name.toLowerCase().includes(w))));o.led=ea?.id||J.sysAcc("suspense")?.id||"";o.why=ea?"Head "+ea.name:"Not found — Suspense"}}
    out.push(o)}
  return out}
const ACT={opening:"Opening",have:"In books",cashback:"Cashback",refund:"Refund",spend:"Spent",skip:"Skip"};
function previewBody(){const P=PREV.rows;const tot=k=>r2(P.filter(o=>o.on&&o.act===k).reduce((s,o)=>s+o.amt,0));
  return `<p class="hint">${esc(PREV.name)} · ${P.length} rows · tick off what should not post. Ledger can be changed per row.</p><div class="tbl-wrap"><table class="sheet"><thead><tr><th></th><th>Date</th><th>Wallet</th><th class="num">In (Dr)</th><th class="num">Out (Cr)</th><th>Row</th><th>Action</th><th>Ledger</th><th>Why</th></tr></thead><tbody>${P.map((o,i)=>`<tr${o.on?"":' class="muted"'}><td><input type="checkbox" name="on${i}" ${o.on?"checked":""} ${["have","skip"].includes(o.act)?"disabled":""}></td><td style="white-space:nowrap">${o.date?fmtDate(o.date):"—"}</td><td>${esc(J.accName(o.w)||"—")}</td><td class="num" style="color:#1f5fa8">${o.inn?inr.format(o.amt):""}</td><td class="num" style="color:#c0392b">${o.inn?"":inr.format(o.amt)}</td><td class="hint">${esc([o.cat,o.sub,o.desc].filter(Boolean).join(" · ").slice(0,60))}</td><td><span class="chip${o.act==="skip"?" warn":o.act==="have"?" ok":""}">${ACT[o.act]}</span></td><td>${["refund","spend"].includes(o.act)?J.selA("led"+i,HEADS,o.led,"— choose —"):""}</td><td class="hint">${esc(o.why)}</td></tr>`).join("")}</tbody></table></div>
  <p class="hint">To post: cashback ${inr.format(tot("cashback"))} · refunds ${inr.format(tot("refund"))} · spent ${inr.format(tot("spend"))}${P.some(o=>o.act==="opening"&&o.on)?" · opening balance":""}.</p>`}
J.act("walFile",async el=>{const file=el.files?.[0];if(!file)return;try{J.busy?.start?.("Reading "+file.name);const rows=await readSheet(file);const need=[...new Set(rows.map(r=>defFor(r.mode)).filter(Boolean))];await Promise.all(need.map(d=>ensureW(d)));PREV={name:file.name,rows:plan(rows,wallets()[0]?.id)}}catch(e){toast(e.message||"Could not read the sheet");return}finally{J.busy?.end?.()}
  J.drawer({title:"Upload wallet sheet",wide:true,submit:"Post ticked rows",body:previewBody(),onSubmit:async fd=>{let n=0,errs=[];
    for(const [i,o] of PREV.rows.entries()){if(o.act==="have"&&o.ex&&J._ubIsAlert?.(J.get("vouchers",o.ex)))try{await J._ubConfirm(o.ex,o)}catch(e){}if(["have","skip"].includes(o.act)||!fd["on"+i])continue;const led=fd["led"+i]||o.led;
      try{if(o.act==="opening"){const a=J.get("accounts",o.w);if(a&&!(+a.opening)){await J.store.patch("accounts",o.w,{opening:o.amt*(o.inn?1:-1)});S.c.accounts.set(o.w,{...a,opening:o.amt*(o.inn?1:-1)});n++}continue}
        await post({w:o.w,date:o.date,type:o.act,amt:o.amt,led,by:o.by||"",note:[o.desc,o.sub].filter(Boolean).join(" · ")});n++}catch(e){errs.push(fmtDate(o.date)+" "+o.amt+": "+e.message)}}
    toast(n+" wallet rows posted"+(errs.length?" · "+errs.length+" not posted":""));if(errs.length)console.warn("wallet sheet",errs);PREV=null;J.autoMatchSoon?.();J.render();return errs.length?errs.join("\n"):true}})});

/* ---- Accounts header button ---- */
const m=J.MODS.find(x=>x.id==="accounts");if(m&&m.headBtns){const hb=m.headBtns;m.headBtns=()=>hb().replace('<button class="btn primary w" data-a="goEntry">','<button class="btn w" data-a="walOpen">Wallets</button><button class="btn primary w" data-a="goEntry">')}
})();
