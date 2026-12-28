/* Home → QR Codes: every QR code of all apps on one page, numbered, each with what it is for.
   The list is not kept here: it is read live from the dashboard repo (data/qr.json, the same list its own QR Codes page shows), so a new QR is added in one place.
   Entries marked who:"owner" (robot control) show for the Super Admin only. Nothing private is in the list. */
(()=>{
const J=window.J,{S,esc}=J;
const BASE="https://ssjs1mu.github.io/jcgg-dashboard/data/";
let D=null,app={},err="",at=0,busy=null,lib=null;
const get=async f=>{const r=await fetch(BASE+f+"?_="+Date.now(),{cache:"no-store"});if(!r.ok)throw new Error(f);return r.json()};
const getLib=()=>lib??=new Promise((ok,no)=>{if(window.qrcode)return ok();const s=document.createElement("script");s.src=window.FAMART_QR||"https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";s.onload=()=>ok();s.onerror=()=>{lib=null;no(new Error("QR maker"))};document.head.appendChild(s)});
const load=()=>busy||(busy=(async()=>{try{const [d,a]=await Promise.all([get("qr.json"),get("app.json").catch(()=>({})),getLib()]);D=d;app=a;err=""}catch(e){err="The QR list could not be loaded — check the internet and open this page again."}at=Date.now()})().finally(()=>{busy=null;paint()}));
const ok=u=>/^https:\/\//.test(u||""),col=c=>/^#[0-9a-f]{6}$/i.test(c)?c:"#14213d";
const draw=(u,n)=>{const q=window.qrcode(0,"M");q.addData(u);q.make();const k=q.getModuleCount();let d="";for(let y=0;y<k;y++)for(let x=0;x<k;x++)if(q.isDark(y,x))d+=`M${x+4} ${y+4}h1v1h-1z`;return `<svg viewBox="0 0 ${k+8} ${k+8}" shape-rendering="crispEdges" role="img" aria-label="QR code: ${esc(n)}"><rect width="${k+8}" height="${k+8}" fill="#fff"/><path d="${d}" fill="#10131a"/></svg>`};
const CSS=`<style>.qrb-g{font-size:16px;margin:16px 0 8px;color:var(--qc);border-bottom:3px solid var(--qc);padding-bottom:4px}.qrb-w{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:12px}.qrb{background:#fff;color:#14213d;border-radius:12px;border-top:7px solid var(--qc);padding:11px;text-align:center;display:flex;flex-direction:column;align-items:center;box-shadow:0 1px 4px rgba(20,33,61,.15)}.qrb h3{font-size:15px;margin:0;display:flex;gap:8px;align-items:center;text-align:left;color:#14213d}.qrb h3 i{font-style:normal;background:var(--qc);color:#fff;border-radius:50%;min-width:26px;height:26px;display:grid;place-items:center;font-size:13px}.qrb svg,.qrb-l{width:180px;height:180px;margin:8px 0}.qrb-l{border:2px dashed #8b98b5;border-radius:12px;display:grid;place-items:center;font-size:13px;padding:12px;color:#46546f}.qrb p{margin:0;font-size:13.5px;color:#46546f;flex:1}.qrb a{margin-top:9px;background:var(--qc);color:#fff!important;text-decoration:none;font-weight:700;border-radius:9px;padding:7px 18px}</style>`;
const inner=()=>{if(!D||!window.qrcode)return `<p class="hint">${esc(err||"Loading the QR codes…")}</p>`;let n=0;const sa=J.myRole()==="Super Admin";
  return CSS+D.groups.map(g=>{const L=g.items.filter(i=>i.who!=="owner"||sa);if(!L.length)return "";
    return `<section style="--qc:${col(g.color)}"><h2 class="qrb-g">${esc(g.name)}</h2><div class="qrb-w">${L.map(i=>{const u=i.drive==="app"?(app.driveId?"https://drive.google.com/uc?export=download&id="+encodeURIComponent(app.driveId):""):i.url,go=ok(u)?u:i.open;n++;
      return `<div class="qrb"><h3><i>${n}</i>${esc(i.name)}</h3>${ok(u)?draw(u,i.name):`<div class="qrb-l">${i.open?"Private. Tap Open on your linked phone to show it.":"Not available now"}</div>`}<p>${esc(i.for)}</p>${ok(go)?`<a href="${esc(go)}" target="_blank" rel="noopener">Open</a>`:""}</div>`}).join("")}</div></section>`}).join("")};
function paint(){document.querySelectorAll(".qrb-box").forEach(b=>{b.innerHTML=inner()})}
const page=()=>{if(Date.now()-at>3e5)load();return `<div class="qrb-box">${inner()}</div>`};
{const h=J.MODS.find(m=>m.id==="home");if(h)h.tabs.push(["qr","QR Codes",page])}
})();
