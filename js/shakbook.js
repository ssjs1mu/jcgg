/* Shree Shakambhari Mata — record book (Sales & Cash → “Shakambhari record”).
   A stand-alone register of what is received and spent in the Shakambhari Mata account, with a running balance.
   It is a RECORD ONLY: it posts no voucher, touches no ledger, and is not part of the balance sheet, MIS or any reconciliation.
   (The monthly ₹1,100 paid to Mata from Personal A/c Cash flows into it by itself, read from that payment; expenses and any other receipts are typed here.)  Data: meta doc  shakbook  (entries[]), no new collection. */
(()=>{
const J=window.J,{S,esc,fmtDate,today,toast,fld,txt,num,r2}=J;const arr=x=>Array.isArray(x)?x:[];
const doc=()=>J.get("meta","shakbook")||{id:"shakbook",kind:"shakbook",entries:[]};
const save=async entries=>{const d={...doc(),id:"shakbook",kind:"shakbook",entries};await J.store.put("meta",d);try{S.c.meta.set("shakbook",d)}catch(e){}try{J.shakChanged&&J.shakChanged()}catch(e){}return d};
const inr=n=>"₹"+Math.abs(n).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
const drcr=n=>Math.abs(n)<0.005?`<b>${inr(0)}</b>`:n>0?`<b style="color:#1d4ed8">${inr(n)} Dr</b>`:`<b style="color:#b91c1c">${inr(n)} Cr</b>`;
// money that went into the box on its own: every payment to the Shree Shakambhari Mata staff ledger that was paid from a cash ledger
// (the monthly ₹1,100 from Personal A/c Cash). Read-only here — to change one, change that payment. Payments marked "paid before book start" are not cash and are left out.
const mata=()=>J.all("accounts").find(a=>a.kind==="staff"&&/shakambhari/i.test(a.name||""));
const auto=()=>{const a=mata();if(!a)return [];const out=[],seen=new Set();for(const p of (J.D?.post?.get(a.id)||[])){const v=p.v;if(!v||seen.has(v.id)||!(p.dr>0)||v.type!=="payment")continue;seen.add(v.id);
  const from=arr(v.lines).find(l=>+l.cr>0&&J.get("accounts",l.a)?.kind==="cash");if(!from)continue;
  out.push({id:"auto-"+v.id,vid:v.id,no:v.no,d:v.date,p:"Received from "+J.accName(from.a),note:(v.narr||"")+" · "+v.no,in:r2(p.dr),out:0,auto:1,at:v.createdAt||0})}return out};
const rows=()=>{let b=0;return [...arr(doc().entries),...auto()].sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:(x.at||0)-(y.at||0)).map(e=>{b=r2(b+(+e.in||0)-(+e.out||0));return {...e,bal:b}})};
J.vShakBook=()=>{const L=rows();const tin=r2(L.reduce((s,e)=>s+(+e.in||0),0)),tout=r2(L.reduce((s,e)=>s+(+e.out||0),0));const bal=r2(tin-tout);
  return `<section class="panel"><div class="row" style="justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h2 style="margin:0">Shree Shakambhari Mata — record book</h2><button class="btn primary small" data-a="shakAdd">+ Add entry</button></div>
  <p class="hint" style="margin:6px 0 10px">Record only — not linked to any ledger, the books, MIS or reconciliation. It simply keeps what is received and spent in the Mata account and its balance.</p>
  <div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Particulars</th><th class="num">Received ₹</th><th class="num">Spent ₹</th><th class="num">Balance</th><th></th></tr></thead><tbody>
  ${L.length?L.map(e=>`<tr><td>${esc(fmtDate(e.d))}</td><td>${esc(e.p||"")}${e.note?`<div class="hint">${esc(e.note)}</div>`:""}</td><td class="num">${e.in?inr(e.in):""}</td><td class="num">${e.out?inr(e.out):""}</td><td class="num">${drcr(e.bal)}</td><td>${e.auto?`<button class="linkbtn" data-a="editv" data-x="${esc(e.vid)}">${esc(e.no)}</button>`:`<button class="linkbtn" data-a="shakEdit" data-x="${esc(e.id)}">Edit</button>`}</td></tr>`).join(""):`<tr><td colspan="6" class="hint">No entries yet. Add the opening balance first (as “Received”), then each receipt and expense.</td></tr>`}
  </tbody><tfoot><tr><th colspan="2">Total</th><th class="num">${inr(tin)}</th><th class="num">${inr(tout)}</th><th class="num">${drcr(bal)}</th><th></th></tr></tfoot></table></div></section>`};
const drawer=id=>{const e=arr(doc().entries).find(x=>x.id===id)||{};
  J.drawer({title:(id?"Edit":"Add")+" entry · Shakambhari record book",submit:"Save",body:`<div class="form">${fld("Date",`<input type="date" name="d" id="f-d" value="${esc(e.d||today())}">`)}${fld("Particulars",txt("p",e.p||"","e.g. Opening balance / Received from JCGG / Puja samagri"))}${fld("Received ₹",num("in",e.in||""))}${fld("Spent ₹",num("out",e.out||""))}</div>${fld("Note",txt("note",e.note||""))}${id?`<label class="hint" style="display:block;margin-top:8px"><input type="checkbox" name="rm" value="1"> Remove this entry</label>`:""}`,
   onSubmit:async fd=>{const list=arr(doc().entries).filter(x=>x.id!==id);if(id&&fd.rm){await save(list);toast("Entry removed");return}
     const i=r2(+fd.in||0),o=r2(+fd.out||0);if(!(i>0||o>0))return "Enter the amount received or spent.";if(i>0&&o>0)return "Enter either received or spent in one entry.";if(!String(fd.p||"").trim())return "Enter the particulars.";
     list.push({id:id||"sb-"+J.uid(),d:fd.d||today(),p:String(fd.p).trim(),in:i,out:o,note:String(fd.note||"").trim(),at:e.at||Date.now()});await save(list);toast("Saved")}})};
J.shak={rows,tot:()=>{const L=rows();const i=r2(L.reduce((t,e)=>t+(+e.in||0),0)),o=r2(L.reduce((t,e)=>t+(+e.out||0),0));return {in:i,out:o,bal:r2(i-o),n:L.length}},drawer,doc,save,inr,drcr};
J.act("shakAdd",()=>drawer(""));J.act("shakEdit",el=>drawer(el.dataset.x));
})();
