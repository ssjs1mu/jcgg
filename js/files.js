/* Attachments (identity, bank, policy documents): stored in Firestore in pieces (each record is limited to 1 MB),
   a small thumbnail kept on the owner record, full view in a lightbox. Also: automatic backup of the book to Google Drive. */
(()=>{
const J=window.J,{S,esc,toast,uid,today}=J;
const CH=700000;
const readB64=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result));r.onerror=no;r.readAsDataURL(f)});
const loadImg=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
function scaleTo(img,max,q){const k=Math.min(1,max/Math.max(img.naturalWidth||img.width,img.naturalHeight||img.height));const c=document.createElement("canvas");c.width=Math.round((img.naturalWidth||img.width)*k);c.height=Math.round((img.naturalHeight||img.height)*k);const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return c.toDataURL("image/jpeg",q)}
async function pdfThumb(dataUrl){try{const lib=await J.loadPdfJs();const bin=atob(dataUrl.split(",")[1]);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const pdf=await lib.getDocument({data:u}).promise;const pg=await pdf.getPage(1);const vp0=pg.getViewport({scale:1});const vp=pg.getViewport({scale:320/vp0.width});const c=document.createElement("canvas");c.width=vp.width;c.height=vp.height;await pg.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;return {thumb:c.toDataURL("image/jpeg",0.7),pages:pdf.numPages}}catch(e){return {thumb:"",pages:0}}}
// save a File: images are resized to 2000 px on the long side (sharp enough to read an ID card), PDFs kept as they are
J.fileSave=async(file,col="files",onStep)=>{if(file.size>15e6)throw new Error(file.name+" is over 15 MB");let url=await readB64(file);let type=file.type||"application/octet-stream";let thumb="",pages=0;
  if(/^image\//.test(type)){const img=await loadImg(url);thumb=scaleTo(img,320,0.7);if(file.size>600e3||!/jpe?g|png/.test(type)){url=scaleTo(img,2000,0.85);type="image/jpeg"}}
  else if(type==="application/pdf"){const t=await pdfThumb(url);thumb=t.thumb;pages=t.pages}
  else if(/sheet|excel|csv/i.test(type)||/\.(xlsx?|xlsm|ods|csv)$/i.test(file.name)){try{const X=await J.loadXLSX();const wb=X.read(await file.arrayBuffer(),{type:"array"});const rows=X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:""}).slice(0,9);pages=wb.SheetNames.length;
    const c=document.createElement("canvas");c.width=320;c.height=220;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,320,220);x.fillStyle="#1D6F42";x.fillRect(0,0,320,22);x.fillStyle="#fff";x.font="bold 12px sans-serif";x.fillText((wb.SheetNames[0]||"Sheet").slice(0,40),6,15);x.font="11px sans-serif";
    rows.forEach((r,i)=>{x.fillStyle=i===0?"#E8F2EC":i%2?"#fff":"#F7F9F8";x.fillRect(0,22+i*22,320,22);x.fillStyle="#222";r.slice(0,4).forEach((v,j)=>{x.fillText(String(v).slice(0,12),4+j*80,37+i*22)});x.strokeStyle="#ddd";x.beginPath();x.moveTo(0,44+i*22);x.lineTo(320,44+i*22);x.stroke()});
    for(let j=1;j<4;j++){x.beginPath();x.moveTo(j*80,22);x.lineTo(j*80,220);x.stroke()}thumb=c.toDataURL("image/jpeg",0.75)}catch(e){}}
  const b64=url.split(",")[1];const fid="f-"+uid();const of=Math.ceil(b64.length/CH)||1;
  for(let i=0;i<of;i++){onStep&&onStep(i+1,of);await J.store.put(col,{id:fid+"-"+i,fid,i,of,data:b64.slice(i*CH,(i+1)*CH)})}
  return {fid,col,name:file.name,type,size:Math.round(b64.length*0.75),of,thumb,pages,at:Date.now(),by:S.me?.name||S.me?.email||""}};
J.fileBlob=async f=>{const parts=await J.fetchWhere(f.col||"files","fid",f.fid);if(parts.length<(f.of||1))throw new Error("This file is incomplete — attach it again");const b64=parts.sort((a,b)=>a.i-b.i).map(x=>x.data).join("");const bin=atob(b64);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Blob([u],{type:f.type})};
J.fileDrop=async f=>{try{const parts=await J.fetchWhere(f.col||"files","fid",f.fid);for(const p of parts)await J.store.del(f.col||"files",p.id)}catch(e){}};
// thumbnails grid; each opens the full document
// records that live inside a settings document (licences, service plans, repair log…) register a host so they can carry documents too
J.docHosts=J.docHosts||{};const getR=(col,id)=>J.docHosts[col]?J.docHosts[col].get(id):J.get(col,id);
const patchR=async(col,id,p)=>{if(J.docHosts[col])return J.docHosts[col].patch(id,p);await J.store.patch(col,id,p);if(S.c[col]?.get(id))S.c[col].set(id,{...S.c[col].get(id),...p})};
J.docGet=getR;J.docPatch=patchR;
const SHEET=/sheet|excel|spreadsheet|csv|\.(xlsx?|xlsm|ods|csv)$/i;const isSheet=f=>SHEET.test(f.type||"")||SHEET.test(f.name||"");
J.thumbsHtml=(list,opt={})=>`<div class="thumbs">${(list||[]).map((f,i)=>`<figure class="thumb"><button type="button" class="thumb-img" data-a="fileView" data-src="${esc(opt.src||"")}" data-x="${esc(opt.owner||"")}" data-i="${i}" aria-label="Open ${esc(f.cat||f.name)}">${f.thumb?`<img src="${f.thumb}" alt="">`:`<span class="thumb-ph ${isSheet(f)?"xls":/pdf/.test(f.type)?"pdf":""}">${isSheet(f)?"XLS":/pdf/.test(f.type)?"PDF":"FILE"}</span>`}</button><figcaption><b>${esc(f.cat||"Document")}</b><span class="hint">${esc(f.name)}${f.pages?" · "+f.pages+" page"+(f.pages>1?"s":""):""}</span>${opt.del?`<button type="button" class="linkbtn danger" data-a="${opt.del}" data-x="${esc(opt.owner||"")}" data-i="${i}">Remove</button>`:""}</figcaption></figure>`).join("")||`<p class="muted" style="margin:0">${esc(opt.empty||"Nothing attached yet.")}</p>`}</div>`;
// where each kind of owner keeps its list of files
const SRC={staff:id=>({rec:J.get("accounts",id),col:"accounts",key:"docs"}),policy:id=>({rec:J.get("policies",id),col:"policies",key:"files",fcol:"polfiles"})};
SRC.rec=o=>{const k=o.indexOf("|");const c=o.slice(0,k),i=o.slice(k+1);return {rec:getR(c,i),col:c,key:"docs"}};
J.fileSrc=SRC;
// ---------- supporting documents on any record (entries, ledgers, stock, assets, policies, clients, contacts, trades, menu) ----------
J.docsPanel=(col,id,title)=>{if(J.limited?.()||J.isCC?.())return "";const r=getR(col,id);const docs=r?.docs||[];const key=col+"|"+id;const dom=("dp-"+col+"-"+id).replace(/[^\w-]/g,"_");
  return `<section class="docs-panel" id="${dom}"><h3 class="ph" style="padding:6px 0 0">${esc(title||"Supporting documents")} ${docs.length?`<span class="chip plain">${docs.length}</span>`:""}</h3>
  <div class="row" style="flex-wrap:wrap;gap:8px;align-items:flex-end;margin-top:6px"><label class="f">Describe<input id="${dom}-cat" placeholder="Bill, receipt, quotation, warranty…" list="doc-kinds" style="min-width:200px"></label><datalist id="doc-kinds">${["Bill / invoice","Payment receipt","Quotation","Delivery challan","Warranty card","Agreement","Bank proof","Photo","Claim form","Survey report","Statement","Other"].map(x=>`<option value="${x}">`).join("")}</datalist>
  <label class="btn w" style="cursor:pointer">📎 Attach file<input type="file" multiple accept="image/*,application/pdf,.xls,.xlsx,.xlsm,.ods,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" data-ach="docAdd" data-x="${esc(key)}" id="${dom}-f" style="display:none"></label><label class="btn" style="cursor:pointer">📷 Take photo<input type="file" accept="image/*" capture="environment" data-ach="docAdd" data-x="${esc(key)}" id="${dom}-c" style="display:none"></label><span id="${dom}-p" class="hint"></span></div>
  ${J.thumbsHtml(docs,{src:"rec",owner:key,del:"docDel",empty:"No supporting documents yet."})}</section>`};
const repaint=(col,id)=>{const dom=("dp-"+col+"-"+id).replace(/[^\w-]/g,"_");const el=document.getElementById(dom);if(el)el.outerHTML=J.docsPanel(col,id,el.querySelector("h3")?.firstChild?.textContent?.trim());J.render()};
const splitKey=k=>{const i=k.indexOf("|");return [k.slice(0,i),k.slice(i+1)]};
J.act("docAdd",async el=>{const fs=[...(el.files||[])];if(!fs.length)return;const [col,id]=splitKey(el.dataset.x);const dom=("dp-"+col+"-"+id).replace(/[^\w-]/g,"_");const cat=(document.getElementById(dom+"-cat")?.value||"").trim();const prog=document.getElementById(dom+"-p");const add=[];
  const ok=await J.safe(async()=>{for(const f of fs){const x=await J.fileSave(f,"files",(i,n)=>{if(prog)prog.textContent="Saving "+f.name+" ("+i+"/"+n+")…"},J.docHosts[col]?.folder?.(id));add.push({...x,cat:cat||(/^image/.test(x.type)?"Photo":"Document")})}
    const cur=getR(col,id);const docs=[...(cur?.docs||[]),...add];await patchR(col,id,{docs,docsAt:Date.now()})},add.length>1?add.length+" files attached":"Attached");
  if(ok)repaint(col,id)});
J.act("docDel",async el=>{if(!el.dataset.armed){el.dataset.armed="1";el.textContent="Tap again to remove";return}const [col,id]=splitKey(el.dataset.x);const cur=getR(col,id);const i=+el.dataset.i;const f=cur?.docs?.[i];if(!f)return;await J.fileDrop(f);const docs=cur.docs.filter((_,k)=>k!==i);
  if(await J.safe(()=>patchR(col,id,{docs,docsAt:Date.now()}),"Removed"))repaint(col,id)});
// attach files straight from a form (e.g. the receipt while recording a renewal)
J.attachFiles=async(col,id,files,cat)=>{const add=[];for(const f of [...(files||[])]){const x=await J.fileSave(f,"files");add.push({...x,cat:cat||(/^image/.test(x.type)?"Photo":isSheet(x)?"Sheet":"Document")})}if(!add.length)return 0;const cur=getR(col,id);await patchR(col,id,{docs:[...(cur?.docs||[]),...add],docsAt:Date.now()});return add.length};
J.attachInput=(id,label)=>`<label class="f">${label||"Attach documents (photo, PDF, Excel)"}<input type="file" id="${id}" multiple accept="image/*,application/pdf,.xls,.xlsx,.xlsm,.ods,.csv"></label>`;
// compact thumbnail strip for cards and table rows; click opens the large view
J.miniThumbs=(col,id,docs)=>(docs||[]).length?`<div class="thumbs mini">${docs.map((f,i)=>`<button type="button" class="thumb-img" data-a="fileView" data-src="rec" data-x="${esc(col+"|"+id)}" data-i="${i}" title="${esc((f.cat||"")+" · "+f.name)}" aria-label="Open ${esc(f.cat||f.name)}">${f.thumb?`<img src="${f.thumb}" alt="">`:`<span class="thumb-ph ${isSheet(f)?"xls":/pdf/.test(f.type)?"pdf":""}">${isSheet(f)?"XLS":/pdf/.test(f.type)?"PDF":"FILE"}</span>`}</button>`).join("")}</div>`:"";
J.docsDrawer=(col,id,title)=>J.drawer({title:"📎 "+(title||"Supporting documents"),wide:true,body:J.docsPanel(col,id,"Supporting documents")});
J.act("docsOpen",el=>{const [col,id]=splitKey(el.dataset.x);J.docsDrawer(col,id,el.dataset.t||"")});
// small button for list rows: shows the count, opens the documents
J.docsBtn=(col,r,title)=>J.limited?.()||J.isCC?.()?"":`<button type="button" class="btn small ${(r.docs||[]).length?"w":""}" data-a="docsOpen" data-x="${esc(col+"|"+r.id)}" data-t="${esc(title||r.name||r.no||"")}" title="Supporting documents" aria-label="Supporting documents${(r.docs||[]).length?" ("+r.docs.length+")":""}">📎${(r.docs||[]).length?" "+r.docs.length:""}</button>`;
let lbUrl=null;
function closeLb(){document.getElementById("lightbox")?.remove();if(lbUrl){URL.revokeObjectURL(lbUrl);lbUrl=null}document.removeEventListener("keydown",lbKey)}
function lbKey(e){if(e.key==="Escape")closeLb()}
J.fileView=async(f,title)=>{closeLb();const box=document.createElement("div");box.id="lightbox";box.className="lightbox";box.setAttribute("role","dialog");box.setAttribute("aria-label",title||f.name);
  box.innerHTML=`<div class="lb-bar"><b>${esc(title||f.cat||f.name)}</b><span class="hint">${esc(f.name)}</span><span style="margin-left:auto" class="row"><a class="btn small" id="lb-open" target="_blank" rel="noopener" hidden>Open in new tab</a><a class="btn small" id="lb-dl" hidden>Download</a><button type="button" class="btn small" id="lb-x">Close ✕</button></span></div><div class="lb-body" id="lb-body"><p class="hint" style="color:#fff">Loading…</p></div>`;
  document.body.appendChild(box);box.querySelector("#lb-x").onclick=closeLb;box.addEventListener("click",e=>{if(e.target===box||e.target.id==="lb-body")closeLb()});document.addEventListener("keydown",lbKey);
  try{const blob=await J.fileBlob(f);lbUrl=URL.createObjectURL(blob);const body=box.querySelector("#lb-body");
    if(isSheet(f)){try{const X=await J.loadXLSX();const wb=X.read(await blob.arrayBuffer(),{type:"array"});const show=n=>{body.querySelector(".lb-sheet").innerHTML=X.utils.sheet_to_html(wb.Sheets[n],{header:"",footer:""}).replace(/^[\s\S]*?<table/,"<table").replace(/<\/table>[\s\S]*$/,"</table>");body.querySelectorAll("[data-sh]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.sh===n)))};
        body.innerHTML=`<div class="lb-xls">${wb.SheetNames.length>1?`<div class="seg" style="margin-bottom:8px">${wb.SheetNames.map(n=>`<button type="button" data-sh="${esc(n)}">${esc(n)}</button>`).join("")}</div>`:""}<div class="lb-sheet"></div></div>`;body.querySelectorAll("[data-sh]").forEach(b=>b.onclick=e=>{e.stopPropagation();show(b.dataset.sh)});show(wb.SheetNames[0])}catch(e){body.innerHTML=`<p style="color:#fff">Could not read the sheet — use Download.</p>`}}
    else body.innerHTML=/^image\//.test(f.type)?`<img src="${lbUrl}" alt="${esc(f.name)}" class="lb-img">`:/pdf/.test(f.type)?`<iframe src="${lbUrl}" title="${esc(f.name)}" class="lb-pdf"></iframe>`:`<p style="color:#fff">Preview not available — use Download.</p>`;
    const o=box.querySelector("#lb-open"),d=box.querySelector("#lb-dl");o.href=lbUrl;o.hidden=false;d.href=lbUrl;d.download=f.name;d.hidden=false}
  catch(e){box.querySelector("#lb-body").innerHTML=`<p style="color:#fff">${esc(e.message||"Could not open the file")}</p>`}};
J.act("fileView",el=>{const s=SRC[el.dataset.src]?.(el.dataset.x);const f0=s?.rec?.[s.key]?.[+el.dataset.i];const f=f0&&{col:s.fcol||"files",...f0};if(f)J.fileView(f,(s.rec.name||s.rec.type||"")+" · "+(f.cat||f.name))});

// ---------- Google Drive: dedicated account, module-wise folders, rotated backups, files ----------
// A dedicated Google account (Settings → Data) holds everything in Drive under "JCGG Suite":
//   JCGG Suite/Backups/{Daily,Monthly,Yearly}  — latest + one per day (14 kept), one per month (12 kept), one per year (kept)
//   JCGG Suite/Files/<Module>/                  — attachments (bills, receipts, policy copies, photos, ID proofs…)
// Access is the drive.file scope only: the app sees just the files it created. The Drive sign-in uses a separate
// Firebase auth instance, so the app's own login is untouched and any Google account can be the Drive account.
const DS="https://www.googleapis.com/auth/drive.file";const TK="jcgg-drive-token";
const tokRaw=()=>{try{return JSON.parse(localStorage.getItem(TK)||sessionStorage.getItem(TK)||"null")}catch(e){return null}};
const tokSet=o=>{const j=JSON.stringify(o);try{localStorage.setItem(TK,j)}catch(e){}try{sessionStorage.setItem(TK,j)}catch(e){}};
const tokClear=()=>{try{localStorage.removeItem(TK)}catch(e){}try{sessionStorage.removeItem(TK)}catch(e){}};
const tok=()=>{const t=tokRaw();return t&&t.exp>Date.now()+60e3?t.t:null};
const tokWho=()=>tokRaw()?.who||"";
const meta=()=>J.get("meta","driveSync")||{};
let dirty=false,timer=null,running=false,lastErr="",lastFix="";
J.driveStatus=()=>{const m=meta();return {on:!!tok(),who:tokWho(),account:m.account||"",last:m.lastAt,by:m.by,err:lastErr,fix:lastFix,folder:m.rootId||m.folderId,days:Object.keys(m.days||{}).length,months:Object.keys(m.months||{}).length,years:Object.keys(m.years||{}).length,rootId:m.rootId}};
J.driveReady=()=>!!tok();
const hhmm=t=>new Date(t).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",hour12:false});
function paint(){const el=document.getElementById("driveState");if(!el)return;el.hidden=!!(J.limited?.()||J.isCC?.());if(el.hidden)return;const on=!!tok(),n=Q.length,m=meta();el.classList.toggle("drv-wait",!on&&n>0);
  el.textContent=on?(running?"Drive: full copy…":n?"Drive: saving "+n+"…":liveAt?"Drive live · saved "+hhmm(liveAt):"Drive live"):n?"Drive: "+n+" waiting — tap":"Drive: tap to sign in";
  el.title=(on?"Every change goes to Google Drive within seconds. ":"Sign in once; every change then goes to Drive within seconds. ")+(m.lastAt?"Last full copy "+new Date(m.lastAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",hour12:false})+". ":"")+(lastErr||"")}
const app2=()=>firebase.apps.find(a=>a.name==="jcgg-drive")||firebase.initializeApp(firebase.app().options,"jcgg-drive");
J.driveConnect=async(change,quiet)=>{const m=meta();const p=new firebase.auth.GoogleAuthProvider();p.addScope(DS);p.setCustomParameters({...(quiet?{}:{prompt:"select_account"}),...(!change&&m.account?{login_hint:m.account}:{})});
  try{const r=await app2().auth().signInWithPopup(p);const t=r.credential?.accessToken;const who=(r.user?.email||"").toLowerCase();try{await app2().auth().signOut()}catch(e){}
    if(!t)throw new Error("Google did not return Drive access");
    if(m.account&&who!==m.account.toLowerCase()&&!change){throw new Error("Please choose the app's Drive account "+m.account+" (you picked "+who+"). To switch accounts use Settings → Data → Change Drive account.")}
    tokSet({t,who,exp:Date.now()+55*60e3});lastErr="";try{localStorage.setItem("jcgg-drive-ok",String(Date.now()))}catch(e){}
    if(!m.account||change){if(change&&m.account&&who!==m.account.toLowerCase())await J.store.put("meta",{id:"driveSync",account:who,switchedFrom:m.account,switchedAt:Date.now()});else await J.store.put("meta",{...meta(),id:"driveSync",account:who})}
    paint();liveSoon(50);if(change||fullDue())setTimeout(()=>J.driveBackup(false),4e3);return true}
  catch(e){lastErr=e.message||e.code||"cancelled";paint();if(!quiet)toast("Drive not connected: "+(e.code==="auth/popup-blocked"?"allow pop-ups for this site":lastErr));return false}};
async function raw(path,opt={}){const t=tok();if(!t)throw new Error("Drive not connected");const r=await fetch(/^https?:/.test(path)?path:"https://www.googleapis.com/"+path,{...opt,headers:{Authorization:"Bearer "+t,...(opt.headers||{})}});if(r.status===401){tokClear();throw new Error("Drive access expired — reconnect")}
  if(!r.ok){let j={};try{j=await r.json()}catch(e){}const er=j.error||{};const why=(er.errors||[])[0]?.reason||(er.details||[]).find(d=>d.reason)?.reason||er.status||"";const pid=firebase.app().options.projectId;
    if(/accessNotConfigured|SERVICE_DISABLED/i.test(why+" "+er.message))throw Object.assign(new Error("Google Drive API is switched off for this app's Google project. Turn it on once, then tap again."),{fix:"https://console.cloud.google.com/apis/library/drive.googleapis.com?project="+pid});
    if(/insufficient|ACCESS_TOKEN_SCOPE_INSUFFICIENT|PERMISSION_DENIED/i.test(why+" "+er.status)){tokClear();throw new Error("Drive permission was not given. Tap again and tick the Google Drive box on Google's screen.")}
    throw Object.assign(new Error("Drive error "+r.status+(er.message?": "+er.message:"")),{status:r.status})}return r}
async function api(path,opt={}){const r=await raw(path,opt);return r.status===204?null:r.json()}
// folders — created once, ids remembered in meta.driveSync.dirs
const dirCache={};
async function dir(path){const m=meta();const key=path.join("/");const known=dirCache[key]||m.dirs?.[key];if(known){if(dirCache[key])return known;try{const f=await api("drive/v3/files/"+known+"?fields=id,trashed");if(f&&!f.trashed){dirCache[key]=known;return known}}catch(e){if(/expired|connected/.test(e.message))throw e}}
  const parent=path.length>1?await dir(path.slice(0,-1)):null;
  const f=await api("drive/v3/files?fields=id",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:path.at(-1),mimeType:"application/vnd.google-apps.folder",...(parent?{parents:[parent]}:{})})});
  dirCache[key]=f.id;const m2=meta();await J.store.put("meta",{...m2,id:"driveSync",dirs:{...(m2.dirs||{}),[key]:f.id},...(path.length===1&&path[0]===ROOT?{rootId:f.id}:{})});return f.id}
const ROOT="JCGG Suite";
async function putJson(id,name,folder,body){const b="jcgg"+uid();const metaPart=id?{name}:{name,parents:[folder],mimeType:"application/json"};
  const data=`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metaPart)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
  try{return await api("upload/drive/v3/files"+(id?"/"+id:"")+"?uploadType=multipart&fields=id",{method:id?"PATCH":"POST",headers:{"Content-Type":"multipart/related; boundary="+b},body:data})}catch(e){if(id&&e.status===404)return putJson(null,name,folder,body);throw e}}
const dropFile=async id=>{try{await raw("drive/v3/files/"+id,{method:"DELETE"})}catch(e){if(e.status!==404)throw e}};
const moveFile=(id,to,from,name)=>api("drive/v3/files/"+id+"?addParents="+to+(from?"&removeParents="+from:"")+"&fields=id",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({name})});
const KEEP_DAYS=14,KEEP_MONTHS=12;
J.driveBackup=async manual=>{if(!tok()){paint();if(manual)return J.driveConnect();return}if(running){dirty=true;return}running=true;dirty=false;paint();try{await J.loadAll()}catch(e){}
  try{const B=[ROOT,"Backups"];const fB=await dir(B),fD=await dir([...B,"Daily"]),fM=await dir([...B,"Monthly"]),fY=await dir([...B,"Yearly"]);
    const o={exported:new Date().toISOString(),app:"JCGG Suite",version:2,by:S.me?.email||""};for(const k of J.DATA_KEYS)o[k]=J.all(k);const body=JSON.stringify(o);const m=meta();const day=today(),mon=day.slice(0,7),yr=day.slice(0,4);
    const latest=await putJson(m.latestId2,"jcgg-suite-latest.json",fB,body);const daily=await putJson(m.days?.[day],"jcgg-suite-"+day+".json",fD,body);
    const days={...(m.days||{}),[day]:daily.id},months={...(m.months||{})},years={...(m.years||{})};
    if(!months[mon])months[mon]=(await putJson(null,"jcgg-suite-month-"+mon+".json",fM,body)).id;if(!years[yr])years[yr]=(await putJson(null,"jcgg-suite-year-"+yr+".json",fY,body)).id;
    // rotation: dailies older than 14 days go; the last daily of a month with no monthly copy becomes that month's copy instead of being deleted
    const cut=new Date(Date.now()-KEEP_DAYS*864e5).toISOString().slice(0,10);let purged=0;
    for(const d of Object.keys(days).sort()){if(d>=cut)continue;const mm=d.slice(0,7);const lastOfMonth=!Object.keys(days).some(x=>x>d&&x.slice(0,7)===mm);
      try{if(!months[mm]&&lastOfMonth){await moveFile(days[d],fM,null,"jcgg-suite-month-"+mm+".json");months[mm]=days[d]}else{await dropFile(days[d]);purged++}delete days[d]}catch(e){if(/expired|connected/.test(e.message))throw e}}
    const mcut=new Date(new Date().getFullYear(),new Date().getMonth()-KEEP_MONTHS,1).toISOString().slice(0,7);
    for(const mm of Object.keys(months).sort()){if(mm>=mcut)continue;const y=mm.slice(0,4);try{if(!years[y]){await moveFile(months[mm],fY,null,"jcgg-suite-year-"+y+".json");years[y]=months[mm]}else{await dropFile(months[mm]);purged++}delete months[mm]}catch(e){if(/expired|connected/.test(e.message))throw e}}
    await J.store.put("meta",{...meta(),id:"driveSync",latestId2:latest.id,days,months,years,lastAt:Date.now(),by:S.me?.name||S.me?.email||"",size:body.length,purged:(meta().purged||0)+purged});lastErr="";if(manual)toast("Backed up to Google Drive · "+ROOT+"/Backups")}
  catch(e){lastErr=e.message;lastFix=e.fix||"";if(manual)toast(e.message)}finally{running=false;paint();if(dirty)schedule()}};
/* the full copy (the whole book, 35 MB) is made 10 minutes after the last change, at most once in 6 hours for all devices together; the live file below has every change in between */
const fullDue=()=>Date.now()-(meta().lastAt||0)>6*36e5;
function schedule(){clearTimeout(timer);timer=setTimeout(()=>{if(fullDue())J.driveBackup(false)},600e3)}
/* ---- live saving: every change goes within seconds into Backups/Live/changes-<day>-<device>.json. Without a Drive sign-in the changes wait on this device and go as soon as it is there ---- */
var Q=[],liveAt=0,liveT=0,liveBusy=false,liveErrN=0;const QK="drive-queue";let qT=0;
const keepQ=()=>{clearTimeout(qT);qT=setTimeout(()=>J.kv?.put(QK,Q).catch(()=>{}),250)};
J.kv?.get(QK).then(x=>{if(Array.isArray(x)&&x.length){Q=[...x,...Q];paint();liveSoon(4e3)}}).catch(()=>{});
const NOLOG=new Set(["files","polfiles","ccfiles","kots","staffcc","paystatus"]);
const log=(op,col,id,doc)=>{if(NOLOG.has(col)||(col==="meta"&&(id==="driveSync"||id==="usage"))||S.mode!=="cloud"||J.limited?.()||J.isCC?.())return;Q.push({at:Date.now(),by:S.me?.name||S.me?.email||"",op,col,id,...(doc?{doc:JSON.parse(JSON.stringify(doc))}:{})});keepQ();paint();liveSoon(3e3);if(tok()){dirty=true;schedule()}};
function liveSoon(w){clearTimeout(liveT);liveT=setTimeout(liveFlush,w)}
async function liveFlush(){if(liveBusy||!Q.length||!tok())return paint();liveBusy=true;const n=Q.length,part=Q.slice(0,n);const day=today();let dv="";try{dv=(localStorage.getItem("jcgg-device-id")||"device").replace(/[^\w]/g,"").slice(0,6)}catch(e){}
  try{const key="drive-live";let rec=await J.kv.get(key).catch(()=>null);const isNew=!rec||rec.day!==day;if(isNew)rec={day,part:1,id:null,rows:[]};else if(JSON.stringify(rec.rows).length>3e6)rec={day,part:rec.part+1,id:null,rows:[]};
    const rows=rec.rows.concat(part);const fl=await dir([ROOT,"Backups","Live"]);const f=await putJson(rec.id,"changes-"+day+"-"+dv+(rec.part>1?"-"+rec.part:"")+".json",fl,JSON.stringify({app:"JCGG Suite",kind:"changes",day,device:dv,rows}));
    await J.kv.put(key,{...rec,id:f.id,rows}).catch(()=>{});Q=Q.slice(n);keepQ();liveAt=Date.now();lastErr="";liveErrN=0;
    if(isNew){/* once a day: live files older than 14 days go (the daily full copies hold those changes) */const old=await api("drive/v3/files?fields=files(id)&pageSize=100&q="+encodeURIComponent("'"+fl+"' in parents and trashed=false and modifiedTime < '"+new Date(Date.now()-KEEP_DAYS*864e5).toISOString()+"'"));for(const x of old.files||[])await dropFile(x.id).catch(()=>{})}}
  catch(e){lastErr=e.message;liveErrN++}finally{liveBusy=false;paint();if(Q.length&&tok())liveSoon(liveErrN?Math.min(300e3,15e3*2**liveErrN):3e3)}}
J.driveLive=()=>({waiting:Q.length,at:liveAt});

// ---- files on Drive: one folder per module ----
const modFolder=()=>{const r=S.route?.mod||"other";return (J.MODS||[]).find(m=>m.id===r)?.label||r.charAt(0).toUpperCase()+r.slice(1)};
J.driveFolderFor=modFolder;
/* a file into any folder path of the app's Drive account (folders made by the app, so the drive.file scope reaches them); info reads its sharing */
J.driveUploadPath=(blob,name,type,path)=>upload(blob,name,type,path);J.driveDirId=path=>dir(path);
J.driveInfo=id=>api("drive/v3/files/"+id+"?fields=id,name,shared,webViewLink,permissions(role,type,emailAddress)");
const dataUrlBlob=(url,type)=>{const b=atob(url.split(",")[1]);const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new Blob([u],{type})};
async function upload(blob,name,type,folderPath,onStep){const parent=await dir(folderPath);onStep&&onStep(1,2);
  const r=await raw("upload/drive/v3/files?uploadType=resumable&fields=id",{method:"POST",headers:{"Content-Type":"application/json; charset=UTF-8","X-Upload-Content-Type":type,"X-Upload-Content-Length":String(blob.size)},body:JSON.stringify({name,parents:[parent],mimeType:type})});
  const loc=r.headers.get("Location");if(!loc)throw new Error("Drive did not accept the upload");const t=tok();const u=await fetch(loc,{method:"PUT",headers:{Authorization:"Bearer "+t,"Content-Type":type},body:blob});if(!u.ok)throw new Error("Drive upload failed ("+u.status+")");onStep&&onStep(2,2);return (await u.json()).id}
const fileSave0=J.fileSave;let warned=false;
J.fileSave=async(file,col="files",onStep,folder)=>{if(!tok()){if(!warned&&!(J.limited?.()||J.isCC?.())){warned=true;toast("Saved in the app. Connect Google Drive (Settings → Data) to keep attachments in Drive instead.")}return fileSave0(file,col,onStep)}
  // same preparation as before (resize big photos, thumbnails), but the file itself goes to Drive
  const x=await prepare(file);const sub=folder||modFolder();const id=await upload(x.blob,file.name,x.type,[ROOT,"Files",...[].concat(sub)],onStep);
  return {drive:id,dfolder:[].concat(sub).join("/"),name:file.name,type:x.type,size:x.blob.size,thumb:x.thumb,pages:x.pages,at:Date.now(),by:S.me?.name||S.me?.email||""}};
async function prepare(file){if(file.size>15e6)throw new Error(file.name+" is over 15 MB");let url=await readB64(file);let type=file.type||"application/octet-stream";let thumb="",pages=0;
  if(/^image\//.test(type)){const img=await loadImg(url);thumb=scaleTo(img,320,0.7);if(file.size>600e3||!/jpe?g|png/.test(type)){url=scaleTo(img,2000,0.85);type="image/jpeg";return {blob:dataUrlBlob(url,type),type,thumb,pages}}}
  else if(type==="application/pdf"){const t=await pdfThumb(url);thumb=t.thumb;pages=t.pages}
  return {blob:file,type,thumb,pages}}
const fileBlob0=J.fileBlob,fileDrop0=J.fileDrop;
J.fileBlob=async f=>{if(!f.drive)return fileBlob0(f);if(!tok()){const ok=await J.driveConnect();if(!ok)throw new Error("This file is in Google Drive — connect the Drive account to open it.")}const r=await raw("drive/v3/files/"+f.drive+"?alt=media");const b=await r.blob();return b.type?b:new Blob([b],{type:f.type})};
J.fileDrop=async f=>{if(!f.drive)return fileDrop0(f);if(tok())await dropFile(f.drive).catch(()=>{})};

// ---- one-time move of attachments kept inside the app to Drive (tap in Settings → Data) ----
const FILE_KEYS=["docs","files","media","kyc"];
const fileRefs=()=>{const out=[];for(const col of J.DATA_KEYS)for(const r of J.all(col)){for(const k of FILE_KEYS)(Array.isArray(r[k])?r[k]:[]).forEach((f,i)=>{if(f&&f.fid&&!f.lost)out.push({col,id:r.id,k,i,f})});if(r.file&&r.file.fid&&!r.file.lost)out.push({col,id:r.id,k:"file",i:-1,f:r.file})}return out};
J.driveFileStats=()=>{let app=0,drive=0,bytes=0,lost=0;for(const col of J.DATA_KEYS)for(const r of J.all(col)){const arr=[...FILE_KEYS.flatMap(k=>Array.isArray(r[k])?r[k]:[]),...(r.file?[r.file]:[])];for(const f of arr){if(!f)continue;if(f.drive)drive++;else if(f.lost)lost++;else if(f.fid){app++;bytes+=+f.size||0}}}return {app,drive,bytes,lost}};
const COLMOD={vouchers:"Accounts",accounts:"Accounts",moves:"Inventory",items:"Inventory",bills:"Inventory",assets:"Fixed Assets",policies:"Insurance",clients:"Clients",contacts:"Directory",trades:"Investments",menu:"Kitchen",recipes:"Kitchen",staffcc:"Customer Care",payroll:"Staff & Payroll",attendance:"Staff & Payroll",meta:"Other"};
J.driveMigrate=async(onStep)=>{if(!tok()){const ok=await J.driveConnect();if(!ok)return {moved:0,failed:0}}const refs=fileRefs();let moved=0,failed=0,lost=0,lostNames=null;
  for(const [n,x] of refs.entries()){onStep&&onStep(n+1,refs.length,x.f.name);try{const fcol=x.f.col||(x.k==="files"&&x.col==="policies"?"polfiles":x.k==="kyc"?"ccfiles":"files");const blob=await fileBlob0({...x.f,col:fcol});
      const sub=x.col==="accounts"&&J.get("accounts",x.id)?.kind==="staff"?"Staff & Payroll":COLMOD[x.col]||"Other";const id=await upload(blob,x.f.name||"file",x.f.type||blob.type||"application/octet-stream",[ROOT,"Files",sub]);
      const cur=J.get(x.col,x.id);if(!cur)continue;const nf={...x.f,drive:id,dfolder:sub,size:blob.size};delete nf.fid;delete nf.of;delete nf.col;
      if(x.k==="file")await J.store.patch(x.col,x.id,{file:nf});else{const arr=[...(cur[x.k]||[])];const j=arr.findIndex(z=>z&&z.fid===x.f.fid);if(j<0)continue;arr[j]=nf;await J.store.patch(x.col,x.id,{[x.k]:arr,...(x.k==="docs"?{docsAt:Date.now()}:{})})}
      await fileDrop0({...x.f,col:fcol});moved++}catch(e){if(/incomplete/.test(e.message)){try{await markLost(x);lost++;(lostNames||(lostNames=[])).push(x.f.name)}catch(_){failed++}}else failed++;console.warn("move to Drive",x,e);if(/expired|connected/.test(e.message))break}}
  return {moved,failed,lost,lostNames,total:refs.length}};
// ---- item photos stored inside item records are shrunk to small thumbnails (big pictures slow the app's start-up) ----
J.shrinkItemPhotos=async(onStep)=>{const big=J.all("items").filter(i=>/^data:image/.test(i.img||"")&&i.img.length>14000);let n=0,saved=0;
  for(const it of big){onStep&&onStep(n+1,big.length);try{const img=await loadImg(it.img);const d=scaleTo(img,200,0.78);if(d.length<it.img.length){saved+=it.img.length-d.length;await J.store.patch("items",it.id,{img:d});n++}}catch(e){}}return {n,saved,total:big.length}};

// any saved change marks the book dirty; the backup follows two minutes after the last change
const put0=J.store.put,patch0=J.store.patch,del0=J.store.del;
const keepDocs=(c,d)=>{const cur=c!=="kots"&&S.c[c]?.get?.(d.id);if(cur&&cur.docs&&(cur.docsAt||0)>(d.docsAt||0)){d={...d,docs:cur.docs,docsAt:cur.docsAt}}else if(cur&&cur.docs&&d.docs===undefined){d={...d,docs:cur.docs,docsAt:cur.docsAt||0}}return d};
J.store.put=async(c,d)=>{d=keepDocs(c,d);const r=await put0(c,d);log("put",c,d.id,d);return r};J.store.patch=async(c,i,p)=>{const r=await patch0(c,i,p);log("patch",c,i,p);return r};J.store.del=async(c,i)=>{const r=await del0(c,i);log("del",c,i);return r};
J.act("driveSync",()=>{if(!tok())return J.driveConnect();liveSoon(50);return J.driveBackup(true)});
J.act("driveClient",async()=>{const v=(document.getElementById("drive-cid")?.value||"").trim();if(v&&!/^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(v))return toast("That does not look like a Google client ID (…apps.googleusercontent.com)");
  await J.safe(()=>J.store.put("meta",{...meta(),id:"driveSync",clientId:v}),v?"Saved — Drive will renew itself quietly":"Automatic Drive renewal switched off");gisFail=0;if(v)silentRefresh()});
J.act("driveChange",()=>J.driveConnect(true));

const subFor=(col,id)=>col==="accounts"&&J.get("accounts",id)?.kind==="staff"?"Staff & Payroll":COLMOD[col]||"Other";
async function markLost(x){const cur=J.get(x.col,x.id);if(!cur)return;if(x.k==="file")await J.store.patch(x.col,x.id,{file:{...cur.file,lost:true}});else{const arr=[...(cur[x.k]||[])];const j=arr.findIndex(z=>z&&z.fid===x.f.fid);if(j>=0){arr[j]={...arr[j],lost:true};await J.store.patch(x.col,x.id,{[x.k]:arr})}}}
// files whose data is no longer in the app: where they belong in Drive, so they can be downloaded again and uploaded by hand
J.driveLostList=()=>{const out=[];for(const col of J.DATA_KEYS)for(const r of J.all(col)){const fs=[...FILE_KEYS.flatMap(k=>Array.isArray(r[k])?r[k]:[]),...(r.file?[r.file]:[])];for(const f of fs)if(f&&f.lost&&!f.drive)out.push({name:f.name||"file",size:+f.size||0,on:f.at?new Date(f.at).toISOString().slice(0,10):"",rec:(r.invNo?"Bill "+r.invNo+(r.vendorName?" · "+r.vendorName:""):(r.no||r.name||r.title||r.id)),date:r.date||"",path:[ROOT,"Files",subFor(col,r.id)].join(" / ")})}return out.sort((a,b)=>a.path.localeCompare(b.path)||a.name.localeCompare(b.name))};
J.act("driveScan",async el=>{el.disabled=true;const p=document.getElementById("drv-prog");const tm=(pr,ms)=>Promise.race([pr,new Promise((_,j)=>setTimeout(()=>j(new Error("timeout")),ms))]);const refs=fileRefs();let bad=0,n=0;
  for(const x of refs){n++;if(p)p.textContent="Checking "+n+" of "+refs.length+" · "+(x.f.name||"");try{const fcol=x.f.col||(x.k==="files"&&x.col==="policies"?"polfiles":x.k==="kyc"?"ccfiles":"files");await tm(fileBlob0({...x.f,col:fcol}),90000)}catch(e){if(/incomplete/.test(e.message)){await markLost(x).catch(()=>{});bad++}}}
  el.disabled=false;if(p)p.textContent=bad?bad+" file"+(bad===1?"":"s")+" have no data left — listed below with the Drive folder they belong in.":"All "+refs.length+" attachments in the app are readable.";J.render()});
J.act("driveLostCsv",()=>{const L=J.driveLostList();const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"';const csv=["File,Belongs to,Date,Size (KB),Upload to Drive folder"].concat(L.map(x=>[x.name,x.rec,x.date,Math.round(x.size/1024),x.path].map(q).join(","))).join("\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="files-to-reupload.csv";document.body.appendChild(a);a.click();a.remove()});
// Drive sign-in prompt whenever the app starts (and again if the sign-in has run out) — a button, because Google's pop-up needs a tap
// Silent renewal: Google gives a browser app a Drive token for one hour only. With the app's OAuth client ID saved
// (Settings → Data) the token is renewed quietly every ~50 minutes while the app is open — no sign-in box — as long as
// the Drive account is signed in to Google in this browser. If Google needs a fresh sign-in, the box appears as before.
let gisBusy=false,gisFail=0;
const loadGis=()=>window.google?.accounts?.oauth2?Promise.resolve():new Promise((ok,no)=>{const sc=document.createElement("script");sc.src="https://accounts.google.com/gsi/client";sc.onload=ok;sc.onerror=()=>no(new Error("Google sign-in script blocked"));document.head.appendChild(sc)});
async function silentRefresh(){const m=meta();if(!m.clientId||!m.account||gisBusy||gisFail>=3)return false;gisBusy=true;
  try{await loadGis();const t=await new Promise((ok,no)=>{const to=setTimeout(()=>no(new Error("timeout")),15000);
    const c=google.accounts.oauth2.initTokenClient({client_id:m.clientId,scope:DS,callback:r=>{clearTimeout(to);r.access_token?ok(r):no(new Error(r.error||"no token"))},error_callback:e=>{clearTimeout(to);no(new Error(e?.type||"blocked"))}});
    c.requestAccessToken({prompt:"",hint:m.account})});
    tokSet({t:t.access_token,who:m.account.toLowerCase(),exp:Date.now()+(Math.max(300,+t.expires_in||3600)-300)*1e3});gisFail=0;lastErr="";paint();return true}
  catch(e){gisFail++;return false}finally{gisBusy=false}}
J.driveSilent=silentRefresh;
setInterval(()=>{try{if(!S.me||!S.ready||S.mode!=="cloud"||J.limited?.()||J.isCC?.())return;const t=tokRaw();if(!t||t.exp<Date.now()+6*60e3)silentRefresh().then(ok=>{if(ok&&J.driveBackup)J.driveBackup(false)})}catch(e){}},30e3);
/* Google gives a browser app one hour of Drive access. No box opens by itself any more: when the hour is over, your next Save renews it
   (Google's small window opens and closes by itself while that account is signed in to Google here). If that fails, the changes wait and the line in the left bar turns orange. */
let quietAt=0;
document.addEventListener("click",e=>{try{if(!e.target.closest?.('#drawerForm button[type="submit"]')||!S.ready||S.mode!=="cloud"||J.limited?.()||J.isCC?.()||J.readOnly?.()||navigator.onLine===false)return;const t=tokRaw();if(t&&t.exp>Date.now()+4*6e4)return;
  if(!meta().account||meta().clientId&&gisFail<3||Date.now()-(+localStorage.getItem("jcgg-drive-ok")||0)>30*864e5||Date.now()-quietAt<50*6e4)return;quietAt=Date.now();J.driveConnect(false,true)}catch(x){}},true);
J.act("driveMigrate",async el=>{const st=J.driveFileStats();if(!st.app)return toast("Nothing to move — all attachments are already in Drive.");if(!el.dataset.armed){el.dataset.armed="1";el.textContent="Tap again to move "+st.app+" files to Drive";return}
  el.disabled=true;const p=document.getElementById("drv-prog");const r=await J.driveMigrate((i,n,name)=>{if(p)p.textContent="Moving "+i+" of "+n+" · "+(name||"")});el.disabled=false;delete el.dataset.armed;
  if(p)p.textContent=r.moved+" moved to Drive"+(r.failed?", "+r.failed+" could not be moved (they stay in the app — tap again)":"")+(r.lost?". "+r.lost+" have no data left in the app and must be attached again: "+(r.lostNames||[]).join(", "):"")+".";toast(r.moved+" files moved to Google Drive");J.render()});
J.act("shrinkPhotos",async el=>{el.disabled=true;const p=document.getElementById("drv-prog");const r=await J.shrinkItemPhotos((i,n)=>{if(p)p.textContent="Shrinking photo "+i+" of "+n+"…"});el.disabled=false;if(p)p.textContent=r.n+" item photos made smaller · "+Math.round(r.saved/1024)+" KB saved.";J.render()});
setInterval(paint,30e3);document.addEventListener("DOMContentLoaded",paint);setTimeout(paint,1500);
})();
