/* QR codes to download the two Android apps: JCGG Care on the Home screen, JCGG Store on the Kitchen and Inventory screens (APKs from GitHub releases).
   - JCGG Care app (release "apk-latest"): staff attendance + Customer Care.
   - JCGG Store app (release "store-apk-latest"): store stock list, stock out, counts and edits (store logins ticked in Inventory → Usage → Store app).
   Scan with the phone camera → the APK downloads; install it (Allow "Install unknown apps" once).
   The QR is drawn as an inline SVG from the qrcode-generator library (same one the promotions use). */
(()=>{
const J=window.J;
const APPS=[
  {k:"care",url:"https://github.com/ssjs1mu/jcgg/releases/download/apk-latest/JCGG-Care.apk",t:"JCGG Care App",s:"Attendance · Customer Care",
   tip:"JCGG Care Android app — for staff attendance and Customer Care. Scan with the phone camera to download the APK, then install it. Tap here to download on this device."},
  {k:"store",url:"https://github.com/ssjs1mu/jcgg/releases/download/store-apk-latest/JCGG-Store.apk",t:"JCGG Store App",s:"Store Stock · Stock Out",
   tip:"JCGG Store Android app — for the store person: live stock from uploaded bills, mark items out of store, counts and item details. Sign in with a store login ticked in Inventory → Usage → Store app. Scan with the phone camera to download the APK, then install it."}];
const svg={};let loading=false,tried=false;
function draw(url,label){const q=window.qrcode(0,"M");q.addData(url);q.make();const n=q.getModuleCount(),c=3;let p="";
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))p+=`M${(x+2)*c} ${(y+2)*c}h${c}v${c}h-${c}z`;
  const w=(n+4)*c;return `<svg viewBox="0 0 ${w} ${w}" width="76" height="76" role="img" aria-label="QR code: download the ${label}" xmlns="http://www.w3.org/2000/svg"><rect width="${w}" height="${w}" fill="#fff"/><path d="${p}" fill="#17202a"/></svg>`}
function build(){
  if(tried||loading)return;loading=true;
  const done=()=>{try{for(const a of APPS)svg[a.k]=draw(a.url,a.t)}catch(e){console.warn("QR",e)}loading=false;tried=true;if(J.render)J.render()};
  if(window.qrcode)return done();
  const s=document.createElement("script");s.src=window.FAMART_QR||"https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";s.onload=done;s.onerror=()=>{loading=false};document.head.appendChild(s);
}
// compact tile: QR + app name + what it is for; the full explanation is a hover balloon
const tile=a=>`<a class="appqr" data-app="${a.k}" href="${a.url}" target="_blank" rel="noopener" title="${a.tip}" style="display:inline-flex;align-items:center;gap:8px;border:1px solid var(--line,#ddd);border-radius:10px;padding:4px 8px;text-decoration:none;color:#17202a;background:#fff">${svg[a.k]||'<span class="hint">QR…</span>'}<span style="font-size:12px;line-height:1.25;text-align:left"><b>${a.t}</b><br>${a.s}<br><span class="muted">Scan To Download (Android)</span></span></a>`;
// Home screen: JCGG Care app. Kitchen and Inventory screens: JCGG Store app (his rule: the store app QR sits with Kitchen and Inventory, not Home).
J.appQR=()=>{build();return tile(APPS[0])};
J.storeQR=()=>{build();return tile(APPS[1])};
})();
