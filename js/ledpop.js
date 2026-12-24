/* Ledger popup: any ledger name in the MIS report opens its statement for the report's period in a popup (date, entry, narration,
   Dr, Cr, running Dr/Cr balance). Reads only; "Open full ledger" jumps to Accounts → Ledgers. */
(()=>{
const J=window.J,{esc,fmtDate,today}=J;
const inr=x=>Number(x).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
const r2=x=>Math.round(x*100)/100;
// small institution picture before a bank / card / wallet name: your own uploaded logo, else the institution's own website icon (loaded live from the web), else initials
const DOM=[[/uco/i,"ucobank.com"],[/kotak/i,"kotak.com"],[/hdfc/i,"hdfcbank.com"],[/indusind/i,"indusind.com"],[/axis/i,"axisbank.com"],[/federal/i,"federalbank.co.in"],[/\bsbi\b|state bank/i,"sbi.co.in"],[/icici/i,"icicibank.com"],[/\bidfc/i,"idfcfirstbank.com"],[/yes bank/i,"yesbank.in"],[/punjab national|\bpnb\b/i,"https://www.pnbindia.in"],[/indian bank/i,"https://www.indianbank.in"],[/bank of baroda|\bbob\b/i,"bankofbaroda.in"],[/canara/i,"canarabank.com"],[/cred/i,"cred.club"],[/amazon/i,"amazon.in"],[/flipkart/i,"flipkart.com"],[/g\s?pay|google pay/i,"pay.google.com"],[/phonepe/i,"phonepe.com"],[/paytm/i,"paytm.com"],[/bhim/i,"bhimupi.org.in"],[/simplyclick|sbi card/i,"sbicard.com"],[/swiggy/i,"swiggy.com"],[/zomato/i,"zomato.com"]];
const LK={bank:"#1d4ed8",card:"#b91c1c",wallet:"#047857",cash:"#92400e"};
J.accLogo=id=>{const a=J.get("accounts",id);if(!a||!LK[a.kind])return "";const ini=esc((String(a.name||"?").replace(/[^A-Za-z ]/g,"").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("")||"?").toUpperCase());const fb=`<span class="al al-i" style="background:${LK[a.kind]}">${ini}</span>`;
  if(a.logo)return `<img class="al" src="${esc(a.logo)}" alt="">`;const d=DOM.find(([r])=>r.test(a.name||""));
  return d?`<span class="al-w"><img class="al al-fav" src="https://www.google.com/s2/favicons?domain=${d[1]}&sz=64" alt="" data-ini="${ini}" data-bg="${LK[a.kind]}"></span>`:fb};
document.addEventListener("error",e=>{const t=e.target;if(t&&t.classList&&t.classList.contains("al-fav")){const sp=document.createElement("span");sp.className="al al-i";sp.style.background=t.dataset.bg;sp.textContent=t.dataset.ini;t.replaceWith(sp)}},true);
// with a real logo showing, the bank's name is redundant: show "SB 8500" / "CA 5928" / "CC 7204" (type + last 4 digits); the full name stays as the hover text
J.accShort=id=>{const a=J.get("accounts",id);if(!a||!["bank","card"].includes(a.kind))return "";if(!(a.logo||DOM.some(([r])=>r.test(a.name||""))))return "";
  const n=String(a.name||"");const dg=(n.match(/(\d{4})\s*$/)||[])[1]||String(a.acNo||a.last4||"").replace(/\D/g,"").slice(-4);if(!dg)return "";
  const ty=a.kind==="card"?"CC":((n.match(/\b(SB|CA|OD|CC|FD|RD)\b/i)||[])[1]||"A/c").toUpperCase();return ty+" "+dg};
J.ledLink=(id,name,from,to)=>{const sh=J.accShort(id);return `<button type="button" class="linkbtn" data-a="ledPop" data-x="${esc(id)}|${from||""}|${to||""}"${sh?` title="${esc(name)}"`:""}>${J.accLogo(id)}${esc(sh||name)}</button>`};
J.ledAmt=(id,html,from,to,tip)=>id?`<button type="button" class="linkbtn" title="${esc(tip||"Open ledger")}" data-a="ledPop" data-x="${esc(id)}|${from||""}|${to||""}">${html}</button>`:html;
J.ledPop=(id,from,to)=>{const a=J.get("accounts",id);if(!a)return;const fy=J.fyOf(today()).start;from=from||fy;to=to||today();
  const day=J.addDays?J.addDays(from,-1):from;const open=r2(J.balanceOf(id,day));let run=open,tdr=0,tcr=0;
  const rows=(J.D.post?.get(id)||[]).filter(p=>p.date>=from&&p.date<=to).sort((x,y)=>x.date.localeCompare(y.date)).map(p=>{run=r2(run+p.dr-p.cr);tdr+=p.dr;tcr+=p.cr;return {p,run}});
  J.drawer({title:a.name,wide:true,submit:"Close",onSubmit:()=>{},body:`<p class="hint" style="margin:0 0 8px">${fmtDate(from)} – ${fmtDate(to)} · ${rows.length} entries · <button type="button" class="linkbtn" data-a="openLedger" data-x="${esc(id)}">Open full ledger</button>${["bank","card","wallet","cash"].includes(a.kind)?` · <button type="button" class="linkbtn" data-a="logoSet" data-x="${esc(id)}">Set logo</button>${a.logo?` · <button type="button" class="linkbtn" data-a="logoClear" data-x="${esc(id)}">Use website icon</button>`:""}`:""}</p>
  <div class="tbl-wrap"><table class="sheet"><thead><tr><th>Date</th><th>Entry</th><th>Narration</th><th class="num">Dr</th><th class="num">Cr</th><th class="num">Balance</th></tr></thead><tbody>
  <tr><td colspan="5"><i>Opening balance</i></td><td class="num">${J.bal(open)}</td></tr>
  ${rows.map(({p,run})=>`<tr><td style="white-space:nowrap">${fmtDate(p.date)}</td><td class="mono">${p.v.no&&J.vPop?`<button type="button" class="linkbtn vno" data-a="gsV" data-x="${esc(p.v.id)}" title="Open this entry">${esc(p.v.no)}</button>`:esc(p.v.no||"")}</td><td>${esc((p.v.narr||"").slice(0,90))}</td><td class="num">${p.dr?inr(p.dr):""}</td><td class="num">${p.cr?inr(p.cr):""}</td><td class="num">${J.bal(run)}</td></tr>`).join("")||'<tr><td colspan="6" class="muted">No entries in this period.</td></tr>'}
  </tbody><tfoot><tr><td colspan="3">Total / closing</td><td class="num">${inr(tdr)}</td><td class="num">${inr(tcr)}</td><td class="num">${J.bal(run)}</td></tr></tfoot></table></div>`})};
J.act("ledPop",el=>{const [id,f,t]=el.dataset.x.split("|");J.ledPop(id,f,t)});
})();

J.act("logoSet",el=>{const id=el.dataset.x;const f=document.createElement("input");f.type="file";f.accept="image/*";f.onchange=()=>{const file=f.files&&f.files[0];if(!file)return;const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement("canvas");const m=Math.min(1,96/Math.max(im.width,im.height));c.width=Math.round(im.width*m);c.height=Math.round(im.height*m);c.getContext("2d").drawImage(im,0,0,c.width,c.height);
  J.store.patch("accounts",id,{logo:c.toDataURL("image/png")}).then(()=>{J.toast("Logo set — keep the original in Google Drive too");J.render()})};im.src=r.result};r.readAsDataURL(file)};f.click()});
J.act("logoClear",el=>J.store.patch("accounts",el.dataset.x,{logo:null}).then(()=>{J.toast("Back to the website icon");J.render()}));
