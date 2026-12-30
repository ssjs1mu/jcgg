/* Card spend mapping & posting.  Map a merchant once to Expense ledger › Micro-category (or Personal); every similar
   spend — on any card statement — is then posted to accounts automatically:  Dr mapped expense ledger (micro tagged) /
   Cr the card ledger, one entry per spend.  Spends not yet mapped go to the suspense ledger “Card spends to classify”;
   Personal spends go to ONE owner-drawings journal per statement (amount only, no merchants).  A spend that is already
   booked on the card ledger (same amount, within 4 days) is recognised and never posted twice.  Mapping also teaches
   the merchant name to the ledger so later bank / UPI imports route there, and can re-point existing bank / UPI suspense
   lines.  Rules are kept in meta/maprules (no new collection). */
(()=>{
const J=window.J,{S,esc,money,money0,fmtDate,toast,fld}=J;const C=J._cc;const arr=x=>Array.isArray(x)?x:[];const r2=x=>Math.round(x*100)/100;
const RID="maprules";const rules=()=>J.get("meta",RID)?.rules||{};
const saveRules=async r=>{const d={id:RID,kind:"maprules",rules:r,at:Date.now()};await J.store.put("meta",d);S.c.meta.set(RID,d)};
const hsh=s=>{let x=7;for(const ch of s)x=(x*31+ch.charCodeAt(0))>>>0;return x.toString(36)};
const isPay=d=>/PAYMENT|BPPY|CC PAY|AUTOPAY|NEFT|IMPS|UPICC/i.test(d)&&!/REFUND|REVERS/i.test(d);
const cards=()=>C.docs();
// statement lines dated before the books start (Settings → start month) are carried in the card's opening balance, not posted
const BOOKS=()=>(J.get("meta","settings")?.startMonth||"2000-01")+"-01";
const adm=()=>["Super Admin","Admin","Manager","Accountant"].includes(J.myRole?.());
/* an entry already standing on a proper ledger stays there: a rule never moves back what was moved by hand or matched to a bill.
   Only a change made just now in the map dialog (FOC) moves entries: this one spend, or those that still stand where the old rule put them */
let FOC=null;
const standing=(id,L,key,at)=>{const v=J.get("vouchers",id);const o=v&&v.lines.find(l=>l.a!==L);const a=o&&J.get("accounts",o.a);if(!a||a.kind==="suspense")return null;
  if(FOC&&(FOC.one?FOC.one===at:FOC.key===key&&FOC.was===o.a))return null;return {a:o.a,s:o.s||"",own:"biz",kept:1}};
function plan(c){const L=c.ledger;const out={items:[],personal:{},cnt:{posted:0,matched:0,fresh:0,classify:0,personal:0},amt:{posted:0,matched:0,fresh:0,classify:0,personal:0}};if(!L)return out;
  const R=rules();const claimed=new Set();
  const mine=id=>String(id).startsWith("cct-"+c.last4+"-")||String(id).startsWith("cc-p-"+c.last4+"-");
  const cand=J.all("vouchers").filter(v=>!mine(v.id)&&v.lines.some(l=>l.a===L&&l.cr>0));
  const candPay=J.all("vouchers").filter(v=>!mine(v.id)&&v.lines.some(l=>l.a===L&&l.dr>0));
  const days=(a,b)=>Math.abs((new Date(a)-new Date(b))/864e5);
  for(const per of Object.keys(c.stmts||{}).sort()){const st=c.stmts[per];const occ={};
    arr(st.tx).forEach((t,i)=>{if(t.d<BOOKS())return;const key=C.mkey(t.desc);const sig=t.d+"|"+(t.t||"")+"|"+t.amt+"|"+t.desc;occ[sig]=(occ[sig]||0)+1;const id="cct-"+c.last4+"-"+hsh(sig)+"-"+occ[sig];
      let rule=t.map||R[key]||R[C.mkeyOld(t.desc)]||null;if(!rule&&!t.cr&&(t.type==="CHARGE"||/surcharge|^(cgst|sgst|igst|gst)\b|annual fee|joining fee|late (payment )?fee|fin(ance)? charge|processing fee|forex|markup|mark-up|\bchg\b|\bchrg\b|sms ?charge/i.test(t.desc))){const fx=/forex|mark-?up/i.test(t.desc)?J.all("accounts").find(a=>/forex markup/i.test(a.name)):null;const ch=fx||J.get("accounts","exp-charges");if(ch)rule={a:ch.id,own:"biz"}}
      // points / stars redeemed against the bill: the card liability falls and the reward is income (Dr card, Cr Card Reward & Cashback)
      if(!rule&&t.cr&&(t.type==="POINTS"||/cash ?back|reward points? (credit|redeem)/i.test(t.desc||""))){const rw=J.all("accounts").find(a=>a.kind==="income"&&/reward/i.test(a.name));if(rw)rule={a:rw.id,own:"biz"}}
      const stay=standing(id,L,key,per+"|"+i);if(stay)rule=stay;
      // a spend already moved by hand off Suspense (any screen, any ledger kind) keeps that mapping: the statement never overrides a manual remap
      if(!rule){const c0=J.get("vouchers",id);const o=c0&&c0.lines.find(l=>l.a!==L);const oa=o&&J.get("accounts",o.a);if(oa&&oa.kind!=="suspense")rule={a:o.a,s:o.s||"",own:"biz",kept:1}}
      if(!rule&&!t.cr){const sv=J.svcMatch?.(t.desc);if(sv&&J.get("accounts",sv.a))rule={a:sv.a,s:sv.svc,own:"biz"}}const own=rule?.kept?"biz":t.own||rule?.own||"";const sign=t.cr?-1:1;
      let ex=null;if(t.cr){ex=candPay.find(v=>!claimed.has(v.id)&&Math.abs(v.lines.filter(l=>l.a===L).reduce((a,l)=>a+l.dr-l.cr,0)-t.amt)<=12&&days(v.date,t.d)<=5)||null;if(ex)claimed.add(ex.id)}
      if(!t.cr){ex=cand.find(v=>!claimed.has(v.id)&&Math.abs(v.lines.filter(l=>l.a===L).reduce((a,l)=>a+l.cr-l.dr,0)-t.amt)<0.011&&days(v.date,t.d)<=4)||null;if(ex)claimed.add(ex.id)}
      const cur=J.get("vouchers",id);let state=ex?"matched":cur?"posted":"fresh";let tgt="";
      if(own==="per")tgt="personal";else if(rule?.a)tgt=rule.a;else tgt="classify";
      const it={per,i,t,id,key,rule,own,tgt,state,ex:ex?.id||"",sign};out.items.push(it);
      const bucket=ex?"matched":tgt==="personal"?"personal":tgt==="classify"?"classify":(cur?"posted":"fresh");out.cnt[bucket]++;out.amt[bucket]=r2(out.amt[bucket]+t.amt*sign);
      if(!ex&&tgt==="personal")out.personal[per]=r2((out.personal[per]||0)+t.amt*sign)});}
  return out}
async function push(c){const L=c.ledger;const P=plan(c);const keep=new Set();let wrote=0,del=0;
  // manual remaps found on posted vouchers become saved rules, so they also carry to new statements
  // only a real merchant seen at least twice, every time on the same ledger: one entry, or a payment route (bank, Amazon Pay, UPI, fee) proves nothing about the next one
  const byK={};for(const x of P.items)if(x.rule?.kept&&!x.ex&&x.key&&x.key.length>=4)(byK[x.key]||(byK[x.key]=[])).push(x);
  const kept=Object.entries(byK).filter(([k,L])=>L.length>1&&!/bank|amazon|asspl|flipkart|upi|payment|paid|redeem|decline|charge|\bfee|gst|\bpay\b|^emi/i.test(k)&&L.every(x=>x.rule.a===L[0].rule.a&&x.rule.s===L[0].rule.s)).map(([,L])=>L[0]);if(kept.length){const RR={...rules()};let ch=false;for(const x of kept)if(!RR[x.key]){RR[x.key]={a:x.rule.a,s:x.rule.s||"",own:"biz",label:String(x.t.desc||"").slice(0,50),at:Date.now()};ch=true}if(ch)await saveRules(RR)}
  const sus=P.items.some(x=>!x.ex&&x.tgt==="classify")?await J.ensureAcc("Card spends to classify","suspense"):"";
  // a spend typed by hand that the statement now confirms: the statement's date and wording replace what was typed
  for(const it of P.items){if(!it.ex||it.sign<0)continue;const v=J.get("vouchers",it.ex);if(!v||v.cardStmt===it.id)continue;
    /* a remark that already says more than the statement line (matched to a bill, paid for …) is kept; only the link to the statement line is noted */
    if(/^Card …|matched to bill|pays bill|moved from|forex/i.test(v.narr||"")||J._ubIsAlert?.(v)&&v.f?.stmt){await J.store.patch("vouchers",v.id,{cardStmt:it.id});continue}
    const nar="Card …"+c.last4+" · "+it.t.desc;
    await J.postVoucher({...v,id:v.id,noTwin:true,date:it.t.d,narr:nar,ref:it.per,lines:v.lines.map(l=>l.a===L?{...l,n:it.t.desc}:l),cardStmt:it.id,hand:{narr:v.narr||"",date:v.date,ref:v.ref||"",at:Date.now()}});wrote++}
  for(const it of P.items){if(it.ex||it.tgt==="personal")continue;const acc=it.tgt==="classify"?sus:it.tgt;if(!J.get("accounts",acc))continue;keep.add(it.id);
    const s=it.tgt==="classify"?"":(it.t.map?.s||it.rule?.s||"");const cur=J.get("vouchers",it.id);if(cur&&it.rule?.kept)continue;
    const pay=it.sign<0&&isPay(it.t.desc);const dl=it.sign>0?{a:acc,dr:it.t.amt,cr:0,n:it.t.desc,...(s?{s}:{})}:{a:L,dr:it.t.amt,cr:0,n:(pay?"Payment received · ":"Refund · ")+(it.t.desc||"credit")};const cl=it.sign>0?{a:L,dr:0,cr:it.t.amt,n:it.t.desc}:{a:acc,dr:0,cr:it.t.amt,n:it.t.desc,...(s?{s}:{})};
    const same=cur&&cur.date===it.t.d&&cur.lines.some(l=>l.a===acc&&(s?l.s===s:!l.s))&&cur.lines.some(l=>l.a===L)&&Math.abs(J.vAmount(cur)-it.t.amt)<0.011;if(same)continue;
    await J.postVoucher({id:it.id,type:"journal",noTwin:true,date:it.t.d,lines:[dl,cl],party:L,narr:"Card …"+c.last4+" · "+it.t.desc,ref:it.per,src:{col:"meta",id:c.id,label:"Card statement"}});wrote++}
  const pa=Object.keys(P.personal).length?await J.ensureAcc("Owner's drawings – personal card spends","capital"):"";
  for(const per of Object.keys(c.stmts||{})){const id="cc-p-"+c.last4+"-"+per;const amt=P.personal[per]||0;const cur=J.get("vouchers",id);
    if(amt>0.004){keep.add(id);if(cur&&Math.abs(J.vAmount(cur)-amt)<0.011)continue;const st=c.stmts[per];await J.postVoucher({id,type:"journal",noTwin:true,date:st.date,lines:[{a:pa,dr:amt,cr:0,n:"Personal spends · card …"+c.last4+" · "+per},{a:L,dr:0,cr:amt,n:"Personal spends · statement "+fmtDate(st.date)}],party:L,narr:"Personal spends on card …"+c.last4+" · "+per,ref:per,src:{col:"meta",id:c.id,label:"Card statement"}});wrote++}}
  for(const v of J.all("vouchers"))if((String(v.id).startsWith("cct-"+c.last4+"-")||String(v.id).startsWith("cc-p-"+c.last4+"-"))&&!keep.has(v.id)){await J.deleteVoucher(v.id);del++}
  return {wrote,del}}
J._ccAutoPost=()=>J.bulk(async()=>{for(const c of cards())if(c.autoPost&&c.ledger)await push(C.getDoc(c.id))});
// ---------- row helper ----------
const nm=id=>id==="personal"?"Personal":id==="classify"?"To classify":(J.get("accounts",id)?.name||"?");
J._ccRowExtra=(c,s,t,i)=>{const P=J._ccPlanCache?.[c.id]||(J._ccPlanCache={...(J._ccPlanCache||{}),[c.id]:plan(c)})[c.id];const it=P.items.find(x=>x.per===s.period&&x.i===i);if(!it)return"";
  const st=it.ex?`<span class="chip ok">already booked</span>`:it.tgt==="personal"?`<span class="chip">personal</span>`:it.tgt==="classify"?`<span class="chip warn">to classify</span>`:`<span class="chip ok">→ ${esc(nm(it.tgt))}${it.rule?.s?" › "+esc(arr(J.get("accounts",it.tgt)?.svc).find(x=>x.id===it.rule.s)?.name||""):""}</span>`;
  return ` <button class="btn small" data-a="ccMap" data-x="${s.period}|${i}">Map</button> ${st}`};
// ---------- map dialog ----------
J.act("ccMap",el=>{const c=C.getDoc(C.ui().id);const [per,ix]=el.dataset.x.split("|");const t=c.stmts[per].tx[+ix];const key=C.mkey(t.desc);const r=t.map||rules()[key]||rules()[C.mkeyOld(t.desc)]||{};
  J.drawer({title:"Map “"+t.desc.slice(0,40)+"”",submit:"Save & push",body:`<p class="hint" style="margin-top:0">Spend ${money(t.amt)} · merchant key “${esc(key)}”. Every similar spend on every card is posted to the chosen ledger automatically.</p>
  <div class="form">${fld("Belongs to",`<select name="own"><option value="biz" ${r.own!=="per"?"selected":""}>Business</option><option value="per" ${r.own==="per"?"selected":""}>Personal (amount only, not in business expenses)</option></select>`)}
  ${fld("Expense ledger (category › sub-category)",J.selA("head",["expense"],r.a||"","— choose —"))}${J.svcField?J.svcField(r.s||"",r.a||""):""}
  ${fld("Apply to",`<select name="scope"><option value="all">All similar spends (this merchant)</option><option value="one">Only this spend</option></select>`)}</div>
  <p class="hint">Not in the list? Choose “＋ Add new” in the ledger list to create the expense ledger and its category, then add micro-categories (restaurant, meter, branch…) from Accounts.</p>`,
  onSubmit:async fd=>{if(fd.own!=="per"&&!fd.head)return "Choose the expense ledger (or Personal).";const foc={key,was:r.a||"",one:fd.scope==="one"?per+"|"+ix:""};const rule={a:fd.own==="per"?"":fd.head,s:fd.own==="per"?"":(fd.svc||""),own:fd.own,label:t.desc.slice(0,50),at:Date.now()};
    if(fd.scope==="one"){const tx=c.stmts[per].tx.slice();tx[+ix]={...t,map:rule,own:fd.own};await C.save({...c,stmts:{...c.stmts,[per]:{...c.stmts[per],tx}}})}
    else{const R={...rules(),[key]:rule};await saveRules(R);
      for(const cc of cards()){const st={...cc.stmts};let ch=false;for(const p of Object.keys(st)){const tx=st[p].tx.map(x=>!x.cr&&C.mkey(x.desc)===key&&x.own!==rule.own?(ch=true,{...x,own:rule.own}):x);st[p]={...st[p],tx}}if(ch)await C.save({...cc,stmts:st})}
      if(rule.a){const a=J.get("accounts",rule.a);const al=key;if(a&&!arr(a.aliases).includes(al)&&al.length>=4)try{await J.store.patch("accounts",a.id,{aliases:[...arr(a.aliases),al].slice(-12)});S.c.accounts.set(a.id,{...a,aliases:[...arr(a.aliases),al].slice(-12)})}catch(e){}}}
    J._ccPlanCache=null;const c2=C.getDoc(c.id);if(c2.autoPost){let n=0;FOC=foc;try{for(const cc of cards()){if(cc.autoPost&&cc.ledger&&(!foc.one||cc.id===c.id)){const r=await push(C.getDoc(cc.id));n+=r.wrote}}}finally{FOC=null}toast("Mapped · "+n+" entries posted to accounts")}else toast("Mapped — open Mapping & posting and press Push to accounts")}})});
// ---------- view ----------
function vMap(c){J._ccPlanCache=null;const P=plan(c);const R=rules();const keys=Object.keys(R);const ro=J.readOnly?.();const n=k=>P.cnt[k],a=k=>money0(P.amt[k]);const total=P.items.length;
  const count=k=>Object.values(cards()).reduce((s,cc)=>s+Object.values(cc.stmts||{}).reduce((q,st)=>q+arr(st.tx).filter(t=>!t.cr&&C.mkey(t.desc)===k).length,0),0);
  return `<section class="panel pb"><h3 style="margin-top:0">Posting to accounts — ${esc(c.name)}</h3><div class="row" style="gap:22px;flex-wrap:wrap"><div><div class="hint">Already booked (recognised)</div><b>${n("matched")}</b> · ${a("matched")}</div><div><div class="hint">Posted by this screen</div><b>${n("posted")}</b> · ${a("posted")}</div><div><div class="hint">New — ready to push</div><b>${n("fresh")}</b> · ${a("fresh")}</div><div><div class="hint">To classify (suspense)</div><b>${n("classify")}</b> · ${a("classify")}</div><div><div class="hint">Personal (one journal per statement)</div><b>${n("personal")}</b> · ${a("personal")}</div></div>
  <p class="hint" style="margin:8px 0">Each spend is posted as Dr the mapped expense ledger (micro-category tagged) / Cr ${esc(J.get("accounts",c.ledger)?.name||"the card ledger")}. Spends already booked on the card ledger (same amount, within 4 days) are never posted twice. Payments to the card are booked from the bank side and are not touched here.</p>
  ${ro||!adm()?"":`<button class="btn primary w" data-a="ccPush">Preview &amp; push to accounts</button> <label class="row" style="gap:6px;display:inline-flex"><input type="checkbox" data-ach="ccAuto" ${c.autoPost?"checked":""}> Post automatically after every upload and every mapping</label>`}</section>
  <section class="panel"><div class="row" style="padding:8px 12px;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>Mapping rules (all cards, utilities, wallets and UPI)</b>${ro||!adm()?"":`<button class="btn small" data-a="ccBank">Apply rules to bank / UPI entries…</button>`}</div><div class="tbl-wrap"><table class="t"><thead><tr><th>Merchant</th><th>Goes to</th><th class="num">Card spends</th><th></th></tr></thead><tbody>${keys.map(k=>{const r=R[k];const acc=J.get("accounts",r.a);const mic=arr(acc?.svc).find(x=>x.id===r.s);return `<tr><td>${esc(r.label||k)}<div class="hint">${esc(k)}</div></td><td>${r.own==="per"?"Personal":esc((acc?.name||"?")+(mic?" › "+mic.name:""))}</td><td class="num">${count(k)}</td><td>${ro?"":`<button class="btn small danger" data-a="ccRuleDel" data-x="${esc(k)}">Remove</button>`}</td></tr>`}).join("")||`<tr><td colspan="4" class="muted">No rules yet. Open Business / personal and press <b>Map</b> next to a spend.</td></tr>`}</tbody></table></div></section>`}
J._ccMapView=vMap;
J.act("ccAuto",async el=>{const c=C.getDoc(C.ui().id);await C.save({...c,autoPost:el.checked});toast(el.checked?"Automatic posting on":"Automatic posting off")});
J.act("ccRuleDel",async el=>{const R={...rules()};delete R[el.dataset.x];await saveRules(R);J._ccPlanCache=null;const c=C.getDoc(C.ui().id);if(c.autoPost)await push(c);toast("Rule removed");J.render()});
J.act("ccPush",()=>{const c=C.getDoc(C.ui().id);const P=plan(c);const w=P.items.filter(x=>!x.ex&&x.tgt!=="personal"&&x.state==="fresh").length;const pj=Object.values(P.personal).filter(x=>x>0).length;
  J.drawer({title:"Push "+c.name+" to accounts",submit:"Post now",body:`<p>This will create <b>${w}</b> entries (${money(P.amt.fresh+P.amt.classify)} in all, of which ${money(P.amt.classify)} goes to “Card spends to classify”) and <b>${pj}</b> personal journal${pj===1?"":"s"} (${money(P.amt.personal)}).</p><p><b>${P.cnt.matched}</b> spends (${money(P.amt.matched)}) are already booked on this ledger and are left alone.</p><p class="hint">Afterwards the card ledger shows every statement spend one by one, and its balance follows the statements. You can delete any posted entry from the ledger.</p>`,
  onSubmit:async()=>{const r=await push(C.getDoc(c.id));await C.save({...C.getDoc(c.id),autoPost:true});J._ccPlanCache=null;toast(r.wrote+" entries posted"+(r.del?", "+r.del+" removed":"")+" · automatic posting on");J.render()}})});
// ---------- bank / UPI suspense lines ----------
function bankHits(){const R=rules();const out=[];const sus=new Set(J.all("accounts").filter(a=>a.kind==="suspense").map(a=>a.id));
  for(const v of J.all("vouchers")){if(String(v.id).startsWith("cct-")||String(v.id).startsWith("cc-p-"))continue;for(const l of v.lines){if(!sus.has(l.a)||J.get("accounts",l.a)?.name==="Card spends to classify")continue;const hay=C.mkey((J.get("accounts",l.a)?.name||"")+" "+(v.narr||"")+" "+(l.n||""));
      const k=Object.keys(R).find(k=>k.length>=4&&R[k].a&&hay.includes(k));if(k)out.push({v,l,k,r:R[k]})}}return out}
J.act("ccBank",()=>{const H=bankHits();J.drawer({title:"Apply rules to bank / UPI entries",submit:H.length?"Move "+H.length+" lines":"Close",body:H.length?`<p>${H.length} bank / UPI lines now sitting in suspense match your merchant rules and will be moved to the mapped ledgers:</p><ul style="margin:0 0 0 18px;max-height:260px;overflow:auto">${H.slice(0,40).map(h=>`<li>${fmtDate(h.v.date)} · ${esc((h.v.narr||"").slice(0,44))} · ${money(r2(h.l.dr+h.l.cr))} → <b>${esc(nm(h.r.a))}</b></li>`).join("")}</ul>${H.length>40?`<p class="hint">… and ${H.length-40} more</p>`:""}`:`<p>No bank / UPI lines in suspense match your rules. New imports are routed automatically because each mapped merchant is remembered on its ledger.</p>`,
  onSubmit:async()=>{let n=0;for(const h of H){const v=J.get("vouchers",h.v.id);if(!v)continue;const lines=v.lines.map(l=>l.a===h.l.a&&l.dr===h.l.dr&&l.cr===h.l.cr?{...l,a:h.r.a,...(h.r.s?{s:h.r.s}:{})}:l);await J.store.patch("vouchers",v.id,{lines});S.c.vouchers.set(v.id,{...v,lines});n++}toast(n+" lines moved");J.render()}})});
// ---------- map one payee everywhere (used by the ledger Classify dialog) ----------
const vend=n=>{const d=String(n||"").replace(/^Card …\d+ · /,"").replace(/^Refund · /,"");const u=d.split("/");if(/^UPI\//i.test(d)&&u[1])return u[1].trim();const m=d.match(/^UPI-(.+)$/i);return (m?m[1]:d).slice(0,48)};
J._ccMapEverywhere=async(text,to,svc)=>{const key=C.mkey(vend(text));if(!key||key.length<4)return {key:"",n:0};
  const rule={a:to,s:svc||"",own:"biz",label:vend(text).slice(0,50),at:Date.now()};await saveRules({...rules(),[key]:rule});
  const a=J.get("accounts",to);if(a&&!arr(a.aliases).includes(key)){const al=[...arr(a.aliases),key].slice(-12);try{await J.store.patch("accounts",a.id,{aliases:al});S.c.accounts.set(a.id,{...a,aliases:al})}catch(e){}}
  const sus=new Set(J.all("accounts").filter(x=>x.kind==="suspense").map(x=>x.id));let n=0;
  for(const v of J.all("vouchers")){let ch=false;const lines=v.lines.map(l=>{if(!sus.has(l.a))return l;const k=C.mkey(vend(l.n||v.narr));if(k!==key&&!(key.length>=6&&C.mkey((l.n||"")+" "+(v.narr||"")).includes(key)))return l;ch=true;return {...l,a:to,...(svc&&+l.dr>0?{s:svc}:{})}});
    if(ch){await J.postVoucher({...v,id:v.id,lines,noTwin:true,party:sus.has(v.party)?to:v.party});n++}}
  J._ccPlanCache=null;try{await J._ccAutoPost()}catch(e){}return {key,n}};
})();
