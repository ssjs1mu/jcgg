/* Puja Cash Box — a golden chest on the MIS report with Shree Shakambhari Mata on its lock plate.
   Opening it lifts the lid and shows the box's own ledger: every receipt and spend, with a running balance, add / edit / delete.
   It is a SEPARATE ledger (the Shakambhari record book, meta doc "shakbook"): it posts no voucher, touches no JCGG or personal book,
   and is in no balance sheet or reconciliation. The only link is one-way: the monthly payment to Mata from Personal A/c Cash is
   READ from the books and shows up as money received. Nothing the box does ever writes back. */
(()=>{
const J=window.J,{S,esc,fmtDate,today,toast,r2}=J;const arr=x=>Array.isArray(x)?x:[];
const sk=()=>J.shak;
const img=()=>J.get("meta","shakbook")?.img||"";
// the Mata picture: the one the owner uploaded, else a golden lotus-and-halo emblem until a photo is set
const EMB=`<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="pbh" cx="50%" cy="42%" r="60%"><stop offset="0" stop-color="#FFF3B0"/><stop offset=".6" stop-color="#F6B93B"/><stop offset="1" stop-color="#B8730B"/></radialGradient></defs><circle cx="50" cy="50" r="48" fill="#7A1F1F"/><circle cx="50" cy="44" r="30" fill="url(#pbh)" opacity=".9"/><circle cx="50" cy="40" r="11" fill="#F2C7A0"/><path d="M36 62c3-12 25-12 28 0l4 22H32z" fill="#C62828"/><path d="M30 78c6-10 14-8 20-2 6-6 14-8 20 2-6 8-14 10-20 6-6 4-14 2-20-6z" fill="#F48FB1" stroke="#FFD54F" stroke-width="1.2"/><path d="M40 33c2-9 18-9 20 0" fill="none" stroke="#FFD54F" stroke-width="3"/></svg>`;
const face=cls=>img()?`<img class="${cls||""}" src="${esc(img())}" alt="Shree Shakambhari Mata">`:EMB;
const chestSVG=(open)=>`<svg viewBox="0 0 120 96" class="pb-chest-svg" aria-hidden="true"><defs><linearGradient id="pbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE27A"/><stop offset=".5" stop-color="#E7A913"/><stop offset="1" stop-color="#9A5F05"/></linearGradient></defs>
<rect x="8" y="44" width="104" height="46" rx="6" fill="url(#pbg)" stroke="#7A4A04" stroke-width="2"/><rect x="8" y="58" width="104" height="6" fill="#7A4A04" opacity=".35"/>
<path d="M8 44V30c0-14 104-14 104 0v14z" fill="url(#pbg)" stroke="#7A4A04" stroke-width="2" ${open?'transform="translate(0,-10) rotate(-8 8 44)"':""}/>
<rect x="34" y="40" width="8" height="50" fill="#7A4A04" opacity=".4"/><rect x="78" y="40" width="8" height="50" fill="#7A4A04" opacity=".4"/></svg>`;
// ---- the badge on the MIS report
J.pujaBadge=()=>{if(!sk())return "";const t=sk().tot();return `<button class="mt pb-badge" data-a="pbOpen" aria-label="Open the Puja cash box" title="Puja cash box — opens the box's own ledger (separate from the JCGG and personal books)"><span class="pb-b-art">${chestSVG(false)}<span class="pb-b-face">${face()}</span></span><span class="pb-b-txt"><small>Puja cash box</small><strong>${t.n?sk().inr(t.bal)+" "+(t.bal<-0.004?"Cr":"Dr"):"₹0.00"}</strong><span>${t.n?"in ₹"+Math.round(t.in).toLocaleString("en-IN")+" · out ₹"+Math.round(t.out).toLocaleString("en-IN"):"tap to open"}</span></span></button>`};
// ---- the vault: chest opens, the ledger rises out of it
let ov=null;
const ledger=()=>{const K=sk();const L=K.rows();const t=K.tot();
  return `<div class="pb-led-h"><div class="pb-led-id"><span class="pb-seal">${face()}</span><div><h2>Puja cash box</h2><div class="pb-sub">Shree Shakambhari Mata · its own ledger — no link to the JCGG or personal books</div></div></div>
   <div class="pb-bal"><small>Balance in the box</small><strong>${K.drcr(t.bal)}</strong></div></div>
   <div class="pb-tools"><button class="btn primary small" data-a="shakAdd">+ Add entry</button><button class="btn small" data-a="pbPic">Set Mata picture</button><span class="hint">Received ₹${t.in.toLocaleString("en-IN")} · Spent ₹${t.out.toLocaleString("en-IN")} · ${t.n} entr${t.n===1?"y":"ies"}</span></div>
   <div class="tbl-wrap"><table class="fit"><thead><tr><th>Date</th><th>Particulars</th><th class="num">In ₹</th><th class="num">Out ₹</th><th class="num">Balance</th><th></th></tr></thead><tbody>
   ${L.length?L.map(e=>`<tr class="${e.auto?"pb-auto":""}"><td>${esc(fmtDate(e.d))}</td><td>${esc(e.p||"")}${e.auto?' <span class="chip plain">from the books</span>':""}${e.note?`<div class="hint">${esc(e.note)}</div>`:""}</td><td class="num">${e.in?K.inr(e.in):""}</td><td class="num">${e.out?K.inr(e.out):""}</td><td class="num">${K.drcr(e.bal)}</td><td style="white-space:nowrap">${e.auto?`<button class="linkbtn" data-a="editv" data-x="${esc(e.vid)}" title="Open the payment in the books">${esc(e.no)}</button>`:`<button class="linkbtn" data-a="shakEdit" data-x="${esc(e.id)}">Edit</button> <button class="linkbtn pb-del" data-a="pbDel" data-x="${esc(e.id)}">Delete</button>`}</td></tr>`).join(""):`<tr><td colspan="6" class="hint">The box is empty. The monthly ₹1,100 paid to Mata from Personal A/c Cash appears here by itself; add expenses and any other receipts with “+ Add entry”.</td></tr>`}
   </tbody><tfoot><tr><th colspan="2">Total</th><th class="num">${K.inr(t.in)}</th><th class="num">${K.inr(t.out)}</th><th class="num">${K.drcr(t.bal)}</th><th></th></tr></tfoot></table></div>`};
const paint=()=>{if(!ov)return;const b=ov.querySelector(".pb-book");if(b)b.innerHTML=ledger()};
J.shakChanged=()=>{if(ov)setTimeout(paint,60)};
const open=()=>{if(ov||!sk())return;ov=document.createElement("div");ov.className="pb-ov";
  ov.innerHTML=`<div class="pb-rays"></div><div class="pb-stage"><div class="pb-chest"><div class="pb-lid"><span>${chestSVG(false)}</span></div><div class="pb-body"><div class="pb-plate">${face()}</div><div class="pb-lock"></div></div><div class="pb-glow"></div></div><div class="pb-book" role="dialog" aria-label="Puja cash box ledger">${ledger()}</div></div><button class="pb-x" data-a="pbClose" aria-label="Close the box">✕ Close the box</button>`;
  document.body.appendChild(ov);requestAnimationFrame(()=>requestAnimationFrame(()=>ov.classList.add("go")));setTimeout(()=>ov&&ov.classList.add("open"),700);setTimeout(()=>ov&&ov.classList.add("show"),1250)};
const close=()=>{if(!ov)return;const o=ov;o.classList.remove("show");setTimeout(()=>o.classList.remove("open"),250);setTimeout(()=>{o.classList.remove("go");},750);setTimeout(()=>{o.remove();if(ov===o)ov=null},1250)};
J.act("pbOpen",open);J.act("pbClose",close);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&ov&&!document.querySelector(".drawer-bg"))close()});
J.act("pbDel",el=>{if(!el.dataset.armed){el.dataset.armed="1";el.textContent="Tap again";setTimeout(()=>{if(el.isConnected){delete el.dataset.armed;el.textContent="Delete"}},4000);return}
  const K=sk();const list=arr(K.doc().entries).filter(x=>x.id!==el.dataset.x);K.save(list).then(()=>toast("Entry deleted"))});
J.act("pbPic",()=>{const f=document.createElement("input");f.type="file";f.accept="image/*";f.onchange=()=>{const file=f.files&&f.files[0];if(!file)return;const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement("canvas");const m=Math.min(1,360/Math.max(im.width,im.height));c.width=Math.round(im.width*m);c.height=Math.round(im.height*m);c.getContext("2d").drawImage(im,0,0,c.width,c.height);
  const d=c.toDataURL("image/jpeg",.85);const K=sk();K.save(arr(K.doc().entries)).then(async()=>{await J.store.put("meta",{...K.doc(),id:"shakbook",kind:"shakbook",img:d});try{S.c.meta.set("shakbook",{...K.doc(),img:d})}catch(e){}paint();toast("Mata picture set — also keep a copy in Google Drive");J.render()})};im.src=r.result};r.readAsDataURL(file)};f.click()});
})();
