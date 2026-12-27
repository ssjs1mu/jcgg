/* Holiday Calendar (Home → Holiday Calendar): the whole year on one page, from the holiday list in js/home-tabs.js.
   Exchange (NSE/BSE) holidays colour the day; Central Govt and West Bengal holidays show as dots. A Long Holiday is a stretch of three or
   more days in a row with the market shut (Saturday + Sunday + an exchange holiday) and is worked out here, not typed. Read-only. */
(()=>{
const J=window.J,{esc,today,addDays}=J;
const p2=n=>String(n).padStart(2,"0"),DN=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],MN=["January","February","March","April","May","June","July","August","September","October","November","December"];
const dow=d=>new Date(d+"T00:00:00Z").getUTCDay();
const dmy=d=>d.slice(8)+"-"+d.slice(5,7)+"-"+d.slice(0,4);
const list=()=>J.homeHolidays?.()||[];
const years=()=>[...new Set(list().map(h=>h[0].slice(0,4)))].sort();
const mktHol=()=>new Map(list().filter(h=>h[2].includes("M")).map(h=>[h[0],h[1]]));
/* stretches of 3+ days with the market shut, that hold at least one weekday exchange holiday */
J.longHolidays=y=>{const H=mktHol(),shut=d=>H.has(d)||[0,6].includes(dow(d)),out=[];
  for(let d=y+"-01-01";d<=y+"-12-31";d=addDays(d,1)){if(!shut(d)||shut(addDays(d,-1)))continue;let e=d;while(shut(addDays(e,1)))e=addDays(e,1);
    const n=Math.round((Date.parse(e)-Date.parse(d))/864e5)+1;const names=[];for(let x=d;x<=e;x=addDays(x,1))if(H.has(x)&&![0,6].includes(dow(x)))names.push(H.get(x));
    if(n>=3&&names.length)out.push({from:d,to:e,n,names,last:addDays(d,-1),re:addDays(e,1)})}
  return out};
const SHOW=[["","All Lists"],["M","Exchange (NSE/BSE)"],["N","Central Govt"],["S","West Bengal"]];
const LB={M:"Exchange (NSE/BSE)",N:"Central Govt",S:"West Bengal"};
function body(y,k){const t=today(),L=list().filter(h=>h[0].startsWith(y)&&(!k||h[2].includes(k))),by=new Map(L.map(h=>[h[0],h]));const mk=!k||k==="M";const LG=mk?J.longHolidays(y):[];
  const inLong=d=>LG.find(g=>d>=g.from&&d<=g.to);const wk=[...mktHol().keys()].filter(d=>d.startsWith(y)&&![0,6].includes(dow(d))).length;
  const longT=mk?`<section class="panel hc-lp"><h2>Long Holidays ${y} · Market Shut 3 Days Or More</h2><div class="tbl-wrap"><table class="sheet"><thead><tr><th class="num">No.</th><th>From</th><th>To</th><th class="num">Days</th><th>Holiday</th><th>Last Trading Day</th><th>Market Reopens</th></tr></thead><tbody>${LG.map((g,i)=>`<tr class="${g.to<t?"hc-past":""}"><td class="num">${i+1}</td><td>${dmy(g.from)} ${DN[dow(g.from)]}</td><td>${dmy(g.to)} ${DN[dow(g.to)]}</td><td class="num"><b>${g.n}</b></td><td>${esc(g.names.join(", "))}</td><td>${dmy(g.last)} ${DN[dow(g.last)]}</td><td>${dmy(g.re)} ${DN[dow(g.re)]}</td></tr>`).join("")||'<tr><td colspan="7" class="muted">None this year.</td></tr>'}</tbody></table></div></section>`:"";
  const month=m=>{const pre=y+"-"+p2(m+1),n=new Date(Date.UTC(+y,m+1,0)).getUTCDate(),f=dow(pre+"-01");let c="";
    for(let i=0;i<f;i++)c+="<i></i>";
    for(let i=1;i<=n;i++){const d=pre+"-"+p2(i),h=by.get(d),g=inLong(d),w=[0,6].includes(dow(d)),M=mk&&h?.[2].includes("M");
      const tip=[h?h[1]+" ("+[...h[2]].map(x=>LB[x]).join(", ")+")":"",g?"Long holiday: "+g.n+" days":""].filter(Boolean).join(" · ");
      c+=`<span class="hc-d${w?" hc-w":""}${g?" hc-l":""}${M?" hc-m":""}${d===t?" hc-t":""}"${tip?` title="${esc(tip)}"`:""}>${i}${h&&/[NS]/.test(h[2])&&k!=="M"?`<em>${h[2].includes("N")&&k!=="S"?'<u class="hc-n"></u>':""}${h[2].includes("S")&&k!=="N"?'<u class="hc-s"></u>':""}</em>`:""}</span>`}
    const ls=L.filter(h=>h[0].startsWith(pre));
    return `<section class="hc-mo"><h3>${MN[m]} ${y}</h3><div class="hc-g">${DN.map(x=>`<b>${x}</b>`).join("")}${c}</div><table><tbody>${ls.map(h=>`<tr><td>${h[0].slice(8)} ${DN[dow(h[0])]}</td><td>${esc(h[1])}</td><td>${[...h[2]].filter(x=>!k||x===k).map(x=>`<u class="hc-${x.toLowerCase()}" title="${LB[x]}"></u>`).join("")}</td></tr>`).join("")||'<tr><td class="muted">No holidays</td></tr>'}</tbody></table></section>`};
  return {html:longT+`<div class="hc-y">${MN.map((x,i)=>month(i)).join("")}</div>`,wk,n:L.length,lg:LG.length}}
const legend=()=>`<span class="hc-lg"><span><u class="hc-m"></u>Exchange (NSE/BSE)</span><span><u class="hc-l"></u>Long Holiday</span><span><u class="hc-n"></u>Central Govt</span><span><u class="hc-s"></u>West Bengal</span></span>`;
const st=()=>{const Y=years(),now=today().slice(0,4);const U=J.ui("holcal",{y:"",k:""});const y=Y.includes(U.y)?U.y:Y.includes(now)?now:Y.at(-1);return {Y,y,k:LB[U.k]?U.k:""}};
function view(){const {Y,y,k}=st();const B=body(y,k);
  return `<div class="hc"><div class="hc-bar"><span class="hc-ys">${Y.map(v=>`<button type="button" class="btn small ${v===y?"primary":""}" data-set="holcal.y=${v}" ${v===y?'aria-current="true"':""}>${v}</button>`).join("")}</span><select data-ui="holcal.k" aria-label="Show">${SHOW.map(([v,l])=>`<option value="${v}" ${v===k?"selected":""}>${l}</option>`).join("")}</select><span><b>${B.n}</b> holidays${!k||k==="M"?` · <b>${B.wk}</b> weekdays market shut · <b>${B.lg}</b> long holidays`:""}</span>${legend()}<button type="button" class="btn small" data-a="holPrint">Print</button></div>${B.html}
  <p class="hint">Exchange dates follow the NSE holiday circular${y==="2027"?" NSE/CMTR/78111 of 22-12-2026":""}. On Diwali Laxmi Pujan the market is shut except for the short Muhurat session. Festivals that follow the moon can shift. Central Govt and West Bengal holidays are restricted days for staff.</p></div>`}
const CSS=`.hc-lp h2{font-size:13px;margin:0 0 4px}.hc table{width:100%;border-collapse:collapse;font-size:10px}.hc-lp td,.hc-lp th{border:1px solid #cbd2dc;padding:2px 5px;text-align:left}.hc-y{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:6px}.hc-mo{border:1px solid #cbd2dc;border-radius:5px;padding:4px;break-inside:avoid}.hc-mo h3{font-size:11px;margin:0 0 3px}.hc-mo td{font-size:8px;padding:0 2px;vertical-align:top}.hc-mo td:first-child{white-space:nowrap;font-weight:700}.hc-g{display:grid;grid-template-columns:repeat(7,1fr);text-align:center;font-size:9px;gap:1px}.hc-g b{font-size:7.5px}.hc-d{position:relative;padding:1px 0 4px}.hc-w{background:#eceef2}.hc-l{background:#fde68a}.hc-m.hc-d{background:#c2410c;color:#fff;font-weight:700}.hc-d em{position:absolute;left:0;right:0;bottom:0;line-height:3px}.hc u{display:inline-block;width:5px;height:5px;border-radius:50%;margin:0 1px;text-decoration:none}u.hc-m{background:#c2410c}u.hc-l{background:#fde68a;border:1px solid #b45309}u.hc-n{background:#1d4ed8}u.hc-s{background:#15803d}.hc-lg span{margin-right:8px;font-size:9px}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}`;
J.act("holPrint",()=>{const {y,k}=st();J.printDoc("Holiday Calendar "+y,`<style>${CSS}</style><div class="hc"><h1>${esc(J.settings().business||"JCGG")} · Holiday Calendar ${y}</h1>${legend()}${body(y,k).html}</div>`,true)});
{const h=J.MODS.find(m=>m.id==="home");if(h&&!h.tabs.some(t=>t[0]==="holcal"))h.tabs.push(["holcal","Holiday Calendar",view])}
})();
