/* Unbilled — every card, pay-later and wallet: what has been spent since the last bill, kept current from the bank's mail alerts.
   Bills, taxes & dues → Credit cards → "Unbilled" tile (one table for all cards and wallets; a row opens its entries).
   1. Alerts in: J.alertIngest(list) takes the spend / refund alerts read from the mailbox (card's last 4 digits or the ledger, date, time,
      amount, merchant, the mail's id as the key) and posts each one as a normal entry: Dr the mapped expense ledger (micro-category) /
      Cr the card or wallet (merchant rules of Mapping & posting; unknown merchants go to "Card spends to classify"; personal rules go to
      Owner's drawings). A mail already taken, a spend already in the books (same ledger, same side, same amount, within 3 days) and a spend
      already on an uploaded statement are never posted twice; each posted entry is noted at once, so a run that stops half way can simply be run again. A wallet top-up from a bank is only listed (the bank statement brings it).
   2. Statement in: when a card statement is uploaded, each alert entry of that card is matched to its statement line (same amount within
      4 days; a small difference — forex mark-up, rounding — takes the statement's amount). The statement's date, wording and amount
      overwrite the alert entry, then Mapping & posting treats it as already booked, so nothing is doubled and the balance follows the
      statement. An alert entry inside the statement period with no statement line is flagged "Not on statement" for review.
   3. Wallet sheet in: a sheet row that is an alert entry confirms it (the sheet's date and wording are kept on it).
   Data: meta doc "alerts" (items[], cyc{}) — no new collection. Vouchers: id "alr-…", src {col:"meta", id:"alerts"}, f.alert = mail key. */
(()=>{
const J=window.J,{S,esc,inr,r2,fmtDate,today,toast}=J;
const arr=x=>Array.isArray(x)?x:[];const pad=n=>String(n).padStart(2,"0");
const ymd=t=>t.getFullYear()+"-"+pad(t.getMonth()+1)+"-"+pad(t.getDate());
const addD=(d,n)=>{const t=new Date(d+"T00:00:00");t.setDate(t.getDate()+n);return ymd(t)};
const days=(a,b)=>Math.abs((new Date(a+"T00:00:00")-new Date(b+"T00:00:00"))/864e5);
const ID="alerts";
const doc=()=>J.get("meta",ID)||{id:ID,kind:"alerts",items:[],cyc:{}};
const save=async d=>{const x={...d,id:ID,kind:"alerts",at:Date.now()};await J.store.put("meta",x);try{S.c.meta.set(ID,x)}catch(e){}return x};
const hsh=s=>{let x=7;for(const ch of String(s))x=(x*31+ch.charCodeAt(0))>>>0;return x.toString(36)};
const vidOf=k=>"alr-"+hsh(k);
const C=()=>J._cc||{};
const ccDocs=()=>J.all("meta").filter(m=>m.kind==="cc");
const NOTW=/cashback\s*&\s*rewards|escrow/i;
const kind=a=>J.get("accounts",a)?.kind;
const isPayDesc=d=>/PAYMENT|BPPY|CC PAY|AUTOPAY|BBPS|REPAYMENT/i.test(d||"")&&!/REFUND|REVERS|CASHBACK/i.test(d||"");
/* ---------- which ledger an alert belongs to ---------- */
function ledgerOf(x){if(x.acc&&J.get("accounts",x.acc))return x.acc;
  const l4=String(x.card||"").replace(/\D/g,"").slice(-4);
  if(l4){const c=ccDocs().find(m=>m.last4===l4);if(c?.ledger)return c.ledger;const a=J.all("accounts").find(a=>a.kind==="card"&&new RegExp("(^|\\D)"+l4+"(\\D|$)").test(a.name||""));if(a)return a.id}
  const nm=String(x.wallet||x.ledger||"").trim().toLowerCase();
  if(nm){const a=J.all("accounts").find(a=>["wallet","card"].includes(a.kind)&&String(a.name||"").toLowerCase()===nm)||J.all("accounts").find(a=>["wallet","card"].includes(a.kind)&&String(a.name||"").toLowerCase().includes(nm));if(a)return a.id}
  return ""}
const ccOf=L=>ccDocs().find(m=>m.ledger===L)||null;
/* ---------- merchant → ledger (the same rules the statement uses) ---------- */
/* alerts show the payee only as a masked UPI id ("UPI 1234@okbank"): those keep their own key, digits included */
const vpaKey=d=>{const m=String(d||"").trim().match(/^UPI\s+([A-Za-z0-9]{3,6})[\s@]([a-z][a-z0-9]{1,14})$/);return m?"vpa:"+m[1].toLowerCase()+"@"+m[2].toLowerCase():""};
J._ubVpaKey=vpaKey;
function ruleOf(desc){const K=C();const R=J.get("meta","maprules")?.rules||{};const vk=vpaKey(desc);if(vk&&R[vk]&&(R[vk].a||R[vk].own==="per"))return R[vk];if(vk)return null;const key=K.mkey?K.mkey(desc):"";const r=(key&&R[key])||(K.mkeyOld&&R[K.mkeyOld(desc)])||null;
  if(r&&(r.a||r.own==="per"))return r;const sv=J.svcMatch?.(desc);if(sv&&J.get("accounts",sv.a))return {a:sv.a,s:sv.svc,own:"biz",by:"connection"};
  if(/forex|mark-?up/i.test(desc)){const fx=J.all("accounts").find(a=>/forex markup/i.test(a.name));if(fx)return {a:fx.id,own:"biz"}}
  return null}
/* ---------- the books' own entries on a ledger ---------- */
const posts=L=>J.D.post?.get(L)||[];
/* ---------- petrol: the pump's UPI id is masked and changes with every machine, so its name cannot be known before the statement. On a card that
   has bought petrol before, an amount in paise that is exactly (litres to 2 decimals × a rate typed in Vehicle Mileage) is a petrol fill; so is one paid to a
   Pine Labs machine id close to the usual fill. f.fuel marks it: the statement still has the last word ---------- */
const FUEL="exp-fuel-petrol";
function fuelLike(L,x){if(x.dir!=="out"||!vpaKey(x.desc)||!J.get("accounts",FUEL)||Number.isInteger(x.amt))return false;
  const past=posts(FUEL).filter(p=>p.dr>0&&p.date<=x.d&&(p.v?.lines||[]).some(l=>l.a===L&&+l.cr>0)).slice(-12).map(p=>p.dr).sort((p,q)=>p-q);if(past.length<3)return false;
  const mid=past[Math.floor(past.length/2)];if(x.amt<mid*0.75||x.amt>mid*1.3)return false;
  if(/@pineaxis$/i.test(String(x.desc).trim()))return true;
  const rates=[...new Set(Object.values(J.get("meta","mileage")?.fills||{}).map(f=>+f.r).filter(r=>r>0))];
  return rates.some(r=>Math.abs(r2(Math.round(x.amt/r*100)/100*r)-x.amt)<0.006)}
J._ubFuelLike=fuelLike;
const isAlertV=v=>!!v?.f?.alert;
/* ---------- statement lines of a card (for "already billed") ---------- */
function stmtTx(L){const c=ccOf(L);if(!c)return [];const out=[];for(const per of Object.keys(c.stmts||{}))for(const t of arr(c.stmts[per].tx))out.push({...t,per,to:c.stmts[per].to||""});return out}
/* ---------- ingest ---------- */
J.alertIngest=async list=>{if(J.readOnly?.())throw new Error("Read-only login");if(J.whenSynced&&!(await J.whenSynced(["accounts","meta","vouchers"])))throw new Error("Records are still loading — run again in a minute");const D=doc();const items=arr(D.items).slice();const have=new Set(items.map(i=>i.k));const rep={posted:0,booked:0,billed:0,held:0,dup:0,bad:[]};
  /* an entry made from another mail is that mail's own: the same amount paid again to the same shop within 3 days is a second spend, not a repeat */
  const claimed=new Set(items.flatMap(i=>[i.ex,i.vid]).filter(Boolean));
  await J.bulk(async()=>{for(const x0 of arr(list)){const x={...x0,amt:r2(+x0.amt||0),dir:x0.dir==="in"?"in":"out",d:String(x0.d||"").slice(0,10)};
    if(!x.k){rep.bad.push("no mail key: "+(x.desc||""));continue}if(have.has(x.k)){rep.dup++;continue}
    if(!(x.amt>0)||!/^\d{4}-\d{2}-\d{2}$/.test(x.d)){rep.bad.push(x.k+": date or amount missing");continue}
    const L=ledgerOf(x);if(!L){rep.bad.push(x.k+": no card / wallet ledger for "+(x.card||x.wallet||"?"));continue}
    const it={k:x.k,acc:L,d:x.d,t:x.t||"",amt:x.amt,dir:x.dir,desc:String(x.desc||"").slice(0,80),by:String(x.by||"Mail alert").slice(0,40),at:Date.now()};
    // 0. posted by an earlier run that stopped before it could note it
    const own=J.get("vouchers",vidOf(x.k));if(own){items.push({...it,state:"posted",vid:own.id,to:(own.lines.find(l=>l.a!==L)||{}).a||"",note:"Posted earlier"});have.add(x.k);rep.posted++;await save({...D,items});continue}
    // 1. already on an uploaded statement
    /* each statement line answers one mail only, and a spend made after the statement closed cannot be on it */
    const sts=stmtTx(L).filter(t=>!!t.cr===(x.dir==="in")&&Math.abs(t.amt-x.amt)<0.011&&days(t.d,x.d)<=3&&!(t.to&&x.d>t.to));
    const usedSt=items.filter(i=>i.state==="billed"&&i.acc===L&&i.dir===x.dir&&Math.abs((i.stmtAmt||i.amt)-x.amt)<0.011&&days(i.stmtD||i.d,x.d)<=3).length;
    const st=sts.length>usedSt?sts.sort((p,q)=>days(p.d,x.d)-days(q.d,x.d))[0]:null;
    if(st){items.push({...it,state:"billed",per:st.per,note:"On statement "+st.per});have.add(x.k);rep.billed++;continue}
    // 2. already in the books (hand entry, bill payment, earlier alert)
    /* entries that came from a statement were answered in step 1 */
    const ofStmt=v=>/^cct-|^cc-p-/.test(v.id)||v.cardStmt||v.f?.stmt;
    const ex=posts(L).find(p=>!claimed.has(p.v.id)&&!ofStmt(p.v)&&(x.dir==="out"?p.cr:p.dr)>0&&Math.abs((x.dir==="out"?p.cr:p.dr)-x.amt)<0.011&&days(p.date,x.d)<=3);
    if(ex){claimed.add(ex.v.id);items.push({...it,state:"booked",ex:ex.v.id,note:"Already booked "+(ex.v.no||"")});have.add(x.k);rep.booked++;continue}
    // 3. wallet top-up / transfer from a bank: the bank statement brings it
    if(x.other&&J.get("accounts",x.other)&&["bank","cash"].includes(kind(x.other))){items.push({...it,state:"held",other:x.other,note:"Waits for the bank statement"});have.add(x.k);rep.held++;continue}
    // 4. post
    const r=ruleOf(x.desc||"");let to="",s="",fuel=false;
    /* money put into a wallet from a card is not an expense: card → wallet */
    const load=x.dir==="out"&&kind(L)==="card"?(x.toWallet||(/payzapp\s*wallet/i.test(x.desc||"")?"PayZapp Wallet":"")):"";if(load&&!x.to){const w=J.all("accounts").find(a=>a.kind==="wallet"&&String(a.name||"").toLowerCase().includes(load.toLowerCase()));if(w)x.to=w.id}
    if(x.to&&J.get("accounts",x.to)){to=x.to;s=x.s||""}
    else if(r?.own==="per")to=await J.ensureAcc("Owner's drawings – personal card spends","capital");
    else if(r?.a){to=r.a;s=r.s||""}
    else if(fuelLike(L,x)){to=FUEL;fuel=true}
    else to=await J.ensureAcc("Card spends to classify","suspense");
    const a=J.get("accounts",L);const tag=a?.kind==="card"?"Card …"+(ccOf(L)?.last4||String(a.name||"").replace(/\D/g,"").slice(-4)):(a?.name||"Wallet");
    const nar=tag+" · "+(x.desc||"spend")+" (mail alert)";const id=vidOf(x.k);
    const lines=x.dir==="out"?[{a:to,dr:x.amt,cr:0,n:x.desc,...(s?{s}:{})},{a:L,dr:0,cr:x.amt,n:x.desc}]:[{a:L,dr:x.amt,cr:0,n:"Refund · "+x.desc},{a:to,dr:0,cr:x.amt,n:x.desc,...(s?{s}:{})}];
    try{await J.postVoucher({id,type:"journal",noTwin:true,date:x.d,lines,party:L,narr:nar,ref:x.t?x.d+" "+x.t:"",src:{col:"meta",id:ID,label:"Mail alert"},f:{alert:x.k,by:it.by,...(fuel?{fuel:1}:{})}});items.push({...it,state:"posted",vid:id,to,...(fuel?{note:"Petrol: matched by amount and rate"}:{})});have.add(x.k);rep.posted++;await save({...D,items})}
    catch(e){rep.bad.push(x.k+": "+(e.message||e))}}});
  await save({...D,items});J._ccPlanCache=null;try{J.render()}catch(e){}return rep};
/* the robot tells at every run when it read the mailbox, the time of the newest alert mail, and what the bank itself called outstanding (EMI offer mails) */
J.alertSeen=async r=>{if(J.readOnly?.())return false;if(J.whenSynced&&!(await J.whenSynced(["meta"])))return false;const D=doc();const chk={...(D.chk||{})};
  for(const c of arr(r?.chk)){const L=ledgerOf(c);if(L&&c.amt>0&&(!chk[L]||chk[L].d<=c.d))chk[L]={d:c.d,amt:r2(+c.amt)}}
  await save({...D,chk,read:{at:Date.now(),last:String(r?.last||"").slice(0,16),n:+r?.n||0}});try{J.render()}catch(e){}return true};
const owedOn=(L,d)=>r2(posts(L).filter(p=>p.date<=d).reduce((t,p)=>t+p.cr-p.dr,-(+J.get("accounts",L)?.opening||0)));
/* the bank's figure of a day against the books of that day */
const bankChk=L=>{const c=doc().chk?.[L];if(!c)return null;const b=owedOn(L,c.d);return {...c,book:b,diff:r2(b-c.amt),ok:Math.abs(b-c.amt)<=1}};J._ubBankChk=bankChk;
/* ---------- statement uploaded: match, overwrite, flag ---------- */
J._ubOnStmt=async(c,per)=>{const s=c?.stmts?.[per];const L=c?.ledger;if(!s||!L)return;const D=doc();const items=arr(D.items).slice();let ch=false;
  const from=s.from||addD(s.date,-35),to=s.to||s.date;const used=new Set();const learn=[];
  for(let i=0;i<items.length;i++){const it=items[i];if(it.acc!==L||!["posted","notOnStmt"].includes(it.state))continue;if(it.d<addD(from,-3)||it.d>addD(to,3))continue;
    const v=J.get("vouchers",it.vid);if(!v){items[i]={...it,state:"removed",note:"Entry deleted"};ch=true;continue}
    const cand=arr(s.tx).map((t,ix)=>({t,ix})).filter(({t,ix})=>!used.has(ix)&&!!t.cr===(it.dir==="in")&&days(t.d,it.d)<=4);
    let hit=cand.find(({t})=>Math.abs(t.amt-it.amt)<0.011);
    if(!hit)hit=cand.find(({t})=>Math.abs(t.amt-it.amt)<=Math.max(2,it.amt*0.025)&&(C().mkey?C().mkey(t.desc).slice(0,6)===C().mkey(it.desc).slice(0,6):false));
    if(hit){used.add(hit.ix);const t=hit.t;const amt=r2(t.amt);
      /* an entry still waiting in "to classify" takes the ledger the statement line maps to */
      let re=null;const oth=v.lines.find(l=>l.a!==L);const sr=ruleOf(t.desc||"");if(sr&&!sr.by)learn.push([it.desc,sr,t.desc]);if(oth&&(kind(oth.a)==="suspense"||v.f?.fuel&&oth.a===FUEL)){const r=sr;if(r?.own==="per")re={a:await J.ensureAcc("Owner's drawings – personal card spends","capital"),s:""};else if(r?.a&&kind(r.a)!=="suspense")re={a:r.a,s:r.s||""}}
      const lines=v.lines.map(l=>{const b={...l,dr:l.dr>0?amt:0,cr:l.cr>0?amt:0,n:l.a===L?t.desc:l.n};if(re&&l.a!==L){b.a=re.a;if(re.s)b.s=re.s;else delete b.s}return b});
      await J.postVoucher({...v,id:v.id,noTwin:true,date:t.d,lines,narr:"Card …"+c.last4+" · "+t.desc,ref:per,f:{...(v.f||{}),stmt:per,...(it.amt!==amt?{alertAmt:it.amt}:{})}});
      items[i]={...it,state:"billed",per,stmtAmt:amt,stmtD:t.d,note:(it.amt!==amt?"Statement amount "+inr.format(amt)+" replaced alert "+inr.format(it.amt):"Matched to statement "+per)+(re?" · mapped from statement":"")};ch=true;continue}
    if(it.d<=addD(to,-2)&&it.d>=from){items[i]={...it,state:"notOnStmt",per,note:"Not on statement "+per+" — check (failed / reversed?)"};ch=true}}
  if(ch)await save({...D,items});
  /* the alert names the payee only by a masked UPI id: remember which merchant it was, so the next alert from it maps by itself */
  if(learn.length){const RR={...(J.get("meta","maprules")?.rules||{})};let n=0;for(const [ad,r,sd] of learn){const k=vpaKey(ad);if(!k||RR[k])continue;RR[k]={a:r.a||"",s:r.s||"",own:r.own||"biz",label:("Alert "+ad+" = "+sd).slice(0,60),at:Date.now()};n++}
    if(n){const dd={id:"maprules",kind:"maprules",rules:RR,at:Date.now()};await J.store.put("meta",dd);try{S.c.meta.set("maprules",dd)}catch(e){}}}
  J._ccPlanCache=null};
/* ---------- wallet sheet row confirms an alert entry ---------- */
J._ubConfirm=async(vid,row)=>{const D=doc();const items=arr(D.items).slice();const i=items.findIndex(x=>x.vid===vid);if(i<0)return;items[i]={...items[i],state:"billed",per:"sheet",note:"Confirmed by wallet sheet"+(row?.desc?" · "+String(row.desc).slice(0,40):"")};await save({...D,items})};
J._ubIsAlert=v=>isAlertV(v);
/* ---------- billing cycle of a ledger ---------- */
const clampDay=(y,m,d)=>{const last=new Date(y,m,0).getDate();return y+"-"+pad(m)+"-"+pad(Math.min(d,last))};
function lastBillOn(day,td){const [y,m]=td.split("-").map(Number);let dt=clampDay(y,m,day);if(dt>td){const pm=m===1?[y-1,12]:[y,m-1];dt=clampDay(pm[0],pm[1],day)}return dt}
function nextBillOn(day,td){const [y,m]=td.split("-").map(Number);let dt=clampDay(y,m,day);if(dt<=td){const nm=m===12?[y+1,1]:[y,m+1];dt=clampDay(nm[0],nm[1],day)}return dt}
function cycleOf(L){const td=today();const a=J.get("accounts",L);const c=ccOf(L);const cfg=doc().cyc?.[L]||{};
  if(c){const per=Object.keys(c.stmts||{}).sort();const s=c.stmts?.[per[per.length-1]];const bd=+c.billDay||0;
    if(!s)return {kind:"card",last:"",from:td.slice(0,8)+"01",next:bd?nextBillOn(bd,td):"",miss:""};
    const off=s.to&&s.date?Math.round((new Date(s.date)-new Date(s.to))/864e5):0;let from=addD(s.to||s.date,1),miss="";
    if(bd){const exp=lastBillOn(bd,td);if(exp>addD(s.date,3)){miss=exp;from=addD(addD(exp,-off),1)}}
    return {kind:"card",last:miss||s.date,lastUp:s.date,from,next:bd?nextBillOn(bd,td):"",miss,due:s.due,total:s.total}}
  const bd=+cfg.billDay||(/pay\s*later/i.test(a?.name||"")?1:0);
  if(a?.kind==="card"&&bd){const last=lastBillOn(bd,td);return {kind:"paylater",last,from:last,next:nextBillOn(bd,td),miss:""}}
  return {kind:a?.kind==="card"?"card":"wallet",last:"",from:cfg.from||td.slice(0,8)+"01",next:"",miss:""}}
J._ubCycle=cycleOf;
/* ---------- rows ---------- */
const ledgers=()=>{const cc=ccDocs().map(m=>m.ledger).filter(Boolean);const cards=J.all("accounts").filter(a=>a.kind==="card"&&a.active!==false);const wal=J.all("accounts").filter(a=>a.kind==="wallet"&&a.active!==false&&!NOTW.test(a.name||""));
  const seen=J.divsSeen?J.divsSeen():null;const vis=a=>!seen||!J.divOf||seen.has(J.divOf(a));
  return [...cards.sort((a,b)=>(cc.includes(b.id)-cc.includes(a.id))||a.name.localeCompare(b.name)),...wal.sort((a,b)=>a.name.localeCompare(b.name))].filter(vis)};
function entriesOf(L,cy){const D=doc();const byV=new Map(arr(D.items).filter(i=>i.vid).map(i=>[i.vid,i]));
  const pend=new Set(kind(L)==="card"&&!cy.miss?arr(D.items).filter(i=>i.acc===L&&i.vid&&["posted","notOnStmt"].includes(i.state)).map(i=>i.vid):[]);
  return posts(L).filter(p=>p.date>=cy.from||pend.has(p.v.id)).map(p=>{const v=p.v;const o=v.lines.find(l=>l.a!==L)||{};const it=byV.get(v.id);
    const src=it?"Alert":/^cct-|^cc-p-/.test(v.id)?"Statement":v.imp?"Statement":v.src?.label||"Entry";
    const pay=p.dr>0&&(isPayDesc(v.narr+" "+(v.lines.find(l=>l.a===L)?.n||""))||["bank","cash"].includes(kind(o.a))||kind(L)==="wallet"&&kind(o.a)==="card"||v.type==="payment"&&kind(L)==="card");
    return {p,v,o,it,src,pay,cls:kind(o.a)==="suspense"}}).sort((a,b)=>a.p.date.localeCompare(b.p.date))}
const short=a=>{const x=J.get("accounts",a);if(!x)return "";const n=String(x.name||"");const d=n.match(/(\d{4})\s*$/);const t=x.kind==="card"?(/pay\s*later/i.test(n)?"PL":"CC"):x.kind==="wallet"?"WL":"";return d?t+" "+d[1]:n};
const drcr=(v,neg)=>{const x=r2(v);if(!x)return "—";const cr=neg?x>0:x<0;return `<span style="color:${cr?"#c0392b":"#1f5fa8"}">${inr.format(Math.abs(x))} ${cr?"Cr":"Dr"}</span>`};
function rowData(a){const cy=cycleOf(a.id);const E=entriesOf(a.id,cy);const sp=E.filter(e=>e.p.cr>0),cr=E.filter(e=>e.p.dr>0&&!e.pay),pay=E.filter(e=>e.p.dr>0&&e.pay);
  const al=arr(doc().items).filter(i=>i.acc===a.id&&(i.d>=cy.from||i.state==="posted"));const att=arr(doc().items).filter(i=>i.acc===a.id&&i.state==="notOnStmt");
  /* a bill whose statement is not uploaded yet: its spends belong to Bill Unpaid, not to the new cycle. Owe now = the ledger; what is not a spend of this cycle is the last bill still to be paid. A balance in his favour shows as Dr */
  const owe=r2(-J.balanceOf(a.id)),net=r2(sp.reduce((t,e)=>t+e.p.cr,0)-cr.reduce((t,e)=>t+e.p.dr,0)),isC=a.kind==="card";
  return {owe,bill:isC?r2(owe-net):0,chk:bankChk(a.id),a,cy,E,sp:r2(sp.reduce((t,e)=>t+e.p.cr,0)),nsp:sp.length,cr:r2(cr.reduce((t,e)=>t+e.p.dr,0)),pay:r2(pay.reduce((t,e)=>t+e.p.dr,0)),nal:al.filter(i=>i.state==="posted"||i.state==="billed").length,ncls:E.filter(e=>e.cls).length,att:att.length,held:al.filter(i=>i.state==="held")}}
J._ubRows=()=>ledgers().map(rowData);
/* ---------- view ---------- */
J._ubView=()=>{const R=J._ubRows();const tot=k=>r2(R.reduce((t,r)=>t+r[k],0));const D0=doc(),rd=D0.read;const cards=R.filter(r=>r.a.kind==="card"),wal=R.filter(r=>r.a.kind!=="card");const oweC=r2(cards.reduce((t,r)=>t+r.owe,0)),oweW=r2(wal.reduce((t,r)=>t+r.owe,0));
  const ist=t=>{const x=new Date(t+19800000).toISOString();return fmtDate(x.slice(0,10))+" "+x.slice(11,16)};
  /* four runs a day: 09:00, 13:00, 17:00, 21:00. More than 13 hours without a reading means a run was missed */
  const late=rd&&Date.now()-rd.at>13*36e5;
  const seen=rd?`<span class="chip ${late?"bad":"ok"}" title="The robot reads the alert mails at 09:00, 13:00, 17:00 and 21:00">Mails Read ${ist(rd.at)}</span>${rd.last?` <span class="hint">newest alert ${esc(fmtDate(rd.last.slice(0,10))+" "+rd.last.slice(11,16))}</span>`:""}`:`<span class="hint">Alerts last posted ${D0.at?ist(D0.at):"—"}</span>`;
  const st=r=>{const x=[];if(r.chk)x.push(r.chk.ok?`<span class="chip ok" title="The bank's mail: outstanding ${inr.format(r.chk.amt)} on ${fmtDate(r.chk.d)}. Books on that day: ${inr.format(r.chk.book)}">Tallies With Bank ${fmtDate(r.chk.d)}</span>`:`<span class="chip bad" title="Books on that day: ${inr.format(r.chk.book)}">Bank said ${inr.format(r.chk.amt)} on ${fmtDate(r.chk.d)}: differs ${inr.format(Math.abs(r.chk.diff))}</span>`);if(r.cy.miss)x.push(`<span class="chip bad">Bill ${fmtDate(r.cy.miss)} not uploaded</span>`);if(r.att)x.push(`<span class="chip warn">${r.att} not on statement</span>`);if(r.ncls)x.push(`<span class="chip warn">${r.ncls} to classify</span>`);if(r.held.length)x.push(`<span class="chip">${r.held.length} wait for bank</span>`);return x.join(" ")||'<span class="chip ok">OK</span>'};
  const rows=R.map((r,i)=>`<tr data-a="ubOpen" data-x="${esc(r.a.id)}" style="cursor:pointer"><td>${J.accLogo?J.accLogo(r.a.id):""}<b>${esc(short(r.a.id))}</b><div class="hint">${esc(r.a.name)}</div></td><td class="num" style="font-weight:700">${drcr(-r.owe)}</td><td class="num"${r.cy.due&&r.bill>1?` title="Due ${fmtDate(r.cy.due)}"`:""}>${r.a.kind==="card"?drcr(-r.bill):"—"}${r.cy.due&&r.bill>1&&!r.cy.miss?`<div class="hint">due ${fmtDate(r.cy.due)}</div>`:""}</td><td>${r.cy.last?fmtDate(r.cy.last):"—"}</td><td>${fmtDate(r.cy.from)}</td><td>${r.cy.next?fmtDate(r.cy.next):"—"}</td><td class="num">${r.nsp}</td><td class="num" style="color:#c0392b">${r.sp?inr.format(r.sp):"—"}</td><td class="num" style="color:#1f5fa8">${r.cr?inr.format(r.cr):"—"}</td><td class="num">${drcr(r.cr-r.sp)}</td><td class="num">${r.pay?inr.format(r.pay):"—"}</td><td class="num">${r.nal||"—"}</td><td>${st(r)}</td></tr>`).join("");
  return `<div class="row" style="gap:10px;flex-wrap:wrap;margin:8px 0"><button class="card" data-a="ccPick" data-x="" style="text-align:left;min-width:170px;border:2px solid #888"><b>← Back to cards</b></button></div>
  <section class="panel"><div class="row" style="padding:8px 12px;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>Owe Now — All Cards &amp; Wallets</b><span>${seen} <span class="hint">· tap a row for its entries</span></span></div>
  <div class="tbl-wrap"><table class="sheet"><thead><tr><th>Card / Wallet</th><th class="num" title="Last bill still to be paid + everything spent since">Owe Now</th><th class="num" title="Part of Owe Now that is already billed">Bill Unpaid</th><th>Last Bill</th><th>Cycle From</th><th>Next Bill</th><th class="num">Spends</th><th class="num">Spent ₹ (Cr)</th><th class="num">Refunds ₹ (Dr)</th><th class="num">Net Unbilled</th><th class="num">Paid / Added ₹</th><th class="num">From Alerts</th><th>Status</th></tr></thead><tbody>${rows}</tbody>
  <tfoot><tr><td><b>Cards total</b><div class="hint">wallets ${drcr(-oweW)}</div></td><td class="num"><b>${drcr(-oweC)}</b></td><td class="num"><b>${drcr(-r2(cards.reduce((t,r)=>t+r.bill,0)))}</b></td><td colspan="3"></td><td class="num"><b>${R.reduce((t,r)=>t+r.nsp,0)}</b></td><td class="num" style="color:#c0392b"><b>${inr.format(tot("sp"))}</b></td><td class="num" style="color:#1f5fa8"><b>${inr.format(tot("cr"))}</b></td><td class="num"><b>${drcr(tot("cr")-tot("sp"))}</b></td><td class="num"><b>${inr.format(tot("pay"))}</b></td><td class="num"><b>${R.reduce((t,r)=>t+r.nal,0)}</b></td><td></td></tr></tfoot></table></div>
  <p class="hint" style="margin:6px 12px 10px">Owe Now = Bill Unpaid + Net Unbilled, from the alert mails, without waiting for a statement. Spends are counted since the last bill (billing cycle, not calendar month); wallets from the 1st of the month. Alert entries are replaced by the statement when it is uploaded; bill payments come with the bank statement and reduce Bill Unpaid.</p></section>`};
J.act("ubOpen",el=>{const a=J.get("accounts",el.dataset.x);if(!a)return;const r=rowData(a);const ro=J.readOnly?.();
  const rows=r.E.map(e=>{const v=e.v,o=e.o;const mic=o.s?arr(J.get("accounts",o.a)?.svc).find(x=>x.id===o.s)?.name:"";const desc=(v.lines.find(l=>l.a===a.id)?.n||v.narr||"").replace(/^Refund · /,"");
    return `<tr><td class="nowrap">${fmtDate(e.p.date)}${e.it?.t?`<div class="hint">${esc(e.it.t)}</div>`:""}</td><td>${esc(desc.slice(0,60))}</td><td>${o.a?(J.ledLink?J.ledLink(o.a,J.accName(o.a)||"?"):esc(J.accName(o.a)))+(mic?` › ${esc(mic)}`:""):"—"}${e.cls?' <span class="chip warn">classify</span>':""}</td><td class="num" style="color:#c0392b">${e.p.cr?inr.format(e.p.cr):""}</td><td class="num" style="color:#1f5fa8">${e.p.dr?inr.format(e.p.dr):""}</td><td>${esc(e.pay?"Payment":e.src)}${e.it?`<div class="hint">${esc(e.it.note||e.it.state)}</div>`:""}</td><td>${e.it&&e.it.state==="notOnStmt"&&!ro?`<button class="btn small danger" data-a="ubDel" data-x="${esc(v.id)}">Delete</button>`:""}</td></tr>`}).join("");
  const held=r.held.map(i=>`<tr class="muted"><td>${fmtDate(i.d)}</td><td>${esc(i.desc)}</td><td>${esc(J.accName(i.other)||"")}</td><td></td><td class="num">${inr.format(i.amt)}</td><td>Waits for bank statement</td><td></td></tr>`).join("");
  J.drawer({title:short(a.id)+" · "+a.name+" — cycle from "+fmtDate(r.cy.from),wide:true,submit:"Close",body:`<div class="tbl-wrap"><table class="sheet"><thead><tr><th>Date</th><th>Description</th><th>Mapped To (Ledger › Micro)</th><th class="num">Spent ₹ (Cr)</th><th class="num">In ₹ (Dr)</th><th>Source</th><th></th></tr></thead><tbody>${rows+held||'<tr><td colspan="7" class="muted">Nothing since the last bill.</td></tr>'}</tbody>
   <tfoot><tr><td colspan="3"><b>${r.nsp} spends</b></td><td class="num" style="color:#c0392b"><b>${inr.format(r.sp)}</b></td><td class="num" style="color:#1f5fa8"><b>${inr.format(r2(r.cr+r.pay))}</b></td><td colspan="2"></td></tr></tfoot></table></div>
   ${r.cy.miss?`<p class="note">The bill of ${fmtDate(r.cy.miss)} has been generated but its statement is not uploaded yet; its spends are not in this table.</p>`:""}`,onSubmit:async()=>true})});
J.act("ubDel",el=>{const id=el.dataset.x;const v=J.get("vouchers",id);if(!v||!isAlertV(v))return;
  J.drawer({title:"Delete alert entry",submit:"Delete",danger:true,body:`<p>${fmtDate(v.date)} · ${esc(v.narr||"")} · ${inr.format(J.vAmount?J.vAmount(v):0)}</p><p class="hint">This alert entry is not on the uploaded statement (a failed or reversed payment). Deleting it removes it from the card ledger.</p>`,
   onSubmit:async()=>{await J.deleteVoucher(id);const D=doc();await save({...D,items:arr(D.items).map(i=>i.vid===id?{...i,state:"removed",note:"Deleted — not on statement"}:i)});toast("Alert entry deleted");J.render();return true}})});
})();
