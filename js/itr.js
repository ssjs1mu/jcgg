/* ITR heads — Accounts → Reports → Tax → ITR heads.
   A working summary for the CA, one tax year (FY) at a time, under the Income-tax Act 2025 (tax year 2026-27 onward).
   JCGG and MKJ are one sole proprietorship, so both divisions are read together; Personal (Family) ledgers stay out.
   Reads only. Each ledger has an ITR head: a default from its kind, category and name, which the Super Admin can change
   in the Ledger mapping table (saved in meta/itrmap). Seen only by the Super Admin and logins given the MKJ division. */
(()=>{
const J=window.J,{esc,today,fyOf,addDays}=J;const toast=m=>J.toast(m);
const r2=x=>Math.round((+x||0)*100)/100;
const inr=x=>Number(x||0).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
const inr0=x=>Number(Math.round(x||0)).toLocaleString("en-IN");

// ---- heads: key → [group, label, where it goes in the return] ----
const H={
 r_sales:["cr","Sale of services — restaurant (dine-in, takeaway, delivery)","P&L · Revenue from operations"],
 r_comm:["cr","Sale of services — commission (AP, LIC agency)","P&L · Revenue from operations"],
 r_oth:["cr","Other income of the business (tips, other)","P&L · Other income"],
 e_purch:["dr","Purchases (kitchen raw material)","P&L · Purchases"],
 e_pfuel:["dr","Power and fuel","P&L · Power and fuel"],
 e_rent:["dr","Rent","P&L · Rent"],
 e_rep:["dr","Repairs and maintenance","P&L · Repairs"],
 e_sal:["dr","Salaries and wages (net of late / penalty cuts)","P&L · Employee benefit expenses"],
 e_welf:["dr","Staff welfare","P&L · Employee benefit expenses"],
 e_store:["dr","Consumption of stores and consumables","P&L · Consumption of stores"],
 e_adv:["dr","Advertisement and sales promotion","P&L · Advertisement / Sales promotion"],
 e_comm:["dr","Commission paid (aggregators, platforms)","P&L · Commission"],
 e_prof:["dr","Professional / consultancy fees","P&L · Professional fees"],
 e_conv:["dr","Conveyance","P&L · Conveyance"],
 e_tel:["dr","Telephone and internet","P&L · Telephone"],
 e_fest:["dr","Festival celebration (puja)","P&L · Festival celebration"],
 e_don:["dr","Donation","P&L · Donation"],
 e_rates:["dr","Rates and taxes (licence fees, professional tax)","P&L · Rates and taxes"],
 e_ins:["dr","Insurance","P&L · Insurance"],
 e_int:["dr","Interest paid","P&L · Interest"],
 e_bank:["dr","Bank and card charges","P&L · Other expenses"],
 e_oth:["dr","Other expenses (subscriptions, stationery, misc)","P&L · Other expenses"],
 e_rev:["dr","To review — not mapped yet (counted as expense)","Map before filing"],
 os_sb:["os","Interest on savings bank","Schedule OS"],
 os_int:["os","Other interest (deposits, refunds)","Schedule OS"],
 os_div:["os","Dividend","Schedule OS"],
 os_oth:["os","Other income from other sources","Schedule OS"],
 spec:["cg","Speculative business — intraday share trading","Schedule BP · Speculative business"],
 cg_st:["cg","Short-term capital gains (111A, STT paid)","Schedule CG"],
 cg_lt:["cg","Long-term capital gains (112A)","Schedule CG"],
 cg_chg:["cg","Share trading charges (STT, brokerage, stamp)","Schedule CG · transfer costs (STT not allowed)"],
 inv_exp:["cg","Interest on margin funding and demat charges","CA to apportion (intraday part is a business cost)"],
 nt_cash:["nt","Cashback and rewards (cost reduction, not income)","Not taxable"],
 nt_fam:["nt","Family member's money (pension, state scheme) — not his income","Not his income"],
 nt_gift:["nt","Gifts (from relatives exempt; others over ₹50,000 taxable)","Check with CA"],
 per:["per","Personal / household spending — drawings","Capital account · Drawings"],
 cap:["cap","Proprietor's capital","Balance sheet · Proprietor's fund"],
 l_sec:["bl","Secured loans","BS · Loan funds"],
 l_unsec:["bl","Unsecured loans","BS · Loan funds"],
 l_adv:["bl","Advances received (customers)","BS · Advances"],
 l_cred:["bl","Sundry creditors","BS · Current liabilities"],
 l_card:["bl","Credit card dues","BS · Current liabilities · Other payables"],
 l_oth:["bl","Other payables (staff, salary held, deposits held)","BS · Current liabilities · Other payables"],
 l_tax:["bl","Duties and taxes payable","BS · Current liabilities"],
 a_fa:["ba","Fixed assets (gross block)","BS · Fixed assets"],
 a_inv:["ba","Investments","BS · Investments"],
 a_stock:["ba","Inventories (closing stock)","BS · Current assets · Inventories"],
 a_debt:["ba","Sundry debtors","BS · Current assets"],
 a_cash:["ba","Cash in hand","BS · Cash and bank"],
 a_bank:["ba","Balance with banks","BS · Cash and bank"],
 a_wal:["ba","Wallets and UPI balances","BS · Cash and bank · Others"],
 a_loan:["ba","Loans and advances (staff, deposits paid, supplier advances)","BS · Loans and advances"],
 a_oca:["ba","Other current assets (input GST, billing error)","BS · Other current assets"],
 a_tds:["ba","TDS receivable — tax credit (check 26AS)","Taxes paid · TDS"],
 a_susp:["ba","Suspense — to classify","Classify before filing"]};
const PL=new Set(["cr","dr","os","nt","per","cg"]);

// ---- default head of a ledger (bal = its closing balance, Dr +) ----
const low=s=>String(s||"").toLowerCase();
function dflt(a,bal){const k=a.kind,div=J.divOf(a),cat=low(a.kind==="expense"?(J.expCatOf?.(a)||a.cat):a.cat),n=low(a.name),t=n+" "+cat;
  if(k==="income"){if(/intraday|speculat/.test(n))return "spec";if(/short.?term capital|stcg|111a/.test(n))return "cg_st";if(/long.?term capital|ltcg|112a/.test(n))return "cg_lt";if(a.sys==="sales"||/\bsales?\b/.test(n))return "r_sales";if(/commission|brokerage/.test(n))return "r_comm";if(/interest/.test(n))return /saving|\bsb\b/.test(n)?"os_sb":"os_int";if(/dividend/.test(n))return "os_div";
    if(/cash ?back|reward/.test(n))return "nt_cash";if(/pension|bhandar|annapurna/.test(n))return "nt_fam";if(/gift/.test(n))return "nt_gift";return "r_oth"}
  if(k==="expense"){if(/trading charges|\bstt\b|brokerage/.test(n))return "cg_chg";if(/margin funding|demat|cdsl/.test(n))return "inv_exp";if(/to review/.test(cat))return "e_rev";if(/^hh|household|personal/.test(cat)||/^personal/.test(n)||(div==="mkj"&&!/^jcgg/.test(cat)))return "per";
    if(/welfare|meal/.test(n))return "e_welf";if(/salar|wage|overtime|late|penalty|bonus/.test(n))return "e_sal";if(/commission|platform|aggregator/.test(n))return "e_comm";if(/discount|complimentary/.test(n))return "e_adv";
    if(/petrol|diesel|parking|conveyance|travel|\bcab\b|toll/.test(n))return "e_conv";if(/interest/.test(n))return "e_int";if(/insurance/.test(t))return "e_ins";
    if(/rent\b/.test(t))return "e_rent";if(/repair|maint/.test(t))return "e_rep";if(/electric|cesc|power|gas|lpg|fuel|coal|wood/.test(t))return "e_pfuel";
    if(/grocer|purchase|raw mat|vegetable|dairy|beverage|bakery|provision|rice|snack/.test(t)||a.sys==="purch"||a.sys==="cogs")return "e_purch";
    if(/clean|housekeep|toilet|kitchenware|utensil|packag|container|decor|furnish|consumable/.test(t))return "e_store";
    if(/market|promo|advert/.test(t))return "e_adv";if(/professional|consult|legal|audit/.test(t))return "e_prof";if(/telecom|internet|mobile|phone|broadband/.test(t))return "e_tel";
    if(/donation/.test(n))return "e_don";if(/puja|festival/.test(t))return "e_fest";if(/licen|fssai|trade|swm|rates|professional tax/.test(t))return "e_rates";if(/bank|finance|forex|card charge/.test(t))return "e_bank";return "e_oth"}
  if(k==="tax"){if(/\btds\b/.test(n))return "a_tds";if(a.sys==="igst"||/input/.test(n))return "a_oca";if(/refund/.test(n))return "cap";if(/fee|licen|professional tax|trade|swm/.test(n))return "e_rates";return bal>0?"a_oca":"l_tax"}
  if(k==="capital")return "cap";if(k==="stock")return "a_stock";if(k==="suspense")return "a_susp";
  if(k==="asset")return a.sys==="billerr"?"a_oca":"a_fa";
  if(k==="invest")return bal>=0?"a_inv":"l_oth";
  if(k==="loan")return bal>0?"a_loan":/bank|secured|\bod\b/.test(n)?"l_sec":"l_unsec";
  if(k==="deppaid"||k==="staffadv"||k==="staffloan")return "a_loan";
  if(k==="deprec"||k==="escrow")return "l_oth";if(k==="staff")return bal>0?"a_loan":"l_oth";
  if(k==="vendor")return bal>0?"a_loan":"l_cred";if(k==="customer"||k==="aggregator")return bal>=0?"a_debt":"l_adv";
  if(k==="cash")return "a_cash";if(k==="bank")return "a_bank";if(k==="wallet")return "a_wal";if(k==="card")return bal>0?"a_oca":"l_card";
  return bal>=0?"a_oca":"l_oth"}
const mapDoc=()=>J.get("meta","itrmap")?.m||{};
const headOf=(a,bal)=>{const m=mapDoc()[a.id];return H[m]?m:dflt(a,bal)};
J.itrHeadName=a=>H[headOf(a,J.balanceOf(a.id))]?.[1]||"";
J.itrCan=()=>{try{return J.myRole()==="Super Admin"||J.divsSeen().has("mkj")}catch(e){return false}};


// ---- probable tax (estimate for the CA): new regime and old regime, slabs of tax year 2026-27 ----
/* New regime: 0-4L nil, 4-8L 5%, 8-12L 10%, 12-16L 15%, 16-20L 20%, 20-24L 25%, above 30%; rebate up to ₹60,000 when total income is up to ₹12 lakh (not on gains taxed at special rates).
   Old regime: 0-2.5L nil, 2.5-5L 5%, 5-10L 20%, above 30%; rebate up to ₹12,500 up to ₹5 lakh. Shares: STCG 20%, LTCG 12.5% above ₹1.25 lakh. Cess 4%. Surcharge and interest not counted. */
const SLAB={nw:[[4e5,0],[8e5,.05],[12e5,.1],[16e5,.15],[20e5,.2],[24e5,.25],[Infinity,.3]],old:[[2.5e5,0],[5e5,.05],[10e5,.2],[Infinity,.3]]};
const slabTax=(x,s)=>{let t=0,lo=0;for(const [hi,r] of SLAB[s]){if(x>lo)t+=(Math.min(x,hi)-lo)*r;lo=hi}return t};
function taxCalc(I,s){/* I: {normal, st, lt, prepaid, std, d80} */const basic=s==="nw"?4e5:2.5e5;let normal=Math.max(0,I.normal-(I.std?.[s]||0)-(s==="old"?(I.d80||0):0));
  let st=Math.max(0,I.st),lt=Math.max(0,I.lt);const T=normal+st+lt;const gap=Math.max(0,basic-normal);let ust=Math.min(st,gap);st-=ust;let ltT=Math.max(0,lt-1.25e5);ltT=Math.max(0,ltT-Math.max(0,gap-ust));
  let tN=slabTax(normal,s),tG=st*.2+ltT*.125,reb=0;
  if(s==="nw"){if(T<=12e5)reb=Math.min(tN,6e4);else tN=Math.min(tN,T-12e5+0)}else if(T<=5e5)reb=Math.min(tN+st*.2,12500);
  const net=Math.max(0,tN+tG-reb),cess=net*.04,due=Math.round(net+cess);return {normal,st:Math.max(0,I.st),lt:Math.max(0,I.lt),T,tN:r2(tN),tG:r2(tG),reb:r2(reb),cess:r2(cess),due,pre:r2(I.prepaid||0),res:r2((I.prepaid||0)-due)}}
function taxPanel(I,R,notes){const days=(a,b)=>Math.round((new Date(b)-new Date(a))/864e5)+1;const k=R.to<R.F.end?days(R.fs,R.F.end)/days(R.fs,R.to):1;
  const sc=o=>({...o,normal:o.normal*k,st:o.st*k,lt:o.lt*k,prepaid:o.prepaid*k});const C=[taxCalc(I,"nw"),taxCalc(I,"old")];if(k>1)C.push(taxCalc(sc(I),"nw"),taxCalc(sc(I),"old"));
  const hd=["New · To Date","Old · To Date"].concat(k>1?["New · Full Year","Old · Full Year"]:[]);const n=v=>inr0(v);
  const row=(l,f,b,h)=>`<tr><td>${b?"<b>"+l+"</b>":l}</td>${C.map(c=>`<td class="num">${b?"<b>"+f(c)+"</b>":f(c)}</td>`).join("")}<td class="hint">${h||""}</td></tr>`;
  const best=C[0].res>=C[1].res?"New":"Old";
  return `<section class="panel"><h2>Probable Tax And Refund · Estimate</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Line</th>${hd.map(h=>`<th class="num">${h}</th>`).join("")}<th>Note</th></tr></thead><tbody>
   ${row("Income at slab rates",c=>n(c.normal),0,I.lab||"")}${I.st||I.lt?row("Share gains at special rates (STCG 20%, LTCG 12.5%)",c=>n(c.st+c.lt),0,"After set-off of losses"):""}
   ${row("Tax at slab rates",c=>n(c.tN))}${I.st||I.lt?row("Tax on share gains",c=>n(c.tG)):""}${row("Less rebate",c=>c.reb?"-"+n(c.reb):"0",0,"New up to ₹12 lakh, old up to ₹5 lakh")}${row("Add cess 4%",c=>n(c.cess))}
   ${row("Probable tax",c=>n(c.due),1)}${row("Less tax already paid (TDS, advance tax)",c=>c.pre?"-"+n(c.pre):"0",0,I.preNote||"")}
   ${row("Probable refund (Dr) / tax to pay (Cr)",c=>J.bal(c.res),1,"")}</tbody></table></div>
   <p class="hint" style="margin:6px 8px"><b>Estimate for the CA, not a computation of tax.</b> ${k>1?"Full year = figures to date spread over the whole year at the same pace. ":""}${best} regime leaves more to you on these figures. ${(notes||[]).map(x=>esc(x.replace(/\.?$/,"."))).join(" ")} Age taken as under 60; surcharge and interest are not counted.</p></section>`}
J._itrTax={taxCalc,slabTax};

// ---- family members: each account holder gets their own report ----
const famCan=()=>{try{return J.myRole()==="Super Admin"||J.divsSeen().has("fam")}catch(e){return false}};
const NORM=s=>String(s||"").toUpperCase().replace(/[^A-Z ]/g," ").replace(/\s+/g," ").trim();
const TITLE=s=>NORM(s).toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
const OWNER=()=>NORM(J.ownerCap?.()?.name?.split(/[—-]/)[0]||"MANOJ JOSHI");
const people=()=>{const o=OWNER(),s=new Set();for(const a of J.allRaw("accounts")){if(!["bank","wallet"].includes(a.kind)||!a.holder)continue;const n=NORM(a.holder);if(n&&n!==o&&J.divOf(a)==="fam")s.add(n)}return [...s].sort()};
const PH={p_bus:["Commission (insurance agency)","Schedule BP (ITR-3): commission is outside section 58"],p_exp:["Less commission repaid / agency costs","Schedule BP: against the commission"],
 p_pen:["Pension","Salaries: pension, less standard deduction"],p_ann:["Pension from a government scheme","Schedule OS: no standard deduction"],p_int:["Savings bank interest","Schedule OS"],p_div:["Dividend","Schedule OS · dividend"],p_os:["Other income","Schedule OS"],
 p_spec:["Intraday share trading (speculative business)","Schedule BP: speculative income, slab rates"],p_st:["Short-term capital gain on shares (STCG)","Schedule CG: 20%"],p_lt:["Long-term capital gain on shares (LTCG)","Schedule CG: 12.5% above ₹1.25 lakh"],p_chg:["Share trading charges (STT, brokerage, stamp)","Not deducted here: CA splits from contract notes"],p_mi:["Margin interest and demat charges","Not deducted here: CA to apportion"], p_ex:["Government scheme / gift (not taxable)","Exempt income"],p_nt:["Cashback / own money back (not income)","Not in the return"],p_ref:["Income-tax refund of an earlier year","Not income (interest on it is)"]};
const pDflt=a=>{const n=(a.name||"").toLowerCase();if(/intraday/.test(n))return "p_spec";if(/short-term capital/.test(n))return "p_st";if(/long-term capital/.test(n))return "p_lt";if(/share trading charges/.test(n))return "p_chg";if(/margin interest/.test(n))return "p_mi";if(/refund/.test(n))return "p_ref";if(/pension/.test(n))return "p_pen";if(/bhandar|scheme|grant|gift/.test(n))return "p_ex";if(/cash ?back|reward|refund of/.test(n))return "p_nt";if(/repaid/.test(n))return "p_exp";if(/commission/.test(n))return "p_bus";if(/dividend/.test(n))return "p_div";if(/interest/.test(n))return "p_int";return "p_os"};
const pMap=()=>J.get("meta","itrmap")?.p||{};
/* the share of each ledger's entries that went into or out of a given set of bank ledgers in the period */
const shareVia=(id,banks,fs,to)=>{let inn=0,out=0;for(const p of J.D.post?.get(id)||[]){if(p.date<fs||p.date>to)continue;const ls=p.v.lines||[];
  if(p.cr){const tot=ls.reduce((s,l)=>s+(+l.dr||0),0)||1;const b=ls.filter(l=>banks.has(l.a)).reduce((s,l)=>s+(+l.dr||0),0);inn+=p.cr*Math.min(1,b/tot)}
  if(p.dr){const tot=ls.reduce((s,l)=>s+(+l.cr||0),0)||1;const b=ls.filter(l=>banks.has(l.a)).reduce((s,l)=>s+(+l.cr||0),0);out+=p.dr*Math.min(1,b/tot)}}return {inn:r2(inn),out:r2(out)}};
const famBanks=()=>new Set(J.allRaw("accounts").filter(a=>["bank","wallet"].includes(a.kind)&&J.divOf(a)==="fam").map(a=>a.id));
function pCompute(P,fs){const F=fyOf(fs),T=today();const to=F.end<T?F.end:T;const all=J.allRaw("accounts");const pm=pMap();const ppl=people();
  const banks=new Set(all.filter(a=>["bank","wallet"].includes(a.kind)&&NORM(a.holder)===P).map(a=>a.id));const rows=[];
  const named=a=>ppl.find(q=>NORM(a.name).includes(q));
  for(const a of all){if(!["income","expense"].includes(a.kind))continue;const o=pm[a.id];const v=shareVia(a.id,banks,fs,to);const mv=J.movement(a.id,fs,to);let amt=0,how="";
    if(o){if(o.who!==P)continue;amt=a.kind==="income"?r2(mv.cr-mv.dr):r2(mv.dr-mv.cr);how="Your choice"}
    else if(a.kind==="income"){const nm=named(a);if(nm){if(nm!==P)continue;amt=r2(mv.cr-mv.dr);how="Named for "+TITLE(P)}
      else if(J.divOf(a)==="fam"){const rec=ppl.map(q=>[q,shareVia(a.id,new Set(all.filter(b=>NORM(b.holder)===q).map(b=>b.id)),fs,to).inn]).sort((x,y)=>y[1]-x[1]);if(!rec.length||rec[0][0]!==P||rec[0][1]<0.005)continue;amt=r2(mv.cr-mv.dr);how="Received in "+TITLE(P)+"'s accounts"}
      else{if(v.inn<0.005)continue;amt=v.inn;how="Part credited into "+TITLE(P)+"'s accounts"}}
    else{const nm=named(a);if(nm){if(nm!==P)continue;amt=r2(mv.dr-mv.cr);how="Named for "+TITLE(P)}else{if(!/repaid/i.test(a.name)||v.out<0.005)continue;amt=v.out;how="Paid from "+TITLE(P)+"'s accounts"}}
    if(Math.abs(amt)<0.005)continue;const h=PH[o?.h]?o.h:pDflt(a);rows.push({a,h,amt,how})}
  const S=h=>r2(rows.filter(r=>r.h===h).reduce((s,r)=>s+r.amt,0));
  return {P,F,fs,to,banks:[...banks].map(id=>J.get("accounts",id)),rows,S,bus:r2(S("p_bus")-S("p_exp")),pen:S("p_pen"),ann:S("p_ann"),int:S("p_int"),os:r2(S("p_os")+S("p_div")+S("p_ann")),exp:S("p_exp"),spec:S("p_spec"),st:S("p_st"),lt:S("p_lt"),chg:S("p_chg"),mi:S("p_mi"),ex:S("p_ex"),ref:S("p_ref")}}
const whoSel=U=>{if(!famCan())return "";const ppl=people();if(!ppl.length)return "";return J.fld?J.fld("For",`<select data-ui="itr.who" aria-label="Whose ITR">${[["","Proprietor (JCGG + MKJ)"],...ppl.map(p=>[p,TITLE(p)])].map(([v,l])=>`<option value="${esc(v)}" ${v===(U.who||"")?"selected":""}>${esc(l)}</option>`).join("")}</select>`):""};
function pView(U){const P=U.who;const R=pCompute(P,U.fy);const ty=R.F.y+"-"+String(R.F.y+1).slice(2);const sa=J.myRole()==="Super Admin";const ppl=people();
  const lnk=(r)=>J.ledLink(r.a.id,r.a.name,R.fs,R.to);const am=r=>J.ledAmt(r.a.id,inr(r.amt),R.fs,R.to);
  const edit=r=>sa&&J.ui("itr",{}).pedit===r.a.id?`<select data-ach="itrPSet" data-x="${esc(r.a.id)}|h" aria-label="Head">${Object.keys(PH).map(k=>`<option value="${k}" ${k===r.h?"selected":""}>${esc(PH[k][0])}</option>`).join("")}</select> <select data-ach="itrPSet" data-x="${esc(r.a.id)}|who" aria-label="Belongs to">${ppl.map(q=>`<option value="${q}" ${q===P?"selected":""}>${esc(TITLE(q))}</option>`).join("")}<option value="-">Nobody here</option></select>`:(sa?` <button type="button" class="btn small" data-set="itr.pedit=${esc(r.a.id)}">Change</button>`:"");
  const inc=`<section class="panel"><h2>Income Of ${esc(TITLE(P))}</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Head</th><th>Ledger</th><th class="num">Amount</th><th>Goes To</th><th>Why Here</th></tr></thead><tbody>
   ${R.rows.sort((x,y)=>Object.keys(PH).indexOf(x.h)-Object.keys(PH).indexOf(y.h)).map(r=>`<tr><td>${esc(PH[r.h][0])}</td><td>${lnk(r)}</td><td class="num">${am(r)}</td><td class="hint">${esc(PH[r.h][1])}</td><td class="hint">${esc(r.how)}${edit(r)}</td></tr>`).join("")||'<tr><td colspan="5" class="muted">No income found in the books for this person this year.</td></tr>'}</tbody></table></div>
   <p class="hint" style="margin:6px 8px">Accounts held: ${R.banks.map(b=>J.ledLink(b.id,b.name,R.fs,R.to)).join(", ")||"none"}. Household spending from these accounts is not a tax item and is left out.</p></section>`;
  const std={nw:Math.min(R.pen,75000),old:Math.min(R.pen,50000)};let st=R.st,lt=R.lt;if(st<0){lt+=st;st=0}const cfl=[];if(lt<0){cfl.push("Capital loss of ₹"+inr0(-lt)+" is carried forward");lt=0}if(R.spec<0)cfl.push("Intraday loss of ₹"+inr0(-R.spec)+" is carried forward");const I={normal:Math.max(0,R.bus)+R.pen+R.int+R.os+Math.min(0,R.bus)+Math.max(0,R.spec),st,lt,prepaid:0,std,d80:Math.min(R.int,10000),lab:(R.rows.some(r=>r.h==="p_bus")?"Commission less refunded, pension, interest, dividend":"Pension, interest, dividend")+(R.spec>0?", intraday":""),preNote:"Not in the books: take TDS from the 26AS"};
  const form=R.spec||R.st||R.lt?"ITR-3 (intraday share trading is speculative business; share gains go in Schedule CG)":R.bus>0.5||R.rows.some(r=>r.h==="p_bus")?"ITR-3 (commission is business income and section 58 is not open for commission)":"ITR-1 (pension, interest and dividend only)";
  const miss=["TDS deducted (commission, dividend, interest, pension) is not in the books: take it from the 26AS / AIS."];if(R.rows.some(r=>r.h==="p_bus"))miss.push("Commission is booked as received in the bank, after TDS: the gross amount is on the LIC statement.");
  if(R.exp>0.5){const I2={...I,normal:I.normal+R.exp};const a=taxCalc(I,"nw"),b=taxCalc(I2,"nw");miss.unshift(`Commission refunded to clients ₹${inr0(R.exp)}: rebating insurance commission to clients is barred (Insurance Act, section 41), so the deduction may not be allowed. With it, income at slab rates is ₹${inr0(a.normal)} (tax ₹${inr0(a.due)}); without it, ₹${inr0(b.normal)} (tax ₹${inr0(b.due)}), new regime. Her CA decides.`)}
  if(R.ann)miss.push("Pension from a government scheme: taxed under Other sources with no standard deduction. Bank credits read 'Credit Through PFMS' (central government payment system).");
  for(const r of R.rows)if(r.a.itrNote)miss.push(r.a.name+": "+r.a.itrNote);
  if(R.pen)miss.push("Pension: from a former employer gets the ₹75,000 standard deduction (new regime); family pension gets a third, up to ₹25,000. The estimate uses the first.");if(R.ex)miss.push("Gifts and government scheme money are treated as not taxable (gifts from relatives, or up to ₹50,000 a year from others).");if(R.ref)miss.push("The tax refund is not income; the interest on it is (on the refund order).");
  const head=`<section class="panel"><h2>Which Form · ${esc(TITLE(P))}</h2><div class="pb"><p style="margin:0 0 6px">Reading of the books: <b>${form}</b>. The CA confirms the form.</p><ul style="margin:0;padding-left:18px">${miss.map(m=>`<li>${esc(m)}</li>`).join("")}</ul></div></section>`;
  return `<div class="filters">${J.fld?J.fld("Tax year",`<select data-ui="itr.fy" aria-label="Tax year">${fyOpts(U.fy)}</select>`):""}${whoSel(U)}<span class="hint">${esc(R.F.label)} · to ${J.fmtDate(R.to)}${R.to<R.F.end?" (year not over)":""}</span>
   <button class="btn small" data-a="itrPrint">Print</button><button class="btn small w" data-a="itrDrive" title="Saves a PDF of this report to the private JCGG ITR folder in the app's Google Drive; older copies stay">Save to Drive</button></div>
   <p class="hint" style="margin:0 0 8px"><b>Working summary for the CA, not a filed return.</b> Tax year ${ty}, ${esc(TITLE(P))}'s own income from the Family books. Seen only by the Super Admin and logins with the Family right.</p>
   <div class="grid2">${head}${taxPanel(I,R,cfl.concat(R.chg||R.mi?["Share charges and margin interest are not deducted here; brokerage on delivery trades reduces the gains once split from the contract notes."]:[]).concat(["Old regime column counts the savings interest deduction up to ₹10,000; other deductions (insurance, medical) are for the CA to add."]))}</div>${inc}`}
J.act("itrPSet",async el=>{if(J.myRole()!=="Super Admin")return;const [id,f]=el.dataset.x.split("|");const U=J.ui("itr",{});const doc=J.get("meta","itrmap")||{id:"itrmap",m:{}};const p={...(doc.p||{})};const a=J.get("accounts",id);
  const cur=p[id]||{who:U.who,h:pDflt(a)};const nx={...cur,[f]:el.value};p[id]=nx;await J.safe(()=>J.store.put("meta",{...doc,id:"itrmap",p}),"Saved");U.pedit="";J.render()});
J._itrP={pCompute,people,famBanks,shareVia,famCan};

// ---- the year's figures ----
function compute(fs){const F=fyOf(fs),T=today();const to=F.end<T?F.end:T,prev=addDays(fs,-1);
  const rows={},led=[],fam={close:0},od=r2(J.allRaw("accounts").reduce((s,a)=>s+(+a.opening||0),0));
  const add=(h,d,id,v)=>{const r=rows[h]??={j:0,m:0,ids:[]};r[d==="mkj"?"m":"j"]=r2(r[d==="mkj"?"m":"j"]+v);if(Math.abs(v)>0.004&&!r.ids.includes(id))r.ids.push(id)};
  const capRows=[];let capOpen=0,netOpen=0,famMv=0,famOS=0;const FB=famBanks();
  for(const a of J.allRaw("accounts")){const d=J.divOf(a);const close=J.balanceOf(a.id,to);if(d==="fam"){fam.close=r2(fam.close+close);const fm=J.movement(a.id,fs,to);famMv=r2(famMv+fm.dr-fm.cr);continue}
    const open=J.balanceOf(a.id,prev),mv=J.movement(a.id,fs,to);if(Math.abs(open)<0.005&&Math.abs(close)<0.005&&!mv.dr&&!mv.cr)continue;
    const h=headOf(a,close),g=H[h][0];led.push({a,d,h,open,close,mv,def:dflt(a,close),own:mapDoc()[a.id]});
    if(PL.has(g)){let v=r2(mv.dr-mv.cr);if(g==="os"){const fsh=shareVia(a.id,FB,fs,to).inn;if(fsh>0.004){add("nt_fam",d,a.id,-fsh);v=r2(v+fsh);famOS=r2(famOS+fsh)}}add(h,d,a.id,v);capOpen=r2(capOpen-open)}
    else if(g==="cap"){capOpen=r2(capOpen-open);capRows.push({a,d,mv})}
    else{add(h,d,a.id,close);netOpen=r2(netOpen+open)}}
  const V=h=>{const r=rows[h];return r?r2(r.j+r.m):0};
  // stock: the month-end valuation journal credits Kitchen Purchases, so purchases are shown gross with opening / closing stock beside them
  const stk=led.filter(x=>x.h==="a_stock");const stO=r2(stk.reduce((s,x)=>s+x.open,0)),stC=r2(stk.reduce((s,x)=>s+x.close,0));
  // fixed assets register: book (SLM) and income-tax (WDV block rates) depreciation
  const reg=J.allRaw("assets").filter(x=>!(x.disposed?.date&&x.disposed.date<fs));let dBook=0,dTax=0,accPrior=0;const blocks={};
  for(const x of reg){if(!x.date||x.date>to)continue;const b=J.depFor(x,fs,"book"),t=J.depFor(x,fs,"tax");dBook+=b.dep;dTax+=t.dep;if(x.date<fs)accPrior+=(+x.cost||0)-b.open;
    const rate=+x.rate||({"POS terminals & computers":40,"Furniture & fixtures":10,"Electrical installations":10,"Interiors & leasehold":10}[x.cat])||15;const bk=blocks[rate]??={open:0,add:0,dep:0,close:0,n:0};bk.open+=t.open;bk.add+=t.add;bk.dep+=t.dep;bk.close+=t.close;bk.n++}
  dBook=r2(dBook);dTax=r2(dTax);accPrior=r2(accPrior);const regCost=r2(reg.reduce((s,x)=>s+(+x.cost||0),0));
  // P&L
  const cr=Object.keys(H).filter(h=>H[h][0]==="cr"),dr=Object.keys(H).filter(h=>H[h][0]==="dr");
  const rev=r2(-cr.reduce((s,h)=>s+V(h),0)),exp=r2(dr.reduce((s,h)=>s+V(h),0));
  const pbd=r2(rev-exp),np=r2(pbd-dBook);const os=r2(-["os_sb","os_int","os_div","os_oth"].reduce((s,h)=>s+V(h),0)),nt=r2(-["nt_cash","nt_fam","nt_gift"].reduce((s,h)=>s+V(h),0)),per=V("per");const cgK=["spec","cg_st","cg_lt","cg_chg","inv_exp"],cg=r2(-cgK.reduce((s,h)=>s+V(h),0));
  // capital account: owner-tagged entries split by type
  /* opening capital = net assets on the first day (assets less liabilities of the JCGG and MKJ books), so opening balances that were never paired with capital still land in capital */
  const cap={open:r2(netOpen-accPrior),fam:r2(-famMv),inT:{},outT:{},inO:0,outO:0};
  for(const c of capRows){if(c.a.owner&&J.ownTotals){const t=J.ownTotals(c.a.id,fs,to);for(const [k,x] of Object.entries(t)){if(x.cr)cap.inT[k]=r2((cap.inT[k]||0)+x.cr);if(x.dr)cap.outT[k]=r2((cap.outT[k]||0)+x.dr)}}
    else{cap.inO=r2(cap.inO+c.mv.cr);cap.outO=r2(cap.outO+c.mv.dr)}}
  const sumO=o=>r2(Object.values(o).reduce((s,v)=>s+v,0));
  cap.close=r2(cap.open+sumO(cap.inT)+cap.inO+nt+np+os+cg-sumO(cap.outT)-cap.outO-per+cap.fam);
  // section 58: restaurant receipts by mode
  const mode={cash:0,dig:0,credit:0};for(const x of led.filter(l=>l.h==="r_sales"))for(const p of J.D.post?.get(x.a.id)||[]){if(p.date<fs||p.date>to||!p.cr)continue;
    const ls=p.v.lines||[];const K=id=>J.get("accounts",id)?.kind;const tot=ls.reduce((s,l)=>s+(+l.cr||0),0)||p.cr;const sh=p.cr/tot;
    const c=ls.filter(l=>K(l.a)==="cash").reduce((s,l)=>s+(+l.dr||0),0)*sh,cu=ls.filter(l=>K(l.a)==="customer").reduce((s,l)=>s+(+l.dr||0),0)*sh;const c1=Math.min(p.cr,c),cu1=Math.min(p.cr-c1,cu);mode.cash+=c1;mode.credit+=cu1;mode.dig+=p.cr-c1-cu1}
  for(const k in mode)mode[k]=r2(mode[k]);const turn=r2(mode.cash+mode.dig+mode.credit);const presum=r2(mode.dig*0.06+(mode.cash+mode.credit)*0.08);
  // cash payments over ₹10,000 to one party in a day (disallowed for business expenses)
  const big={};for(const v of J.D.vs||[]){if(v.date<fs||v.date>to)continue;const ls=v.lines||[];const cashCr=ls.filter(l=>J.get("accounts",l.a)?.kind==="cash").reduce((s,l)=>s+(+l.cr||0),0);if(cashCr<=10000)continue;
    if(!ls.some(l=>{const a=J.get("accounts",l.a);return a&&l.dr&&(["expense","vendor","staff"].includes(a.kind))&&J.divOf(a)!=="fam"&&H[headOf(a,0)][0]!=="per"}))continue;const k=v.date+"|"+(v.party||"");(big[k]??={amt:0,vs:[]}).amt+=cashCr;big[k].vs.push(v)}
  const bigL=Object.values(big).filter(x=>x.amt>10000);const bigA=r2(bigL.reduce((s,x)=>s+x.amt,0));
  const biz=r2(np+dBook-dTax+bigA);
  // balance sheet
  const bs=g=>Object.keys(H).filter(h=>H[h][0]===g&&rows[h]);const sideL=bs("bl"),sideA=bs("ba");
  const totL=r2(-sideL.reduce((s,h)=>s+V(h),0)),totA=r2(sideA.reduce((s,h)=>s+V(h),0)-accPrior-dBook);const diff=r2(totA-totL-cap.close);
  const trades=(J.D.vs||[]).filter(v=>v.date>=fs&&v.date<=to&&v.type==="invest").length;
  return {famOS,cg,cgK,F,fs,to,rows,led,V,stO,stC,dBook,dTax,accPrior,regCost,blocks,reg,rev,exp,pbd,np,os,nt,per,cap,sumO,mode,turn,presum,bigL,bigA,biz,sideL,sideA,totL,totA,diff,fam,od,trades}}

// ---- view ----
const amt=(R,h,which)=>{const r=R.rows[h];if(!r)return "";const v=which==="j"?r.j:which==="m"?r.m:r2(r.j+r.m);if(Math.abs(v)<0.005)return "";
  const ids=r.ids.filter(id=>which==="t"||(J.divOf(J.get("accounts",id))==="mkj")===(which==="m"));
  return ids.length===1?J.ledAmt(ids[0],J.bal(v),R.fs,R.to):`<button type="button" class="linkbtn" data-a="itrHead" data-x="${h}|${which}" title="${ids.length} ledgers — open the list">${J.bal(v)}</button>`};
const hrow=(R,h,sign)=>{const r=R.rows[h];if(!r)return "";return `<tr><td>${esc(H[h][1])}</td><td class="num">${amt(R,h,"j")}</td><td class="num">${amt(R,h,"m")}</td><td class="num"><b>${amt(R,h,"t")}</b></td><td class="hint">${esc(H[h][2])}</td></tr>`};
const crow=(l,v,note,b)=>`<tr><td>${b?"<b>"+esc(l)+"</b>":esc(l)}</td><td class="num" colspan="3">${b?"<b>"+J.bal(v)+"</b>":J.bal(v)}</td><td class="hint">${esc(note||"")}</td></tr>`;
const th=`<thead><tr><th>Head</th><th class="num">JCGG</th><th class="num">MKJ</th><th class="num">Total</th><th>Goes To</th></tr></thead>`;
const sec=(t)=>`<tr><td colspan="5" style="font-weight:700;color:var(--bahi);font-size:11.5px;letter-spacing:.06em;text-transform:uppercase">${esc(t)}</td></tr>`;
function fyOpts(cur){const out=[];let d=fyOf(today()).start;const first=fyOf((J.bookFrom?.()||"2026-04")+"-01").start;while(d>=first&&out.length<8){out.push(d);d=fyOf(addDays(d,-1)).start}
  return out.map(f=>{const F=fyOf(f);return `<option value="${f}" ${f===cur?"selected":""}>Tax year ${F.y}-${String(F.y+1).slice(2)}</option>`}).join("")}
function vMap(R){const opts=h=>Object.keys(H).map(k=>`<option value="${k}" ${k===h?"selected":""}>${esc(H[k][1])}</option>`).join("");const sa=J.myRole()==="Super Admin";
  const L=R.led.slice().sort((x,y)=>Object.keys(H).indexOf(x.h)-Object.keys(H).indexOf(y.h)||x.a.name.localeCompare(y.a.name));
  return `<section class="panel"><h2>Ledger Mapping · ${L.length} Ledgers</h2><p class="hint" style="margin:0 8px 6px">Each ledger's ITR head. The app picks one from the ledger's kind, category and name; ${sa?"change any row and it is saved for every year":"only the Super Admin can change them"}. Family ledgers are kept out.</p><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Ledger</th><th>Division</th><th class="num">This Year / Balance</th><th>ITR Head</th></tr></thead><tbody>
  ${L.map(x=>{const g=H[x.h][0];const v=PL.has(g)?r2(x.mv.dr-x.mv.cr):x.close;return `<tr><td>${J.ledLink(x.a.id,x.a.name,R.fs,R.to)}</td><td>${x.d==="mkj"?"MKJ":"JCGG"}</td><td class="num">${J.bal(v)}</td><td>${sa&&J.ui("itr",{}).edit===x.a.id?`<select data-ach="itrMapSet" data-x="${esc(x.a.id)}" aria-label="ITR head of ${esc(x.a.name)}">${opts(x.h)}</select>`:`${esc(H[x.h][1])}${sa?` <button type="button" class="btn small" data-set="itr.edit=${esc(x.a.id)}">Change</button>`:""}`}${x.own&&x.own!==x.def?` <span class="chip" title="Default: ${esc(H[x.def][1])}">Your choice</span>`:""}</td></tr>`}).join("")}</tbody></table></div></section>`}
J.itrReport=()=>{if(!J.itrCan())return `<p class="hint">The ITR report holds MKJ figures, so only the Super Admin or a login given the MKJ division sees it.</p>`;
  const U=J.ui("itr",{fy:fyOf(today()).start,map:false});if(U.who&&famCan()&&people().includes(U.who))return pView(U);const R=compute(U.fy);const fy=R.F,ty=fy.y+"-"+String(fy.y+1).slice(2);
  const cashPct=R.turn?R.mode.cash/R.turn*100:0,limit=cashPct<=5?3e7:2e7,comm=-(R.V("r_comm"));
  const miss=[];if(R.V("e_rev"))miss.push(`To review ledgers hold ${J.bal(R.V("e_rev"))}: map them in Ledger mapping`);if(R.V("a_susp"))miss.push(`Suspense holds ${J.bal(R.V("a_susp"))}: classify before filing`);
  if(!R.stO&&fy.start<=(J.bookFrom?.()||"2026-04")+"-01")miss.push("Opening stock on "+J.fmtDate(fy.start)+" is not in the books: give the CA the counted stock value");
  const invNow=J.D.inv?.total;if(invNow&&Math.abs(invNow-R.stC)>1&&R.to===today())miss.push(`Inventory shows stock of ₹${inr0(invNow)} today, the books last valued ₹${inr0(R.stC)}: post the month-end stock valuation`);
  const faL=R.rows.a_fa?r2(R.rows.a_fa.j+R.rows.a_fa.m):0;if(Math.abs(faL-R.regCost)>1)miss.push(`Asset ledgers ₹${inr0(faL)} vs asset register ₹${inr0(R.regCost)}: depreciation covers only assets in the register`);
  if(Math.abs(R.diff)>1)miss.push(`Balance sheet differs by ${J.bal(R.diff)}: an entry points to a deleted ledger, or depreciation is uneven`);
  const rate=k=>R.blocks[k];
  const form=`<section class="panel"><h2>Which Form</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Check</th><th class="num">Books</th><th>Reading</th></tr></thead><tbody>
   <tr><td>Commission / brokerage income</td><td class="num">${J.bal(-comm)}</td><td>${comm>0.5?"Section 58 (presumptive) is not open for commission income, so it points to <b>ITR-3</b> with books":"None this year"}</td></tr>
   <tr><td>Restaurant turnover · Cash ${cashPct.toFixed(1)}%</td><td class="num">₹${inr(R.turn)}</td><td>Within the section 58 limit of ₹${limit===3e7?"3":"2"} crore${cashPct<=5?" (cash up to 5%)":""}: ${R.turn<=limit?"Yes":"No"}</td></tr>
   <tr><td>Section 58 income (6% digital, 8% cash and credit)</td><td class="num">₹${inr(R.presum)}</td><td>Book profit of the business is ${J.bal(-R.np)}; declaring less than 6% / 8% needs books and audit when income is above the basic exemption</td></tr>
   <tr><td>Tax audit (section 63)</td><td class="num">₹${inr(R.turn+Math.max(0,comm))}</td><td>${R.turn+comm>(cashPct<=5?1e8:1e7)?"Turnover is above the audit limit":"Below ₹1 crore (₹10 crore when cash is up to 5%): not needed on turnover"}</td></tr>
   <tr><td>Share trades in the year</td><td class="num">${R.trades}</td><td>${R.trades?"Capital gains need Schedule CG (ITR-3)":"No trade vouchers this year"}</td></tr></tbody></table></div>
   <p class="hint" style="margin:6px 8px">Reading of the books only. The CA confirms the form.</p></section>`;
  const pl=`<section class="panel"><h2>Profit &amp; Loss · Business</h2><div class="tbl-wrap"><table class="sheet">${th}<tbody>${sec("Revenue")}${["r_sales","r_comm","r_oth"].map(h=>hrow(R,h)).join("")}
   ${crow("Total revenue",-R.rev,"",1)}${sec("Expenses")}${crow("Opening stock",R.stO,R.stO?"Stock ledger at the start of the year":"Not in the books")}${R.rows.e_purch?`<tr><td>${esc(H.e_purch[1])} — gross</td><td class="num" colspan="3">${J.bal(r2(R.V("e_purch")+R.stC-R.stO))}</td><td class="hint">Purchase ledgers ${amt(R,"e_purch","t")} + stock valued</td></tr>`:""}${crow("Less closing stock",-R.stC,"Stock ledger (month-end valuation)")}
   ${Object.keys(H).filter(h=>H[h][0]==="dr"&&h!=="e_purch").map(h=>hrow(R,h)).join("")}${crow("Total expenses",R.exp,"Before depreciation",1)}${crow("Profit before depreciation",-R.pbd,"",1)}
   ${crow("Depreciation as per books (asset register, SLM)",R.dBook,"Not posted in the books; from Fixed Assets")}${crow(R.np>=0?"Net profit":"Net loss",-R.np,"P&L · Net profit",1)}</tbody></table></div></section>`;
  const bp=`<section class="panel"><h2>Schedule BP · Profit From Business</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Step</th><th class="num">Amount</th><th>From</th></tr></thead><tbody>
   <tr><td>Net profit as per P&amp;L</td><td class="num">${J.bal(-R.np)}</td><td class="hint">Above</td></tr><tr><td>Add depreciation as per books</td><td class="num">${J.bal(R.dBook)}</td><td class="hint">Fixed Assets register</td></tr>
   <tr><td>Less depreciation allowable (Schedule DEP)</td><td class="num">${J.bal(-R.dTax)}</td><td class="hint">Income-tax WDV block rates</td></tr>
   <tr><td>Add cash payments over ₹10,000 to one party in a day</td><td class="num">${R.bigL.length?`<button type="button" class="linkbtn" data-a="itrBig">${J.bal(R.bigA)}</button>`:J.bal(0)}</td><td class="hint">${R.bigL.length} found in cash book</td></tr>
   <tr><td><b>Profit from business</b></td><td class="num"><b>${J.bal(-R.biz)}</b></td><td class="hint">Schedule BP</td></tr></tbody></table></div>
   <h3 class="ph" style="margin:10px 8px 4px">Schedule DEP · Blocks</h3><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Block Rate</th><th class="num">Assets</th><th class="num">Opening WDV</th><th class="num">Additions</th><th class="num">Depreciation</th><th class="num">Closing WDV</th></tr></thead><tbody>
   ${Object.keys(R.blocks).sort((a,b)=>a-b).map(k=>{const b=rate(k);return `<tr><td>${k}%</td><td class="num">${b.n}</td><td class="num">${inr(b.open)}</td><td class="num">${inr(b.add)}</td><td class="num">${inr(b.dep)}</td><td class="num">${inr(b.close)}</td></tr>`}).join("")||'<tr><td colspan="6" class="muted">No assets in the register.</td></tr>'}</tbody></table></div></section>`;
  const s58=`<section class="panel"><h2>Section 58 · Restaurant Receipts (ITR-4 Sugam)</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Received By</th><th class="num">Turnover</th><th class="num">Rate</th><th class="num">Presumed Income</th></tr></thead><tbody>
   <tr><td>Bank, UPI, cards, aggregators</td><td class="num">${inr(R.mode.dig)}</td><td class="num">6%</td><td class="num">${inr(R.mode.dig*0.06)}</td></tr><tr><td>Cash</td><td class="num">${inr(R.mode.cash)}</td><td class="num">8%</td><td class="num">${inr(R.mode.cash*0.08)}</td></tr>
   <tr><td>On credit (customer ledgers)</td><td class="num">${inr(R.mode.credit)}</td><td class="num">8%</td><td class="num">${inr(R.mode.credit*0.08)}</td></tr></tbody><tfoot><tr><td>Total</td><td class="num">${inr(R.turn)}</td><td></td><td class="num">${inr(R.presum)}</td></tr></tfoot></table></div>
   <p class="hint" style="margin:6px 8px">Digital receipts get 6% only if received by the return due date; credit sales paid by UPI later move to 6%.</p></section>`;
  const os=`<section class="panel"><h2>Schedule OS · Other Sources And Non-Income Receipts</h2><div class="tbl-wrap"><table class="sheet">${th}<tbody>${["os_sb","os_int","os_div","os_oth"].map(h=>hrow(R,h)).join("")||'<tr><td colspan="5" class="muted">None</td></tr>'}${crow("Total other sources",-R.os,"Schedule OS",1)}
   ${R.famOS?crow("Interest credited into family members' accounts",-R.famOS,"Moved below: their income, in their own report"):""}${sec("Not taxable / not his income")}${["nt_cash","nt_fam","nt_gift"].map(h=>hrow(R,h)).join("")}</tbody></table></div></section>`;
  const cgT=`<section class="panel"><h2>Shares · Intraday And Capital Gains</h2><div class="tbl-wrap"><table class="sheet">${th}<tbody>${R.cgK.map(h=>hrow(R,h)).join("")||'<tr><td colspan="5" class="muted">No share-trading ledgers this year.</td></tr>'}${crow("Net result of share trading",-R.cg,"Capital account",1)}${R.rows.a_tds?crow("TDS credit (tax already paid)",R.V("a_tds"),"Taxes paid · match with 26AS",1):""}</tbody></table></div><p class="hint" style="margin:6px 8px">Intraday (same-day buy and sell) is speculative business; delivery sales held up to 12 months are STCG, over 12 months LTCG. STT is not deductible from capital gains; split it out of the charges from the contract notes.</p></section>`;
  const C=R.cap,ci=(k,l)=>C.inT[k]?`<tr><td>${l}</td><td class="num">${J.bal(-C.inT[k])}</td><td class="hint">Manoj Joshi — Capital · ${k}</td></tr>`:"",co=(k,l)=>C.outT[k]?`<tr><td>${l}</td><td class="num">${J.bal(C.outT[k])}</td><td class="hint">Manoj Joshi — Capital · ${k}</td></tr>`:"";const oc=J.ownerCap?.();
  const capT=`<section class="panel"><h2>Proprietor's Capital Account</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th>Line</th><th class="num">Amount</th><th>From</th></tr></thead><tbody>
   <tr><td>Opening balance ${J.fmtDate(R.fs)}</td><td class="num">${J.bal(-C.open)}</td><td class="hint">Net assets on the first day${R.accPrior?" less earlier depreciation":""}</td></tr>
   ${ci("Cash in","Capital introduced — cash")}${ci("Online in","Capital introduced — online")}${ci("Other","Capital introduced — other")}${C.inO?`<tr><td>Other capital ledgers — credits</td><td class="num">${J.bal(-C.inO)}</td><td class="hint">Other capital ledgers</td></tr>`:""}
   ${R.nt?`<tr><td>Money received that is not income</td><td class="num">${J.bal(-R.nt)}</td><td class="hint">Cashback, family money, gifts</td></tr>`:""}<tr><td>Add net profit of the business</td><td class="num">${J.bal(-R.np)}</td><td class="hint">P&amp;L</td></tr><tr><td>Add income from other sources</td><td class="num">${J.bal(-R.os)}</td><td class="hint">Schedule OS</td></tr>${R.cg?`<tr><td>Add net result of share trading</td><td class="num">${J.bal(-R.cg)}</td><td class="hint">Intraday and capital gains</td></tr>`:""}
   ${co("Cash out","Drawings — cash")}${co("Online out","Drawings — online")}${co("Other","Drawings — other")}${C.outO?`<tr><td>Other capital ledgers — debits</td><td class="num">${J.bal(C.outO)}</td><td class="hint">Drawings, personal purchases</td></tr>`:""}
   ${R.per?`<tr><td>Personal and household spending</td><td class="num">${amt(R,"per","t")}</td><td class="hint">MKJ personal heads (drawings)</td></tr>`:""}
   ${C.fam?`<tr><td>Money with Family accounts (net)</td><td class="num">${J.bal(-C.fam)}</td><td class="hint">Family ledgers kept out: paid for family is drawings</td></tr>`:""}
   <tr><td><b>Closing balance ${J.fmtDate(R.to)}</b></td><td class="num"><b>${J.bal(-C.close)}</b></td><td class="hint">Balance sheet · Proprietor's capital</td></tr></tbody></table></div>${oc?`<p class="hint" style="margin:6px 8px">Types come from ${J.ledLink(oc.id,oc.name,R.fs,R.to)} (Cash out, Cash in, Online in).</p>`:""}</section>`;
  const bsT=`<section class="panel"><h2>Balance Sheet · ${J.fmtDate(R.to)}</h2><div class="tbl-wrap"><table class="sheet">${th}<tbody>${sec("Sources of funds")}
   ${crow("Proprietor's capital",-C.close,"BS · Proprietor's fund",1)}${R.sideL.map(h=>hrow(R,h)).join("")}${crow("Total sources",-(R.totL+C.close),"",1)}
   ${sec("Application of funds")}${R.sideA.map(h=>hrow(R,h)).join("")}${R.dBook||R.accPrior?crow("Less depreciation to date",-(R.dBook+R.accPrior),"Fixed Assets register"):""}${crow("Total application",R.totA,"",1)}
   ${Math.abs(R.diff)>1?crow("Difference",R.diff,"See Missing Or To Check"):""}</tbody></table></div></section>`;
  const spec=-R.V("spec"),cst=-R.V("cg_st"),clt=-R.V("cg_lt");let st=cst,lt=clt;if(st<0){lt=lt+st;st=0}const cf=[];if(lt<0){cf.push("Capital loss of ₹"+inr0(-lt)+" is carried forward");lt=0}if(spec<0)cf.push("Intraday (speculative) loss of ₹"+inr0(-spec)+" is carried forward");
  const pre=r2(R.led.filter(x=>x.h==="a_tds").reduce((s,x)=>s+x.mv.dr,0));const nrm=R.biz+R.os+Math.max(0,spec);if(nrm<0)cf.push("Business loss of ₹"+inr0(-nrm)+" is carried forward");
  const taxT=taxPanel({normal:Math.max(0,nrm),st,lt,prepaid:pre,std:{},lab:"Business + intraday + other sources",preNote:"TDS ledgers this year (match the 26AS)"},R,cf.concat(["Share charges and margin interest are not deducted here; brokerage on delivery trades reduces the gains once split from the contract notes."]));
  const missT=`<section class="panel"><h2>Missing Or To Check</h2><div class="pb">${miss.length?`<ul style="margin:0;padding-left:18px">${miss.map(m=>`<li>${m}</li>`).join("")}</ul>`:'<p class="muted" style="margin:0">Nothing missing.</p>'}</div></section>`;
  return `<div class="filters">${J.fld?J.fld("Tax year",`<select data-ui="itr.fy" aria-label="Tax year">${fyOpts(U.fy)}</select>`):""}${whoSel(U)}<span class="hint">${esc(fy.label)} · to ${J.fmtDate(R.to)}${R.to<fy.end?" (year not over)":""}</span>
   <button class="btn small" data-set="itr.map=${U.map?"":"1"}" aria-pressed="${!!U.map}">Ledger mapping</button><button class="btn small" data-a="itrCsv">Export CSV</button><button class="btn small" data-a="itrPrint">Print</button><button class="btn small w" data-a="itrDrive" title="Saves a PDF of this report to the private JCGG ITR folder in the app's Google Drive; older copies stay">Save to Drive</button></div>
   <p class="hint" style="margin:0 0 8px"><b>Working summary for the CA, not a filed return.</b> Tax year ${ty} under the Income-tax Act 2025, from the JCGG and MKJ books (one sole proprietorship); Personal (Family) ledgers kept out. Every figure opens its ledger.</p>
   ${U.map?vMap(R):""}<div class="grid2">${form}${missT}</div>${pl}<div class="grid2">${bp}${s58}</div><div class="grid2">${capT}${os}</div><div class="grid2">${cgT}${taxT}</div>${bsT}`};

// ---- actions ----
J.act("itrMapSet",async el=>{if(J.myRole()!=="Super Admin")return;const id=el.dataset.x,h=el.value;const a=J.get("accounts",id);const m={...mapDoc()};if(a&&h===dflt(a,J.balanceOf(id)))delete m[id];else m[id]=h;
  await J.safe(()=>J.store.put("meta",{id:"itrmap",m}),"ITR head saved");J.ui("itr",{}).edit="";J.render()});
J.act("itrHead",el=>{const [h,which]=el.dataset.x.split("|");const U=J.ui("itr",{});const R=compute(U.fy||fyOf(today()).start);const g=H[h][0];
  const L=R.led.filter(x=>x.h===h&&(which==="t"||(x.d==="mkj")===(which==="m")));
  J.drawer({title:H[h][1],wide:true,submit:"Close",onSubmit:()=>{},body:`<div class="tbl-wrap"><table class="sheet"><thead><tr><th>Ledger</th><th>Division</th><th class="num">Amount</th></tr></thead><tbody>${L.map(x=>{const v=PL.has(g)?r2(x.mv.dr-x.mv.cr):x.close;return `<tr><td>${J.ledLink(x.a.id,x.a.name,R.fs,R.to)}</td><td>${x.d==="mkj"?"MKJ":"JCGG"}</td><td class="num">${J.ledAmt(x.a.id,J.bal(v),R.fs,R.to)}</td></tr>`}).join("")}</tbody></table></div>`})});
J.act("itrBig",()=>{const U=J.ui("itr",{});const R=compute(U.fy||fyOf(today()).start);
  J.drawer({title:"Cash payments over ₹10,000 in a day",wide:true,submit:"Close",onSubmit:()=>{},body:`<div class="tbl-wrap"><table class="sheet"><thead><tr><th>Date</th><th>Entry</th><th>Narration</th><th class="num">Cash</th></tr></thead><tbody>${R.bigL.flatMap(x=>x.vs).map(v=>`<tr><td>${J.fmtDate(v.date)}</td><td class="mono">${J.vPop?`<button type="button" class="linkbtn" data-a="gsV" data-x="${esc(v.id)}">${esc(v.no||"")}</button>`:esc(v.no||"")}</td><td>${esc((v.narr||"").slice(0,80))}</td><td class="num">${inr((v.lines||[]).filter(l=>J.get("accounts",l.a)?.kind==="cash").reduce((s,l)=>s+(+l.cr||0),0))}</td></tr>`).join("")}</tbody></table></div><p class="hint">Business expenses paid in cash above ₹10,000 to one person in a day are not allowed as a deduction (rent, salary and supplier bills included). Check each with the CA.</p>`})});
const csvRows=R=>{const out=[["Section","Head","JCGG","MKJ","Total","Goes to"]];const S=(s,hs)=>hs.forEach(h=>{const r=R.rows[h];if(r)out.push([s,H[h][1],r.j,r.m,r2(r.j+r.m),H[h][2]])});
  S("P&L revenue (Cr -)",["r_sales","r_comm","r_oth"]);out.push(["P&L","Opening stock","","",R.stO,""],["P&L","Closing stock","","",R.stC,""]);S("P&L expenses (Dr +)",Object.keys(H).filter(h=>H[h][0]==="dr"));
  out.push(["P&L","Depreciation as per books","","",R.dBook,""],["P&L","Net profit (Cr -)","","",-R.np,""],["Schedule BP","Depreciation allowable","","",R.dTax,""],["Schedule BP","Cash payments over 10,000","","",R.bigA,""],["Schedule BP","Profit from business (Cr -)","","",-R.biz,""]);
  out.push(["Section 58","Digital receipts","","",R.mode.dig,"6%"],["Section 58","Cash receipts","","",R.mode.cash,"8%"],["Section 58","Credit sales","","",R.mode.credit,"8%"],["Section 58","Presumed income","","",R.presum,""]);
  S("Other sources (Cr -)",["os_sb","os_int","os_div","os_oth"]);S("Not income (Cr -)",["nt_cash","nt_fam","nt_gift"]);S("Shares (Cr - gain)",R.cgK);S("Taxes paid (Dr +)",["a_tds"]);S("Drawings (Dr +)",["per"]);
  out.push(["Capital","Opening (Cr -)","","",-R.cap.open,""]);for(const [k,v] of Object.entries(R.cap.inT))out.push(["Capital","Introduced · "+k,"","",-v,""]);for(const [k,v] of Object.entries(R.cap.outT))out.push(["Capital","Drawings · "+k,"","",v,""]);out.push(["Capital","Family accounts net (Cr -)","","",-R.cap.fam,""]);out.push(["Capital","Closing (Cr -)","","",-R.cap.close,""]);
  S("Balance sheet sources (Cr -)",R.sideL);S("Balance sheet application (Dr +)",R.sideA);out.push(["Balance sheet","Depreciation to date","","",-(R.dBook+R.accPrior),""],["Balance sheet","Difference","","",R.diff,""]);return out};
J.act("itrCsv",()=>{const U=J.ui("itr",{});const R=compute(U.fy||fyOf(today()).start);J.saveFile("itr-heads-"+R.F.label.replace(/\s+/g,"-")+"-to-"+R.to+".csv",J.toCSV(csvRows(R)))});
J.act("itrPrint",()=>{const h=document.querySelector("#itr-wrap")?.innerHTML||"";J.printDoc("ITR heads",`<h1>${esc(J.settings().business||"JCGG")} — ITR heads</h1>${h}`,true)});
/* Save to Drive: PDF of the report (A4 landscape, tables drawn with jsPDF autoTable, Dr blue / Cr red) into the private "JCGG ITR" folder of the app's Drive account, named by tax year and date; each press adds a copy */
const lib=(src,ok)=>ok()?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement("script");s.src=src;s.onload=()=>ok()?res():rej(new Error("PDF maker did not load"));s.onerror=()=>rej(new Error("PDF maker could not be loaded"));document.head.appendChild(s)});
J.itrPdfName=(fyStart,d,who)=>{const F=fyOf(fyStart);const M=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];return "ITR-heads-"+(who?TITLE(who).replace(/\s+/g,"-")+"-":"")+"FY"+F.y+"-"+String(F.y+1).slice(2)+"-"+d.slice(8,10)+"-"+M[+d.slice(5,7)-1]+"-"+d.slice(0,4)+".pdf"};
J.itrPdf=async()=>{const C="https://cdnjs.cloudflare.com/ajax/libs/";await lib(C+"jspdf/2.5.1/jspdf.umd.min.js",()=>window.jspdf?.jsPDF);await lib(C+"jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js",()=>window.jspdf?.jsPDF?.API?.autoTable);
  const src=document.getElementById("itr-wrap");if(!src)throw new Error("Open the ITR heads report first");
  const plain=t=>String(t||"").replace(/₹/g,"Rs ").replace(/[–—]/g,"-").replace(/·/g,"-").replace(/[‘’]/g,"'").replace(/[^\x20-\x7e]/g,"").replace(/\s+/g," ").trim();
  const pdf=new window.jspdf.jsPDF({unit:"mm",format:"a4",orientation:"landscape"});const U=J.ui("itr",{});const F=fyOf(U.fy||fyOf(today()).start);
  pdf.setFontSize(13);pdf.text(plain((U.who&&famCan()?TITLE(U.who):(J.settings().business||"JCGG"))+" - ITR Heads - Tax year "+F.y+"-"+String(F.y+1).slice(2)),10,12);pdf.setFontSize(8);pdf.text(plain("Made "+new Date().toLocaleString("en-IN")+" - Working summary for the CA, not a filed return. "+(U.who&&famCan()?"Own income from the Family books.":"JCGG and MKJ books (one sole proprietorship); Family ledgers kept out.")),10,17);
  let y=22;const cellTxt=c=>plain(c.innerText||c.textContent);
  for(const sec of src.querySelectorAll("section.panel")){const h=sec.querySelector("h2");const pre=[...sec.children].find(x=>x.tagName==="DIV"&&x.classList.contains("pb"));
    if(h){if(y>185){pdf.addPage();y=12}pdf.setFontSize(10);pdf.setTextColor(15,76,92);pdf.text(plain(h.textContent),10,y);pdf.setTextColor(0);y+=2}
    if(pre&&!sec.querySelector("table")){pdf.setFontSize(8);const lines=pdf.splitTextToSize([...pre.querySelectorAll("li")].map(li=>"- "+cellTxt(li)).join("\n")||cellTxt(pre),270);pdf.text(lines,12,y+4);y+=4+lines.length*3.6+3;continue}
    for(const t of sec.querySelectorAll("table")){const head=[...t.querySelectorAll("thead tr")].map(r=>[...r.cells].map(cellTxt));const body=[...t.querySelectorAll("tbody tr, tfoot tr")].map(r=>[...r.cells].map(c=>({content:cellTxt(c),colSpan:c.colSpan||1})));
      pdf.autoTable({head,body,startY:y+1,margin:{left:10,right:10},styles:{fontSize:7,cellPadding:1.2},headStyles:{fillColor:[15,76,92]},theme:"grid",
        didParseCell:d=>{const v=String(d.cell.raw?.content??d.cell.raw??"");if(d.section==="body"&&/ Dr$/.test(v))d.cell.styles.textColor=[29,78,216];if(d.section==="body"&&/ Cr$/.test(v))d.cell.styles.textColor=[185,28,28];if(d.section==="body"&&d.column.index>0&&/^-?Rs [\d,.]+( Dr| Cr)?$|^[\d,.%]+$/.test(v))d.cell.styles.halign="right"}});y=pdf.lastAutoTable.finalY+5}}
  return pdf.output("blob")};
J.act("itrDrive",async()=>{if(!J.itrCan())return;if(!J.driveReady?.()){const ok=await J.driveConnect?.();if(!ok)return}const U=J.ui("itr",{});const name=J.itrPdfName(U.fy||fyOf(today()).start,today(),U.who&&famCan()?U.who:"");
  J.busy.start("Saving to Google Drive",3,"steps");try{const blob=await J.itrPdf();J.busy.tick();const id=await J.driveUploadPath(blob,name,"application/pdf",["JCGG ITR"]);J.busy.tick();const fid=await J.driveDirId(["JCGG ITR"]);const f=await J.driveInfo(fid);J.busy.tick();
    const others=(f.permissions||[]).filter(p=>p.role!=="owner");toast(name+" saved to JCGG ITR · "+(others.length||f.shared?"folder is SHARED — check it":"folder shared with nobody"));U.lastDrive={name,id,at:Date.now(),shared:!!(others.length||f.shared)}}
  catch(e){toast("Not saved: "+e.message)}finally{J.busy.end();J.render()}});
const base=J.itrReport;J.itrReport=()=>`<div id="itr-wrap">${base()}</div>`;

// ---- one-page guide (Manual) ----
J.itrGuide=()=>`<h2 style="margin-top:0">How The ITR Report Works</h2><div class="tbl-wrap"><table class="man1"><thead><tr><th style="width:50%">You Do</th><th>The App Does By Itself</th></tr></thead><tbody><tr><td><ul>
 <li>Open Accounts → Reports → Tax → ITR heads and pick the tax year.</li><li>Open Ledger mapping once and correct any head that is wrong; the choice stays for every year.</li>
 <li>Clear the list under Missing Or To Check (Suspense, To review, opening stock, stock valuation, asset register).</li><li>Pick a family member under For to see their own report (Family right needed); correct any ledger with Change.</li><li>Give the CA the 26AS / AIS for TDS that is not in the books.</li><li>At year end, redo the family share gains journals from the full year's SSJ trades (they are provisional to date).</li><li>Export CSV, Print, or Save to Drive (a PDF named by tax year and date in the private JCGG ITR folder of the app's Drive; every save adds a copy) and give it to the CA, who files the return.</li></ul></td><td><ul>
 <li>Reads the JCGG and MKJ books together as one sole proprietorship; Personal (Family) ledgers stay out.</li><li>Puts every ledger under an ITR head from its kind, category and name.</li>
 <li>Builds the P&amp;L, Schedule BP, Schedule DEP (from Fixed Assets), section 58 receipts by mode, Schedule OS, the capital account (Manoj Joshi — Capital types Cash in, Online in, Cash out) and the balance sheet.</li>
 <li>Lists cash payments over ₹10,000 to one person in a day.</li><li>Shows a probable tax and refund (new and old regime, to date and full year at the same pace), less TDS in the books.</li><li>Finds each family member from the holder of the Family bank accounts and gives each their own report: commission, pension, savings interest, scheme money, tax refund, and their SSJ share account (intraday at slab rates, STCG 20%, LTCG 12.5% above ₹1.25 lakh; charges and margin interest shown, not deducted).</li><li>Posts nothing.</li></ul></td></tr></tbody></table></div>
 <div class="tbl-wrap" style="margin-top:8px"><table class="man1"><thead><tr><th>Head</th><th>Comes From</th></tr></thead><tbody>
 <tr><td>Revenue</td><td>Income ledgers: restaurant sales, commission (AP / LIC), tips</td></tr><tr><td>Expenses</td><td>Expense ledgers by category › sub-category; purchases shown gross with opening and closing stock</td></tr>
 <tr><td>Depreciation</td><td>Fixed Assets register: books SLM, tax WDV block rates</td></tr><tr><td>Other sources</td><td>Interest and dividend ledgers</td></tr><tr><td>Shares</td><td>SSJ S1MU033 ledger and trade book: intraday (speculative), STCG, LTCG, trading charges, margin interest, demat charges</td></tr><tr><td>Commission and TDS</td><td>SSJ S1MY ledger: SSJ Commission (Referrals), TDS Receivable (tax credit), exchange subscriptions and trading licence</td></tr><tr><td>Drawings</td><td>Manoj Joshi — Capital (Cash out) and MKJ personal / household heads</td></tr>
 <tr><td>Probable tax</td><td>Tax year 2026-27 slabs (new: nil to ₹4 lakh … 30% above ₹24 lakh, rebate to ₹12 lakh; old: nil to ₹2.5 lakh … 30% above ₹10 lakh), STCG 20%, LTCG 12.5% above ₹1.25 lakh, cess 4%</td></tr><tr><td>Family members' reports</td><td>Family bank accounts by holder; income ledgers named for or received into their accounts; interest credited into their accounts</td></tr><tr><td>Balance sheet</td><td>Cash, bank, wallets, cards, vendors, customers, staff, loans, deposits, stock, assets, investments, Suspense</td></tr></tbody></table></div>
 <p class="hint">A working summary for the CA, not a filed return. Who sees it: the Super Admin and logins given the MKJ division; family members' reports need the Family right.</p>`;
J._itr={compute,dflt,H};
})();
