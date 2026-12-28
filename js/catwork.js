/* Promotions → Concept kits: one concept per menu category ("Menu · Chinese", "Menu · South Indian" …), drawn by js/catart.js.
   Each look hints at the food on offer and uses that category's own dish pictures (Kitchen → Pictures), the menu rate, an offer burst,
   flavour tags and the Mezzanine menu QR.  Wording, dishes, offer and QR are set per category and kept in meta/promo  catCfg[category].
   Staff-only categories are left out.  The list follows the Kitchen menu, so a new category gets its own entry by itself. */
(()=>{
const J=window.J,{esc,toast,fld}=J;
const doc=()=>J.get("meta","promo")||{id:"promo",brand:{},posts:[]};
const allCfg=()=>doc().catCfg||{};
async function saveCfg(cat,patch){const d=doc();const c={...allCfg(),[cat]:{...(allCfg()[cat]||{}),...patch}};const nd={...d,id:"promo",catCfg:c};await J.store.put("meta",nd);try{J.S.c.meta.set("promo",nd)}catch(e){}}
const brandOf=()=>{const b=doc().brand||{};const s=J.settings();return {name:b.name||s.business||"Joshi's Corner",tagline:b.tagline||"Pure veg · Made with love",address:b.address||s.address||"",phone:b.phone||s.phone||"",handle:b.handle||"",logo:b.logo||""}};
const dishImg=m=>m?.img||(m?.docs||[]).find(d=>/^image\//.test(d.type)&&d.thumb)?.thumb||"";
const rateOf=(m,k)=>{const v=m?.rates?.[k];if(v!==""&&v!=null&&+v)return +v;const g=m?.rates?.gr;return g!==""&&g!=null&&+g?+g:(+m?.price||0)};
const menu=()=>(J.menuItems?J.menuItems():J.all("menu")).filter(m=>m.active!==false&&!m.trial);
const catOf=m=>(m.cat||"Other").trim()||"Other";
const SKIP=/staff/i;
const slug=c=>"cat-"+c.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
function dishesOf(cat){const L=menu().filter(m=>catOf(m)===cat);const seen=new Set();return L.filter(m=>{const k=m.name.trim().toLowerCase();if(seen.has(k))return false;seen.add(k);return true}).sort((a,b)=>((b.imgSize===400)-(a.imgSize===400))||(!!dishImg(b)-!!dishImg(a))||a.name.localeCompare(b.name))}
// the dishes on the artwork: the ones ticked for this category, else the first three with pictures — the remade 400×400 plate pictures first
function picked(cat){const c=allCfg()[cat]||{};const L=dishesOf(cat);const by=new Map(L.map(m=>[m.id,m]));const ids=(c.dishes||[]).filter(id=>by.has(id));return (ids.length?ids.map(id=>by.get(id)):L.filter(m=>dishImg(m)).slice(0,3))}
function cfgFor(cat){const c=allCfg()[cat]||{};const k=(c.qr||"mezz")==="ground"?"gr":"mez";return {...c,cat,dishes:picked(cat).slice(0,3).map(m=>({name:m.name,price:rateOf(m,k)||"",img:dishImg(m)})),price:c.price!==false}}
const LOOKS=()=>(window.CatArt?.THEMES||[]).map(t=>[t.id,{chinese:"Chinese — wok, chopsticks, lanterns",south:"South Indian — banana leaf, kolam",curry:"North Indian curries — handi, chillies",tandoor:"Tandoor & breads — flames",snack:"Snacks & chaat — chillies",drink:"Cold drinks — glass, ice",hot:"Tea & coffee — cup, steam",sweet:"Desserts — swirls",thali:"Thali & combos — mandala",other:"Any other — mandala"}[t.id]||t.id]);
let cur="";
function settings(cat){const c=allCfg()[cat]||{};const T=window.CatArt.THEMES.find(t=>t.id===c.theme)||window.CatArt.themeOf(cat);const L=dishesOf(cat);const sel=new Set(picked(cat).map(m=>m.id));const nPic=L.filter(m=>dishImg(m)).length;
  const inp=(k,l,ph)=>fld(l,`<input data-catcfg="${k}" value="${esc(Array.isArray(c[k])?c[k].join(", "):c[k]??"")}" placeholder="${esc(ph)}">`);
  return `<b>${esc(cat)} — wording, dishes &amp; QR</b><p class="hint" style="margin:4px 0 8px">Changes save at once and the picture redraws. Blank boxes use the look's own wording. ${L.length} dishes in this category, ${nPic} with pictures (Kitchen → Pictures).</p>
  <div class="form">${fld("Look",`<select data-catcfg="theme">${LOOKS().map(([v,l])=>`<option value="${v}" ${T.id===v?"selected":""}>${esc(l)}</option>`).join("")}</select>`)}${fld("Menu QR",`<select data-catcfg="qr">${[["mezz","Mezzanine floor menu"],["ground","Ground floor menu"]].map(([v,l])=>`<option value="${v}" ${(c.qr||"mezz")===v?"selected":""}>${l}</option>`).join("")}</select>`)}</div>
  <div class="form">${inp("eyebrow","Label on top",T.eyebrow)}${inp("head","Headline",T.head)}${inp("tags","Flavour tags (comma between)",T.tags.join(", "))}${inp("cta","Call to action",T.cta)}${inp("offer","Offer badge (blank = none)","e.g. 20% OFF · Combo ₹199")}${inp("line","Line under the call to action","Scan the QR to see the full menu")}</div>
  <label class="row" style="gap:6px;margin:6px 0"><input type="checkbox" data-catcfg="price" ${c.price===false?"":"checked"}> Show the menu rate on the main dish (${(c.qr||"mezz")==="ground"?"Ground floor":"Mezzanine"} rate)</label>
  <p style="margin:10px 0 4px"><b>Dishes</b> <span class="hint">tick up to 3 — the first ticked is the big one</span></p>
  <div class="dish-pick">${L.map(m=>`<label class="${sel.has(m.id)?"on":""}"><input type="checkbox" data-catdish="${m.id}" ${sel.has(m.id)?"checked":""}>${dishImg(m)?`<img src="${esc(dishImg(m))}" alt="">`:'<span class="ph">no pic</span>'}<span>${esc(m.name)}</span></label>`).join("")||'<p class="muted">No dishes in this category.</p>'}</div>`}
const registered=new Set();
function sync(){if(!window.CatArt||!J.promoConcept)return;const cats=[...new Set(menu().map(catOf))].filter(c=>!SKIP.test(c)).sort((a,b)=>a.localeCompare(b));
  for(const cat of cats){const id=slug(cat);const n=dishesOf(cat).filter(m=>dishImg(m)).length;const T=window.CatArt.themeOf(cat);
    J.promoConcept({id,label:"Menu · "+cat+(n?"":" (no pictures yet)"),file:"Menu-"+cat.replace(/[^A-Za-z0-9]+/g,"-"),
      desc:`${cat}: ${(allCfg()[cat]?.head)||T.head}. The look hints at the food (${(LOOKS().find(l=>l[0]===((allCfg()[cat]||{}).theme||T.id))||["",""])[1].split(" — ")[1]||"motifs"}), uses this category's dish pictures and menu rate, and the ${(allCfg()[cat]?.qr||"mezz")==="ground"?"Ground floor":"Mezzanine"} menu QR.`,
      link:{mod:"kitchen",tab:"pics",label:"Dish pictures →"},settings:()=>settings(cat),
      render:(cv,o)=>{cur=cat;return window.CatArt.render(cv,o.size,{brand:brandOf(),logo:brandOf().logo,pal:o.pal,scale:o.scale,cfg:cfgFor(cat)})}});registered.add(id)}}
// the category list follows the Kitchen menu (loaded on demand), so refresh the concepts each time the Concept kits tab is drawn
const orig=J.vKits;if(orig)J.vKits=()=>{sync();return orig()};
const curCat=()=>{const id=J.ui("kit",{}).c;const m=menu().map(catOf).find(c=>slug(c)===id);return m||cur};
document.addEventListener("change",async e=>{const t=e.target;const k=t.dataset?.catcfg,d=t.dataset?.catdish;if(!k&&!d)return;if(J.readOnly?.())return toast("View only");const cat=curCat();if(!cat)return;
  if(k){let v=t.type==="checkbox"?t.checked:t.value.trim();if(k==="tags")v=v?v.split(/\s*[,·]\s*/).filter(Boolean):"";await saveCfg(cat,{[k]:v})}
  else{const ids=picked(cat).map(m=>m.id).filter(id=>id!==d);if(t.checked)ids.push(d);if(ids.length>3){t.checked=false;return toast("Up to 3 dishes — untick one first")}await saveCfg(cat,{dishes:ids})}
  if(k==="theme"||k==="qr"||k==="price"||d)J.render();else J.kitRedraw?.()});
J.catConcepts=sync;
})();
