/* Update-ready button: sits beside the JCGG name at the top of the left bar. It looks at the published index.html (a plain file — no database reads)
   every few minutes and when you return to the tab; when a newer release is live the button blinks. One tap loads the new version. */
(()=>{
const cur=(()=>{const s=[...document.scripts].map(x=>x.src).find(x=>/js\/versions\.js\?v=/.test(x));return s?s.split("?v=")[1]:""})();
if(!cur)return;
let ready="",busy=false;
const mk=()=>{const b=document.querySelector(".brand");if(!b)return null;let u=document.getElementById("updBtn");if(u)return u;
  u=document.createElement("button");u.id="updBtn";u.type="button";u.hidden=true;u.className="upd";u.textContent="⟳ Update";u.title="A new version is ready — tap to load it";u.setAttribute("aria-label","New version ready — tap to update");
  u.onclick=async()=>{u.disabled=true;u.textContent="Updating…";try{const rs=await (navigator.serviceWorker?.getRegistrations?.()||[]);await Promise.all(rs.map(r=>r.update().catch(()=>{})))}catch(e){}
    const url=new URL(location.href);url.searchParams.set("u",ready||Date.now());location.replace(url.toString())};
  b.appendChild(u);return u};
async function check(){if(busy||document.hidden)return;busy=true;try{const r=await fetch("index.html?_="+Date.now(),{cache:"no-store"});if(!r.ok)return;const t=await r.text();const m=t.match(/js\/versions\.js\?v=([\w-]+)/);
    if(m&&m[1]!==cur){ready=m[1];const u=mk();if(u)u.hidden=false}}catch(e){}finally{busy=false}}
setTimeout(check,20000);setInterval(check,180000);document.addEventListener("visibilitychange",()=>{if(!document.hidden)setTimeout(check,1500)});
})();
