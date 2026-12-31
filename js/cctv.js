/* Home → CCTV (owner only): live cameras on one page.
   The video does not come from the internet: a small program on the PC beside the cameras (kept outside this public repo) sends it, only to a
   device linked with its secret code. This file holds no camera, address or password. The code stays in this browser, signs every request
   (it is never sent itself) and is wiped on Sign out. Nothing about the cameras is written to the database. */
(()=>{
const J=window.J,{S,esc,toast}=J,KEY="jcgg-cctv";
const me=()=>!!S.me&&S.me.owner===true;
const APPS={ezykam:"ezyKam+",ezviz:"EZVIZ",ezyliv:"ezyLiv"},LOCAL="http://127.0.0.1:8790";
const st=f=>{try{return f()}catch(e){return null}};
const links=()=>{for(const s of ["sessionStorage","localStorage"]){const v=st(()=>JSON.parse(window[s].getItem(KEY)));if(v?.length)return v}return []};
const keep=(L,rem)=>{st(()=>sessionStorage.removeItem(KEY));st(()=>localStorage.removeItem(KEY));if(L.length)st(()=>window[rem?"localStorage":"sessionStorage"].setItem(KEY,JSON.stringify(L)))};
const remd=()=>!!st(()=>localStorage.getItem(KEY));
{const out=J.signOut;J.signOut=async w=>{stop();keep([]);return out(w)}}
/* only this PC, or the owner's private Tailscale network */
const addr=u=>{const x=st(()=>new URL(/^https?:/i.test(u)?u:"https://"+u));if(!x)return "";const l=["127.0.0.1","localhost"].includes(x.hostname);return (l&&x.protocol==="http:")||(x.protocol==="https:"&&/\.ts\.net$/i.test(x.hostname))?x.origin:""};

/* ---------- signed requests ---------- */
const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
async function call(l,path,data,signal){if(!me())throw new Error("Owner only");const body=data?JSON.stringify(data):"",t=String(Math.floor(Date.now()/1000)),n=hex(crypto.getRandomValues(new Uint8Array(16))),m=data?"POST":"GET";
  const k=await crypto.subtle.importKey("raw",enc.encode(l.k),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const s=hex(await crypto.subtle.sign("HMAC",k,enc.encode([t,n,m,path,hex(await crypto.subtle.digest("SHA-256",enc.encode(body)))].join("\n"))));
  let r;try{r=await fetch(l.u+path,{method:m,headers:{"X-T":t,"X-N":n,"X-S":s,...(data?{"Content-Type":"application/json"}:{})},...(data?{body}:{}),signal,cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"})}
  catch(e){if(e.name==="AbortError")throw e;throw new Error(l.u===LOCAL?"No answer from this PC. This address works only on the camera PC itself; on another PC or phone use its .ts.net address. On the camera PC: open Check.bat, and press Allow if the browser asks about the local network.":"No answer. Is the camera PC on, and is Tailscale switched on here and there?")}
  if(r.ok)return r;const j=await r.json().catch(()=>({}));throw new Error(j.err==="code"?"The secret code or this device's clock is not correct.":j.err||"Error "+r.status)}
const ask=async(l,p,d)=>(await call(l,p,d)).json();

/* ---------- player: one line per PC carries all its cameras ---------- */
class Tile{constructor(v,say){this.v=v;this.say=say;this.q=[];v.muted=true;v.playsInline=true;v.autoplay=true}
  open(init){this.close();let c="avc1.42E01F";for(let i=4;i<init.length-8;i++)if(init[i]===97&&init[i+1]===118&&init[i+2]===99&&init[i+3]===67){c="avc1."+hex(init.slice(i+5,i+8));break}
    const M=window.MediaSource||window.ManagedMediaSource;if(!M){this.say("This browser cannot show live video. Use Chrome.");return}
    const ms=this.ms=new M();if(window.ManagedMediaSource&&!window.MediaSource)this.v.disableRemotePlayback=true;this.url=URL.createObjectURL(ms);this.v.src=this.url;this.q=[init];
    ms.addEventListener("sourceopen",()=>{if(this.ms!==ms)return;try{this.b=ms.addSourceBuffer(`video/mp4; codecs="${c}"`);this.b.addEventListener("updateend",()=>this.next());this.next()}catch(e){this.say("Video type not supported")}},{once:true})}
  add(d){if(!this.ms)return;this.q.push(d);if(this.q.length>40)this.q.splice(1,this.q.length-20);this.next()}
  next(){const b=this.b,v=this.v;if(!b||b.updating||this.ms?.readyState!=="open")return;
    try{const r=v.buffered;if(r.length){const end=r.end(r.length-1);if(v.currentTime<r.start(r.length-1)||end-v.currentTime>4)v.currentTime=Math.max(r.start(r.length-1),end-1);if(v.paused)v.play().catch(()=>{});
      if(end-r.start(0)>30){b.remove(0,end-12);return}}
      if(this.q.length)b.appendBuffer(this.q.shift())}catch(e){this.q=[]}}
  close(){if(this.url)URL.revokeObjectURL(this.url);this.ms=this.b=this.url=null;this.q=[]}}
async function play(l,ids,hd,tiles,signal){const r=await call(l,"/live?c="+ids.join(",")+"&hd="+(hd?1:0),null,signal),rd=r.body.getReader();let parts=[],n=0;
  const take=k=>{const o=new Uint8Array(k);let i=0;while(i<k){const p=parts[0],m=Math.min(p.length,k-i);o.set(p.subarray(0,m),i);i+=m;if(m===p.length)parts.shift();else parts[0]=p.subarray(m)}n-=k;return o};
  const fill=async k=>{while(n<k){let to;const x=await Promise.race([rd.read(),new Promise((_,no)=>{to=setTimeout(()=>no(new Error("Line lost")),20000)})]).finally(()=>clearTimeout(to));if(x.done)throw new Error("Line lost");parts.push(x.value);n+=x.value.length}};
  try{for(;;){await fill(6);const h=take(6),len=new DataView(h.buffer).getUint32(2);await fill(len);const d=take(len),t=tiles[h[1]];if(!t)continue;if(h[0]===0)t.open(d);else if(h[0]===1)t.add(d);else if(h[0]===2)t.say(new TextDecoder().decode(d))}}
  finally{rd.cancel().catch(()=>{})}}

/* ---------- the wall: kept alive while the page redraws around it ---------- */
let wall=null,ctl=null,cams=[],err={},busy=false,big=null,run=0;const cols=()=>st(()=>localStorage.getItem(KEY+"-cols"))||"auto";
const dot=(el,s)=>{const c=el.querySelector(".cv-st");c.textContent=s==="live"?"Live":s==="connecting"?"Connecting":s==="reconnecting"?"Reconnecting":s;c.className="cv-st "+(s==="live"?"on":"");count()};
const count=()=>{const e=document.getElementById("cvCount");if(e)e.textContent=`${wall?wall.querySelectorAll(".cv-t .cv-st.on").length:0} of ${cams.length} Live`};
const active=()=>S.ready&&me()&&S.route.mod==="home"&&S.route.tab==="cctv"&&!document.hidden;
function stop(){run++;ctl?.abort();ctl=null;shut();wall?.querySelectorAll(".cv-t").forEach(t=>{t._p?.close();t.querySelector(".cv-st").className="cv-st"})}
async function load(){const L=links();if(busy)return;busy=true;const out=[];err={};
  await Promise.all(L.map(async(l,i)=>{try{(await ask(l,"/info")).cams.forEach(c=>out.push({...c,l:i}))}catch(e){err[i]=e.message}}));
  busy=false;cams=out.sort((a,b)=>a.l-b.l);build();if(active()){J.render();begin()}}
function build(){stop();wall=document.createElement("div");wall.className="cv-wall";
  for(const c of cams){const t=document.createElement("div");t.className="cv-t";t.innerHTML=`<video></video><span class="cv-n">${esc(c.name)}</span><span class="cv-st">Connecting</span><button type="button" class="cv-e" data-a="cvEdit" data-x="${c.l}|${esc(c.id)}" title="Change or remove this camera" aria-label="Change ${esc(c.name)}">✎</button>`;
    t._c=c;t._p=new Tile(t.querySelector("video"),s=>dot(t,s));t.addEventListener("click",e=>{if(!e.target.closest(".cv-e"))zoom(c)});wall.appendChild(t)}size()}
const size=()=>{if(wall)wall.style.gridTemplateColumns=cols()==="auto"?"":`repeat(${+cols()},minmax(0,1fr))`};
function begin(){if(ctl||!wall||!active())return;const c=ctl=new AbortController(),my=++run;
  links().forEach(async(l,i)=>{const T=[...wall.querySelectorAll(".cv-t")].filter(t=>t._c.l===i);if(!T.length)return;let w=2;
    while(run===my){const t0=Date.now();try{await play(l,T.map(t=>t._c.id),false,T.map(t=>t._p),c.signal)}catch(e){if(e.name==="AbortError"||run!==my)return;T.forEach(t=>dot(t,"reconnecting"))}
      w=Date.now()-t0>60000?2:Math.min(w*2,30);await new Promise(r=>setTimeout(r,w*1000))}})}
function shut(){if(!big)return;big.c.abort();big.p.close();big.el.remove();big=null}
function zoom(c){shut();const el=document.createElement("div");el.className="cv-big";el.setAttribute("role","dialog");el.setAttribute("aria-label",c.name);el.innerHTML=`<video></video><span class="cv-n">${esc(c.name)} · HD</span><span class="cv-st">Connecting</span><button type="button" class="btn cv-x">← Back</button>`;(document.fullscreenElement||document.body).appendChild(el);
  const p=new Tile(el.querySelector("video"),s=>dot(el,s)),b=big={el,p,c:new AbortController()};el.querySelector(".cv-x").onclick=shut;el.querySelector(".cv-x").focus();
  (async()=>{while(big===b){try{await play(links()[c.l],[c.id],true,[p],b.c.signal)}catch(e){if(big!==b)return;dot(el,"reconnecting")}await new Promise(r=>setTimeout(r,3000))}})()}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&big)shut()});
const look=()=>{const h=document.getElementById("cvHost");if(active()&&h){if(!wall)return load();if(wall.parentNode!==h)h.appendChild(wall);wall.querySelectorAll("video").forEach(v=>v.src&&v.play().catch(()=>{}));count();begin()}else if(ctl||big)stop()};
J.afterRender.push(look);document.addEventListener("visibilitychange",look);

/* ---------- page ---------- */
const CSS=`<style>.cv-wall{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:8px}.cv-t{position:relative;aspect-ratio:16/9;background:#10131a;border-radius:10px;overflow:hidden;cursor:zoom-in}.cv-t video,.cv-big video{width:100%;height:100%;object-fit:contain;display:block}.cv-n,.cv-st{position:absolute;top:8px;background:rgba(0,0,0,.65);color:#fff;font-size:12.5px;font-weight:600;padding:2px 9px;border-radius:9px;max-width:60%;overflow:hidden;text-overflow:ellipsis}.cv-n{left:8px}.cv-st{right:8px;background:#9a3412}.cv-st.on{background:#15803d}.cv-e{position:absolute;right:8px;bottom:8px;border:0;border-radius:8px;background:rgba(0,0,0,.65);color:#fff;width:34px;height:34px;font-size:16px;cursor:pointer}.cv-big{position:fixed;inset:0;z-index:9000;background:#000}.cv-big .cv-x{position:absolute;left:12px;bottom:12px}#cvBox:fullscreen{background:#10131a;padding:8px;overflow:auto}.cv-steps td{vertical-align:top}</style>`;
const page=()=>{const L=links();if(!L.length)return CSS+`<section class="panel"><h2>CCTV: Link This Device Once</h2><div class="tbl-wrap"><table class="cv-steps"><thead><tr><th>Where You Are</th><th>What To Do</th></tr></thead><tbody><tr><td><b>On The Camera PC (Restaurant)</b></td><td>Open Setup.bat in the JCGG-CCTV folder for the secret code. Press Link This Device, leave the address as it is, type the code. Then add the cameras one by one.</td></tr><tr><td><b>On Any Other PC Or Phone</b></td><td>1. On the camera PC, open Outside View.bat once and note its address (ends .ts.net).<br>2. Here, install Tailscale and sign in with the same account.<br>3. Press Link This Device, put that address in place of the one shown, type the same code. The cameras come by themselves.</td></tr></tbody></table></div>
  <div class="pb row" style="gap:8px;margin-top:8px"><button class="btn primary" data-a="cvLink">Link This Device</button><span class="hint">If the browser asks about the local network, press Allow. Visible to the owner only. Camera passwords stay on the camera PC.</span></div></section>`;
  const bad=Object.entries(err).map(([i,e])=>`<p class="err">${esc(L[i]?.n||"")}: ${esc(e)}</p>`).join("");
  return CSS+`<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><span class="chip ok" id="cvCount">0 of ${cams.length} Live</span><button class="btn small" data-a="cvAdd">+ Add Camera</button><button class="btn small" data-a="cvFind">Find Cameras</button>
  <select id="cvCols" style="width:auto" aria-label="Cameras per row">${[["auto","Fit Screen"],["1","1 Per Row"],["2","2 Per Row"],["3","3 Per Row"],["4","4 Per Row"]].map(([k,t])=>`<option value="${k}" ${cols()===k?"selected":""}>${t}</option>`).join("")}</select>
  <button class="btn small" data-a="cvFull">⛶ Full Screen</button><button class="btn small" data-a="cvReload">↻ Reconnect</button><button class="btn small" data-a="cvLinks">Linked PCs</button></div>${bad}
  <div id="cvBox"><div id="cvHost"></div></div>${!cams.length&&!busy&&!bad&&wall?`<div class="empty"><strong>No camera yet</strong><span>Press Find Cameras, or Add Camera to type the IP address.</span></div>`:""}`};
document.addEventListener("change",e=>{if(e.target.id==="cvCols"){st(()=>localStorage.setItem(KEY+"-cols",e.target.value));size()}});
J.act("cvFull",()=>document.getElementById("cvBox")?.requestFullscreen?.());J.act("cvReload",()=>{toast("Connecting again");load()});
const F=(l,h)=>`<label class="fld" style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px"><span>${l}</span>${h}</label>`;
J.act("cvLink",()=>{const L=links();J.drawer({title:"Link A Camera PC",submit:"Link",body:F("Place",`<input name="n" required maxlength="30" value="${L.length?"":"Restaurant"}">`)+F("Address (leave as it is on the camera PC itself; elsewhere its private Tailscale address, ending .ts.net)",`<input name="u" required value="${LOCAL}" autocomplete="off" spellcheck="false">`)+F("Secret code",`<input name="k" type="password" required autocomplete="off">`)+`<label class="row" style="gap:8px"><input type="checkbox" name="r" ${L.length&&!remd()?"":"checked"}> Remember on this device until I sign out</label><p class="hint">On a PC that staff also use, take the tick off: the link then ends when the browser tab is closed.</p>`,
  onSubmit:async(d,f)=>{const u=addr(d.u.trim()),k=d.k.toUpperCase().replace(/[^A-Z2-7]/g,"");if(!u)return "Use http://127.0.0.1:8790 on the camera PC, or its https address ending .ts.net.";if(k.length!==32)return "The code has 32 letters and numbers.";const l={n:d.n.trim(),u,k};try{await ask(l,"/info")}catch(e){return e.message}
    keep([...links().filter(x=>x.u!==u),l],f.querySelector("[name=r]").checked);wall=null;cams=[];stop();toast("Linked")}})});
J.act("cvLinks",()=>J.drawer({title:"Linked PCs",body:`<div class="tbl-wrap"><table><thead><tr><th>Place</th><th>Address</th><th>Cameras</th><th></th></tr></thead><tbody>${links().map((l,i)=>`<tr><td>${esc(l.n)}</td><td class="mono">${esc(l.u)}</td><td>${cams.filter(c=>c.l===i).length}</td><td><button type="button" class="btn small" data-a="cvUnlink" data-x="${i}">Remove</button></td></tr>`).join("")}</tbody></table></div><button type="button" class="btn" data-a="cvLink">+ Link Another PC</button><p class="hint">Remove only forgets the PC on this device; its cameras stay saved there.</p>`}));
J.act("cvUnlink",el=>{const r=remd();stop();keep(links().filter((l,i)=>i!==+el.dataset.x),r);wall=null;cams=[];J.closeDrawer();J.render()});
function form(c,l){const L=links();const edit=!!c.id;J.drawer({title:edit?"Change Camera":"Add Camera",submit:"Test And Save",danger:edit?`<button type="button" class="btn" data-a="cvDel" data-x="${l}|${esc(c.id)}">Remove Camera</button>`:"",
  body:(L.length>1&&!edit?F("Place",`<select name="l">${L.map((x,i)=>`<option value="${i}" ${i===l?"selected":""}>${esc(x.n)}</option>`).join("")}</select>`):"")+F("Camera name (Kitchen, Counter…)",`<input name="name" required maxlength="40" value="${esc(c.name||"")}">`)+F("App",`<select name="app">${Object.entries(APPS).map(([k,t])=>`<option value="${k}" ${c.app===k?"selected":""}>${t}</option>`).join("")}</select>`)
    +F("IP address (on the Onvif screen of the app)",`<input name="ip" required inputmode="decimal" placeholder="192.168.1.25" value="${esc(c.ip||"")}" autocomplete="off">`)+F("User (mostly admin)",`<input name="user" value="${esc(c.user??"admin")}" autocomplete="off">`)+F(edit?"Password (leave empty to keep the same)":"Password (the Onvif password; for EZVIZ the verification code)",`<input name="pw" type="password" autocomplete="new-password" ${edit?"":"required"}>`)+`<p class="hint">The test takes up to a minute. The password goes straight to the camera PC and is not saved in JCGG Suite.</p>`,
  onSubmit:async d=>{const {l:p,...x}=d;const i=p==null?l:+p;try{await ask(links()[i],"/cam",{...x,id:c.id||"",x:c.x||""})}catch(e){return e.message}toast("Camera saved");await load()}})}
J.act("cvAdd",()=>form({},0));J.act("cvEdit",el=>{const [l,id]=el.dataset.x.split("|");const c=cams.find(c=>c.l===+l&&c.id===id);if(c)form(c,+l)});
J.act("cvUse",el=>{const [l,i]=el.dataset.x.split("|");const f=found[l]?.[i];if(f)form({ip:f.ip,x:f.x},+l)});
J.act("cvDel",async el=>{const [l,id]=el.dataset.x.split("|");if(el.dataset.sure!=="1"){el.dataset.sure="1";el.textContent="Tap again to remove";return}try{await ask(links()[l],"/del",{id});J.closeDrawer();toast("Camera removed");await load()}catch(e){J.drawerErr(e.message)}});
let found=[];
J.act("cvFind",async()=>{J.drawer({title:"Cameras On The Wi-Fi",body:`<p id="ccF">Looking…</p>`});const L=links();const R=await Promise.all(L.map(l=>ask(l,"/find").then(j=>j.found,e=>e)));found=R.map(r=>Array.isArray(r)?r:[]);const e=document.getElementById("ccF");if(!e)return;const n=found.flat().length;
  e.outerHTML=(n?`<div class="tbl-wrap"><table><thead><tr><th>Place</th><th>IP Address</th><th>Model</th><th></th></tr></thead><tbody>${found.map((f,l)=>f.map((c,i)=>`<tr><td>${esc(L[l].n)}</td><td class="mono">${esc(c.ip)}</td><td>${esc(c.model)}</td><td>${c.have?`<span class="chip ok">Added</span>`:`<button type="button" class="btn small" data-a="cvUse" data-x="${l}|${i}">Add</button>`}</td></tr>`).join("")).join("")}</tbody></table></div>`:"<p>No camera answered.</p>")+R.map((r,i)=>r instanceof Error?`<p class="err">${esc(L[i].n)}: ${esc(r.message)}</p>`:"").join("")+`<p class="hint">Only cameras with Onvif switched on appear. Others: Add Camera and type the IP address.</p>`});
{const h=J.MODS.find(m=>m.id==="home");if(h)h.tabs.push(["cctv","CCTV",page,null,me])}
})();
