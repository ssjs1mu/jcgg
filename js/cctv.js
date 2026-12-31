/* Home → CCTV (owner only): live cameras on one page.
   A small program on the PC beside the cameras (kept outside this public repo) sends the video.
   - Anywhere: the owner's Google login is the key. On top of it the camera PC asks the owner password each time the page is opened
     and checks it itself. The page leaves a call in cctvcall (the database rules let only the owner do that), the camera
     PC answers it and the two talk directly, encrypted end to end (WebRTC). No address, no installation, no code on this device.
   - On the camera PC itself: once, with the secret code of the program, to switch that on.
   This file holds no camera, address or password; no picture and no camera detail is written to the database. */
(()=>{
const J=window.J,{S,esc,toast}=J,KEY="jcgg-cctv";
const me=()=>!!S.me&&S.me.owner===true;
const APPS={ezykam:"ezyKam+",ezviz:"EZVIZ",ezyliv:"ezyLiv"},LOCAL="http://127.0.0.1:8790";
const st=f=>{try{return f()}catch(e){return null}};
let away=[];/* camera PCs known to the owner's login: {pc, n} */
const links=()=>{const L=local();return [...L,...away.filter(a=>!L.some(l=>l.pc===a.pc))]};
const local=()=>{for(const s of ["sessionStorage","localStorage"]){const v=st(()=>JSON.parse(window[s].getItem(KEY)));if(v?.length)return v}return []};
const keep=(L,rem)=>{st(()=>sessionStorage.removeItem(KEY));st(()=>localStorage.removeItem(KEY));if(L.length)st(()=>window[rem?"localStorage":"sessionStorage"].setItem(KEY,JSON.stringify(L)))};
const remd=()=>!!st(()=>localStorage.getItem(KEY));
{const out=J.signOut;J.signOut=async w=>{stop();hang();keep([]);return out(w)}}
/* only this PC, or the owner's private Tailscale network */
const addr=u=>{const x=st(()=>new URL(/^https?:/i.test(u)?u:"https://"+u));if(!x)return "";const l=["127.0.0.1","localhost"].includes(x.hostname);return (l&&x.protocol==="http:")||(x.protocol==="https:"&&/\.ts\.net$/i.test(x.hostname))?x.origin:""};

/* ---------- the owner's call to a camera PC ---------- */
const NOWAY="This internet line blocks a direct view of the camera PC. Try another Wi-Fi, or add a Mobile Relay under Linked PCs.";
const keys={};/* proof of the owner password for this visit only, never stored */const kid=l=>l.pc||l.u;
const db=()=>S.mode==="cloud"&&J.fdb?.();const line={};
const hang=()=>{for(const k in line){line[k].then(c=>c.pc.close(),()=>{});delete line[k]}};
const dial=l=>line[l.pc]??=(async()=>{for(let i=1;;i++)try{return await ring(l,i)}catch(e){if(!e.again||i>3){delete line[l.pc];throw e}}})();
/* Some internet lines give each destination a new port, so the camera PC's reply would miss this device. Those ports mostly run in sequence:
   when two finder servers saw two different ports, the next ones are offered as well and the reply lands. */
const guess=(sdp,cs)=>{const v=cs.filter(c=>c.type==="srflx"&&/^\d+\.\d+\.\d+\.\d+$/.test(c.address||"")),ip=v[0]?.address,ps=[...new Set(v.filter(c=>c.address===ip).map(c=>c.port))];if(ps.length<2)return sdp;
  const top=Math.max(...ps),L=[];for(let i=1;i<=30&&top+i<65536;i++)L.push(`a=candidate:${900000+i} 1 udp ${1600000000-i} ${ip} ${top+i} typ srflx raddr 0.0.0.0 rport 0 generation 0\r\n`);return sdp.replace("a=ice-ufrag",()=>L.join("")+"a=ice-ufrag")};
const ring=(l,i)=>(async()=>{const f=db();if(!f)throw new Error("Sign in first");const ref=f.collection("cctvcall").doc();let off=()=>{},pc,tm;
  try{return await new Promise(async(ok,no)=>{tm=setTimeout(()=>no(new Error(pc?NOWAY:"The camera PC does not answer. Is it on, signed in to Windows and on the internet?")),30000);
    let got=false;off=ref.onSnapshot(async s=>{const d=s.data();if(!d?.offer||got)return;got=true;try{
      pc=new RTCPeerConnection({iceServers:[...JSON.parse(d.ice),...(l.t?[{urls:l.t.u,username:l.t.n,credential:l.t.p}]:[])]});const cs=[];pc.addEventListener("icecandidate",e=>e.candidate&&cs.push(e.candidate));
      pc.addEventListener("connectionstatechange",()=>pc.connectionState==="failed"&&no(Object.assign(new Error(NOWAY),{again:1})));pc.ondatachannel=e=>{const dc=e.channel,c={pc,dc,n:0,w:{}};dc.binaryType="arraybuffer";
        const lost=()=>{if(line[l.pc]){delete line[l.pc]}for(const k in c.w)c.w[k].fail(new Error("Line lost"));c.w={};pc.close()};
        dc.onclose=lost;pc.onconnectionstatechange=()=>["failed","closed"].includes(pc.connectionState)&&lost();
        dc.onmessage=m=>{if(typeof m.data==="string"){const j=JSON.parse(m.data);c.w[j.id]?.msg(j)}else c.w[new DataView(m.data).getUint32(0)]?.bytes(new Uint8Array(m.data,4))};
        const go=()=>ok(c);dc.readyState==="open"?go():dc.onopen=go};
      await pc.setRemoteDescription({type:"offer",sdp:d.offer});await pc.setLocalDescription(await pc.createAnswer());
      await new Promise(r=>{if(pc.iceGatheringState==="complete")return r();pc.addEventListener("icegatheringstatechange",()=>pc.iceGatheringState==="complete"&&r());setTimeout(r,l.t?3000:1500)});
      await ref.update({answer:guess(pc.localDescription.sdp,cs)});setTimeout(()=>no(Object.assign(new Error(NOWAY),{again:1})),i===1?6000:i===2?10000:16000)}catch(e){no(e)}},no);
    ref.set({pc:l.pc,at:firebase.firestore.FieldValue.serverTimestamp()}).catch(no)})}
  catch(e){pc?.close();if(e.code==="permission-denied")throw new Error("The database rules for CCTV are not published yet.");throw e}finally{clearTimeout(tm);off();ref.delete().catch(()=>{})}})();
async function far(l,path,data,signal){const c=await dial(l);const id=++c.n;return new Promise((ok,no)=>{let out,ctl;const over=e=>{delete c.w[id];signal?.removeEventListener("abort",ab)};
    const ab=()=>{over();try{c.dc.send(JSON.stringify({stop:id}))}catch(e){}const e=new DOMException("stopped","AbortError");no(e);try{ctl?.error(e)}catch(x){}};
    if(signal?.aborted)return ab();signal?.addEventListener("abort",ab);
    c.w[id]={fail:e=>{over();no(e);try{ctl?.error(e)}catch(x){}},bytes:b=>{try{ctl?.enqueue(b)}catch(e){}},
      msg:j=>{if(j.end&&ctl){over();try{ctl.close()}catch(e){}return}if(j.j){over();return ok({ok:j.s===200,status:j.s,json:async()=>j.j})}out=new ReadableStream({start:x=>{ctl=x},cancel:ab});ok({ok:j.s===200,status:j.s,json:async()=>({}),body:out})}};
    try{c.dc.send(JSON.stringify({id,path,key:keys[kid(l)]||"",...(data?{data}:{})}))}catch(e){c.w[id].fail(new Error("Line lost"))}})}

/* ---------- signed requests ---------- */
const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
async function call(l,path,data,signal){if(!me())throw new Error("Owner only");if(l.pc&&!l.u)return answer(await far(l,path,data,signal),l);const body=data?JSON.stringify(data):"",t=String(Math.floor(Date.now()/1000)),n=hex(crypto.getRandomValues(new Uint8Array(16))),m=data?"POST":"GET";
  const k=await crypto.subtle.importKey("raw",enc.encode(l.k),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const s=hex(await crypto.subtle.sign("HMAC",k,enc.encode([t,n,m,path,hex(await crypto.subtle.digest("SHA-256",enc.encode(body)))].join("\n"))));
  let r;try{r=await fetch(l.u+path,{method:m,headers:{"X-T":t,"X-N":n,"X-S":s,...(keys[kid(l)]?{"X-K":keys[kid(l)]}:{}),...(data?{"Content-Type":"application/json"}:{})},...(data?{body}:{}),signal,cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"})}
  catch(e){if(e.name==="AbortError")throw e;throw new Error(l.u===LOCAL?"No answer from this PC. Link This PC is only for the PC beside the cameras. There: open Check.bat, and press Allow if the browser asks about the local network.":"No answer. Is the camera PC on, and is Tailscale switched on here and there?")}
  return answer(r,l)}
async function answer(r,l){if(r.ok)return r;if(r.status===423){delete keys[kid(l)];throw Object.assign(new Error("Locked: the CCTV password is needed."),{pin:1})}const j=await r.json().catch(()=>({}));throw new Error(j.err==="code"?"The secret code or this device's clock is not correct.":j.err||"Error "+r.status)}
const ask=async(l,p,d)=>(await call(l,p,d)).json();

/* ---------- player: one line per PC carries all its cameras ---------- */
class Tile{constructor(v,say){this.v=v;this.say=say;this.q=[];v.muted=true;v.playsInline=true;v.autoplay=true}
  open(init){let c="avc1.42E01F",au=false;for(let i=4;i<init.length-8;i++)if(init[i]===97&&init[i+1]===118&&init[i+2]===99&&init[i+3]===67){c="avc1."+hex(init.slice(i+5,i+8));break}
    for(let i=4;i<init.length-4&&!au;i++)au=init[i]===109&&init[i+1]===112&&init[i+2]===52&&init[i+3]===97&&init[i-4]===0;if(au)c+=",mp4a.40.2";
    /* the camera came back: go on in the same picture, so it stands still for a moment instead of going black */
    if(this.b&&this.c===c&&this.ms?.readyState==="open"){this.q=this.q.filter(x=>x.init);this.q.push({init});this.next();return}
    this.close();this.c=c;
    const M=window.MediaSource||window.ManagedMediaSource;if(!M){this.say("This browser cannot show live video. Use Chrome.");return}
    const ms=this.ms=new M();if(window.ManagedMediaSource&&!window.MediaSource)this.v.disableRemotePlayback=true;this.url=URL.createObjectURL(ms);this.v.src=this.url;this.q=[init];
    ms.addEventListener("sourceopen",()=>{if(this.ms!==ms)return;try{this.b=ms.addSourceBuffer(`video/mp4; codecs="${c}"`);this.b.addEventListener("updateend",()=>this.next());this.next()}catch(e){this.say("Video type not supported")}},{once:true})}
  add(d){if(!this.ms)return;this.q.push(d);if(this.q.length>40)this.q=[...this.q.slice(0,-20).filter((x,i)=>x.init||i===0&&!this.b),...this.q.slice(-20)];this.next()}
  next(){const b=this.b,v=this.v;if(!b||b.updating||this.ms?.readyState!=="open")return;
    try{const r=v.buffered;if(r.length){const end=r.end(r.length-1);if(v.currentTime<r.start(r.length-1)||end-v.currentTime>4)v.currentTime=Math.max(r.start(r.length-1),end-1);if(v.paused)v.play().catch(()=>{});
      if(end-r.start(0)>30){b.remove(0,end-12);return}}
      const d=this.q[0];if(!d)return;if(d.init){b.abort();b.timestampOffset=r.length?r.end(r.length-1)+.05:0;this.q.shift();b.appendBuffer(d.init);return}this.q.shift();b.appendBuffer(d)}catch(e){this.q=[];if(v.error)this.close()}}
  close(){if(this.url)URL.revokeObjectURL(this.url);this.ms=this.b=this.url=this.c=null;this.q=[]}}
async function play(l,ids,hd,tiles,signal){const r=await call(l,"/live?c="+ids.join(",")+"&hd="+(hd?1:0),null,signal),rd=r.body.getReader();let parts=[],n=0;
  const take=k=>{const o=new Uint8Array(k);let i=0;while(i<k){const p=parts[0],m=Math.min(p.length,k-i);o.set(p.subarray(0,m),i);i+=m;if(m===p.length)parts.shift();else parts[0]=p.subarray(m)}n-=k;return o};
  const fill=async k=>{while(n<k){let to;const x=await Promise.race([rd.read(),new Promise((_,no)=>{to=setTimeout(()=>no(new Error("Line lost")),20000)})]).finally(()=>clearTimeout(to));if(x.done)throw new Error("Line lost");parts.push(x.value);n+=x.value.length}};
  try{for(;;){await fill(6);const h=take(6),len=new DataView(h.buffer).getUint32(2);await fill(len);const d=take(len),t=tiles[h[1]];if(!t)continue;if(h[0]===0)t.open(d);else if(h[0]===1)t.add(d);else if(h[0]===2)t.say(new TextDecoder().decode(d))}}
  finally{rd.cancel().catch(()=>{})}}

/* ---------- the wall: kept alive while the page redraws around it ---------- */
let info={},wall=null,ctl=null,cams=[],err={},busy=false,big=null,run=0;const cols=()=>st(()=>localStorage.getItem(KEY+"-cols"))||"auto";
const dot=(el,s)=>{const c=el.querySelector(".cv-st");c.textContent=s==="live"?"Live":s==="connecting"?"Connecting":s==="reconnecting"?"Reconnecting":s;c.className="cv-st "+(s==="live"?"on":"");count()};
const count=()=>{const e=document.getElementById("cvCount");if(e)e.textContent=`${wall?wall.querySelectorAll(".cv-t .cv-st.on").length:0} of ${cams.length} Live`};
const active=()=>S.ready&&me()&&S.route.mod==="home"&&S.route.tab==="cctv"&&!document.hidden;
function stop(){run++;ctl?.abort();ctl=null;shut();wall?.querySelectorAll(".cv-t").forEach(t=>{t._p?.close();t.querySelector(".cv-st").className="cv-st"})}
async function load(){if(busy)return;busy=true;try{const f=db();if(f)away=(await f.collection("cctv").get({source:"server"})).docs.map(d=>({pc:d.id,n:d.data().n||"Cameras",t:d.data().turn||null}))}catch(e){away=[];if(e.code!=="permission-denied")console.warn("cctv",e)}
  const L=links();const out=[];err={};info={};if(active())J.render();
  await Promise.all(L.map(async(l,i)=>{try{const j=await ask(l,"/info");info[i]=j;j.cams.forEach(c=>out.push({...c,l:i}))}catch(e){err[i]=e.message}}));
  busy=false;cams=out.sort((a,b)=>a.l-b.l);build();if(active()){J.render();begin();const i=L.findIndex((l,i)=>info[i]?.locked);if(i>=0&&!document.getElementById("drawerForm"))unlock(i)}}
function unlock(i){const l=links()[i];if(!l)return;J.drawer({title:"CCTV Password · "+l.n,submit:"Open Cameras",body:`<label class="fld" style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px"><span>Owner password (the one chosen in Setup.bat on the camera PC)</span><input name="pw" type="password" required autocomplete="off"></label><p class="hint">Asked each time this page is opened. The camera PC checks it; it is not saved here.</p>`,
  onSubmit:async d=>{const L=links(),t=links()[i];try{keys[kid(t)]=(await ask(t,"/unlock",{pw:d.pw})).key;for(const [k,o] of L.entries())if(k!==i&&info[k]?.locked)try{keys[kid(o)]=(await ask(o,"/unlock",{pw:d.pw})).key}catch(e){}}catch(e){return e.message}setTimeout(load,50)}})}
function build(){stop();wall=document.createElement("div");wall.className="cv-wall";
  for(const c of cams){const t=document.createElement("div");t.className="cv-t";t.innerHTML=`<video></video><span class="cv-n">${esc(c.name)}</span><span class="cv-st">Connecting</span><button type="button" class="cv-e" data-a="cvEdit" data-x="${c.l}|${esc(c.id)}" title="Change or remove this camera" aria-label="Change ${esc(c.name)}">✎</button>`;
    t._c=c;t._p=new Tile(t.querySelector("video"),s=>dot(t,s));t.addEventListener("click",e=>{if(!e.target.closest(".cv-e"))zoom(c)});wall.appendChild(t)}size()}
const size=()=>{if(wall)wall.style.gridTemplateColumns=cols()==="auto"?"":`repeat(${+cols()},minmax(0,1fr))`};
function begin(){if(ctl||!wall||!active())return;const c=ctl=new AbortController(),my=++run;
  links().forEach(async(l,i)=>{const T=[...wall.querySelectorAll(".cv-t")].filter(t=>t._c.l===i);if(!T.length)return;let w=2;
    while(run===my){const t0=Date.now();try{await play(l,T.map(t=>t._c.id),false,T.map(t=>t._p),c.signal)}catch(e){if(e.name==="AbortError"||run!==my)return;if(e.pin){stop();return void load()}T.forEach(t=>dot(t,"reconnecting"))}
      w=Date.now()-t0>20000?1:Math.min(w+2,10);await new Promise(r=>setTimeout(r,w*1000))}})}
function shut(){if(!big)return;const b=big;big=null;b.off?.();b.c.abort();b.p.close();b.el.remove()}
const ICO=d=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
function zoom(c){shut();const el=document.createElement("div");el.className="cv-big";el.setAttribute("role","dialog");el.setAttribute("aria-label",c.name);const arrow=(k,t,d)=>`<button type="button" class="cv-ar cv-${k}" data-m="${k}" aria-label="Move ${t}">${ICO(`<path d="${d}"/>`)}</button>`;
  el.innerHTML=`<video></video><span class="cv-n">${esc(c.name)} · HD</span><span class="cv-st">Connecting</span><div class="cv-bar"><button type="button" class="btn cv-x">← Back</button><button type="button" class="btn cv-snd">Sound Off</button><button type="button" class="btn cv-talk" hidden>Hold To Talk</button><span class="cv-msg" role="status">Checking what this camera can do…</span></div><div class="cv-pad" hidden>${arrow("u","up","M6 15l6-6 6 6")}${arrow("l","left","M15 6l-6 6 6 6")}${arrow("r","right","M9 6l6 6-6 6")}${arrow("d","down","M6 9l6 6 6-6")}</div>`;(document.fullscreenElement||document.body).appendChild(el);
  const $=q=>el.querySelector(q),l=links()[c.l],v=$("video"),p=new Tile(v,s=>dot(el,s)),b=big={el,p,c:new AbortController()},msg=t=>{$(".cv-msg").textContent=t||""};$(".cv-x").onclick=shut;$(".cv-x").focus();
  $(".cv-snd").onclick=()=>{v.muted=!v.muted;$(".cv-snd").textContent=v.muted?"Sound Off":"Sound On"};
  (async()=>{while(big===b){try{await play(l,[c.id],true,[p],b.c.signal)}catch(e){if(big!==b)return;if(e.pin){shut();stop();return void load()}dot(el,"reconnecting")}await new Promise(r=>setTimeout(r,1500))}})();
  /* moving: runs while a button is held; the camera stops by itself after 2 seconds if this line breaks */
  const D={u:[0,.6],d:[0,-.6],l:[-.6,0],r:[.6,0]};let tick=0,sent=Promise.resolve();const ptz=d=>sent=sent.then(()=>ask(l,"/ptz",{id:c.id,...(d?{x:d[0],y:d[1]}:{})})).then(()=>msg(""),e=>msg(e.message));
  const halt=()=>{if(!tick)return;clearInterval(tick);tick=0;ptz()};
  el.querySelectorAll(".cv-ar").forEach(a=>{const go=()=>{if(tick)return;const d=D[a.dataset.m];ptz(d);tick=setInterval(()=>ptz(d),1300)};a.onpointerdown=e=>{e.preventDefault();a.setPointerCapture?.(e.pointerId);go()};a.onpointerup=a.onpointercancel=a.onlostpointercapture=halt;a.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();go()}};a.onkeyup=halt;a.onblur=halt;a.oncontextmenu=e=>e.preventDefault()});
  /* speaking: the microphone is open only while the button is held */
  let mic=null,want=false,was=true;const hush=()=>{want=false;$(".cv-talk").classList.remove("on");$(".cv-talk").textContent="Hold To Talk";if(!mic)return;mic.s.getTracks().forEach(t=>t.stop());mic.x.close().catch(()=>{});mic=null;v.muted=was;msg("")};
  const speak=async()=>{if(want)return;want=true;was=v.muted;try{const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}});if(!want||big!==b){s.getTracks().forEach(t=>t.stop());return}
      const x=new AudioContext(),src=x.createMediaStreamSource(s),n=x.createScriptProcessor(2048,1,1),g=x.createGain();g.gain.value=0;mic={s,x};v.muted=true;$(".cv-talk").classList.add("on");$(".cv-talk").textContent="Speaking…";msg("");const step=x.sampleRate/8000;let at=0,buf=[],q=Promise.resolve(),wait=0;
      n.onaudioprocess=e=>{const d=e.inputBuffer.getChannelData(0);while(at<d.length){const i0=Math.floor(at),i1=Math.min(d.length,Math.max(i0+1,Math.floor(at+step)));let t=0;for(let i=i0;i<i1;i++)t+=d[i];buf.push(Math.max(-1,Math.min(1,t/(i1-i0)*1.6))*32000|0);at+=step}at-=d.length;
        while(buf.length>=1600){const a=new Int16Array(buf.splice(0,1600)),u=new Uint8Array(a.buffer);let z="";for(const k of u)z+=String.fromCharCode(k);if(wait>5)continue;wait++;q=q.then(()=>ask(l,"/talk",{id:c.id,a:btoa(z)})).catch(e=>{msg(e.message);hush()}).finally(()=>wait--)}};
      src.connect(n);n.connect(g);g.connect(x.destination)}catch(e){want=false;msg(e.name==="NotAllowedError"?"Allow the microphone for this site first.":e.name==="NotFoundError"?"No microphone on this device.":e.message)}};
  const T=$(".cv-talk");T.onpointerdown=e=>{e.preventDefault();T.setPointerCapture?.(e.pointerId);speak()};T.onpointerup=T.onpointercancel=T.onlostpointercapture=hush;T.onkeydown=e=>{if((e.key==="Enter"||e.key===" ")&&!e.repeat){e.preventDefault();speak()}};T.onkeyup=hush;T.oncontextmenu=e=>e.preventDefault();b.off=()=>{halt();hush()};
  ask(l,"/can",{id:c.id}).then(k=>{if(big!==b)return;$(".cv-pad").hidden=!k.ptz;T.hidden=!k.talk;msg([!k.ptz&&"Moving",!k.talk&&"Talking"].filter(Boolean).join(" and ")+(k.ptz&&k.talk?"":" is not offered by this camera outside its own app."));if(k.ptz&&k.talk)msg("")},e=>big===b&&msg(/not found/i.test(e.message)?"To move and talk, update the program on the camera PC (Setup.bat, version 4).":e.message))}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&big)shut()});
let idle=0;const look=()=>{const h=document.getElementById("cvHost");clearTimeout(idle);if(active()&&h){if(!wall)return void load();if(wall.parentNode!==h)h.appendChild(wall);wall.querySelectorAll("video").forEach(v=>v.src&&v.play().catch(()=>{}));count();begin()}else{if(ctl||big)stop();if(Object.keys(line).length)idle=setTimeout(hang,60000)}};
J.afterRender.push(look);document.addEventListener("visibilitychange",look);

/* ---------- page ---------- */
const CSS=`<style>.cv-wall{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:8px}.cv-t{position:relative;aspect-ratio:16/9;background:#10131a;border-radius:10px;overflow:hidden;cursor:zoom-in}.cv-t video,.cv-big video{width:100%;height:100%;object-fit:contain;display:block}.cv-n,.cv-st{position:absolute;top:8px;background:rgba(0,0,0,.65);color:#fff;font-size:12.5px;font-weight:600;padding:2px 9px;border-radius:9px;max-width:60%;overflow:hidden;text-overflow:ellipsis}.cv-n{left:8px}.cv-st{right:8px;background:#9a3412}.cv-st.on{background:#15803d}.cv-e{position:absolute;right:8px;bottom:8px;border:0;border-radius:8px;background:rgba(0,0,0,.65);color:#fff;width:34px;height:34px;font-size:16px;cursor:pointer}.cv-big{position:fixed;inset:0;z-index:9000;background:#000}.cv-bar{position:absolute;left:12px;right:12px;bottom:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.cv-msg{color:#fff;font-size:13px;text-shadow:0 1px 3px #000}.cv-talk{touch-action:none;user-select:none}.cv-talk.on{background:#b91c1c!important;color:#fff!important}.cv-pad{position:absolute;right:16px;bottom:72px;display:grid;grid-template-columns:repeat(3,52px);grid-template-rows:repeat(3,52px);gap:4px}.cv-pad[hidden]{display:none}.cv-ar{border:0;border-radius:12px;background:rgba(0,0,0,.6);color:#fff;display:grid;place-items:center;touch-action:none;user-select:none;cursor:pointer}.cv-ar:active{background:#1d4ed8}.cv-u{grid-area:1/2}.cv-l{grid-area:2/1}.cv-r{grid-area:2/3}.cv-d{grid-area:3/2}#cvBox:fullscreen{background:#10131a;padding:8px;overflow:auto}.cv-steps td{vertical-align:top}</style>`;
const page=()=>{const L=links();if(!L.length)return CSS+(busy||!wall?`<div class="empty"><strong>Looking for your cameras…</strong></div><div id="cvHost" hidden></div>`:`<section class="panel"><h2>CCTV: Once On The Camera PC</h2><div class="tbl-wrap"><table class="cv-steps"><thead><tr><th>Step</th><th>On The PC Beside The Cameras (Restaurant)</th></tr></thead><tbody>
  <tr><td>1</td><td>Open Setup.bat in the JCGG-CCTV folder; it shows the secret code.</td></tr><tr><td>2</td><td>Open this page there, press Link This PC, leave the address as it is and type the code.</td></tr><tr><td>3</td><td>Press Switch On View Anywhere. From then on your login and the owner password show the cameras on every phone, tab and PC, with nothing to install.</td></tr></tbody></table></div>
  <div class="pb row" style="gap:8px;margin-top:8px"><button class="btn primary" data-a="cvLink">Link This PC</button><button class="btn" data-a="cvReload">↻ Look Again</button><span class="hint">Visible to the owner only. Camera passwords stay on the camera PC.</span></div></section><div id="cvHost" hidden></div>`);
  const bad=Object.entries(err).map(([i,e])=>`<p class="err">${esc(L[i]?.n||"")}: ${esc(e)}</p>`).join("");
  return CSS+`<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><span class="chip ok" id="cvCount">0 of ${cams.length} Live</span><button class="btn small" data-a="cvAdd">+ Add Camera</button><button class="btn small" data-a="cvFind">Find Cameras</button>
  <select id="cvCols" style="width:auto" aria-label="Cameras per row">${[["auto","Fit Screen"],["1","1 Per Row"],["2","2 Per Row"],["3","3 Per Row"],["4","4 Per Row"]].map(([k,t])=>`<option value="${k}" ${cols()===k?"selected":""}>${t}</option>`).join("")}</select>
  <button class="btn small" data-a="cvFull">⛶ Full Screen</button><button class="btn small" data-a="cvReload">↻ Reconnect</button><button class="btn small" data-a="cvLinks">Linked PCs</button></div>${bad}
  ${L.map((l,i)=>l.u&&info[i]&&!info[i].any&&!info[i].locked?`<div class="row pb" style="gap:8px;margin-bottom:8px"><button class="btn primary" data-a="cvAny" data-x="${i}">Switch On View Anywhere</button><span class="hint">Once, on this PC. After that your login alone shows ${esc(l.n)} on any device.</span></div>`:"").join("")}<div id="cvBox"><div id="cvHost"></div></div>${busy&&!cams.length?`<div class="empty"><strong>Connecting to ${esc(L.map(l=>l.n).join(", "))}…</strong><span>This can take a few seconds.</span></div>`:L.some((l,i)=>info[i]?.locked)?`<div class="empty"><strong>Locked</strong><span>The CCTV password is needed each time this page is opened.</span><button class="btn primary" data-a="cvOpen">Enter CCTV Password</button></div>`:!cams.length&&!busy&&!bad&&wall?`<div class="empty"><strong>No camera yet</strong><span>Press Find Cameras, or Add Camera to type the IP address.</span></div>`:""}`};
document.addEventListener("change",e=>{if(e.target.id==="cvCols"){st(()=>localStorage.setItem(KEY+"-cols",e.target.value));size()}});
J.act("cvOpen",()=>{const i=links().findIndex((l,i)=>info[i]?.locked);if(i>=0)unlock(i)});J.act("cvFull",()=>document.getElementById("cvBox")?.requestFullscreen?.());J.act("cvReload",()=>{toast("Connecting again");load()});
const F=(l,h)=>`<label class="fld" style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px"><span>${l}</span>${h}</label>`;
J.act("cvLink",()=>{const L=links();J.drawer({title:"Link A Camera PC",submit:"Link",body:F("Place",`<input name="n" required maxlength="30" value="${L.length?"":"Restaurant"}">`)+F("Address (leave as it is)",`<input name="u" required value="${LOCAL}" autocomplete="off" spellcheck="false">`)+F("Secret code",`<input name="k" type="password" required autocomplete="off">`)+`<label class="row" style="gap:8px"><input type="checkbox" name="r" ${L.length&&!remd()?"":"checked"}> Remember on this device until I sign out</label><p class="hint">On a PC that staff also use, take the tick off: the link then ends when the browser tab is closed.</p>`,
  onSubmit:async(d,f)=>{const u=addr(d.u.trim()),k=d.k.toUpperCase().replace(/[^A-Z2-7]/g,"");if(!u)return "Use http://127.0.0.1:8790 on the camera PC, or its https address ending .ts.net.";if(k.length!==32)return "The code has 32 letters and numbers.";const l={n:d.n.trim(),u,k};try{l.pc=(await ask(l,"/info")).any||""}catch(e){return e.message}
    keep([...local().filter(x=>x.u!==u),l],f.querySelector("[name=r]").checked);wall=null;cams=[];stop();toast("Linked")}})});
J.act("cvLinks",()=>J.drawer({title:"Linked PCs",body:`<div class="tbl-wrap"><table><thead><tr><th>Place</th><th>Seen Through</th><th>Cameras</th><th>Mobile Relay</th><th></th></tr></thead><tbody>${links().map((l,i)=>`<tr><td>${esc(l.n)}</td><td>${l.u?"This PC":"Anywhere (your login)"}</td><td>${cams.filter(c=>c.l===i).length}</td><td>${l.t?`<span class="chip ok">On</span> `:""}<button type="button" class="btn small" data-a="cvTurn" data-x="${i}">${l.t?"Change":"Add"}</button></td><td><button type="button" class="btn small" data-a="cvUnlink" data-x="${i}">Remove</button></td></tr>`).join("")}</tbody></table></div><button type="button" class="btn" data-a="cvLink">+ Link This PC</button><p class="hint">Remove stops View Anywhere for that PC; its cameras stay saved there. Mobile Relay is needed only if a phone on mobile data cannot connect.</p>`}));
J.act("cvUnlink",async el=>{if(el.dataset.sure!=="1"){el.dataset.sure="1";el.textContent="Tap again";return}const l=links()[+el.dataset.x],r=remd();if(!l)return;stop();try{if(l.u){await ask(l,"/anywhere",{off:1}).catch(()=>{});keep(local().filter(x=>x.u!==l.u),r)}if(l.pc)await db()?.collection("cctv").doc(l.pc).delete()}catch(e){J.drawerErr(e.message);return}hang();wall=null;cams=[];J.closeDrawer();J.render()});
/* gives the camera PC a login of its own, which the rules let only wait for the owner's calls */
J.act("cvAny",async el=>{const l=links()[+el.dataset.x],f=db();if(!l?.u||!f||!me())return;el.disabled=true;el.textContent="Switching on…";let app;
  try{await f.collection("cctv").get({source:"server"});const fb=window.JCGG_CONFIG.firebase,rnd=k=>hex(crypto.getRandomValues(new Uint8Array(k))),email="cctv-"+rnd(8)+"@jcgg-camera.app",pw=rnd(24);
    app=firebase.initializeApp(fb,"cctv"+Date.now());const au=app.auth();await au.setPersistence(firebase.auth.Auth.Persistence.NONE);const uid=(await au.createUserWithEmailAndPassword(email,pw)).user.uid;await au.signOut();
    await f.collection("cctv").doc(uid).set({n:l.n,at:Date.now()});await ask(l,"/anywhere",{email,pw,uid,fb});const r=remd();keep(local().map(x=>x.u===l.u?{...x,pc:uid}:x),r);
    let t="";for(let i=0;i<20;i++){await new Promise(r=>setTimeout(r,2000));t=(await ask(l,"/info")).anySt;if(t==="ready"||/:/.test(t))break}
    if(t!=="ready")throw new Error("The camera PC says: "+t);toast("View Anywhere is on");await load()}
  catch(e){toast(e.code==="permission-denied"?"The database rules for CCTV are not published yet.":e.message);el.disabled=false;el.textContent="Switch On View Anywhere"}finally{app?.delete().catch(()=>{})}});
J.act("cvTurn",el=>{const l=links()[+el.dataset.x];if(!l?.pc)return toast("Press Switch On View Anywhere first");J.drawer({title:"Mobile Relay",submit:"Test And Save",body:F("Server (such as relay1.example.com:3478)",`<input name="u" autocomplete="off" spellcheck="false">`)+F("User name",`<input name="n" autocomplete="off">`)+F("Password",`<input name="p" type="password" autocomplete="off">`)+`<p class="hint">Needed only when a mobile network blocks the direct line. The relay passes on encrypted video that it cannot see. Kept in your own record, for all your devices. Leave all three empty to switch it off.</p>`,
  onSubmit:async d=>{const h=d.u.trim().replace(/^turns?:/i,"").replace(/\?.*$/,"");let turn=null;if(h){if(!/^[\w.-]+:\d+$/.test(h)||!d.n.trim()||!d.p.trim())return "Server with its port, user name and password are all needed.";turn={u:["turn:"+h+"?transport=udp","turn:"+h+"?transport=tcp"],n:d.n.trim(),p:d.p.trim()};
      const p=new RTCPeerConnection({iceServers:[{urls:turn.u,username:turn.n,credential:turn.p}],iceTransportPolicy:"relay"});p.createDataChannel("t");const ok=await new Promise(async r=>{p.onicecandidate=e=>e.candidate&&r(true);setTimeout(()=>r(false),10000);await p.setLocalDescription(await p.createOffer())});p.close();if(!ok)return "The relay did not accept these details."}
    await db().collection("cctv").doc(l.pc).update({turn});hang();toast("Saved");wall=null;await load()}})});
function form(c,l){const L=links();const edit=!!c.id;J.drawer({title:edit?"Change Camera":"Add Camera",submit:"Test And Save",danger:edit?`<button type="button" class="btn" data-a="cvDel" data-x="${l}|${esc(c.id)}">Remove Camera</button>`:"",
  body:(L.length>1&&!edit?F("Place",`<select name="l">${L.map((x,i)=>`<option value="${i}" ${i===l?"selected":""}>${esc(x.n)}</option>`).join("")}</select>`):"")+F("Camera name (Kitchen, Counter…)",`<input name="name" required maxlength="40" value="${esc(c.name||"")}">`)+F("App",`<select name="app">${Object.entries(APPS).map(([k,t])=>`<option value="${k}" ${c.app===k?"selected":""}>${t}</option>`).join("")}</select>`)
    +F("IP address (on the Onvif screen of the app)",`<input name="ip" required inputmode="decimal" placeholder="192.168.1.25" value="${esc(c.ip||"")}" autocomplete="off">`)+F("User (mostly admin)",`<input name="user" value="${esc(c.user??"admin")}" autocomplete="off">`)+F(edit?"Password (leave empty to keep the same)":"Password (the Onvif password; for EZVIZ the verification code)",`<input name="pw" type="password" autocomplete="new-password" ${edit?"":"required"}>`)+`<p class="hint">The test takes up to a minute. The password goes straight to the camera PC and is not saved in JCGG Suite.</p>`,
  onSubmit:async d=>{const {l:p,...x}=d;const i=p==null?l:+p;try{await ask(links()[i],"/cam",{...x,id:c.id||"",x:c.x||""})}catch(e){return e.message}toast("Camera saved");await load()}})}
J.act("cvAdd",()=>form({},0));J.act("cvEdit",el=>{const [l,id]=el.dataset.x.split("|");const c=cams.find(c=>c.l===+l&&c.id===id);if(c)form(c,+l)});
J.act("cvUse",el=>{const [l,i]=el.dataset.x.split("|");const f=found[l]?.[i];if(f)form({ip:f.ip,x:f.x},+l)});
J.act("cvDel",async el=>{const [l,id]=el.dataset.x.split("|");if(el.dataset.sure!=="1"){el.dataset.sure="1";el.textContent="Tap again to remove";return}try{await ask(links()[l],"/del",{id});J.closeDrawer();toast("Camera removed");await load()}catch(e){J.drawerErr(e.message)}});
let found=[];
J.act("cvFind",async()=>{J.drawer({title:"Cameras On The Wi-Fi",wide:1,body:`<p id="ccF">Looking… this takes up to half a minute.</p>`});const L=links();const R=await Promise.all(L.map(l=>ask(l,"/find").then(j=>j.found,e=>e)));found=R.map(r=>Array.isArray(r)?r:[]);const e=document.getElementById("ccF");if(!e)return;const n=found.flat().length;
  e.outerHTML=(n?`<div class="tbl-wrap"><table><thead><tr><th>Place</th><th>IP Address</th><th>Model</th><th>Hardware No. (MAC)</th><th></th></tr></thead><tbody>${found.map((f,l)=>f.map((c,i)=>`<tr><td>${esc(L[l].n)}</td><td class="mono">${esc(c.ip)}</td><td>${esc(c.model.replace(/_/g," "))||"Possible camera"}</td><td class="mono">${esc((c.mac||"").toUpperCase())}</td><td>${c.have?`<span class="chip ok">Added</span>`:`<button type="button" class="btn small" data-a="cvUse" data-x="${l}|${i}">Add</button>`}</td></tr>`).join("")).join("")}</tbody></table></div>`:"<p>No camera answered.</p>")+R.map((r,i)=>r instanceof Error?`<p class="err">${esc(L[i].n)}: ${esc(r.message)}</p>`:"").join("")+`<p class="hint">Match the MAC with the one in the camera app (Device Info) to know which camera it is. If a camera is missing, switch Onvif off and on in its app and restart it.</p>`});
{const h=J.MODS.find(m=>m.id==="home");if(h)h.tabs.push(["cctv","CCTV",page,null,me])}
})();
