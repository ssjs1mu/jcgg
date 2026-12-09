/* Weekly cash / bank register (Accounts → "Weekly register").
   A rough, stand-alone register for the days before the real statements arrive: every cash, bank, card and wallet entry is typed here
   and the page shows, per account, the actual book balance plus the register's movement = rough balance. It posts NOTHING to the books.
   When the real statement of an account is uploaded, every register entry of that account dated up to the statement's last line (and typed
   before the upload) is erased by itself, so the balance becomes the actual statement balance again. Before an entry is erased, its party
   is used as a reference: if the statement line for the same amount could not be assigned (it sits in Suspense) and the party matches a
   ledger name, the line is moved to that ledger. Each entry also carries Category › Sub-category › Micro-category (typed or picked; new names can be added and edited here and stay in this register only —
   nothing is added to the real ledgers). When the statement is uploaded the line is mapped to the matching real ledger (and micro-category) so nothing needs Suspense;
   a sub-category that has no ledger yet is created at that moment. Data: meta doc  weekreg  (entries[], cleared[], opts{cats,subs,micros}). */
(()=>{
const J=window.J,{S,esc,fmtDate,today,toast,fld,txt,num,r2}=J;const arr=x=>Array.isArray(x)?x:[];
const KINDS=["cash","bank","card","wallet"];
const doc=()=>J.get("meta","weekreg")||{id:"weekreg",kind:"weekreg",entries:[],cleared:[]};
const save=async d=>{d={...d,id:"weekreg",kind:"weekreg"};await J.store.put("meta",d);try{S.c.meta.set("weekreg",d)}catch(e){}};
const inr=n=>"₹"+Math.abs(n).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
const drcr=n=>Math.abs(n)<0.005?`<b>${inr(0)}</b>`:n>0?`<b style="color:#1d4ed8">${inr(n)} Dr</b>`:`<b style="color:#b91c1c">${inr(n)} Cr</b>`;
const ymd=t=>t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0");
const monday=d=>{const t=new Date(d+"T00:00:00");t.setDate(t.getDate()-(t.getDay()+6)%7);return ymd(t)};
const accs=()=>J.all("accounts").filter(a=>KINDS.includes(a.kind)&&a.active!==false).sort((a,b)=>KINDS.indexOf(a.kind)-KINDS.indexOf(b.kind)||String(a.name).localeCompare(String(b.name)));
const bookBal=id=>{let b=+(J.get("accounts",id)?.opening||0);for(const p of J.D?.post?.get(id)||[])b+=p.dr-p.cr;return r2(b)};
const nm=id=>J.accName?J.accName(id):(J.get("accounts",id)?.name||id);
const lbl=id=>{const a=J.get("accounts",id);if(!a)return esc(id);return J.ledLink?J.ledLink(id,nm(id)):esc(nm(id))};
const norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ").trim();
// ---- the page
J.vWeekReg=()=>{const d=doc(),E=arr(d.entries).slice().sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:(b.at||0)-(a.at||0));const A=accs();
  const mv={};for(const e of E){const m=mv[e.acc]||(mv[e.acc]={i:0,o:0});m.i=r2(m.i+(+e.in||0));m.o=r2(m.o+(+e.out||0))}
  const sumRows=A.map(a=>{const m=mv[a.id]||{i:0,o:0},b=bookBal(a.id);return `<tr class="${mv[a.id]?"":"muted"}"><td>${lbl(a.id)}</td><td class="num">${drcr(b)}</td><td class="num">${m.i?inr(m.i):""}</td><td class="num">${m.o?inr(m.o):""}</td><td class="num">${drcr(r2(b+m.i-m.o))}</td></tr>`}).join("");
  const weeks=[...new Set(E.map(e=>monday(e.d)))];
  const body=weeks.map(w=>{const L=E.filter(e=>monday(e.d)===w);const ti=r2(L.reduce((s,e)=>s+(+e.in||0),0)),to=r2(L.reduce((s,e)=>s+(+e.out||0),0));
    return `<tr><th colspan="8" style="background:#E6F7F4;color:#0F5E54;text-align:left;font-size:12px">Week of ${esc(fmtDate(w))} · in ${inr(ti)} · out ${inr(to)}</th></tr>`+L.map(e=>`<tr><td>${esc(fmtDate(e.d))}</td><td>${lbl(e.acc)}</td><td>${esc(e.p||"")}</td><td>${[e.cat,e.sub,e.micro].filter(Boolean).map(esc).join(" › ")}</td><td class="hint">${esc(e.note||"")}</td><td class="num">${e.in?inr(e.in):""}</td><td class="num">${e.out?inr(e.out):""}</td><td style="white-space:nowrap"><button class="btn small" data-a="wrEdit" data-x="${esc(e.id)}">Edit</button></td></tr>`).join("")}).join("");
  return `<section class="panel"><div class="row" style="justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h2 style="margin:0">Weekly cash & bank register</h2><span class="row" style="gap:8px"><button class="btn small" data-a="wrOpts">Register-only options</button><button class="btn small" data-a="wrCsv">Download</button><button class="btn primary small" data-a="wrAdd">+ Add entry</button></span></div>
  <p class="hint" style="margin:6px 0 10px">Rough accounting until the statements arrive — posts nothing to the books. Balance shown = actual book balance + this register. When an account's real statement is uploaded, its entries here (up to the statement date) are erased and the actual balance stands.${arr(d.cleared).length?` <b>${arr(d.cleared).length}</b> entr${arr(d.cleared).length===1?"y":"ies"} cleared by statements so far.`:""}</p>
  <div class="tbl-wrap"><table class="fit"><thead><tr><th>Account</th><th class="num">Actual balance</th><th class="num">Register in</th><th class="num">Register out</th><th class="num">Rough balance</th></tr></thead><tbody>${sumRows}</tbody></table></div></section>
  <section class="panel"><h3 style="margin:0 0 8px">Entries waiting for statements</h3><div class="tbl-wrap"><table class="fit"><thead><tr><th>Date</th><th>Account</th><th>Party</th><th>Category › Sub › Micro</th><th>Note</th><th class="num">In ₹</th><th class="num">Out ₹</th><th></th></tr></thead><tbody>${body||`<tr><td colspan="8" class="muted">No rough entries — everything is matched to statements.</td></tr>`}</tbody></table></div></section>`};
// ---- add / edit
const drawer=id=>{const e=arr(doc().entries).find(x=>x.id===id)||{};const A=accs();
  const parties=[...new Set([...arr(doc().entries).map(x=>x.p),...arr(doc().cleared).map(x=>x.p)].filter(Boolean))];
  J.drawer({title:(id?"Edit":"Add")+" entry · Weekly register",submit:"Save",body:`<div class="form">${fld("Date",`<input type="date" name="d" value="${esc(e.d||today())}">`)}
   ${fld("Account",`<select name="acc">${A.map(a=>`<option value="${esc(a.id)}" ${a.id===e.acc?"selected":""}>${esc(nm(a.id))}</option>`).join("")}</select>`)}
   ${fld("Party / reference",`<input name="p" list="wr-parties" value="${esc(e.p||"")}" placeholder="Who paid / was paid — used to find the ledger on the statement"><datalist id="wr-parties">${parties.map(p=>`<option value="${esc(p)}">`).join("")}${J.all("accounts").filter(a=>!a.sys&&!KINDS.includes(a.kind)).slice(0,400).map(a=>`<option value="${esc(a.name)}">`).join("")}</datalist>`)}
   ${fld("Category",`<input name="cat" id="wr-cat" list="wr-cats" value="${esc(e.cat||"")}" placeholder="Pick or type a new category"><datalist id="wr-cats">${catList().map(c=>`<option value="${esc(c)}">`).join("")}</datalist>`)}
   ${fld("Sub-category",`<input name="sub" id="wr-sub" list="wr-subs" value="${esc(e.sub||"")}" placeholder="Ledger / head — pick or type new"><datalist id="wr-subs">${subList(e.cat).map(c=>`<option value="${esc(c)}">`).join("")}</datalist>`)}
   ${fld("Micro-category",`<input name="micro" id="wr-micro" list="wr-micros" value="${esc(e.micro||"")}" placeholder="Pick or type new"><datalist id="wr-micros">${microList(e.sub).map(c=>`<option value="${esc(c)}">`).join("")}</datalist>`)}
   <p class="hint" style="margin:0">New names stay in this register only. When the statement is uploaded the line goes to the matching ledger.</p>
   ${fld("Received (In) ₹",num("in",e.in||""))}${fld("Paid (Out) ₹",num("out",e.out||""))}${fld("Note",txt("note",e.note||""))}${id?`<label class="row" style="gap:6px"><input type="checkbox" name="rm"> Remove this entry</label>`:""}</div>`,
   onSubmit:async fd=>{const d=doc();const list=arr(d.entries).filter(x=>x.id!==id);if(id&&fd.rm){await save({...d,entries:list});toast("Entry removed");return}
     const i=r2(+fd.in||0),o=r2(+fd.out||0);if(!(i>0||o>0))return "Enter the amount received or paid.";if(i>0&&o>0)return "Enter either received or paid in one entry.";if(!fd.acc)return "Choose the account.";
     const cat=String(fd.cat||"").trim(),sub=String(fd.sub||"").trim(),micro=String(fd.micro||"").trim();const op=optsOf();const has=(l,n)=>l.some(x=>norm(x)===norm(n));
     const opts={cats:[...op.cats],subs:[...op.subs],micros:[...op.micros]};
     if(cat&&!has(catList(),cat))opts.cats.push(cat);
     if(sub&&!has(subList(""),sub))opts.subs.push({cat,name:sub});
     if(micro&&!has(microList(sub),micro))opts.micros.push({sub,name:micro});
     list.push({id:id||"wr-"+J.uid(),d:fd.d||today(),acc:fd.acc,p:String(fd.p||"").trim(),cat,sub,micro,in:i,out:o,note:String(fd.note||"").trim(),at:e.at||Date.now()});await save({...d,entries:list,opts});toast("Saved")}})};
// the sub-category and micro-category pick lists follow what is chosen above them
document.addEventListener("input",ev=>{const t=ev.target;if(!t||!t.id)return;
  if(t.id==="wr-cat"){const l=document.getElementById("wr-subs");if(l)l.innerHTML=subList(t.value).map(c=>`<option value="${esc(c)}">`).join("")}
  else if(t.id==="wr-sub"){const l=document.getElementById("wr-micros");if(l)l.innerHTML=microList(t.value).map(c=>`<option value="${esc(c)}">`).join("");
    const a=realLedger(t.value,"");const c=document.getElementById("wr-cat");if(a&&c&&!c.value)c.value=(J.expCatOf?.(a)||a.cat||"")}});
// register-only options: rename or remove (empty a name to remove it); entries follow the rename. Real categories / ledgers are never changed here.
J.act("wrOpts",()=>{const o=optsOf();const row=(k,i,v,extra)=>`<tr><td>${k}</td><td class="hint">${esc(extra||"")}</td><td><input name="o_${k[0]}_${i}" value="${esc(v)}"></td></tr>`;
  J.drawer({title:"Register-only options",submit:"Save",body:`<p class="hint">Names added from entries here. They exist only in this register — rename one (entries follow) or clear it to remove. Real categories and ledgers are not touched.</p>
   <table class="fit"><thead><tr><th>Level</th><th>Under</th><th>Name</th></tr></thead><tbody>${o.cats.map((c,i)=>row("Category",i,c,"")).join("")}${o.subs.map((x,i)=>row("Sub-category",i,x.name,x.cat)).join("")}${o.micros.map((x,i)=>row("Micro-category",i,x.name,x.sub)).join("")}${o.cats.length+o.subs.length+o.micros.length?"":`<tr><td colspan="3" class="muted">None yet.</td></tr>`}</tbody></table>`,
   onSubmit:async fd=>{const d=doc();const E=arr(d.entries).map(e=>({...e}));const n={cats:[],subs:[],micros:[]};
     o.cats.forEach((c,i)=>{const v=String(fd["o_C_"+i]??c).trim();E.forEach(e=>{if(norm(e.cat)===norm(c))e.cat=v});if(v)n.cats.push(v)});
     o.subs.forEach((x,i)=>{const v=String(fd["o_S_"+i]??x.name).trim();E.forEach(e=>{if(norm(e.sub)===norm(x.name))e.sub=v});if(v)n.subs.push({...x,name:v})});
     o.micros.forEach((x,i)=>{const v=String(fd["o_M_"+i]??x.name).trim();E.forEach(e=>{if(norm(e.micro)===norm(x.name))e.micro=v});if(v)n.micros.push({...x,name:v})});
     await save({...d,entries:E,opts:n});toast("Options saved")}})});
J.act("wrAdd",()=>drawer(""));J.act("wrEdit",el=>drawer(el.dataset.x));
J.act("wrCsv",()=>J.saveFile("weekly-register.csv",J.toCSV([["Date","Account","Party","Note","In","Out"],...arr(doc().entries).map(e=>[e.d,nm(e.acc),e.p||"",e.note||"",e.in||"",e.out||""])])));
// ---- reference used while a statement is being read (mod-import.js) and again after posting
const toks=x=>norm(x).split(" ").filter(w=>w.length>=3);
const wrAcc=party=>{const t=norm(party);if(!t)return null;const L=J.all("accounts").filter(a=>!a.sys&&!KINDS.includes(a.kind)&&a.kind!=="suspense");
  const names=a=>[a.name,...arr(a.aliases),a.upiName||""].map(norm).filter(Boolean);
  let h=L.filter(a=>names(a).includes(t));if(h.length===1)return h[0];if(h.length>1)return null;
  const w=toks(party);if(!w.length)return null;h=L.filter(a=>{const hay=" "+names(a).join(" | ")+" ";return w.every(x=>hay.includes(x))});return h.length===1?h[0]:null};
// ---- category ladder: real ones come from the books, register-only ones from opts
const optsOf=()=>{const o=doc().opts||{};return {cats:arr(o.cats),subs:arr(o.subs),micros:arr(o.micros)}};
const ledgers=side=>J.all("accounts").filter(a=>!a.sys&&a.active!==false&&(side?a.kind===(side==="out"?"expense":"income"):(a.kind==="expense"||a.kind==="income")));
const realCats=()=>[...new Set([...(J.expCats?J.expCats():[]),...(J.incCats?J.incCats():[])])];
const uniq=l=>[...new Set(l.filter(Boolean))].sort((a,b)=>a.localeCompare(b));
const catList=()=>uniq([...realCats(),...optsOf().cats]);
const subList=cat=>{const n=norm(cat);return uniq([...ledgers().filter(a=>!n||norm(J.expCatOf?.(a)||J.incCatOf?.(a)||a.cat)===n||a.cat&&norm(a.cat)===n).map(a=>a.name),...optsOf().subs.filter(x=>!n||norm(x.cat)===n).map(x=>x.name)])};
const microList=sub=>{const n=norm(sub);return uniq([...ledgers().filter(a=>norm(a.name)===n).flatMap(a=>arr(a.svc).filter(c=>c.active!==false).map(c=>c.name)),...optsOf().micros.filter(x=>!n||norm(x.sub)===n).map(x=>x.name)])};
const realLedger=(sub,cat,side)=>{const n=norm(sub);if(!n)return null;let h=ledgers(side).filter(a=>norm(a.name)===n);if(h.length>1&&cat)h=h.filter(a=>norm(a.cat)===norm(cat));return h.length===1?h[0]:null};
// a register entry's classification → the real ledger it belongs to (or the name of one to create when its statement is uploaded)
const clsOf=(e,side)=>{if(!String(e.sub||"").trim())return null;const a=realLedger(e.sub,e.cat,side);return a?{a:a.id,exists:true}:{a:"new:"+String(e.sub).trim(),exists:false}};
J.wregSvc=async(ledId,name)=>{name=String(name||"").trim();const a=J.get("accounts",ledId);if(!a||!name)return "";const L=arr(a.svc);const h=L.find(c=>norm(c.name)===norm(name));if(h)return h.id;
  const rec={id:"svc-"+J.uid(),name,active:true,provider:""};const n={...a,svc:[...L,rec]};await J.store.put("accounts",n);try{S.c.accounts.set(n.id,n)}catch(e){}return rec.id};
// called by the statement import once the ledger of a line is known: gives a newly made ledger its category and tags the micro-category
J.wregApply=async(r,c)=>{const a=J.get("accounts",c);if(!a||!["expense","income"].includes(a.kind))return;
  if(r.regCat&&!a.cat){try{await J.store.patch("accounts",c,{cat:r.regCat});const n=J.get("accounts",c);if(n)n.cat=r.regCat}catch(e){}}
  if(r.regMicro&&!r.svc){try{r.svc=await J.wregSvc(c,r.regMicro)}catch(e){}}};
J.wregAcc=wrAcc;
const loose=a=>a==="suspense"||/^make:suspense:/.test(a)||J.get("accounts",a)?.kind==="suspense";
J.wregRef=(target,r,c,used)=>{if(!c||!loose(c.a))return null;const amt=r.out||r.inn;const side=r.out?"out":"in";
  const e=arr(doc().entries).find(x=>x.acc===target&&!used.has(x.id)&&(+x[side]||0)&&Math.abs((+x[side])-amt)<0.01&&Math.abs((new Date(x.d)-new Date(r.d))/864e5)<=5&&(String(x.p||"").trim()||String(x.sub||"").trim()));
  if(!e)return null;used.add(e.id);const a=wrAcc(e.p);if(a)return {a:a.id,by:"Weekly register · "+e.p};
  const k=clsOf(e,side);r.regCat=e.cat||"";r.regMicro=e.micro||"";
  if(k){let svc="";if(k.exists&&e.micro){const L=J.get("accounts",k.a);svc=arr(L?.svc).find(x=>norm(x.name)===norm(e.micro))?.id||""}
    return {a:k.a,by:"Weekly register · "+[e.cat,e.sub,e.micro].filter(Boolean).join(" › "),svc,note:"Weekly register: "+(e.p||"")+(e.note?" — "+e.note:"")}}
  return {a:c.a,by:c.by,regParty:e.p,note:"Weekly register: "+e.p+(e.note?" — "+e.note:"")}};
// ---- statement arrives → reference, then erase
let busy=false;
const sweep=async()=>{if(busy||J.readOnly?.())return;const d=doc(),E=arr(d.entries);if(!E.length)return;busy=true;
  try{const keep=[],gone=[];
    for(const e of E){const P=(J.D?.post?.get(e.acc)||[]).filter(p=>p.v?.imp&&p.date>=e.d&&(p.v.createdAt||0)>=(e.at||0));
      if(!P.length){keep.push(e);continue}
      // reference: an unassigned (Suspense) statement line of the same amount within 5 days takes the party's ledger
      const amt=+e.in||+e.out,t=norm(e.p);
      {const side=e.out?"out":"in";const a=t&&wrAcc(e.p);let tgt=a?a.id:"",ok=false;
        if(!tgt){const k=clsOf(e,side);if(k)tgt=k.exists?k.a:await J.ensureAcc(String(e.sub).trim(),side==="out"?"expense":"income")}
        if(tgt){const tw=P.find(p=>Math.abs((+p.dr||+p.cr)-amt)<0.01&&Math.abs((new Date(p.date)-new Date(e.d))/864e5)<=5&&arr(p.v.lines).some(l=>J.get("accounts",l.a)?.kind==="suspense"));
          if(tw){let s_=""; if(!a){await J.wregApply({regCat:e.cat,regMicro:e.micro,svc:""},tgt);s_=e.micro?await J.wregSvc(tgt,e.micro):""}
            const lines=arr(tw.v.lines).map(l=>J.get("accounts",l.a)?.kind==="suspense"?{...l,a:tgt,...(s_?{s:s_}:{})}:l);try{await J.store.patch("vouchers",tw.v.id,{lines})}catch(x){}}}}
      gone.push({...e,clearedAt:Date.now()})}
    if(gone.length)await save({...d,entries:keep,cleared:[...gone,...arr(d.cleared)].slice(0,300)})}
  finally{busy=false}};
J.afterRender.push(()=>{setTimeout(sweep,300)});
})();
