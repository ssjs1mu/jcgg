/* Menu-category promotion artwork — one look per menu category (Chinese, South Indian, North Indian curries, tandoor & breads, snacks & chaat,
   beverages, desserts, thali & combos, any other).  Each look draws motifs that hint at the food on offer (wok, chopsticks and lanterns for Chinese,
   banana leaf and kolam for South Indian, copper handi and chillies for curries …), the category's own dish pictures on round plates with a glowing
   ring, an offer burst, flavour tags and the digital-menu QR (Mezzanine by default) with the logo in its centre.  Every kit size (js/kitdef.js) and
   the four vibrant colour sets.  Pure drawing code.  window.CatArt.render(canvas, sizeId, {brand,logo,pal,scale,cfg,loadImg}) */
(()=>{
const K=window.KIT;let P=K.PALS[0];
const MEZZ="https://ssjs1mu.github.io/mezzanine/",GROUND="https://ssjs1mu.github.io/menu/";
// ---------- category looks ----------
// m: keywords matched against the category name; eyebrow / head / tags / cta are the defaults (all editable per category in the app)
const THEMES=[
  {id:"chinese",m:/chin|noodle|hakka|manchur|chow|momo|soup|indo|schezwan|szechuan|fried rice/i,eyebrow:"CHINESE CORNER",head:"Wok-tossed, fiery & fresh",tags:["Wok-tossed","Spicy","Fresh veggies"],cta:"Toss it up tonight!",motif:"wok"},
  {id:"south",m:/south|dosa|idli|uttap|vada|sambar|udupi/i,eyebrow:"SOUTH INDIAN SPECIALS",head:"Crisp dosas, the classic way",tags:["Golden & crisp","Coconut chutney","Fresh sambar"],cta:"Breakfast to dinner",motif:"leaf"},
  {id:"curry",m:/curr|main|gravy|paneer|kofta|punjab|north|sabzi|dal|kadhai/i,eyebrow:"NORTH INDIAN CURRIES",head:"Rich, royal & slow-cooked",tags:["Creamy gravies","Whole spices","Pure veg"],cta:"Pair it with hot rotis",motif:"handi"},
  {id:"tandoor",m:/tand|roti|naan|kulcha|bread|paratha|tikka|kabab|kebab|starter/i,eyebrow:"FROM THE TANDOOR",head:"Smoky, charred & fresh off the fire",tags:["Clay-oven fresh","Smoky","Buttery"],cta:"Hot from the tandoor",motif:"flame"},
  {id:"snack",m:/snack|chaat|pav|bhaji|sandwich|burger|pizza|pasta|fries|roll|fast/i,eyebrow:"SNACKS & CHAAT",head:"Tangy, crunchy & full of masala",tags:["Crunchy","Tangy","Made fresh"],cta:"Snack o'clock!",motif:"chilli"},
  {id:"drink",m:/bever|drink|chill|shake|lassi|juice|mocktail|cold|cola|water|soda/i,eyebrow:"COOL SIPS",head:"Chilled sips for every mood",tags:["Ice-cold","Fresh","Refreshing"],cta:"Beat the heat",motif:"glass"},
  {id:"hot",m:/tea|chai|coffee|hot bev/i,eyebrow:"HOT CUPS",head:"A warm cup, a warm welcome",tags:["Freshly brewed","Aromatic","Comforting"],cta:"Make it a chai break",motif:"cup"},
  {id:"sweet",m:/dessert|sweet|ice|kulfi|halwa|gulab|cake|rasgull|mithai/i,eyebrow:"SWEET ENDINGS",head:"Save room for something sweet",tags:["Freshly made","Indulgent","Pure veg"],cta:"End on a sweet note",motif:"swirl"},
  {id:"thali",m:/thali|combo|meal|platter|weekend|special/i,eyebrow:"THALI & COMBOS",head:"A full plate of happiness",tags:["Complete meal","Value for money","Pure veg"],cta:"One plate, many flavours",motif:"mandala"},
  {id:"other",m:/./,eyebrow:"CHEF'S PICKS",head:"Made fresh, served with love",tags:["Pure veg","Made fresh","House favourite"],cta:"Taste it today",motif:"mandala"}];
const themeOf=cat=>THEMES.find(t=>t.m.test(String(cat||"")))||THEMES.at(-1);
// ---------- helpers ----------
const SCRIPT=s=>`${s}px "Great Vibes","Brush Script MT",cursive`,SERIF=s=>`900 ${s}px "Playfair Display",Georgia,serif`,SANS=(w,s)=>`${w} ${s}px Poppins,sans-serif`;
const FONTS=['900 40px "Playfair Display"','40px "Great Vibes"','500 20px Poppins','600 20px Poppins','700 20px Poppins','800 20px Poppins'];
const ACC=()=>P.acc[1];const CUT="rgba(0,0,0,.3)";
const SH=(x,f,b=14)=>{x.save();x.shadowColor="rgba(20,0,20,.7)";x.shadowBlur=b;f();x.restore()};
const rr=(x,X,Y,W,H,r)=>{x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+W,Y,X+W,Y+H,r);x.arcTo(X+W,Y+H,X,Y+H,r);x.arcTo(X,Y+H,X,Y,r);x.arcTo(X,Y,X+W,Y,r);x.closePath()};
const wrapT=(x,t,w)=>{const out=[];let l="";for(const wd of String(t||"").split(/\s+/)){const q=l?l+" "+wd:wd;if(x.measureText(q).width>w&&l){out.push(l);l=wd}else l=q}if(l)out.push(l);return out};
const gold=(x,y0,y1)=>{const g=x.createLinearGradient(0,y0,0,y1);g.addColorStop(0,P.acc[0]);g.addColorStop(.45,P.acc[1]);g.addColorStop(1,P.acc[2]);return g};
const fit=(x,t,maxW,fs,font,min=14)=>{let s=fs;x.font=font(s);while(x.measureText(t).width>maxW&&s>min){s-=2;x.font=font(s)}return s};
const rnd=i=>Math.sin(i*127.1+311.7)*43758.5453%1,R=i=>Math.abs(rnd(i));
const defLoad=src=>new Promise(ok=>{if(!src)return ok(null);const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ok(null);if(!/^data:/.test(src))i.crossOrigin="anonymous";i.src=src});
let QP;const qrLib=()=>QP??=new Promise((ok,no)=>{if(window.qrcode)return ok(window.qrcode);const s=document.createElement("script");s.src=window.FAMART_QR||"https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";s.onload=()=>ok(window.qrcode);s.onerror=()=>{QP=null;no(new Error("Could not load the QR library"))};document.head.appendChild(s)});
// ---------- motif drawings (stroke/fill in the current style; s = size) ----------
const M={
  chopsticks(x,s){x.save();x.lineCap="round";for(const d of [-1,1]){x.save();x.rotate(d*.07);const g=x.createLinearGradient(0,-s/2,0,s/2);g.addColorStop(0,"rgba(255,255,255,.95)");g.addColorStop(1,x.fillStyle);x.beginPath();x.moveTo(-s*.022+d*s*.03,-s/2);x.lineTo(s*.022+d*s*.03,-s/2);x.lineTo(s*.008+d*s*.03,s/2);x.lineTo(-s*.008+d*s*.03,s/2);x.closePath();x.fill();x.restore()}x.restore()},
  wok(x,s){x.beginPath();x.ellipse(0,0,s*.5,s*.36,0,0,Math.PI);x.closePath();x.fill();x.fillRect(-s*.5,-s*.03,s*1.0,s*.05);x.save();x.lineWidth=s*.07;x.lineCap="round";x.strokeStyle=x.fillStyle;x.beginPath();x.moveTo(s*.48,0);x.lineTo(s*.9,-s*.14);x.stroke();x.restore();for(let i=0;i<3;i++){x.save();x.lineWidth=s*.035;x.strokeStyle=x.fillStyle;x.lineCap="round";x.beginPath();const b=-s*.12-i*0;x.moveTo(-s*.2+i*s*.2,b);x.bezierCurveTo(-s*.28+i*s*.2,b-s*.15,-s*.12+i*s*.2,b-s*.2,-s*.2+i*s*.2,b-s*.38);x.stroke();x.restore()}},
  lantern(x,s){x.fillRect(-s*.02,-s*.75,s*.04,s*.3);x.fillRect(-s*.18,-s*.48,s*.36,s*.07);x.beginPath();x.ellipse(0,0,s*.34,s*.42,0,0,7);x.fill();x.save();x.strokeStyle=x.fillStyle=CUT;x.lineWidth=s*.02;for(const k of [-.18,0,.18]){x.beginPath();x.ellipse(0,0,Math.abs(k)*s*1.2+s*.02,s*.42,0,0,7);x.stroke()}x.restore();x.fillRect(-s*.18,s*.4,s*.36,s*.07);for(let i=-2;i<=2;i++)x.fillRect(i*s*.04-s*.008,s*.47,s*.016,s*.22)},
  leaf(x,s){x.beginPath();x.moveTo(-s*.5,0);x.bezierCurveTo(-s*.25,-s*.3,s*.3,-s*.28,s*.5,0);x.bezierCurveTo(s*.3,s*.28,-s*.25,s*.3,-s*.5,0);x.fill();x.save();x.strokeStyle=x.fillStyle=CUT;x.lineWidth=s*.014;x.beginPath();x.moveTo(-s*.5,0);x.lineTo(s*.5,0);x.stroke();for(let i=-4;i<=4;i++){x.beginPath();x.moveTo(i*s*.1,0);x.lineTo(i*s*.1+s*.07,-s*.16);x.moveTo(i*s*.1,0);x.lineTo(i*s*.1+s*.07,s*.16);x.stroke()}x.restore()},
  kolam(x,s){for(let r=0;r<5;r++)for(let c=0;c<5;c++){if(Math.abs(r-2)+Math.abs(c-2)>2)continue;x.beginPath();x.arc((c-2)*s*.18,(r-2)*s*.18,s*.03,0,7);x.fill()}x.save();x.lineWidth=s*.02;x.strokeStyle=x.fillStyle;for(let i=0;i<4;i++){x.rotate(Math.PI/2);x.beginPath();x.arc(s*.18,0,s*.13,-1.3,1.3);x.stroke()}x.restore()},
  handi(x,s){x.beginPath();x.moveTo(-s*.28,-s*.28);x.bezierCurveTo(-s*.62,-s*.1,-s*.55,s*.42,0,s*.42);x.bezierCurveTo(s*.55,s*.42,s*.62,-s*.1,s*.28,-s*.28);x.closePath();x.fill();x.fillRect(-s*.34,-s*.36,s*.68,s*.09);x.beginPath();x.ellipse(0,-s*.4,s*.3,s*.08,0,Math.PI,0);x.fill();x.beginPath();x.arc(0,-s*.5,s*.05,0,7);x.fill();x.save();x.strokeStyle=x.fillStyle=CUT;x.lineWidth=s*.02;x.beginPath();x.moveTo(-s*.45,s*.05);x.quadraticCurveTo(0,s*.14,s*.45,s*.05);x.stroke();x.restore()},
  chilli(x,s){x.beginPath();x.moveTo(-s*.45,-s*.05);x.bezierCurveTo(-s*.2,-s*.18,s*.25,-s*.12,s*.45,s*.2);x.bezierCurveTo(s*.2,s*.05,-s*.2,s*.08,-s*.45,s*.05);x.closePath();x.fill();x.save();x.lineWidth=s*.05;x.lineCap="round";x.strokeStyle=x.fillStyle;x.beginPath();x.moveTo(-s*.45,0);x.quadraticCurveTo(-s*.58,-s*.02,-s*.6,-s*.16);x.stroke();x.restore()},
  steam(x,s){x.save();x.lineWidth=s*.05;x.lineCap="round";x.strokeStyle=x.fillStyle;for(const k of [-1,0,1]){x.beginPath();x.moveTo(k*s*.18,s*.4);x.bezierCurveTo(k*s*.18-s*.14,s*.15,k*s*.18+s*.14,-s*.05,k*s*.18,-s*.4);x.stroke()}x.restore()},
  flame(x,s){for(const [dx,k] of [[0,1],[-s*.22,.7],[s*.22,.7]]){x.beginPath();x.moveTo(dx,s*.4*k-s*.05);x.bezierCurveTo(dx-s*.32*k,s*.25*k,dx-s*.12*k,-s*.1*k,dx,-s*.48*k);x.bezierCurveTo(dx+s*.12*k,-s*.1*k,dx+s*.32*k,s*.25*k,dx,s*.4*k-s*.05);x.fill()}},
  glass(x,s){x.beginPath();x.moveTo(-s*.26,-s*.42);x.lineTo(s*.26,-s*.42);x.lineTo(s*.2,s*.45);x.lineTo(-s*.2,s*.45);x.closePath();x.fill();x.save();x.strokeStyle=x.fillStyle=CUT;for(const [cx,cy] of [[-s*.08,-s*.12],[s*.08,s*.05],[-s*.05,s*.22]]){rr(x,cx-s*.07,cy-s*.07,s*.14,s*.14,s*.03);x.fill()}x.restore();x.save();x.lineWidth=s*.04;x.lineCap="round";x.strokeStyle=x.fillStyle;x.beginPath();x.moveTo(s*.05,-s*.35);x.lineTo(s*.2,-s*.68);x.lineTo(s*.36,-s*.7);x.stroke();x.restore()},
  cup(x,s){x.beginPath();x.moveTo(-s*.32,-s*.1);x.lineTo(s*.32,-s*.1);x.bezierCurveTo(s*.3,s*.3,s*.15,s*.38,0,s*.38);x.bezierCurveTo(-s*.15,s*.38,-s*.3,s*.3,-s*.32,-s*.1);x.fill();x.save();x.lineWidth=s*.06;x.strokeStyle=x.fillStyle;x.beginPath();x.arc(s*.36,s*.08,s*.11,-1.4,1.4);x.stroke();x.restore();x.beginPath();x.ellipse(0,s*.44,s*.44,s*.05,0,0,7);x.fill();x.save();x.translate(0,-s*.4);M.steam(x,s*.5);x.restore()},
  swirl(x,s){x.save();x.lineWidth=s*.05;x.lineCap="round";x.strokeStyle=x.fillStyle;x.beginPath();for(let a=0;a<12;a+=.1){const r=s*.03*a;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.stroke();x.restore()},
  mandala(x,s){for(let i=0;i<12;i++){x.save();x.rotate(i*Math.PI/6);x.beginPath();x.ellipse(0,-s*.3,s*.07,s*.17,0,0,7);x.fill();x.restore()}x.beginPath();x.arc(0,0,s*.12,0,7);x.fill();x.save();x.lineWidth=s*.02;x.strokeStyle=x.fillStyle;x.beginPath();x.arc(0,0,s*.5,0,7);x.stroke();x.restore()},
  spark(x,s){x.beginPath();for(let i=0;i<8;i++){const r=i%2?s*.12:s*.5,a=i*Math.PI/4;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath();x.fill()}};
// which motifs scatter in the background of each look, and the feature drawing beside the hero dish
const SCATTER={wok:["chopsticks","lantern","steam","spark"],leaf:["leaf","kolam","spark"],handi:["handi","chilli","steam","mandala"],flame:["flame","steam","spark"],chilli:["chilli","spark","steam"],glass:["glass","spark"],cup:["cup","steam","spark"],swirl:["swirl","spark","mandala"],mandala:["mandala","spark"]};
const draw=(x,name,cx,cy,s,rot=0,alpha=1,color)=>{x.save();x.translate(cx,cy);x.rotate(rot);x.globalAlpha*=alpha;x.fillStyle=color||ACC();M[name](x,s);x.restore()};
// the big banana leaf the South Indian hero dish sits on: deep green with a light rim so it shows on any colour set
const leafPath=(x,s)=>{x.beginPath();x.moveTo(-s*.5,0);x.bezierCurveTo(-s*.25,-s*.3,s*.3,-s*.28,s*.5,0);x.bezierCurveTo(s*.3,s*.28,-s*.25,s*.3,-s*.5,0)};
const bigLeaf=(x,cx,cy,s)=>{x.save();x.translate(cx,cy);x.rotate(-.42);x.save();x.shadowColor="rgba(0,0,0,.45)";x.shadowBlur=s*.04;x.scale(1.03,1.12);leafPath(x,s);x.fillStyle="#C8F27A";x.fill();x.restore();const g=x.createLinearGradient(0,-s*.3,0,s*.3);g.addColorStop(0,"#2FA64A");g.addColorStop(1,"#13662B");leafPath(x,s);x.fillStyle=g;x.fill();x.save();leafPath(x,s);x.clip();x.strokeStyle="rgba(210,255,170,.35)";x.lineWidth=s*.006;for(let i=-14;i<=14;i++){x.beginPath();x.moveTo(i*s*.034,0);x.lineTo(i*s*.034+s*.06,-s*.3);x.moveTo(i*s*.034,0);x.lineTo(i*s*.034+s*.06,s*.3);x.stroke()}x.lineWidth=s*.012;x.strokeStyle="rgba(220,255,180,.6)";x.beginPath();x.moveTo(-s*.5,0);x.lineTo(s*.5,0);x.stroke();x.restore();x.restore()};
// ---------- pieces ----------
function background(x,W,H,T){const land=W>H*1.4;const g=land?x.createLinearGradient(0,0,W,H*.8):x.createLinearGradient(W*.15,0,W*.85,H);[0,.36,.7,1].forEach((s,i)=>g.addColorStop(s,P.bg[i]));x.fillStyle=g;x.fillRect(0,0,W,H);const m=Math.min(W,H);
  // soft light rays behind the food
  const hx=land?W*.5:W*.5,hy=land?H*.5:H*.5;x.save();x.translate(hx,hy);x.globalAlpha=.07;x.fillStyle=P.acc[0];for(let i=0;i<18;i++){x.rotate(Math.PI/9);x.beginPath();x.moveTo(0,0);x.lineTo(Math.max(W,H),-m*.07);x.lineTo(Math.max(W,H),m*.07);x.fill()}x.restore();
  const gl=x.createRadialGradient(hx,hy,0,hx,hy,Math.max(W,H)*.55);gl.addColorStop(0,"rgba(255,235,160,.22)");gl.addColorStop(1,"rgba(255,235,160,0)");x.fillStyle=gl;x.fillRect(0,0,W,H);
  // product-hint motifs scattered round the edges
  const list=SCATTER[T.motif]||SCATTER.mandala;const n=land?26:Math.round(18+H/W*6);
  for(let i=0;i<n;i++){const px=R(i+1)*W,py=R(i*3+7)*H;const dx=Math.abs(px-hx)/W,dy=Math.abs(py-hy)/H;if(dx<.26&&dy<.22)continue;const nm=list[i%list.length];draw(x,nm,px,py,m*(.07+R(i*5)*.08),(R(i*9)-.5)*1.6,nm==="spark"?.35:.13+R(i*11)*.08)}
  // confetti dots
  x.save();for(let i=0;i<60;i++){const px=R(i*2+50)*W,py=R(i*4+90)*H;x.globalAlpha=.25+R(i)*.35;x.beginPath();x.arc(px,py,m*(.002+R(i*7)*.004),0,7);x.fillStyle=i%3?ACC():"#fff";x.fill()}x.restore();
  x.strokeStyle=ACC();x.lineWidth=m*.004;x.strokeRect(m*.02,m*.02,W-m*.04,H-m*.04);x.globalAlpha=.45;x.strokeRect(m*.03,m*.03,W-m*.06,H-m*.06);x.globalAlpha=1}
function logoDisc(x,logo,cx,cy,r,B){x.save();x.shadowColor="rgba(0,0,0,.5)";x.shadowBlur=r*.35;x.shadowOffsetY=r*.1;x.beginPath();x.arc(cx,cy,r*1.1,0,7);x.fillStyle=gold(x,cy-r,cy+r);x.fill();x.restore();
  x.save();x.beginPath();x.arc(cx,cy,r,0,7);x.fillStyle="#fff";x.fill();x.clip();if(logo){const k=Math.min(2*r*.9/logo.width,2*r*.9/logo.height);x.drawImage(logo,cx-logo.width*k/2,cy-logo.height*k/2,logo.width*k,logo.height*k)}
  else{x.fillStyle=P.bg[1];x.textAlign="center";x.textBaseline="middle";x.font=SCRIPT(r*1.05);x.fillText((B.name||"J").replace(/[^A-Za-z]/g,"").slice(0,2)||"JC",cx,cy+r*.05);x.textAlign="left";x.textBaseline="alphabetic"}x.restore()}
function vegMark(x,X,Y,s){x.fillStyle="#fff";x.fillRect(X,Y,s,s);x.strokeStyle="#2E7D32";x.lineWidth=s*.12;x.strokeRect(X,Y,s,s);x.beginPath();x.arc(X+s/2,Y+s/2,s*.26,0,7);x.fillStyle="#2E7D32";x.fill()}
// the brand line at the top: logo disc, name in script, tagline; returns the bottom y
function header(x,W,y,e,{r,ns,ts,center,veg=true}){const {B,logo}=e;x.font=SCRIPT(ns);const nw=x.measureText(B.name).width;const tot=r*2.2+18+nw;const lx=center?(W-tot)/2+r*1.1:e.m+r*1.1;
  logoDisc(x,logo,lx,y+r*1.1,r,B);x.fillStyle=gold(x,y,y+ns);x.textBaseline="middle";SH(x,()=>x.fillText(B.name,lx+r*1.1+18,y+r*.95));x.font=SANS(600,ts);x.fillStyle=P.ink;x.globalAlpha=.92;x.fillText(B.tagline,lx+r*1.1+22,y+r*1.95);x.globalAlpha=1;x.textBaseline="alphabetic";
  if(veg)vegMark(x,W-e.m-ts*1.8,y+r*.4,ts*1.8);else{x.font=SCRIPT(ns);vegMark(x,lx+r*1.1+18+nw+ts*.8,y+r*.55,ts*1.6)}return y+r*2.4}
function eyebrow(x,text,cx,cy,fs,T){x.font=SANS(800,fs);const ic=fs*1.5;const w=x.measureText(text).width+fs*2.6+ic,h=fs*2.3;rr(x,cx-w/2,cy-h/2,w,h,h/2);x.fillStyle="rgba(8,4,24,.38)";x.fill();x.strokeStyle=ACC();x.lineWidth=fs*.08;x.stroke();
  draw(x,T.motif==="wok"?"chopsticks":T.motif==="handi"?"handi":T.motif,cx-w/2+fs*1.1+ic/2,cy,ic*(T.motif==="wok"?1.1:1),T.motif==="wok"?.5:0,1);x.fillStyle=ACC();x.textAlign="left";x.textBaseline="middle";x.fillText(text,cx-w/2+fs*1.5+ic,cy+fs*.05);x.textBaseline="alphabetic";return w}
function headline(x,text,cx,top,maxW,fs,lines=3,align="center"){let s=fs;let L;x.font=SERIF(s);while((L=wrapT(x,text,maxW)).length>lines&&s>24){s-=4;x.font=SERIF(s)}if(L.length>1){let w=maxW;while(w>maxW*.4&&wrapT(x,text,w-10).length===L.length)w-=10;L=wrapT(x,text,w)}let y=top+s;for(const l of L){const lx=align==="center"?cx-x.measureText(l).width/2:cx;x.fillStyle=gold(x,y-s,y);SH(x,()=>x.fillText(l,lx,y),s*.25);y+=s*1.08}return y-s*.08}
function tagRow(x,tags,cx,y,fs,maxW,align="center"){x.font=SANS(600,fs);const parts=tags.filter(Boolean);const gap=fs*.9,dot=fs*.28;let w=parts.reduce((a,t)=>a+x.measureText(t).width,0)+(parts.length-1)*(gap*2+dot*2);let s=fs;while(w>maxW&&s>12){s-=1;x.font=SANS(600,s);w=parts.reduce((a,t)=>a+x.measureText(t).width,0)+(parts.length-1)*(s*.9*2+s*.56)}
  let px=align==="center"?cx-w/2:cx;x.fillStyle=P.ink;parts.forEach((t,i)=>{x.fillText(t,px,y);px+=x.measureText(t).width;if(i<parts.length-1){px+=s*.9;x.beginPath();x.arc(px+s*.28,y-s*.33,s*.28,0,7);x.fillStyle=ACC();x.fill();x.fillStyle=P.ink;px+=s*.56+s*.9}})}
// a dish on its round black plate: crop the 400×400 picture to a circle, gold ring, soft glow, dashed orbit
function plate(x,img,cx,cy,r,o={}){x.save();const gl=x.createRadialGradient(cx,cy,r*.8,cx,cy,r*1.55);gl.addColorStop(0,"rgba(255,230,150,.45)");gl.addColorStop(1,"rgba(255,230,150,0)");x.fillStyle=gl;x.beginPath();x.arc(cx,cy,r*1.55,0,7);x.fill();x.restore();
  if(o.orbit){x.save();x.strokeStyle=ACC();x.globalAlpha=.55;x.lineWidth=r*.012;x.setLineDash([r*.05,r*.04]);x.beginPath();x.arc(cx,cy,r*1.16,0,7);x.stroke();x.restore()}
  x.save();x.shadowColor="rgba(0,0,0,.55)";x.shadowBlur=r*.22;x.shadowOffsetY=r*.07;x.beginPath();x.arc(cx,cy,r*1.05,0,7);x.fillStyle=gold(x,cy-r,cy+r);x.fill();x.restore();
  x.save();x.beginPath();x.arc(cx,cy,r,0,7);x.clip();x.fillStyle="#26262b";x.fillRect(cx-r,cy-r,2*r,2*r);if(img){const s=2*r/(Math.min(img.width,img.height)*(o.crop||.76));x.drawImage(img,cx-img.width*s/2,cy-img.height*s/2,img.width*s,img.height*s)}
  else{draw(x,"mandala",cx,cy,r*1.2,0,.25)}x.restore()}
function nameTag(x,text,cx,cy,fs,maxW){const s=fit(x,text,maxW,fs,s=>SANS(700,s));x.font=SANS(700,s);const w=x.measureText(text).width+s*1.6,h=s*1.9;rr(x,cx-w/2,cy-h/2,w,h,h/2);x.fillStyle=P.rib;x.fill();x.fillStyle="#fff";x.textAlign="center";x.textBaseline="middle";x.fillText(text,cx,cy+s*.05);x.textAlign="left";x.textBaseline="alphabetic"}
function priceStar(x,price,cx,cy,r){x.save();x.shadowColor="rgba(0,0,0,.4)";x.shadowBlur=r*.3;x.beginPath();for(let i=0;i<28;i++){const rr2=i%2?r*.84:r,a=i*Math.PI/14;x.lineTo(cx+Math.cos(a)*rr2,cy+Math.sin(a)*rr2)}x.closePath();x.fillStyle=gold(x,cy-r,cy+r);x.fill();x.restore();
  x.fillStyle="#2a0d1e";x.textAlign="center";x.font=SANS(600,r*.26);x.fillText("ONLY",cx,cy-r*.2);const t="₹"+price;const s=fit(x,t,r*1.4,r*.56,s=>SANS(800,s));x.font=SANS(800,s);x.fillText(t,cx,cy+r*.35);x.textAlign="left"}
function offerBurst(x,text,cx,cy,r){if(!text)return;x.save();x.translate(cx,cy);x.rotate(-.18);x.shadowColor="rgba(0,0,0,.45)";x.shadowBlur=r*.3;x.beginPath();for(let i=0;i<36;i++){const rr2=i%2?r*.82:r,a=i*Math.PI/18;x.lineTo(Math.cos(a)*rr2,Math.sin(a)*rr2)}x.closePath();x.fillStyle=P.rib;x.fill();x.shadowBlur=0;x.lineWidth=r*.04;x.strokeStyle="#fff";x.globalAlpha=.8;x.beginPath();x.arc(0,0,r*.7,0,7);x.stroke();x.globalAlpha=1;
  x.fillStyle="#fff";x.textAlign="center";let s=r*.42;x.font=SANS(800,s);let L=wrapT(x,text,r*1.2);while((L.length>3||L.some(l=>x.measureText(l).width>r*1.3))&&s>10){s-=2;x.font=SANS(800,s);L=wrapT(x,text,r*1.2)}L.forEach((l,i)=>x.fillText(l,0,(i-(L.length-1)/2)*s*1.05+s*.35));x.restore()}
function drawQR(x,qr,cx,cy,size,logo,B){const n=qr.getModuleCount(),pad=size*.07,Pw=size+pad*2;x.save();x.shadowColor="rgba(0,0,0,.45)";x.shadowBlur=size*.06;x.shadowOffsetY=size*.02;rr(x,cx-Pw/2,cy-Pw/2,Pw,Pw,Pw*.07);x.fillStyle="#fff";x.fill();x.restore();
  const m=size/n,X0=cx-size/2,Y0=cy-size/2,hole=size*.135;const g=x.createLinearGradient(X0,Y0,X0+size,Y0+size);g.addColorStop(0,P.qr[0]);g.addColorStop(1,P.qr[1]);x.fillStyle=g;
  for(let r=0;r<n;r++)for(let c=0;c<n;c++){if(!qr.isDark(r,c))continue;const mx=X0+c*m+m/2,my=Y0+r*m+m/2;if(Math.hypot(mx-cx,my-cy)<hole*1.55)continue;rr(x,X0+c*m+m*.04,Y0+r*m+m*.04,m*.92,m*.92,m*.3);x.fill()}
  logoDisc(x,logo,cx,cy,hole,B);return Pw}
function footer(x,W,y,h,fs,info){x.fillStyle="rgba(5,2,18,.55)";x.fillRect(0,y,W,h);x.fillStyle=gold(x,y,y+6);x.fillRect(0,y,W,Math.max(3,h*.04));if(!info)return;const s=fit(x,info,W*.9,fs,s=>SANS(500,s));x.font=SANS(500,s);x.fillStyle=P.ink;x.textAlign="center";x.textBaseline="middle";x.fillText(info,W/2,y+h/2+2);x.textAlign="left";x.textBaseline="alphabetic"}
function qrCta(x,e,cx,top,qs,fs,align="center"){const Pw=drawQR(x,e.qr,cx,top+qs*.57,qs,e.logo,e.B);const ty=top+Pw+fs*1.9;x.textAlign="center";x.font=SCRIPT(fs*2.1);x.fillStyle=gold(x,ty-fs*1.6,ty);SH(x,()=>x.fillText("Scan & order",cx,ty));x.font=SANS(700,fs*.8);x.fillStyle=P.ink;x.fillText(e.qrLabel,cx,ty+fs*1.2);x.textAlign="left";return Pw}
// ---------- layouts (logical sizes; the canvas is scaled to the real pixel size) ----------
const LAYOUT={
poster(x,W,H,e){const {C,T,imgs,D}=e;e.m=60;const FH=H>1650?120:110;let y=header(x,W,54,e,{r:50,ns:68,ts:22});
  eyebrow(x,C.eyebrow,W/2,y+34,26,T);y=headline(x,C.head,W/2,y+74,W-150,86,2);tagRow(x,C.tags,W/2,y+46,28,W-160);
  const qs=170,qTop=H-FH-qs*1.14-96;const hTop=y+80,hBot=qTop-30;const n=D.length;const hr=Math.min((hBot-hTop)*.42,W*.27);const hcx=n>1?W*.43:W/2,hcy=hTop+(hBot-hTop)*.46;
  if(T.motif==="leaf")bigLeaf(x,hcx,hcy+hr*.15,hr*3.3);
  if(T.motif==="wok"){draw(x,"lantern",W*.1,hTop+60,150,-.08,.9,P.rib);draw(x,"lantern",W*.9,hTop+20,120,.08,.9,P.rib)}
  plate(x,imgs[0],hcx,hcy,hr,{orbit:true});if(D[0])nameTag(x,D[0].name,hcx,hcy+hr*1.1,30,hr*1.8);
  if(n>1){const sr=hr*.46;plate(x,imgs[1],W*.8,hcy-hr*.55,sr);nameTag(x,D[1].name,W*.8,hcy-hr*.55+sr*1.2,20,sr*2.2)}
  if(n>2){const sr=hr*.46;plate(x,imgs[2],W*.8,hcy+hr*.62,sr);nameTag(x,D[2].name,W*.8,hcy+hr*.62+sr*1.2,20,sr*2.2)}
  if(C.price&&D[0]?.price)priceStar(x,D[0].price,hcx-hr*.82,hcy-hr*.78,hr*.3);
  offerBurst(x,C.offer,n>1?hcx+hr*.78:hcx+hr*.85,hcy-hr*.82,hr*.32);
  qrCta(x,e,W*.24,qTop,qs,26);x.textAlign="left";const tx=W*.44;let ty=qTop+64;x.font=SCRIPT(70);x.fillStyle=gold(x,ty-60,ty);SH(x,()=>x.fillText(C.cta,tx,ty));ty+=56;
  x.font=SANS(600,25);x.fillStyle=P.ink;for(const l of wrapT(x,C.line||"",W-tx-70).slice(0,3)){x.fillText(l,tx,ty);ty+=36}
  footer(x,W,H-FH,FH,26,e.info)},
stand(x,W,H,e){const {C,T,imgs,D}=e;e.m=70;let y=header(x,W,90,e,{r:72,ns:96,ts:30,center:true});
  eyebrow(x,C.eyebrow,W/2,y+70,38,T);y=headline(x,C.head,W/2,y+140,W-170,128,3);tagRow(x,C.tags,W/2,y+70,40,W-180);
  const qs=290,FH=170;const qTop=H-FH-qs*1.14-330;const hTop=y+150,hBot=qTop-60;const n=D.length;const hr=Math.min(W*.36,(hBot-hTop)*.3);const hcy=hTop+hr*1.25;
  if(T.motif==="leaf")bigLeaf(x,W/2,hcy+hr*.15,hr*3.1);if(T.motif==="wok"){draw(x,"lantern",W*.12,hTop+40,190,-.08,.9,P.rib);draw(x,"lantern",W*.88,hTop+10,160,.08,.9,P.rib)}
  plate(x,imgs[0],W/2,hcy,hr,{orbit:true});if(D[0])nameTag(x,D[0].name,W/2,hcy+hr*1.12,44,hr*1.8);if(C.price&&D[0]?.price)priceStar(x,D[0].price,W/2-hr*.85,hcy-hr*.8,hr*.3);offerBurst(x,C.offer,W/2+hr*.85,hcy-hr*.82,hr*.32);
  const sy=hcy+hr*1.25+(hBot-hcy-hr*1.25)/2,sr=Math.min(W*.18,(hBot-hcy-hr*1.25)*.36);[[1,W*.29],[2,W*.71]].forEach(([i,cx])=>{if(D[i]){plate(x,imgs[i],cx,sy-sr*.15,sr);nameTag(x,D[i].name,cx,sy+sr*1.05,28,sr*2.2)}});
  qrCta(x,e,W/2,qTop,qs,42);x.textAlign="center";x.font=SCRIPT(96);x.fillStyle=gold(x,0,1);const cy2=H-FH-70;x.fillStyle=gold(x,cy2-80,cy2);SH(x,()=>x.fillText(C.cta,W/2,cy2));x.textAlign="left";
  footer(x,W,H-FH,FH,32,e.info)},
square(x,W,H,e){const {C,T,imgs,D}=e;e.m=54;let y=header(x,W,44,e,{r:42,ns:58,ts:19});
  const tx=e.m+6,tw=W*.5;eyebrow(x,C.eyebrow,tx+ (()=>{x.font=SANS(800,20);return (x.measureText(C.eyebrow).width+20*2.6+30)/2})(),y+30,20,T);y=headline(x,C.head,tx,y+58,tw,64,3,"left");
  x.font=SANS(600,22);x.fillStyle=P.ink;let ty=y+38;for(const t of C.tags.slice(0,3)){x.beginPath();x.arc(tx+8,ty-8,7,0,7);x.fillStyle=ACC();x.fill();x.fillStyle=P.ink;x.fillText(t,tx+26,ty);ty+=34}
  const hr=W*.25,hcx=W*.73,hcy=H*.5;if(T.motif==="leaf")bigLeaf(x,hcx,hcy+hr*.15,hr*3);plate(x,imgs[0],hcx,hcy,hr,{orbit:true});if(D[0])nameTag(x,D[0].name,hcx,hcy+hr*1.12,24,hr*1.8);
  offerBurst(x,C.offer,hcx+hr*.75,hcy-hr*.85,hr*.33);if(C.price&&D[0]?.price)priceStar(x,D[0].price,hcx-hr*.92,hcy+hr*.62,hr*.28);
  const FH=74;const qs=116;const qTop=H-FH-qs*1.14-62;drawQR(x,e.qr,tx+qs*.57,qTop+qs*.57,qs,e.logo,e.B);x.font=SCRIPT(48);x.fillStyle=gold(x,qTop,qTop+50);SH(x,()=>x.fillText("Scan & order",tx+qs*1.14+22,qTop+56));x.font=SANS(700,20);x.fillStyle=P.ink;x.fillText(e.qrLabel,tx+qs*1.14+24,qTop+90);
  footer(x,W,H-FH,FH,21,e.info)},
wide(x,W,H,e){const {C,T,imgs,D}=e;e.m=44;let y=header(x,W,30,e,{r:30,ns:44,ts:15});const tx=e.m+4,tw=W*.5;
  y=headline(x,C.head,tx,y+16,tw,52,2,"left");x.font=SANS(800,16);x.fillStyle=ACC();x.fillText(C.eyebrow,tx,y+30);tagRow(x,C.tags,tx,y+62,18,tw,"left");
  const hr=H*.33,hcx=W*.74,hcy=H*.47;if(T.motif==="leaf")bigLeaf(x,hcx,hcy+hr*.15,hr*3);plate(x,imgs[0],hcx,hcy,hr,{orbit:true});if(D[0])nameTag(x,D[0].name,hcx,hcy+hr*1.14,17,hr*1.8);offerBurst(x,C.offer,hcx+hr*.86,hcy-hr*.75,hr*.34);
  if(D[1]){const sr=hr*.42;plate(x,imgs[1],hcx-hr*1.25,hcy+hr*.55,sr)}
  const FH=54,qs=96;const qTop=H-FH-qs*1.14-20;drawQR(x,e.qr,tx+qs*.57,qTop+qs*.57,qs,e.logo,e.B);x.font=SCRIPT(40);x.fillStyle=gold(x,qTop,qTop+40);SH(x,()=>x.fillText("Scan & order",tx+qs*1.14+18,qTop+48));x.font=SANS(700,16);x.fillStyle=P.ink;x.fillText(e.qrLabel,tx+qs*1.14+20,qTop+76);
  footer(x,W,H-FH,FH,17,e.info)},
banner(x,W,H,e){const {C,T,imgs,D}=e;e.m=110;const FH=130;let y=header(x,W,70,e,{r:70,ns:100,ts:30,veg:false});const tx=130,tw=1220;
  eyebrow(x,C.eyebrow,tx+(()=>{x.font=SANS(800,34);return (x.measureText(C.eyebrow).width+34*2.6+51)/2})(),y+50,34,T);y=headline(x,C.head,tx,y+100,tw,118,2,"left");tagRow(x,C.tags,tx,y+70,40,tw,"left");
  const hr=330,hcy=(H-FH)/2+20;const xs=D.length>2?[1720,2260,2800]:D.length>1?[1900,2560]:[2250];xs.forEach((cx,i)=>{const r=xs.length===3&&i!==1?hr*.72:xs.length===3?hr:hr*.86;if(T.motif==="leaf"&&i===0)bigLeaf(x,cx,hcy+r*.15,r*3);plate(x,imgs[i],cx,hcy-10,r,{orbit:i===0});if(D[i])nameTag(x,D[i].name,cx,hcy-10+r*1.14,34,r*1.8)});
  offerBurst(x,C.offer,xs[Math.floor(xs.length/2)]+hr*.72,hcy-hr*.8,hr*.33);
  const qs=300,cx=3300;qrCta(x,e,cx,110,qs,38);footer(x,W,H-FH,FH,36,e.info)}};
const LW={stand:1200,poster:1200,square:1080,wide:1200,banner:3600};
// ---------- main ----------
// cfg: {cat, theme, eyebrow, head, tags[], cta, line, offer, price, qr:"mezz"|"ground", dishes:[{name,price,img}]}
async function render(cv,kind,o){const S=K.SIZES.find(s=>s.id===kind)||K.SIZES[0];const pal=K.PALS.find(p=>p.id===o.pal)||K.PALS[0];const sc=o.scale||1;const c=o.cfg||{};
  const T=THEMES.find(t=>t.id===c.theme)||themeOf(c.cat);const C={eyebrow:T.eyebrow,head:T.head,tags:T.tags,cta:T.cta,line:"Scan the QR to see the full "+(c.cat?String(c.cat).toLowerCase()+" ":"")+"menu with prices and pictures.",offer:"",price:true,qr:"mezz",...Object.fromEntries(Object.entries(c).filter(([,v])=>v!==""&&v!=null))};if(typeof C.tags==="string")C.tags=C.tags.split(/\s*[,·]\s*/).filter(Boolean);
  const B={name:"Joshi's Corner",tagline:"Pure veg · Made with love",...(o.brand||{})};
  try{if(typeof document!=="undefined"&&document.fonts){await Promise.all(FONTS.map(f=>document.fonts.load(f).catch(()=>0)));await document.fonts.ready}}catch(e){}
  const load=o.loadImg||defLoad;const D=(C.dishes||[]).slice(0,3);const [logo,...imgs]=await Promise.all([load(o.logo),...D.map(d=>load(d.img))]);
  const lib=o.qrcode||await qrLib();const qr=lib(0,"H");qr.addData(C.qr==="ground"?(C.menuUrl||GROUND):(C.mezzUrl||MEZZ));qr.make();
  P=pal;const lw=LW[S.fam],lh=lw*S.h/S.w;cv.width=Math.round(S.w*sc);cv.height=Math.round(S.h*sc);const x=cv.getContext("2d");x.setTransform(cv.width/lw,0,0,cv.height/lh,0,0);
  const info=[B.address,B.phone&&"Call "+B.phone,B.handle].filter(Boolean).join("   ·   ")||"Dine-in  ·  Takeaway  ·  Order online";
  background(x,lw,lh,T);LAYOUT[S.fam](x,lw,lh,{C,T,B,logo,imgs,D,qr,qrLabel:C.qr==="ground"?"Ground floor menu":"Mezzanine menu",info});return cv}
window.CatArt={render,THEMES,themeOf};
})();
