/* Supplier bills: upload the PDF (Hyperpure tax invoices, bills of supply and service invoices are read automatically),
   map every line to a stock item or an expense head, post one accounting entry per bill, keep the PDF with the entry,
   then tally bills against the bank payments to the supplier. A payment that does not match the bills exactly has the
   difference parked in Suspense for verification. */
(()=>{
const J=window.J,{S,esc,inr,money,r2,r3,uid,today,addDays,fmtDate,fld,txt,num,toast}=J;
const CATS=["Vegetables","Fruits","Dairy","Grains & Pulses","Flour & Atta","Spices & Masala","Oils & Ghee","Dry Fruits","Sweeteners","Bakery Inputs","Beverages","Packaging","Cleaning","Gas & Fuel","Other"];
const EXP=[["delivch","Delivery & Platform Charges"],["subs","Subscriptions & Software"],["kitcons","Kitchen Consumables & Small Utensils"],["cleanexp","Cleaning & Housekeeping Supplies"],["packexp","Packaging Material"],["gasexp","Gas & Fuel"],["miscexp","Miscellaneous Kitchen Expenses"]];
// ---------------- reading the PDF ----------------
async function pdfItems(file){const lib=await J.loadPdfJs();const pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;const out=[];let off=0;
  for(let p=1;p<=pdf.numPages;p++){const pg=await pdf.getPage(p);const vp=pg.getViewport({scale:1});const tc=await pg.getTextContent();for(const it of tc.items){if(!it.str.trim())continue;out.push({s:it.str.trim(),x:Math.round(it.transform[4]),y:Math.round(it.transform[5])-off})}off+=vp.height}return out}
const rowsOf=items=>{const R=[];for(const i of [...items].sort((a,b)=>b.y-a.y||a.x-b.x)){const r=R.find(r=>Math.abs(r.y-i.y)<=2);if(r)r.t.push(i);else R.push({y:i.y,t:[i]})}R.forEach(r=>{r.t.sort((a,b)=>a.x-b.x);r.text=r.t.map(t=>t.s).join(" ")});return R};
const N=s=>+String(s).replace(/,/g,"");const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
const isoDate=s=>{const m=String(s).match(/(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ -,]*(\d{4})/);if(m)return `${m[3]}-${String(MON[m[2].toLowerCase()]).padStart(2,"0")}-${m[1].padStart(2,"0")}`;const d=String(s).match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);return d?`${d[3]}-${d[2].padStart(2,"0")}-${d[1].padStart(2,"0")}`:""};
// Metro Cash & Carry tax invoice (Document Number · Sr.No HSN Item MRP Price Discount NetPrice Qty Total) — MRP, discount and net price are kept for the price breakup
function parseMetro(R,all){const b={lines:[],charges:[],warnings:[],docType:"Tax invoice",vendorKey:"metro",vendorName:"Metro Cash & Carry India Limited"};
  b.vendorGstin=(all.match(/GSTIN:\s*([0-9]{2}[A-Z0-9]{13})/)||[])[1]||"";b.invNo=(all.match(/Document Number\s*:\s*([A-Z0-9]+)/i)||[])[1]||"";b.orderNo=(all.match(/OrderNo:\s*(\d+)/i)||[])[1]||"";
  const dm=all.match(/Date\s*:\s*(\d{2})\/(\d{2})\/(\d{4})/);b.date=dm?`${dm[3]}-${dm[2]}-${dm[1]}`:isoDate(all);b.payMode=(all.match(/Mode Of Payment:\s*(\w+)/i)||[])[1]||"";b.payRef=(all.match(/Reference No:\s*(\d+)/i)||[])[1]||"";
  const rate={};for(const r of R){const m=r.text.match(/^(\d{8})\s+([\d,.]+)\s+([\d.]+)\s+([\d,.]+)\s+([\d.]+)\s+([\d,.]+)/);if(m)rate[m[1]]=+m[3]+ +m[5]}
  const NUMT="(-|[\\d,]+\\.\\d{2})";const re=new RegExp("^(\\d{1,3})\\s+(\\d{4,8})\\s+(.+?)\\s+"+NUMT+"\\s+"+NUMT+"\\s+"+NUMT+"\\s+"+NUMT+"\\s+([\\d,.]+)\\s+([\\d,]+\\.\\d{2})$");
  for(const r of R){const m=r.text.match(re);if(!m)continue;const v=x=>x==="-"?0:N(x);const [,sno,hsn,desc,mrp,price,disc,net,qty,total]=m;const q=N(qty),t=N(total),pct=rate[hsn]||0;const taxable=r2(t/(1+pct/100));
    b.lines.push({sno:+sno,desc:desc.trim(),hsn,qty:q,price:r2(t/Math.max(q,0.0001)),uom:"PCS",taxable,gstPct:pct,tax:r2(t-taxable),total:t,mrp:v(mrp),listPrice:v(price),disc:v(disc),net:v(net)})}
  const tm=all.match(/Total Amount\s*:\s*([\d,]+\.\d{2})/);b.total=tm?N(tm[1]):r2(b.lines.reduce((s,l)=>s+l.total,0));b.taxable=r2(b.lines.reduce((s,l)=>s+l.taxable,0));
  const sum=r2(b.lines.reduce((s,l)=>s+l.total,0));if(Math.abs(sum-b.total)>1)b.warnings.push(`Lines add up to ${money(sum)} but the bill total is ${money(b.total)} — check the lines.`);
  if(!b.lines.length)b.warnings.push("No item lines could be read from this Metro invoice. Enter them by hand.");return b}
// Flipkart / Flipkart Minutes tax invoice (Sold By … · Order ID OD… · Invoice Number # …)
// Flipkart Minutes is Flipkart's quick-commerce service, invoiced by its own dark-store company (Cigfil Retail); marketplace orders are invoiced by the individual sellers
function parseFlipkart(R,all){const b={lines:[],charges:[],warnings:[],docType:"Tax invoice",vendorKey:"flipkart"};
  b.sellerName=(all.match(/Sold By:\s*([^,\n]+)/i)?.[1]||"").trim();b.vendorName=/cigfil|flipkart\s*(minutes|quick)|\bFKM\b/i.test(b.sellerName+" "+all)?"Flipkart Minutes":"Flipkart";
  b.vendorGstin=(all.match(/GSTIN\s*-?\s*:?\s*([0-9]{2}[A-Z0-9]{13})/)||[])[1]||"";b.invNo=(all.match(/Invoice Number\s*#?\s*([A-Z0-9]{8,})/i)||[])[1]||"";b.orderNo=(all.match(/\b(OD\d{12,})\b/)||[])[1]||"";
  const idt=all.match(/Invoice Date:?\s*(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/i);b.date=idt?`${idt[3]}-${idt[2].padStart(2,"0")}-${idt[1].padStart(2,"0")}`:isoDate(all);
  const hdr=R.find(r=>/^Product\b/.test(r.text)&&/Title/.test(r.text));const xT=hdr?.t.find(t=>/^Title/.test(t.s))?.x??190;
  const NUM=/(-?[\d,]+\.\d{2})/g;let last=null;
  for(let i=0;i<R.length;i++){const r=R[i];const m=r.text.match(/\s(\d+)((?:\s+-?[\d,]+\.\d{2}){6})\s*$/);if(!m||/^Total\b/.test(r.text))continue;
    const nums=m[2].trim().split(/\s+/).map(N);const [gross,disc,taxable,sgst,cgst,total]=nums;const title=r.t.filter(t=>t.x>=xT-8&&!/^-?[\d,.]+$/.test(t.s)).map(t=>t.s).join(" ").trim()||r.text.slice(0,m.index).trim();const qty=+m[1];
    if(/^Handling Fee$/i.test(title)){if(total>0.004)b.charges.push({sno:b.charges.length+1,desc:"Handling Fee",hsn:"9997",qty,price:r2(total/Math.max(1,qty)),uom:"",taxable,gstPct:0,tax:r2(total-taxable),total});continue}
    let pct=0,hsn="";for(let j=i+1;j<Math.min(R.length,i+6);j++){const tx=R[j].text;if(/^Handling Fee/i.test(tx)||(tx.match(/\s\d+(\s+-?[\d,]+\.\d{2}){6}\s*$/)&&!/FSN|HSN|GST/.test(tx)))break;for(const g of tx.matchAll(/(?:SGST\/UTGST|CGST|IGST):\s*([\d.]+)\s*%/g))pct+=+g[1];const h=tx.match(/HSN\/SAC:\s*(\d{4,8})/);if(h)hsn=h[1]}
    b.lines.push({sno:b.lines.length+1,desc:title,hsn,qty,price:r2(total/Math.max(1,qty)),uom:"",taxable,gstPct:pct,tax:r2(total-taxable),total})}
  const tr=R.find(r=>/^Total\b/.test(r.text));const tn=tr?(tr.text.match(NUM)||[]).map(N):[];b.total=tn.at(-1)||r2(b.lines.reduce((s,l)=>s+l.total,0));b.taxable=tn.length>=3?tn[2]:0;
  // Flipkart's own fee invoices (Plus benefit fee, handling / platform fee …) are extra pages of the same download, paid together with the order: they are part of the bill
  for(let i=0;i<R.length;i++){const m=R[i].text.match(/^Total\s+(\d+)((?:\s+-?[\d,]+\.\d{2}){5,6})\s*$/);if(!m)continue;let sold="",desc="";for(let j=i-1;j>=Math.max(0,i-40);j--){const tx=R[j].text;if(/^Grand Total/i.test(tx)||/^Total\b/.test(tx))break;if(!desc){const f=tx.match(/([A-Za-z][A-Za-z ]*?\bfee)\b/i);if(f)desc=f[1].trim()}const sb=tx.match(/Sold By:\s*(.*)$/i);if(sb){sold=sb[1];break}}
    if(!/flipkart\s+internet/i.test(sold)||!desc)continue;const nums=m[2].trim().split(/\s+/).map(N);const total=nums.at(-1);if(!(total>0.004))continue;
    desc=desc.replace(/\s+/g," ").replace(/\b\w/g,c=>c.toUpperCase()).replace(/\bFee\b/,"Fee");const qty=+m[1];b.charges.push({sno:b.charges.length+1,desc,hsn:"9997",qty,price:r2(total/Math.max(1,qty)),uom:"",taxable:nums[2],gstPct:nums[2]>0?Math.round((total-nums[2])/nums[2]*100):0,tax:r2(total-nums[2]),total,fkFee:true});b.total=r2(b.total+total)}
  const sum=r2([...b.lines,...b.charges].reduce((s,l)=>s+l.total,0));if(Math.abs(sum-b.total)>1)b.warnings.push(`Lines add up to ${money(sum)} but the bill total is ${money(b.total)} — check the lines.`);
  if(!b.lines.length)b.warnings.push("No item lines could be read from this Flipkart invoice. Enter them by hand.");return b}
J.parseBill=(items,fmt)=>{const R=rowsOf(items);const all=R.map(r=>r.text).join("\n");const auto=!fmt||fmt==="auto";if(fmt==="amazon"||auto&&J.parseAmazon&&/Tax Invoice\/Bill of Supply\/Cash Memo/i.test(all)&&/Order Number/i.test(all))return J.parseAmazon(items);if(fmt==="metro"||auto&&/Metro Cash and Carry/i.test(all)&&/Document Number/i.test(all))return parseMetro(R,all);if(fmt==="flipkart"||auto&&/Sold By:/i.test(all)&&/Invoice Number\s*#/i.test(all)&&/\bOD\d{12,}/.test(all)&&/Order ID/i.test(all))return parseFlipkart(R,all);const b={lines:[],charges:[],warnings:[]};
  b.docType=/BILL OF SUPPLY/i.test(all)?"Bill of supply":/TAX INVOICE/i.test(all)?"Tax invoice":"Invoice";
  b.vendorName=(all.match(/Bill From[^:\n]*:\s*([^\n]+)/i)?.[1]||"").replace(/\s*\(.*$/,"").replace(/Limted/i,"Limited").trim();
  if(/hyperpure/i.test(all))b.vendorKey="hyperpure";
  b.invNo=(all.match(/\b([A-Z]{3,}[A-Z0-9]*-\d{5,})\b(?!-)/)||[])[1]||"";b.orderNo=(all.match(/\b([A-Z0-9]+-OR-\d+)\b/)||[])[1]||"";
  const hdr=R.findIndex(r=>/Invoice Number/i.test(r.text));b.date=isoDate(hdr>=0?R[hdr+1]?.text:"")||isoDate(all);
  b.vendorGstin=(all.match(/GSTIN\s*:\s*([0-9]{2}[A-Z0-9]{13})/)||[])[1]||"";
  // columns: item rows carry a serial number at the left and an HSN/SAC code
  const head=R.find(r=>/S\s*No/i.test(r.text)&&/HSN/i.test(r.text));const xHsn=head?.t.find(t=>/HSN/i.test(t.s))?.x??220;const xDesc=head?.t.find(t=>/Description/i.test(t.s))?.x??64;
  const otherY=R.find(r=>/^Other Charges/i.test(r.text))?.y??-1e9;const totRow=R.find(r=>/^Total\b/i.test(r.text));
  const itemRows=R.filter(r=>r!==totRow&&r.t.length>=5&&/^\d{1,3}$/.test(r.t[0].s)&&r.t[0].x<Math.min(xDesc,xHsn-60)&&r.t.some(t=>/^\d{4,8}$/.test(t.s)&&t.x>=xHsn-20&&t.x<=xHsn+30));
  const snoX=itemRows.length?Math.max(...itemRows.map(r=>r.t[0].x)):50;const descFr=R.flatMap(r=>r.t.filter(t=>t.x>=snoX+6&&t.x<xHsn-8&&!/^(Other Charges|Total|Description)/i.test(t.s)).map(t=>({...t,y:r.y})));
  for(const r of itemRows){const desc=descFr.filter(f=>{const near=itemRows.reduce((a,x)=>Math.abs(x.y-f.y)<Math.abs(a.y-f.y)?x:a);return near===r&&Math.abs(f.y-r.y)<14}).sort((a,b)=>b.y-a.y).map(f=>f.s).join(" ").replace(/\s+/g," ").trim();
    const hi=r.t.findIndex(t=>/^\d{4,8}$/.test(t.s)&&t.x>=xHsn-20);const rest=r.t.slice(hi+1).map(t=>t.s);const hsn=r.t[hi].s;
    const nums=[],uom=[],plus=[];for(const s of rest){if(/^[\d.]+(\+[\d.]+)+$/.test(s))plus.push(s);else if(/^[\d,.]+$/.test(s))nums.push(N(s));else if(/^[A-Za-z]+$/.test(s))uom.push(s)}
    const pct=plus[0]?plus[0].split("+").reduce((a,x)=>a+ +x,0):0;const total=nums.at(-1);const qty=nums[0],price=nums[1],taxable=nums.length>=4?nums[2]:r2(qty*price);
    const ln={sno:+r.t[0].s,desc,hsn,qty,price,uom:uom[0]||"",taxable,gstPct:pct,tax:r2(total-taxable),total};
    (r.y<otherY||/^99/.test(hsn)?b.charges:b.lines).push(ln)}
  const tn=totRow?totRow.t.filter(t=>/^[\d,.]+$/.test(t.s)).map(t=>N(t.s)):[];b.total=tn.at(-1)||r2([...b.lines,...b.charges].reduce((s,l)=>s+l.total,0));b.taxable=tn[0]||0;
  const sum=r2([...b.lines,...b.charges].reduce((s,l)=>s+(l.total||0),0));if(Math.abs(sum-b.total)>1)b.warnings.push(`Lines add up to ${money(sum)} but the bill total is ${money(b.total)} — check the lines.`);
  if(!b.lines.length&&!b.charges.length)b.warnings.push("No item lines could be read from this PDF. Enter them by hand.");
  return b};
// ---------------- understanding a product line ----------------
const PACK=d=>{const s=d.replace(/,/g," ");let m=s.match(/\(\s*pack of\s*(\d+)\s*\)/i);const mult=m?+m[1]:1;
  m=s.match(/(\d+(?:\.\d+)?)\s*(kg|kgs|gm|gms|g|grams?|l|ltr|litres?|ml)\b(?!\s*\/)/i)||s.match(/(\d+(?:\.\d+)?)\s*(kg|gm|g|l|ml)\b/i);if(!m)return null;
  let q=+m[1];let u=m[2].toLowerCase();/* vendor misprint: "950 -1050 Kg" means gm */if(/^kg/.test(u)&&q>=100&&/\d\s*[-–]\s*$/.test(s.slice(0,m.index)))u="gm";if(/^(gm|gms|g|gram)/.test(u)){q/=1000;u="KG"}else if(u==="ml"){q/=1000;u="LTR"}else if(/^kg/.test(u))u="KG";else u="LTR";return {q:r3(q*mult),unit:u,n:mult}};
/* stock quantity in one billed pack: by weight when the units agree; "Pack of 12" of a gm pouch kept in LTR counts as 12 pouches */
const perOf=(pk,unit)=>!pk?1:pk.unit===unit?pk.q:unit!=="PCS"&&pk.n>1?pk.n:1;
const nameOf=d=>{let s=d.replace(/\(\s*pack of.*?\)/i,"").replace(/,?\s*\d+(\.\d+)?\s*(kg|kgs|gm|gms|g|grams?|l|ltr|litres?|ml)\b.*$/i,"").replace(/\s+-\s+\d.*$/,"").trim().replace(/[,\s]+$/,"");
  const m=s.match(/^(.+?)\s+-\s+(.+)$/);return m?`${m[2].trim()} (${m[1].trim()})`:s};
const CATRE=[["Beverages",/soft drink|sprite|coca.?cola|pepsi|\bsoda\b|juice|aamras|ampanna|paper ?boat|packaged (drinking )?water|mineral water|drinking water|kinley|energy drink|boba/i],["Dairy",/paneer|curd|dahi|milk|milkmaid|cream|cheese|butter|ghee|khoya|yogurt/i],["Oils & Ghee",/oil\b|vanaspati/i],["Vegetables",/carrot|tomato|onion|potato|cucumber|coriander|dhonepata|baby corn|capsicum|cabbage|beans|chilli green|ginger|garlic|lemon|mushroom|spinach|palak|peas|cauliflower|brinjal|lettuce/i],
  ["Spices & Masala",/masala|chilli|chili|turmeric|haldi|jeera|cumin|pepper|spice|flakes|oregano|seasoning|salt/i],["Dry Fruits",/cashew|almond|raisin|pista|coconut powder|desiccated/i],["Flour & Atta",/atta|maida|besan|flour|suji|rava/i],["Grains & Pulses",/rice|dal|chana|rajma|poha|quinoa|lentil/i],
  ["Sweeteners",/sugar|jaggery|honey/i],["Bakery Inputs",/yeast|baking|cocoa|chocolate|bread|whipping|cooking rich|non.?dairy/i],["Beverages",/tea|coffee|juice|syrup|soda|water|cola|sprite|coca|pepsi|fanta|soft drink|aamras|panna|energy drink|boba/i],["Packaging",/container|pouch|foil|box|bag|cup|plate|tissue|napkin/i],["Cleaning",/clean|detergent|soap|sanit|phenyl|scrub/i],["Gas & Fuel",/lpg|gas cylinder|charcoal/i]];
const catOf=(d,hsn)=>(CATRE.find(([,re])=>re.test(d))||[])[0]||(/^0[45]/.test(hsn)?"Dairy":/^07/.test(hsn)?"Vegetables":/^08/.test(hsn)?"Fruits":/^09/.test(hsn)?"Spices & Masala":/^1[01]/.test(hsn)?"Grains & Pulses":/^15/.test(hsn)?"Oils & Ghee":/^2201|^2202/.test(hsn)?"Beverages":/^17/.test(hsn)?"Sweeteners":"Other");
const expOf=(d,hsn)=>/delivery|convenience|platform|handling|fee/i.test(d)?"delivch":/subscription|membership|plan/i.test(d)?"subs":/lighter|knife|ladle|spoon|utensil|tong|brush|apron|glove|cap\b|scrubber/i.test(d)?"kitcons":/clean|detergent|soap|phenyl/i.test(d)?"cleanexp":/container|foil|pouch|packaging|\bbox\b|\bbag\b/i.test(d)&&!/pouch \(pack/i.test(d)?"packexp":/^99/.test(hsn)?"delivch":/^9[0-7]|^8[2-5]|^39|^48/.test(hsn)?"kitcons":"";
const words=s=>String(s).toLowerCase().replace(/\(.*?\)/g," ").split(/[^a-z]+/).filter(w=>w.length>2&&!/^(the|and|with|economy|premium|fresh|desi|peeled|orange|indian|refined|pack|pouch)$/.test(w));
const norm=x=>String(x||"").toLowerCase().replace(/[^a-z0-9]+/g,"");
// exact (spacing / case / punctuation ignored) match only; anything else is added as a new stock item named as on the bill
// an item joined into another (mergedInto) gives that other one; aka = other printed names of the same item
function matchItem(name,desc){const k=[norm(name),norm(desc)].filter(Boolean);const I=J.all("items");const it=I.find(it=>k.includes(norm(it.name)))||I.find(it=>Array.isArray(it.aka)&&it.aka.some(a=>k.includes(norm(a))))||null;return it?.mergedInto?J.get("items",it.mergedInto)||it:it}
// stock units in one billed unit: an item counted in single pieces (each) takes "Pack of 24" as 24
const perIt=(desc,it)=>it.each&&String(it.unit||"").toUpperCase()==="PCS"?+(String(desc).match(/pack of (\d+)/i)||[])[1]||1:perOf(PACK(desc),it.unit);
const SUBRE={"Beverages":[["Packaged water",/water/i],["Soft drinks",/cola|sprite|coke|pepsi|fanta|soft drink|soda|thums|limca|mirinda/i],["Juices & ready drinks",/juice|aamras|panna|ampanna|guava|mango|lassi|buttermilk|energy|boba/i],["Tea & coffee",/tea|coffee/i]],"Oils & Ghee":[["Refined oil",/refined|soya|sunflower|palm|rice bran/i],["Mustard oil",/mustard/i],["Ghee & vanaspati",/ghee|vanaspati|dalda/i]],"Dairy":[["Milk",/milk/i],["Paneer & cheese",/paneer|cheese/i],["Curd & butter",/curd|dahi|butter|cream/i]]};
const subOf=(cat,d)=>((SUBRE[cat]||[]).find(([,re])=>re.test(d))||[])[0]||"";
// default mapping for a parsed line
function mapLine(l,isCharge){const exp=isCharge?expOf(l.desc,l.hsn)||"delivch":expOf(l.desc,l.hsn);if(exp)return {kind:"exp",exp};const pk=PACK(l.desc);const nm=String(l.desc).replace(/\s+/g," ").trim();const ex=matchItem(nm,nameOf(l.desc));
  const cat0=catOf(l.desc,l.hsn);return {kind:"stock",item:ex?.id||"new",newName:nm,cat:cat0,sub:subOf(cat0,l.desc),...(ex?{unit:ex.unit,perPack:perIt(l.desc,ex)}:/^(kg|kgs|ltr|l|gm|g|ml)$/i.test(String(l.uom||"").trim())&&pk?{unit:pk.unit,perPack:pk.q}:{unit:"PCS",perPack:1})}}
// ---------------- upload & review ----------------
const STG={bills:[]};let NEWN=[];
// division a new bill starts in: Amazon is the owner's own shopping (Personal); everything else is business. Every bill carries a switch afterwards.
const defDiv=b=>b.vendorKey==="amazon"?"mkj":"jcgg";
const DN={mkj:"Personal",fam:"Family"};
J.billParseFile=async f=>J.parseBill(await pdfItems(f));
J.billStage=async(files,fmt)=>{STG.bills=[];J.busy.start("Reading supplier bills",files.length,"bills");
  for(const f of files){J.busy.label(f.name);try{const its=await pdfItems(f);const pod=window.POD?.read(rowsOf(its).map(r=>r.text).join("\n"),fmt==="pod");if(pod){STG.bills.push({file:f,fileName:f.name,pod,lines:[],charges:[],warnings:[]});J.busy.tick();continue}for(const b of [].concat(J.parseBill(its,fmt))){b.file=f;b.fileName=f.name;b.div=b.div||defDiv(b);b.dup=J.all("bills").find(x=>x.invNo&&x.invNo===b.invNo);b.lines.forEach(l=>l.map=mapLine(l,false));b.charges.forEach(l=>l.map=mapLine(l,true));STG.bills.push(b)}}catch(e){STG.bills.push({file:f,fileName:f.name,err:e.message,lines:[],charges:[],warnings:[]})}J.busy.tick()}J.busy.end();
  STG.bills.sort((a,b)=>(a.date||"").localeCompare(b.date||""));reviewDrawer()};
// the bill formats the reader knows — the person picks one after choosing the files (Auto-detect works for most)
const FMTS=[["auto","Auto-detect"],["hyperpure","Zomato Hyperpure / standard tax invoice"],["flipkart","Flipkart / Flipkart Minutes"],["metro","Metro Cash & Carry"],["amazon","Amazon.in invoice (Personal by default — switch to JCGG on the bill)"],["pod","Hyperpure Digital POD (delivery challan)"],["manual","Other (Amazon, Zepto, Blinkit, Instamart…) — attach the bill and enter items by hand"]];
function chooseFmt(files){let last="auto";try{last=localStorage.getItem("billFmt")||"auto"}catch(e){}
  J.drawer({title:"Which bill format?",submit:"Read "+files.length+" bill"+(files.length>1?"s":""),body:`<p class="hint" style="margin:0">${files.map(f=>esc(f.name)).join(", ")}</p><label class="f">Bill format<select id="bill-fmt">${FMTS.map(([k,l])=>`<option value="${k}" ${k===last?"selected":""}>${l}</option>`).join("")}</select></label><p class="hint">Auto-detect reads most bills. If a bill shows no lines, upload it again and pick its format here.</p>`,
  onSubmit:async()=>{const fmt=document.getElementById("bill-fmt")?.value||"auto";if(fmt==="manual"){setTimeout(()=>J.platBillFiles(files),120);return}try{localStorage.setItem("billFmt",fmt)}catch(e){}setTimeout(()=>J.billStage(files,fmt),120)}})}
// one upload button: PDFs go to the bill reader (format choice); photos and Excel files are attached to a new purchase to fill by hand
// one upload sheet: drop PDFs here, add files in rounds, or add a whole folder; the list can be trimmed before the bills are read
let QF=[];const isPdf=f=>/pdf/i.test(f.type)||/\.pdf$/i.test(f.name);
const qAdd=fs=>{for(const f of fs){if(!QF.some(x=>x.name===f.name&&x.size===f.size&&x.lastModified===f.lastModified))QF.push(f)}qDraw()};
function qDraw(){const el=document.getElementById("bu-list");if(!el)return;el.innerHTML=QF.length?`<div class="tbl-wrap"><table class="fit"><thead><tr><th>#</th><th>File</th><th class="num">KB</th><th></th></tr></thead><tbody>${QF.map((f,i)=>`<tr><td>${i+1}</td><td>${esc(f.name)}</td><td class="num">${Math.round(f.size/1024)}</td><td><button type="button" class="linkbtn" data-a="buDel" data-x="${i}">Remove</button></td></tr>`).join("")}</tbody></table></div><p class="hint">${QF.length} file${QF.length>1?"s":""} ready — more can be added.</p>`:'<p class="hint">No files yet.</p>'}
function pick(dir){const i=document.createElement("input");i.type="file";i.multiple=true;if(dir)i.webkitdirectory=true;else i.accept="application/pdf,image/*,.xls,.xlsx,.xlsm,.ods,.csv";i.onchange=()=>{qAdd([...i.files].filter(f=>!dir||isPdf(f)))};i.click()}
function uploadDrawer(preset){QF=[];let last="auto";try{last=localStorage.getItem("billFmt")||"auto"}catch(e){}
  J.drawer({title:"Upload bills",submit:"Read bills",body:`<div id="bu-drop" style="border:2px dashed var(--line,#8a8a8a);border-radius:10px;padding:16px;text-align:center"><div style="margin-bottom:8px">Drop PDF bills here — or</div><div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap"><button type="button" class="btn w" data-a="buPick">Add files</button><button type="button" class="btn" data-a="buPickDir">Add a folder</button></div><p class="hint" style="margin:8px 0 0">Select many at once (Ctrl / Shift) or add them in rounds. Amazon, Flipkart, Flipkart Minutes, Hyperpure and Metro PDFs are recognised; photos and Excel files are attached to a purchase instead.</p></div>
    <div id="bu-list" style="margin-top:10px"></div><label class="f">Bill format<select id="bill-fmt">${FMTS.map(([k,l])=>`<option value="${k}" ${k===last?"selected":""}>${l}</option>`).join("")}</select></label>`,
    onSubmit:async()=>{if(!QF.length)return "Add at least one file.";const fs=[...QF],pf=fs.filter(isPdf),other=fs.filter(f=>!isPdf(f));const fmt=document.getElementById("bill-fmt")?.value||"auto";QF=[];
      if(other.length)setTimeout(()=>J.platBillFiles(other),150);
      if(pf.length){if(fmt==="manual"){setTimeout(()=>J.platBillFiles(pf),150)}else{try{localStorage.setItem("billFmt",fmt)}catch(e){}setTimeout(()=>J.billStage(pf,fmt),150)}}}});
  setTimeout(()=>{qDraw();const d=document.getElementById("bu-drop");if(!d)return;["dragenter","dragover"].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.style.background="rgba(120,160,255,.12)"}));["dragleave","drop"].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.style.background=""}));d.addEventListener("drop",e=>qAdd([...(e.dataTransfer?.files||[])]));if(preset?.length)qAdd(preset)},60)}
J.act("buPick",()=>pick(false));J.act("buPickDir",()=>pick(true));J.act("buDel",el=>{QF.splice(+el.dataset.x,1);qDraw()});
J.act("billUpload",()=>uploadDrawer())
const itemOptions=sel=>`<option value="new" ${sel==="new"?"selected":""}>＋ New stock item</option>${J.all("items").sort((a,b)=>a.name.localeCompare(b.name)).map(it=>`<option value="${esc(it.id)}" ${sel===it.id?"selected":""}>${esc(it.name)} (${esc(it.unit)})</option>`).join("")}`;
const subList=cat=>[...new Set(J.all("items").filter(i=>!cat||i.cat===cat).map(i=>i.sub).filter(Boolean).concat((SUBRE[cat]||[]).map(x=>x[0])))].sort();
// one spreadsheet row per bill line: breakup of the price, then where it goes, category, sub-category, unit and stock quantity
function lineRow(bi,kind,li,l){const m=l.map;const k=`${bi}-${kind}-${li}`;const sel=(f,opts,cur,st)=>`<select data-ach="billMap" data-k="${k}" data-f="${f}" ${st?`style="${st}"`:""}>${opts}</select>`;
  const it=m.kind==="stock"&&m.item!=="new"?J.get("items",m.item):null;const unit=m.kind==="stock"?(m.item==="new"?m.unit:it?.unit||""):"";const sq=r3(l.qty*(m.perPack||1));
  const na=`<td class="num muted">${l.mrp?inr.format(l.mrp):""}</td><td class="num muted">${l.disc?inr.format(l.disc):""}</td><td class="num">${l.net?inr.format(l.net):inr.format(l.price)}</td><td class="num">${l.qty}</td><td class="num muted">${l.gstPct?l.gstPct+"%":""}</td><td class="num"><b>${inr.format(l.total)}</b></td>`;
  const where=sel("kind",`<option value="stock" ${m.kind==="stock"?"selected":""}>Stock</option><option value="exp" ${m.kind==="exp"?"selected":""}>Expense</option>`,0,"width:78px");
  if(m.kind==="exp")return `<tr><td>${l.sno||""}</td><td>${esc(l.desc)}<div class="hint mono">HSN ${esc(l.hsn)}</div></td>${na}<td>${where}</td><td colspan="2">${sel("exp",EXP.map(([x,n])=>`<option value="${x}" ${m.exp===x?"selected":""}>${esc(n)}</option>`).join(""),0,"min-width:220px")}</td><td></td><td></td></tr>`;
  return `<tr><td>${l.sno||""}</td><td>${m.item==="new"?`<input value="${esc(m.newName)}" data-ach="billMap" data-k="${k}" data-f="newName" style="min-width:210px" aria-label="Item name">`:esc(l.desc)}<div class="hint mono">HSN ${esc(l.hsn)}</div></td>${na}<td>${where}</td>
   <td>${sel("item",itemOptions(m.item),0,"max-width:190px")}</td>
   <td>${m.item==="new"?sel("cat",CATS.map(c=>`<option ${m.cat===c?"selected":""}>${c}</option>`).join(""),0,"min-width:120px"):`<span class="hint">${esc(it?.cat||"")}</span>`}</td>
   <td>${m.item==="new"?`<input value="${esc(m.sub||"")}" list="bsub-${esc((m.cat||"").replace(/\W/g,""))}" data-ach="billMap" data-k="${k}" data-f="sub" placeholder="sub-category" style="width:140px" aria-label="Sub-category"><datalist id="bsub-${esc((m.cat||"").replace(/\W/g,""))}">${subList(m.cat).map(x=>`<option value="${esc(x)}">`).join("")}</datalist>`:`<span class="hint">${esc(it?.sub||"")}</span>`}</td>
   <td>${m.item==="new"?sel("unit",["KG","LTR","PCS","PKT","BOX"].map(u=>`<option ${m.unit===u?"selected":""}>${u}</option>`).join(""),0,"width:68px"):`<span class="hint">${esc(unit)}</span>`}<div class="row" style="gap:4px;margin-top:3px"><input type="number" step="any" value="${sq}" data-ach="billMap" data-k="${k}" data-f="stockQty" style="width:74px" aria-label="Quantity into stock"><span class="hint">${esc(unit)}</span></div></td></tr>`}
const dupTxt=d=>`<b>Already in the app, nothing to do.</b> Bill of ${fmtDate(d.date)}, uploaded on ${fmtDate(new Date(d.createdAt).toISOString().slice(0,10))}, ${d.pay?`paid ${fmtDate(d.pay.date)} by ${esc(d.pay.no||"")}`:d.status==="matched"?"settled":"payment not matched yet; the statement settles it"}.`;
function reviewDrawer(){const gstin=J.settings().gstin;
  J.drawer({title:"Review bills · "+STG.bills.length,wide:true,submit:"Save bills & post to accounts",body:`${gstin?"":`<p class="note" style="margin:0">Your business has no GSTIN in Settings, so GST on these bills cannot be claimed back — it is added to the cost of each item and expense.</p>`}
  ${STG.bills.map((b,bi)=>b.pod?J.podBox(b.pod,b.fileName):`<section class="bill-rv"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:baseline"><b>${esc(b.vendorName||"Supplier not recognised")}</b>${b.vendorKey==="flipkart"?`<select data-ach="billPlat" data-x="${bi}" aria-label="Flipkart or Flipkart Minutes">${["Flipkart","Flipkart Minutes"].map(x=>`<option ${b.vendorName===x?"selected":""}>${x}</option>`).join("")}</select>${b.sellerName?`<span class="hint">sold by ${esc(b.sellerName)}</span>`:""}`:""}<span class="chip plain">${esc(b.docType||"")}</span><select data-ach="billDivStg" data-x="${bi}" aria-label="Belongs to" title="Belongs to">${J.DIVS.map(([d,l])=>`<option value="${d}" ${(b.div||"jcgg")===d?"selected":""}>${l}</option>`).join("")}</select><span class="mono">${esc(b.invNo||b.fileName)}</span>${b.orderNo?`<span class="hint mono">Order ${esc(b.orderNo)}</span>`:""}<span>${b.date?fmtDate(b.date):""}</span><b style="margin-left:auto">${money(b.total||0)}</b></div>
    ${b.err?`<div class="err">${esc(b.err)}</div>`:""}${b.dup?`<div class="note">${dupTxt(b.dup)}</div>`:""}${(b.warnings||[]).map(w=>`<div class="note">${esc(w)}</div>`).join("")}
    ${b.lines.some(l=>l.map.kind==="stock")?`<div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><span class="hint">Set for all new items:</span><select id="bc-cat-${bi}">${CATS.map(c=>`<option>${c}</option>`).join("")}</select><input id="bc-sub-${bi}" placeholder="sub-category" style="width:150px"><button type="button" class="btn small" data-a="billCatAll" data-x="${bi}">Apply to all</button></div>`:""}${b.lines.length||b.charges.length?`<div class="tbl-wrap"><table class="bill-tbl fit grid-x"><thead><tr><th>#</th><th>Item on the bill</th><th class="num">MRP</th><th class="num">Disc.</th><th class="num">Net price</th><th class="num">Qty</th><th class="num">GST</th><th class="num">Amount</th><th>Type</th><th>Stock item / expense head</th><th>Category</th><th>Sub-category</th><th>Unit · stock qty</th></tr></thead><tbody>${b.lines.map((l,li)=>lineRow(bi,"lines",li,l)).join("")}${b.charges.map((l,li)=>lineRow(bi,"charges",li,l)).join("")}</tbody></table></div>`:""}</section>`).join("")}
  <p class="hint">Each bill is posted as one purchase entry (stock items to Kitchen Purchases, other lines to their expense heads, total to the supplier's ledger), its PDF is kept with the entry, and stock is added in Inventory. Bills are then matched to your bank payments to the supplier.</p>`,
  onSubmit:async()=>{const n=await saveAll();if(typeof n==="string")return n}})}
J.act("billDivStg",el=>{const b=STG.bills[+el.dataset.x];if(b){b.div=el.value;const st=document.getElementById("drawerForm")?.scrollTop;reviewDrawer();const fm=document.getElementById("drawerForm");if(fm)fm.scrollTop=st}});
J.act("billDiv",async el=>{const id=el.dataset.x,d=el.value;await J.safe(async()=>{const n=await J.billSetDiv(id,d);if(!n)throw new Error("Nothing to move")},"Moved to "+(J.DIVS.find(x=>x[0]===d)||[0,d])[1]);J.render()});
J.act("billPlat",el=>{const b=STG.bills[+el.dataset.x];if(b){b.vendorName=el.value;const st=document.getElementById("drawerForm")?.scrollTop;reviewDrawer();const fm=document.getElementById("drawerForm");if(fm)fm.scrollTop=st}});
J.act("billCatAll",el=>{const bi=+el.dataset.x;const cat=document.getElementById("bc-cat-"+bi)?.value,sub=(document.getElementById("bc-sub-"+bi)?.value||"").trim();for(const l of STG.bills[bi].lines)if(l.map.kind==="stock"&&l.map.item==="new"){l.map.cat=cat;l.map.sub=sub}const st=document.getElementById("drawerForm")?.scrollTop;reviewDrawer();const fm=document.getElementById("drawerForm");if(fm)fm.scrollTop=st});
J.act("billMap",el=>{const [bi,kind,li]=el.dataset.k.split("-");const l=STG.bills[+bi][kind][+li];const f=el.dataset.f;
  if(f==="stockQty"){l.map.stockQty=+el.value;return}l.map[f]=el.value;if(f==="item"&&el.value!=="new"){const it=J.get("items",el.value);l.map.perPack=perIt(l.desc,it);l.map.unit=it.unit}
  if(f==="unit"){const pk=PACK(l.desc);l.map.perPack=perOf(pk,el.value)}if(f==="kind"&&el.value==="exp"&&!l.map.exp)l.map.exp=expOf(l.desc,l.hsn)||"miscexp";
  const st=document.getElementById("drawerForm")?.scrollTop;reviewDrawer();const fm=document.getElementById("drawerForm");if(fm)fm.scrollTop=st});
async function vendorId(b){if(b.vendorKey==="hyperpure"){const v=J.all("accounts").find(a=>a.kind==="vendor"&&/hyperpure/i.test(a.name));if(v)return v.id}
  const nm=b.vendorName||"Supplier";const ex=J.all("accounts").find(a=>a.kind==="vendor"&&a.name.toLowerCase()===nm.toLowerCase());return ex?ex.id:J.ensureAcc(nm,"vendor")}
async function saveAll(){const todo=STG.bills.filter(b=>!b.err&&!b.dup&&(b.lines.length||b.charges.length));const PD=STG.bills.filter(b=>b.pod);let pn=0;const pbad=[];for(const b of PD){const s=await J.podSave(b.pod,b.file);if(/attached|kept/.test(s))pn++;else pbad.push(b.fileName+": "+s)}if(pbad.length&&!todo.length)return pbad.join(" · ");if(pn)toast(pn+" Digital POD saved with its order");if(!todo.length){if(!pn){if(STG.bills.length&&STG.bills.every(b=>b.dup)){toast(STG.bills.length>1?"All these bills are already in the app. Nothing to do.":"This bill is already in the app. Nothing to do.");return}return "Nothing new to save."}J.render();return}NEWN=[];let done=0;J.busy.start("Saving supplier bills",todo.length,"bills");
  for(const b of todo){J.busy.label(b.invNo||b.fileName);try{await saveBill(b);done++}catch(e){console.error(e);toast("Could not save "+(b.invNo||b.fileName)+": "+e.message)}J.busy.tick()}J.busy.label("Matching bills with bank payments…");
  toast(done+" bill"+(done>1?"s":"")+" saved and posted"+(NEWN.length?" · "+NEWN.length+" new stock item"+(NEWN.length>1?"s":"")+" added":""));
  // wait until every saved bill is back from the database, so bills of one order are matched together
  const ids=todo.map(b=>"bill-"+(b.invNo||"").replace(/[^\w-]/g,""));for(let i=0;i<40&&!ids.every(id=>J.get("bills",id));i++)await new Promise(r=>setTimeout(r,250));
  try{await J.billsReconcile()}finally{J.busy.end()}J.go("inventory","bills")}
/* For the office PC robot: saves a bill only when nothing about it is in doubt (read fully, total agrees, not in the app, no line without a category); otherwise says why and saves nothing. */
/* Hyperpure credit note (goods billed but not delivered): Dr supplier / Cr the item's ledger, the quantity leaves the stock, the PDF stays with the entry and
   the bill remembers it in cn[]. applyTo (the order whose payment it was taken off) is not on the paper, so it stays empty. */
function readCN(R){const all=R.map(r=>r.text).join("\n");if(!/credit note no/i.test(all)||!/hyperpure/i.test(all))return null;
  const inv=(all.match(/\bZ[A-Z]{4}\d\d-\d{8}\b/)||[])[0]||"",no=(all.match(/\bZ[A-Z]{4}\d\d-C-\d+\b/)||[])[0]||"",dm=all.match(/\b(\d{2})-(\d{2})-(\d{4})\b/);
  const a=R.findIndex(r=>/^Sr No/i.test(r.text)),z=R.findIndex((r,i)=>i>a&&/^Total\b/i.test(r.text)),lines=[];
  for(const r of R.slice(a+1,z)){const t=r.t.map(x=>x.s);if(!/^\d{4,}$/.test(t[0])||t.length<8)continue;const n=t.slice(2).filter(x=>/^[\d,.]+$/.test(x)).map(N);/* GST rate, delivered, credited, unit price, tax, amount */
    const k=n.slice(-6);if(k.length===6)lines.push({desc:t[1],qty:k[2],price:k[3],total:k[5]})}
  const tr=(R[z]?.text.match(/[\d,.]+/g)||[]).map(N);return {inv,no,date:dm?`${dm[3]}-${dm[2]}-${dm[1]}`:"",lines,total:tr.at(-1)||0}}
/* Hyperpure gives the credit into its own wallet and takes it off the next order: supplier back to nil, wallet Dr until used (billsReconcile uses it) */
J.cnWallet=async(vend,no,date,amt,inv)=>{const w=await J.walletFor?.(vend);if(!w)return null;const id="hpcn-"+String(no).replace(/[^\w-]/g,"");const old=J.get("vouchers",id);if(old)return old;
  return J.postVoucher({newId:id,type:"journal",date,lines:[{a:w,dr:amt,cr:0},{a:vend,dr:0,cr:amt,n:"Refund of credit note "+no+" into the wallet"}],party:vend,ref:"Wallet "+no,narr:`Credit note ${no} against ${inv}: ${money(amt)} kept in ${J.accName(w)}, comes off the next order`,src:{col:"wallet",id:w,label:"Credit note refund"}})};
async function saveCN(c,f){const R={no:c.no,vendor:"Hyperpure credit note",date:c.date,total:c.total},bad=why=>({...R,st:"check",why});const sum=r2(c.lines.reduce((s,l)=>s+l.total,0));
  if(!c.no||!c.inv||!c.date||!c.lines.length||Math.abs(sum-c.total)>0.5)return bad("credit note could not be read fully");
  const b=J.all("bills").find(x=>x.invNo===c.inv);if((b?.cn||[]).some(x=>x.no===c.no)||J.all("vouchers").some(v=>v.ref===c.no))return {...R,st:"have"};
  if(!b)return bad("credit note against "+c.inv+", which is not in the app yet");
  const id=String(c.no).replace(/[^\w-]/g,""),out=[];for(const l of c.lines){const i=(b.lines||[]).findIndex(x=>x.desc===l.desc),bl=b.lines?.[i],s=(b.stock||[]).find(x=>x.item===bl?.map?.item)||(b.stock||[]).find(x=>Math.abs(x.qty*x.rate-(bl?.total||-1))<0.02);
    if(!bl||!s||l.total>bl.total+0.5)return bad("the credited item is not on bill "+c.inv+": "+l.desc);const q=r3(s.qty*l.total/bl.total);const mb=(J.get("moves",b.moveId)?.lines||[]).find(x=>x.item===s.item)?.batch;out.push({item:s.item,qty:q,rate:r2(l.total/q),gst:0,...(mb?{batch:mb}:{})})}
  let file=null;try{file=await J.fileSave(f,"files")}catch(e){console.warn("credit note file",e)}const dr=await stockDr(out,c.total);
  const v=await J.postVoucher({newId:"v-cn-"+id,type:"debitnote",date:c.date,lines:[{a:b.vendor,dr:c.total,cr:0},...dr.map(l=>({...l,dr:0,cr:l.dr}))],party:b.vendor,ref:c.no,narr:`Credit note ${c.no} against ${c.inv} (${fmtDate(c.date)}) — goods not delivered: ${c.lines.map(l=>l.desc+" × "+l.qty).join(", ")}`,src:{col:"bills",id:b.id,label:"Credit note"}});
  if(file)await J.store.patch("vouchers",v.id,{docs:[file],docsAt:Date.now()});
  await J.store.put("moves",{id:"mv-cn-"+id,type:"return",date:c.date,m:c.date.slice(0,7),vendor:b.vendor,inv:c.inv,note:"Credit note "+c.no+": billed, not delivered",lines:out,vid:v.id,createdAt:Date.now()});
  await J.cnWallet(b.vendor,c.no,c.date,c.total,c.inv);
  await J.store.patch("bills",b.id,{cn:[...(b.cn||[]),{no:c.no,date:c.date,amt:c.total,applyTo:""}]});return {...R,st:"saved",why:"credited against "+c.inv}}
J.billAuto=async f=>{const its=await pdfItems(f);const cn=readCN(rowsOf(its));if(cn)return [await saveCN(cn,f)];const pod=window.POD?.read(rowsOf(its).map(r=>r.text).join("\n"));if(pod){const s=await J.podSave(pod,f);return [{st:/attached|kept/.test(s)?"saved":"check",no:pod.order,why:"Digital POD "+s,total:pod.total}]}
  const out=[];for(const b of [].concat(J.parseBill(its,"auto"))){b.file=f;b.fileName=f.name;b.div=b.div||defDiv(b);const R={no:b.invNo||"",vendor:b.vendorName||"",date:b.date||"",total:b.total||0};out.push(R);if(b.free){R.st="have";R.why="Free replacement: nothing to post";continue}if(b.invNo&&J.all("bills").some(x=>x.invNo===b.invNo)){R.st="have";continue}
    b.lines.forEach(l=>l.map=mapLine(l,false));b.charges.forEach(l=>l.map=mapLine(l,true));const why=[...(b.warnings||[])];if(!b.invNo)why.push("bill number not read");if(!b.date)why.push("date not read");if(!b.vendorName)why.push("supplier not recognised");if(b.div==="jcgg"&&b.lines.some(l=>l.map.kind==="stock"&&l.map.item==="new"&&(!l.map.cat||l.map.cat==="Other")))why.push("an item has no sure category");
    if(why.length){R.st="check";R.why=why.join("; ");continue}NEWN=[];await saveBill(b);R.st="saved";R.items=NEWN.slice()}
  if(out.some(r=>r.st==="saved")){for(let i=0;i<40&&!out.filter(r=>r.st==="saved").every(r=>J.get("bills","bill-"+r.no.replace(/[^\w-]/g,"")));i++)await new Promise(r=>setTimeout(r,250));try{await J.billsReconcile()}catch(e){console.warn("reconcile",e)}}return out};
// ---- JCGG / Personal: a bill belongs to one division. Personal bills post to ledgers marked Personal (vendor "<Supplier> (Personal)", expense "Personal Shopping · <category>")
//      and add no stock; JCGG bills post to Kitchen Purchases / expense heads and add stock. The switch on each bill moves it between the two.
async function ledgerIn(name,kind,div,sys){const ex=J.allRaw("accounts").find(a=>a.kind===kind&&a.name.toLowerCase()===name.toLowerCase());const id=ex?ex.id:await J.ensureAcc(name,kind,sys);
  const cur=J.allRaw("accounts").find(a=>a.id===id);if(div!=="jcgg"&&(!cur||cur.div!==div))await J.store.patch("accounts",id,{div});return id}
const persCat=l=>l.pcat||(l.map&&l.map.kind==="stock"&&l.map.cat&&l.map.cat!=="Other"?l.map.cat:"")||l.cat||"Other Shopping";
async function persLines(lines,charges,div){const by={};
  for(const l of lines)(by[persCat(l)]??={amt:0})&&(by[persCat(l)].amt=r2(by[persCat(l)].amt+l.total));
  for(const l of charges){by["Delivery & Fees"]??={amt:0};by["Delivery & Fees"].amt=r2(by["Delivery & Fees"].amt+l.total)}
  const L=[];for(const [cat,x] of Object.entries(by))if(x.amt)L.push({a:await ledgerIn(`${DN[div]} Shopping · ${cat}`,"expense",div),dr:x.amt,cr:0});return L}
const baseVendor=b=>b.vendorName||"Supplier";
/* Stock side of a supplier bill: one debit per item's sub-category ledger + micro-category (expense tree); items not yet placed stay on Kitchen Purchases. Total is kept exactly. */
async function stockDr(stock,tot){const h=J.sysAcc("purch")?.id||await J.ensureAcc("Kitchen Purchases (Raw Material)","expense","purch");const L=J._et&&stock&&stock.length?J._et.purchDebits(stock,id=>J.get("items",id),h,true,tot):[];return L.length?L:[{a:h,dr:tot,cr:0}]}
async function saveBill(b){const id="bill-"+(b.invNo||uid()).replace(/[^\w-]/g,"");const div=b.div||"jcgg";const pers=div!=="jcgg";
  const vend=pers?await ledgerIn(`${baseVendor(b)} (${DN[div]})`,"vendor",div):await vendorId(b);
  let file=null;try{file=await J.fileSave(b.file,"files")}catch(e){console.warn("bill file",e)}
  const stock=[],exp={};let stockTotal=0;
  if(!pers)for(const l of [...b.lines,...b.charges]){const m=l.map;if(m.kind==="exp"){const nm=EXP.find(e=>e[0]===m.exp)?.[1]||"Miscellaneous Kitchen Expenses";exp[m.exp]=(exp[m.exp]||{n:nm,amt:0});exp[m.exp].amt=r2(exp[m.exp].amt+l.total);continue}
    let item=m.item;if(item==="new"){const nm=(m.newName||l.desc).replace(/\s+/g," ").trim();const ex=matchItem(nm);item=ex?.id||uid();if(!ex){NEWN.push(nm);await J.store.put("items",{id:item,name:nm,cat:m.cat,sub:(m.sub||"").trim(),unit:m.unit,reorder:0,gst:0,shelf:0,vendor:vend,img:"",veg:true,active:true,src:"bill"})}}
    const q=r3(m.stockQty??(l.qty*(m.perPack||1)))||l.qty;stock.push({item,qty:q,rate:r2(l.total/q),gst:0,batch:"BILL-"+(b.invNo||id).slice(-8)+"-"+(stock.length+1),exp:"",desc:l.desc});stockTotal=r2(stockTotal+l.total)}
  const L=[];if(pers)L.push(...await persLines(b.lines,b.charges,div));else{if(stockTotal)L.push(...await stockDr(stock,stockTotal));
  for(const [sys,e] of Object.entries(exp)){const hp=sys==="subs"?await hpPlus(vend):null;L.push(hp?{a:hp.a,dr:e.amt,cr:0,s:hp.s}:{a:await J.ensureAcc(e.n,"expense",sys),dr:e.amt,cr:0})}}
  const tot=r2(L.reduce((s,l)=>s+l.dr,0));L.push({a:vend,dr:0,cr:tot});
  const moveId=stock.length?"mv-"+id:"";
  const v=await J.postVoucher({newId:"v-"+id,type:"purchase",date:b.date||today(),lines:L,party:vend,ref:b.invNo,narr:`${b.docType} ${b.invNo}${b.orderNo?" · order "+b.orderNo:""} · ${[...b.lines,...b.charges].map(l=>nameOf(l.desc)).slice(0,4).join(", ")}${b.lines.length+b.charges.length>4?"…":""}`,src:{col:"bills",id,label:"Supplier bill"}});
  if(file)await J.store.patch("vouchers",v.id,{docs:[file],docsAt:Date.now()});
  if(moveId)await J.store.put("moves",{id:moveId,type:"purchase",date:b.date||today(),m:(b.date||today()).slice(0,7),vendor:vend,inv:b.invNo,due:"",paid:"",lines:stock.map(({desc,...x})=>x),note:"From bill "+b.invNo,vid:v.id,billId:id,createdAt:Date.now()});
  await J.store.put("bills",{id,div,vendor:vend,vendorName:b.vendorName,sellerName:b.sellerName||"",vendorGstin:b.vendorGstin,docType:b.docType,invNo:b.invNo,orderNo:b.orderNo,payMode:b.payMode||"",payRef:b.payRef||"",date:b.date||today(),total:tot,billTotal:b.total,lines:[...b.lines,...b.charges].map(l=>({...(l.fkFee?{fkFee:true}:{}),desc:l.desc,hsn:l.hsn,qty:l.qty,uom:l.uom,price:l.price,...(l.mrp!=null?{mrp:l.mrp,disc:l.disc,net:l.net}:{}),taxable:l.taxable,gstPct:l.gstPct,total:l.total,cat:pers?persCat(l):(l.map.kind==="stock"?(l.map.item==="new"?l.map.cat:J.get("items",l.map.item)?.cat||""):""),sub:pers?"":(l.map.kind==="stock"?(l.map.item==="new"?(l.map.sub||""):J.get("items",l.map.item)?.sub||""):""),map:pers?{kind:"pers"}:(l.map.kind==="exp"?{kind:"exp",exp:l.map.exp}:{kind:"stock"})})),
    stock:stock.map(s=>({item:s.item,qty:s.qty,rate:s.rate})),vid:v.id,moveId,file:file||null,fileName:b.fileName,createdAt:Date.now(),by:S.me.email,pay:null,verified:null})}
// switch every bill of the same order between JCGG and Personal (re-posts the entry, moves the stock in or out, and re-matches the payment)
J.billSetDiv=async(billId,div)=>{const b0=J.get("bills",billId);if(!b0||!/^(jcgg|mkj|fam)$/.test(div))return 0;
  const grp=J.allRaw("bills").filter(x=>x.vendor===b0.vendor&&(x.orderNo||x.invNo)===(b0.orderNo||b0.invNo));let n=0;
  for(const b of grp){if((b.div||"jcgg")===div)continue;const pers=div!=="jcgg";const old=J.get("accounts",b.vendor);const oldV=b.vendor;
    const lines=b.lines||[];let vend,L=[],stock=b.stock||[],moveId=b.moveId||"",patchL=lines,snap=b.jc;
    if(pers){snap=snap||{vendor:b.vendor,lines:b.lines,stock:b.stock,moveId:b.moveId};vend=await ledgerIn(`${(b.vendorName||old?.name||"Supplier").replace(/\s*\((Personal|Family)\)$/,"")} (${DN[div]})`,"vendor",div);
      const sp=lines.map(l=>({...l,pcat:l.cat&&l.map?.kind==="stock"?l.cat:""}));const isCh=l=>l.map?.kind==="exp"&&/fee|shipping|delivery|handling|charge/i.test(l.desc||"");
      L=await persLines(sp.filter(l=>!isCh(l)),sp.filter(isCh),div);patchL=lines.map(l=>({...l,cat:isCh(l)?"":(l.cat||l.pcat||"Other Shopping"),sub:"",map:{kind:"pers"}}));stock=[];if(moveId){await J.store.del("moves",moveId);moveId=""}}
    else{const nm=(b.vendorName||old?.name||"Supplier").replace(/\s*\((Personal|Family)\)$/,"");const ex=J.allRaw("accounts").find(a=>a.kind==="vendor"&&a.name.toLowerCase()===nm.toLowerCase()&&J.divOf(a)==="jcgg");vend=ex?ex.id:await J.ensureAcc(nm,"vendor");
      const src=snap?snap.lines:lines;patchL=src.map(l=>l.map?.kind==="pers"?{...l,map:/fee|shipping|delivery|handling|charge/i.test(l.desc||"")?{kind:"exp",exp:"delivch"}:{kind:"stock"}}:l);
      if(snap&&snap.stock?.length){stock=snap.stock;moveId=snap.moveId||("mv-"+b.id)}else{stock=[];moveId=""}
      const sTot=r2(patchL.filter(l=>l.map.kind==="stock").reduce((s,l)=>s+l.total,0)),ex2={};for(const l of patchL)if(l.map.kind==="exp")ex2[l.map.exp]=r2((ex2[l.map.exp]||0)+l.total);
      if(sTot)L.push(...await stockDr(stock,sTot));
      for(const [k,amt] of Object.entries(ex2))L.push({a:await J.ensureAcc(EXP.find(e=>e[0]===k)?.[1]||"Miscellaneous Kitchen Expenses","expense",k),dr:amt,cr:0});
      if(moveId&&stock.length)await J.store.put("moves",{id:moveId,type:"purchase",date:b.date,m:(b.date||"").slice(0,7),vendor:vend,inv:b.invNo,due:"",paid:"",lines:stock.map(s=>({item:s.item,qty:s.qty,rate:s.rate,gst:0,batch:"BILL-"+(b.invNo||b.id).slice(-8),exp:""})),note:"From bill "+b.invNo,vid:b.vid,billId:b.id,createdAt:Date.now()})}
    const tot=r2(L.reduce((s,l)=>s+l.dr,0));L.push({a:vend,dr:0,cr:tot});const v=J.allRaw("vouchers").find(x=>x.id===b.vid);
    if(v)await J.postVoucher({...v,id:v.id,lines:L,party:vend});
    // the payment already tied to this bill follows the supplier ledger; the difference entry is dropped and everything is re-matched
    if(b.pay?.vid){const pv=J.allRaw("vouchers").find(x=>x.id===b.pay.vid);if(pv&&(pv.lines||[]).some(l=>l.a===oldV))await J.postVoucher({...pv,id:pv.id,lines:pv.lines.map(l=>l.a===oldV?{...l,a:vend}:l),party:pv.party===oldV?vend:pv.party})}
    if(b.diffVid&&grp.filter(x=>x.diffVid===b.diffVid).length<=1)await J.store.del("vouchers",b.diffVid);
    await J.store.patch("bills",b.id,{div,vendor:vend,lines:patchL,stock,moveId,total:tot,jc:snap||null,pay:null,status:"unpaid",diff:0,diffVid:"",groupTotal:0});n++}
  if(n)setTimeout(()=>J.billsReconcile(),600);return n};
// Hyperpure Plus (the ₹99 subscription charge) is a membership: it books to Membership & Subscriptions under its own micro-category, never to a general head
const hpPlus=async vend=>{if(!/hyperpure/i.test(J.accName(vend)||""))return null;const a=J.get("accounts","exp-sub-member");if(!a)return null;let c=(a.svc||[]).find(x=>/hyperpure/i.test(x.name));
  if(!c){c={id:"svc-"+J.uid(),name:"Hyperpure - Plus",no:"",provider:"",words:"",active:true,budget:0};await J.store.patch("accounts",a.id,{svc:[...(a.svc||[]),c]})}return {a:a.id,s:c.id}};
J.hpPlus=hpPlus;
// ---------------- tally with payments ----------------
const vendWords=vid=>{const n=(J.get("accounts",vid)?.name||"").toLowerCase();const w=n.split(/[^a-z]+/).filter(w=>w.length>3&&!/^(private|limited|ltd|pvt|india|foods?|store|zomato|personal|family)$/.test(w));
  // bank narrations truncate names ("Zomato Hyperpu"); Hyperpure was formerly Zomato Internet Pvt Ltd
  if(/hyperpure/.test(n))w.push("hyperpu","zomato internet","zomato interne");return w};
const MONEY_K=["bank","cash","card","wallet"];const isMoney=a=>MONEY_K.includes(J.get("accounts",a)?.kind);
// what left the bank / card / wallet in a voucher (a card-statement purchase carries a net-zero purchase pair, so the amount is read from the money side)
const payAmt=v=>{const L=v.lines||[];const m=r2(L.filter(l=>isMoney(l.a)).reduce((s,l)=>s+(l.cr||0)-(l.dr||0),0));return m>0?m:r2(L.filter(l=>l.dr>0&&!isMoney(l.a)).reduce((s,l)=>s+l.dr,0))};
// move a payment onto the supplier: the money side stays, the other side becomes one clean Dr supplier (a statement purchase is turned into a plain payment, its bill carries the expense and stock)
const toSupplier=(v,vend,bid)=>{const L=v.lines||[];const money=L.filter(l=>isMoney(l.a));const clean=L.some(l=>l.cr>0&&!isMoney(l.a));
  const lines=clean?[{a:vend,dr:payAmt(v),cr:0},...money.filter(l=>l.cr>0)]:L.map(l=>l.dr>0&&!isMoney(l.a)?{...l,a:vend}:l);
  return {...v,id:v.id,type:v.type==="purchase"?"journal":v.type,lines,party:vend,billLink:bid||v.billLink}};
// "Amazon" in the text of an electricity / recharge / gas payment only says it was paid through Amazon Pay: such a payment is never taken for a shopping bill
const isUtil=v=>/electricity|\bcesc\b|recharge|broadband|\bdth\b|fastag|gas (?:booking|cylinder)|bill payment/i.test(v.narr||"");
// the database gives the fields back in its own order: compare by field name, or every run would save the same bills again
const payKey=p=>p?JSON.stringify(Object.keys(p).sort().map(k=>[k,p[k]])):"";
let recBusy=false;
J.billsReconcile=async()=>{if(recBusy||J.readOnly())return;recBusy=true;let changed=0;try{
  /* a payment already posted to another supplier / customer ledger belongs to that party: never taken for this bill */
  /* wallets: a bill may be paid partly by card / bank and partly from a wallet balance (cashback, refunds) — see js/wallets.js */
  const walletOut=(v,vend)=>{const L=v.lines||[];const w=L.find(l=>+l.cr>0&&J.isWallet?.(l.a));return w&&L.some(l=>l.a===vend&&+l.dr>0)?r2(+w.cr):0};
  const walletVs=(vend,d0,d1)=>J.all("vouchers").filter(v=>!used.has(v.id)&&v.date>=addDays(d0,-3)&&v.date<=addDays(d1,10)&&walletOut(v,vend)>0);
  const otherParty=(v,vend)=>(v.lines||[]).some(l=>l.dr>0&&l.a!==vend&&["vendor","customer","staff"].includes(J.get("accounts",l.a)?.kind));
  const bills=J.all("bills");const groups={};for(const b of bills)(groups[b.vendor+"|"+(b.orderNo||b.invNo)]??=[]).push(b);
  const used=new Set(bills.flatMap(b=>[b.pay?.vid,b.pay?.wv]).filter(Boolean));const susId=J.sysAcc("suspense")?.id;
  // a membership-only bill (Hyperpure Plus ₹99) is paid together with the order placed the same day, so it is tallied with that order
  const isSub=b=>(b.lines||[]).length>0&&(b.lines||[]).every(l=>/subscription|membership/i.test(l.desc||""));
  for(const k of Object.keys(groups)){const g=groups[k];if(!g.every(isSub))continue;const d=g[0].date;const best=Object.entries(groups).filter(([k2,g2])=>k2!==k&&g2[0].vendor===g[0].vendor&&!g2.every(isSub)&&Math.abs((+new Date(g2[0].date)-+new Date(d))/864e5)<=1).sort((a,b)=>b[1].reduce((s,x)=>s+x.total,0)-a[1].reduce((s,x)=>s+x.total,0))[0];if(best){best[1].push(...g);delete groups[k]}}
  for(const b of bills){if(!isSub(b)||!/hyperpure/i.test(J.accName(b.vendor)||""))continue;const v=J.get("vouchers",b.vid),hp=await hpPlus(b.vendor);if(!v||!hp||(v.lines||[]).some(l=>l.a===hp.a&&l.s===hp.s))continue;const amt=r2(b.total);await J.postVoucher({...v,id:v.id,lines:[{a:hp.a,dr:amt,cr:0,s:hp.s},{a:b.vendor,dr:0,cr:amt}]});changed++}
  // credit notes: a bill may carry cn:[{no,date,amt,applyTo}] — the supplier took the credit off the payment of the order named in applyTo
  const cnAll=[];for(const b of bills)for(const c of b.cn||[])cnAll.push({...c,bill:b});
  // Hyperpure Wallet: an order paid short by exactly what lies in the wallet (a credit note refund) took it from there
  const preW=new Map();for(const vend of [...new Set(bills.map(b=>b.vendor))].filter(v=>/hyperpure/i.test(J.accName(v)||""))){const w=J.all("accounts").find(a=>J.isWallet?.(a.id)&&/hyperpure/i.test(a.name));const W=w?r2(J.balanceOf(w.id)):0;if(W<0.5)continue;
    const since=J.all("vouchers").filter(v=>(v.lines||[]).some(l=>l.a===w.id&&l.dr>0)).map(v=>v.date).sort().at(-1)||"";
    const G=Object.entries(groups).filter(([,g])=>g[0].vendor===vend&&!g.some(b=>b.pay)&&!g.every(b=>b.prior)&&g[0].date>=since).sort((a,b)=>a[1][0].date<b[1][0].date?-1:1);
    for(const [key,g] of G){const tot=r2(g.reduce((s,b)=>s+b.total,0)),ds=g.map(b=>b.date).sort();const v=J.all("vouchers").find(v=>v.type!=="purchase"&&!used.has(v.id)&&!(v.id||"").startsWith("v-")&&v.date>=addDays(ds[0],-7)&&v.date>=since&&v.date<=addDays(ds.at(-1),10)&&!otherParty(v,vend)&&(v.lines||[]).some(l=>l.cr>0&&isMoney(l.a)&&l.a!==w.id)&&((v.lines||[]).some(l=>l.a===vend&&l.dr>0)||vendWords(vend).some(x=>(v.narr||"").toLowerCase().includes(x)))&&Math.abs(payAmt(v)+W-tot)<0.02);if(!v)continue;
      const wid="hpwal-"+(g[0].orderNo||g[0].invNo).replace(/[^\w-]/g,"").slice(-40);const wv=await J.postVoucher({newId:wid,type:"journal",date:ds[0]<v.date?v.date:ds[0],lines:[{a:vend,dr:W,cr:0},{a:w.id,dr:0,cr:W}],party:vend,ref:g[0].orderNo||g[0].invNo,narr:`${J.accName(w.id)} ${money(W)} used on ${g.map(x=>x.invNo).join(" + ")}; rest ${money(payAmt(v))} paid by ${v.no}`,src:{col:"bills",id:g[0].id,label:"Wallet used"}});
      preW.set(key,{vid:v.id,no:v.no,date:v.date,amt:payAmt(v),w:W,wv:wv.id,wno:wv.no});used.add(v.id);used.add(wv.id);changed++;break}}
  // exact matches first, best gap first across all suppliers, so a payment is never taken by a worse-fitting bill
  const pre=new Map(preW);{const pairs=[];const allV=J.all("vouchers").filter(v=>(v.type!=="purchase"||v.src?.col==="moves")&&!(v.id||"").startsWith("v-bill")&&!used.has(v.id)&&(v.lines||[]).some(l=>l.cr>0&&isMoney(l.a)));
    for(const [key,g] of Object.entries(groups)){if(g.some(b=>b.pay)||pre.has(key)||g.every(b=>b.prior))continue;const vend=g[0].vendor,W=vendWords(vend);const tot=r2(g.reduce((s,b)=>s+b.total,0)-cnAll.filter(c=>c.bill.vendor===vend&&g.some(x=>x.invNo===c.applyTo)).reduce((s,c)=>s+c.amt,0));const ds=g.map(b=>b.date).sort(),d0=ds[0],d1=ds.at(-1);
      for(const v of allV){if(v.date<addDays(d0,-7)||v.date>addDays(d1,10)||otherParty(v,vend))continue;if(!(v.lines||[]).some(l=>l.dr>0&&!isMoney(l.a)&&(l.a===vend||!isUtil(v)&&W.some(w=>(v.narr||"").toLowerCase().includes(w)))))continue;const amt=payAmt(v),gap=Math.abs(amt-tot);if(gap<=Math.max(1,tot*0.02))pairs.push({key,v,amt,gap,dd:Math.abs(+new Date(v.date)-+new Date(d0))})}}
    pairs.sort((a,b)=>a.gap-b.gap||a.dd-b.dd);for(const p of pairs){if(pre.has(p.key)||used.has(p.v.id))continue;pre.set(p.key,{vid:p.v.id,no:p.v.no,date:p.v.date,amt:p.amt});used.add(p.v.id)}}
  // one payment for several orders (an Amazon cart is split into orders, the card is charged once): every order is paid by its share, nothing goes to Suspense
  const joint=new Set();{const T=g=>r2(g.reduce((s,b)=>s+b.total,0)),by=new Map();
    for(const g of Object.values(groups)){const vid=g.find(b=>b.pay)?.pay?.vid;if(vid&&!g.every(b=>b.prior)){const k=vid+"|"+g[0].vendor;by.set(k,[...(by.get(k)||[]),g])}}
    for(const [k,L] of by){const v=J.get("vouchers",k.split("|")[0]);if(L.length>1&&v&&Math.abs(payAmt(v)-L.reduce((s,g)=>s+T(g),0))<0.5)joint.add(v.id)}
    const free=Object.entries(groups).filter(([k,g])=>!g.some(b=>b.pay)&&!g.every(b=>b.prior)&&!pre.has(k));
    for(const v of J.all("vouchers")){if(used.has(v.id)||v.type==="purchase"||(v.id||"").startsWith("v-")||!(v.lines||[]).some(l=>l.cr>0&&isMoney(l.a)))continue;
      const to=v.lines.find(l=>l.dr>0&&!isMoney(l.a))?.a,G=free.filter(([k,g])=>g[0].vendor===to&&!pre.has(k)&&g[0].date>=addDays(v.date,-1)&&g[0].date<=addDays(v.date,2));if(G.length<2||G.length>10)continue;
      const amt=payAmt(v),hit=[];for(let m=3;m<1<<G.length&&hit.length<2;m++){const S=G.filter((_,i)=>m>>i&1);if(S.length>1&&Math.abs(S.reduce((s,[,g])=>s+T(g),0)-amt)<0.5)hit.push(S)}
      if(hit.length!==1)continue;/* two ways to make the amount = not sure, left for the owner */
      for(const [k] of hit[0])pre.set(k,{vid:v.id,no:v.no,date:v.date,amt});joint.add(v.id);used.add(v.id)}}
  for(const [key,g] of Object.entries(groups)){const vend=g[0].vendor;if(g.every(b=>b.prior)){for(const b of g)if(b.status!=="matched"||b.pay){await J.store.patch("bills",b.id,{status:"matched",pay:null,diff:0,diffVid:"",groupTotal:r2(g.reduce((s,x)=>s+x.total,0))});changed++}continue}/* prior-year bill, settled on its own day before this book began: stock kept, no entry in this year's books */
    const cns=cnAll.filter(c=>c.bill.vendor===vend&&g.some(x=>x.invNo===c.applyTo));const kk=key.replace(/[^\w-]/g,"").slice(-40),isAmz=/amazon/i.test(J.accName(vend)||"");let tot=r2(g.reduce((s,b)=>s+b.total,0)-cns.reduce((s,c)=>s+c.amt,0)+(J.get("vouchers","v-mkf-"+kk)?.lines?.[0]?.dr||0));const d0=g.map(b=>b.date).sort()[0],d1=g.map(b=>b.date).sort().at(-1);
    let pay=g.find(b=>b.pay)?.pay||pre.get(key);
    if(pay&&pre.get(key)===pay){const pv=J.get("vouchers",pay.vid);if(pv&&pv.lines.some(l=>l.dr>0&&!isMoney(l.a)&&l.a!==vend)||pv?.type==="purchase"){const from=[...new Set(pv.lines.filter(l=>l.dr>0&&!isMoney(l.a)&&l.a!==vend).map(l=>J.accName(l.a)))].join(", ");await J.postVoucher({...toSupplier(pv,vend,g[0].id),narr:pv.narr+(/\[moved from/.test(pv.narr)?"":` [moved from ${from} — matched to bill]`)});changed++}}
    if(!pay){const W=vendWords(vend);const hit=v=>!isUtil(v)&&W.some(w=>(v.narr||"").toLowerCase().includes(w));
      const cands=J.all("vouchers").filter(v=>(v.type!=="purchase"||v.src?.col==="moves")&&!(v.id||"").startsWith("v-bill")&&!used.has(v.id)&&v.date>=addDays(d0,-7)&&v.date<=addDays(d1,10)&&!otherParty(v,vend)&&(v.lines||[]).some(l=>l.dr>0&&!isMoney(l.a)&&(l.a===vend||hit(v)))&&(v.lines||[]).some(l=>l.cr>0&&isMoney(l.a)))
        .map(v=>{const amt=payAmt(v);return {v,amt,gap:Math.abs(amt-tot)}}).sort((a,b)=>a.gap-b.gap||Math.abs(+new Date(a.v.date)-+new Date(d0))-Math.abs(+new Date(b.v.date)-+new Date(d0)));
      const c=cands[0];if(c&&(c.gap<=Math.max(1,tot*0.02)||(cands.length===1&&c.amt<tot&&c.gap<=tot*0.25)||(isAmz&&c.amt>tot&&c.amt-tot>=4.5&&c.amt-tot<=5.5))){
        // a supplier payment that the bank import booked to Suspense or another ledger is moved to the supplier
        if(c.v.lines.some(l=>l.dr>0&&!isMoney(l.a)&&l.a!==vend)){const from=[...new Set(c.v.lines.filter(l=>l.dr>0&&!isMoney(l.a)&&l.a!==vend).map(l=>J.accName(l.a)))].join(", ");
          await J.postVoucher({...toSupplier(c.v,vend,g[0].id),narr:c.v.narr+(/\[moved from/.test(c.v.narr)?"":` [moved from ${from} — matched to bill]`)})}
        pay={vid:c.v.id,no:c.v.no,date:c.v.date,amt:c.amt};used.add(c.v.id)}
      /* card / bank line + wallet entry together = the bill */
      if(!pay){for(const wv of walletVs(vend,d0,d1)){const wa=walletOut(wv,vend);const cc=cands.find(x=>x.v.id!==wv.id&&Math.abs(x.amt+wa-tot)<0.02);if(!cc)continue;
          if(cc.v.lines.some(l=>l.dr>0&&!isMoney(l.a)&&l.a!==vend)){const from=[...new Set(cc.v.lines.filter(l=>l.dr>0&&!isMoney(l.a)&&l.a!==vend).map(l=>J.accName(l.a)))].join(", ");await J.postVoucher({...toSupplier(cc.v,vend,g[0].id),narr:cc.v.narr+(/\[moved from/.test(cc.v.narr)?"":` [moved from ${from} — matched to bill]`)})}
          pay={vid:cc.v.id,no:cc.v.no,date:cc.v.date,amt:cc.amt,w:wa,wv:wv.id,wno:wv.no};used.add(cc.v.id);used.add(wv.id);changed++;break}}}
    // a card or bank statement refresh re-creates its payment lines on the old head: put a payment for supplier-ledger bills back on the supplier
    if(pay){const pv0=J.get("vouchers",pay.vid);const onSup=g.some(b=>(J.get("vouchers",b.vid)?.lines||[]).some(l=>l.a===vend&&l.cr>0));
      if(pv0&&onSup&&pv0.lines.some(l=>l.dr>0&&!isMoney(l.a)&&l.a!==vend)){const from=[...new Set(pv0.lines.filter(l=>l.dr>0&&!isMoney(l.a)&&l.a!==vend).map(l=>J.accName(l.a)))].join(", ");
        await J.postVoucher({...toSupplier(pv0,vend,g[0].id),narr:pv0.narr+(/\[moved from/.test(pv0.narr)?"":` [moved from ${from} — matched to bill]`)});changed++}}
    if(pay&&joint.has(pay.vid))pay={vid:pay.vid,no:pay.no,date:pay.date,amt:tot,of:payAmt(J.get("vouchers",pay.vid))};
    // the credit is booked against purchases only when the payment sits on the supplier ledger; a payment booked straight to purchases already carries it
    {const pv=pay&&J.get("vouchers",pay.vid);const onLedger=!!pv&&(pv.lines||[]).some(l=>l.a===vend&&l.dr>0);
      for(const c of cns){const cid="v-cn-"+String(c.no).replace(/[^\w-]/g,""),ov=J.get("vouchers",cid);
        if(onLedger&&!ov){await J.postVoucher({newId:cid,type:"journal",date:c.date,lines:[{a:vend,dr:c.amt,cr:0},{a:J.sysAcc("purch")?.id||await J.ensureAcc("Kitchen Purchases (Raw Material)","expense","purch"),dr:0,cr:c.amt}],party:vend,ref:c.no,narr:`Credit note ${c.no} against ${c.bill.invNo} (${fmtDate(c.date)}) — goods not delivered; taken off the payment for ${g.map(x=>x.invNo).slice(0,2).join(" + ")}`,src:{col:"bills",id:c.bill.id,label:"Credit note"}});changed++}
        else if(!onLedger&&ov){await J.store.del("vouchers",cid);changed++}}}
    // Amazon: a ₹5 marketplace fee that is not on any invoice is part of the bill (Amazon refunds it later as cashback); a shortfall is reward / cashback balance used in the payment
    if(pay&&isAmz){const mid="v-mkf-"+kk;
      if(!g.some(b=>/^MKT-/i.test(b.invNo||""))&&!J.get("vouchers",mid)){const ex=r2(pay.amt-(pay.rw||0)-tot);if(ex>=4.5&&ex<=5.5){const div=g[0].div||"jcgg";const ea=div!=="jcgg"?await ledgerIn(`${DN[div]} Shopping · Delivery & Fees`,"expense",div):await J.ensureAcc("Delivery & Platform Charges","expense","delivch");
        await J.postVoucher({newId:mid,type:"journal",date:d1,lines:[{a:ea,dr:ex,cr:0},{a:vend,dr:0,cr:ex}],party:vend,narr:`Marketplace fee not shown on the invoice · ${g.map(b=>b.invNo).join(" + ")} — paid with the order`,src:{col:"bills",id:g[0].id,label:"Marketplace fee"}});tot=r2(tot+ex);changed++}}
      const short=r2(tot-pay.amt),pair="rwb-"+kk;const oldRw=J.all("vouchers").filter(v=>v.f?.pair===pair);
      /* the shortfall is wallet balance only when a wallet entry (sheet / manual) shows it; otherwise it is an instant discount → Cashback & Rewards below */
      const wv=(!pay.w&&!pay.rw&&!oldRw.length&&short>=0.5)?walletVs(vend,d0,d1).find(v=>Math.abs(walletOut(v,vend)-short)<0.02):null;
      if(wv){pay={...pay,w:short,wv:wv.id,wno:wv.no};used.add(wv.id);changed++}
      else if(short>=0.5&&short<=Math.max(5,tot*0.25)&&!pay.w){if((pay.rw||0)!==short){for(const v of oldRw)await J.store.del("vouchers",v.id);
          await J.postReward({date:pay.date,by:"Amazon",kind:"Instant discount",target:vend,amt:short,txn:g.map(b=>b.invNo).join("+").slice(0,60),pair});pay={...pay,rw:short};changed++}}
      else if(pay.rw){for(const v of oldRw)await J.store.del("vouchers",v.id);pay={...pay,rw:0};changed++}}
    const diff=pay?r2(pay.amt+(pay.rw||0)+(pay.w||0)-tot):0;const jid="v-bpd-"+key.replace(/[^\w-]/g,"").slice(-40);const old=J.get("vouchers",jid);
    if(pay&&Math.abs(diff)>=0.5){const sus=susId||await J.ensureAcc("Suspense (to classify)","suspense","suspense");
      const L=diff>0?[{a:sus,dr:diff,cr:0},{a:vend,dr:0,cr:diff}]:[{a:vend,dr:-diff,cr:0},{a:sus,dr:0,cr:-diff}];
      if(!old||Math.abs((old.lines||[])[0]?.dr-Math.abs(diff))>0.004){await J.postVoucher({id:old?jid:undefined,newId:jid,type:"journal",date:pay.date>d1?pay.date:d1,lines:L,party:vend,narr:`Bill vs payment difference · ${J.accName(vend)} ${g.map(b=>b.invNo).join(" + ")}: paid ${money(pay.amt)} (${pay.no}) against bills ${money(tot)} — held in Suspense for verification`,src:{col:"bills",id:g[0].id,label:"Bill tally"}});changed++}}
    else if(old){await J.store.del("vouchers",jid);changed++}
    const st=pay?(Math.abs(diff)<0.5?"matched":"mismatch"):"unpaid";
    for(const b of g){if(b.status!==st||payKey(b.pay)!==payKey(pay)||b.diff!==diff||b.groupTotal!==tot){await J.store.patch("bills",b.id,{pay:pay||null,status:st,diff,groupTotal:tot,diffVid:pay&&Math.abs(diff)>=0.5?jid:""});changed++}}}
  }finally{recBusy=false}if(changed)J.refresh();return changed};
// Flipkart fee invoices (Plus benefit fee, handling fee …) travel with the order and are paid with it: re-read the saved invoice PDFs and add any fee the bill is missing, then re-post the entry and re-match
J.billsFeeFix=async(dry)=>{const out=[];let changed=0;const FEE=/fee|shipping|delivery|handling|charge/i;
  // the saved PDFs sit in Drive (about 10 s each): read several at a time
  const todo=J.all("bills").filter(b=>b.file&&/flipkart/i.test(b.vendorName||""));const parsed=new Map();let qi=0;
  await Promise.all(Array.from({length:8},async()=>{while(qi<todo.length){const b=todo[qi++];try{parsed.set(b.id,[].concat(J.parseBill(await pdfItems(await J.fileBlob(b.file)),"flipkart")))}catch(e){parsed.set(b.id,null)}if(J.busy?.tick)J.busy.tick()}}));
  for(const b of todo){const P=parsed.get(b.id);if(!P){out.push([b.invNo,"unreadable"]);continue}
    const fees=P.flatMap(x=>x.charges||[]).filter(c=>c.fkFee);if(!fees.length)continue;const have=[...(b.lines||[])];const miss=[];
    for(const f of fees){const k=have.findIndex(l=>l.desc===f.desc&&Math.abs(l.total-f.total)<0.005);if(k>=0)have.splice(k,1);else miss.push(f)}
    if(!miss.length)continue;out.push([b.date,b.invNo,miss.map(m=>m.desc+" "+m.total).join(", ")]);if(dry)continue;
    const pers=(b.div||"jcgg")!=="jcgg";const add=miss.map(f=>({fkFee:true,desc:f.desc,hsn:f.hsn,qty:f.qty,uom:"",price:f.price,taxable:f.taxable,gstPct:f.gstPct,total:f.total,cat:"",sub:"",map:pers?{kind:"pers"}:{kind:"exp",exp:"delivch"}}));
    const lines=[...(b.lines||[]),...add];let L=[];
    if(pers){const isCh=l=>FEE.test(l.desc||"");L=await persLines(lines.filter(l=>!isCh(l)),lines.filter(isCh),b.div)}
    else{const sTot=r2(lines.filter(l=>l.map?.kind==="stock").reduce((s,l)=>s+l.total,0)),ex={};for(const l of lines)if(l.map?.kind==="exp")ex[l.map.exp]=r2((ex[l.map.exp]||0)+l.total);
      if(sTot)L.push(...await stockDr(J.get("moves",b.moveId||("mv-"+b.id))?.lines||[],sTot));
      for(const [k,amt] of Object.entries(ex))L.push({a:await J.ensureAcc(EXP.find(e=>e[0]===k)?.[1]||"Miscellaneous Kitchen Expenses","expense",k),dr:amt,cr:0})}
    const tot=r2(L.reduce((s,l)=>s+l.dr,0));L.push({a:b.vendor,dr:0,cr:tot});const v=J.allRaw("vouchers").find(x=>x.id===b.vid);
    if(v)await J.postVoucher({...v,id:v.id,lines:L,party:b.vendor,narr:v.narr});
    await J.store.patch("bills",b.id,{lines,total:tot,billTotal:r2((b.billTotal||0)+miss.reduce((s,m)=>s+m.total,0))});changed++}
  if(!dry&&changed)await J.billsReconcile();return {changed,out}};
J.act("billFees",async()=>{J.busy.start("Reading fee invoices",J.all("bills").filter(b=>b.file&&/flipkart/i.test(b.vendorName||"")).length,"bills");try{const r=await J.billsFeeFix();toast(r.changed?r.changed+" bills got their missing fees":"No missing fees found")}finally{J.busy.end()}J.render()});
J.act("billTally",async()=>{const n=await J.billsReconcile();toast(n?"Bills re-checked against payments":"Nothing new to match");J.render()});
J.act("billVerify",async el=>{const b=J.get("bills",el.dataset.x);await J.safe(()=>J.store.patch("bills",b.id,{verified:b.verified?null:{by:S.me.email,at:Date.now()}}),b.verified?"Verification removed":"Marked verified")});
J.act("billFile",el=>{const b=J.get("bills",el.dataset.x);if(b?.file)J.fileView(b.file,b.invNo)});
J.act("billPay",el=>{const b=J.get("bills",el.dataset.x);const g=J.all("bills").filter(x=>x.vendor===b.vendor&&(x.orderNo||x.invNo)===(b.orderNo||b.invNo));const tot=r2(g.reduce((s,x)=>s+x.total,0));
  J.drawer({title:"Record payment · "+J.accName(b.vendor),submit:"Post payment",body:`<p class="hint">Use this only if the payment is not in an uploaded bank statement (cash, card, or a bank not uploaded yet). Otherwise upload the statement and press “Match payments”.</p><div class="form">${fld("Date",`<input type="date" name="date" id="f-date" value="${b.date}">`)}${fld("Amount (₹)",num("amt",tot))}${fld("Paid from",J.selA("from",["bank","cash","card"],"","Choose"))}${fld("Reference",txt("ref",""))}</div>`,
    onSubmit:async fd=>{if(!fd.from)return "Choose where it was paid from.";if(!(+fd.amt>0))return "Enter the amount.";const v=await J.postVoucher({type:"payment",date:fd.date,lines:[{a:b.vendor,dr:+fd.amt,cr:0},{a:fd.from,dr:0,cr:+fd.amt}],party:b.vendor,ref:fd.ref,narr:"Payment for "+g.map(x=>x.invNo).join(" + ")});
      for(const x of g)await J.store.patch("bills",x.id,{pay:{vid:v.id,no:v.no,date:v.date,amt:+fd.amt}});await J.billsReconcile()}})});
J.act("billDel",async el=>{if(!el.dataset.armed){el.dataset.armed="1";el.textContent="Tap again — removes the entry and stock too";return}const b=J.get("bills",el.dataset.x);
  await J.safe(async()=>{if(b.vid)await J.store.del("vouchers",b.vid);if(b.moveId)await J.store.del("moves",b.moveId);if(b.diffVid&&J.all("bills").filter(x=>x.diffVid===b.diffVid).length<=1)await J.store.del("vouchers",b.diffVid);await J.store.del("bills",b.id)},"Bill removed");setTimeout(()=>J.billsReconcile(),800)});
// ---------------- Bills tab ----------------
const ST={matched:["ok","Paid · matched"],mismatch:["warn","Paid · difference in Suspense"],unpaid:["plain","Payment not found yet"]};
J.vBills=()=>{const U=J.ui("bills",{q:"",st:"recon",vn:""});const q=(U.q||"").toLowerCase();const all=J.all("bills").filter(b=>J.divsSeen().has(b.div||"jcgg")).sort((a,b)=>b.date.localeCompare(a.date)||(b.invNo||"").localeCompare(a.invNo||""));
  const vnames=[...new Set(all.map(b=>J.accName(b.vendor)))].sort();const open=b=>b.status==="unpaid"||b.status==="mismatch";
  const list=all.filter(b=>(!U.vn||J.accName(b.vendor)===U.vn)&&(!U.st||b.status===U.st||(U.st==="recon"&&open(b))||(U.st==="paid"&&b.status!=="unpaid")||(U.st==="unverified"&&!b.verified))&&(!q||[b.invNo,b.orderNo,b.vendorName,J.accName(b.vendor),...(b.lines||[]).map(l=>l.desc)].join(" ").toLowerCase().includes(q)));
  const sum=k=>all.filter(b=>b.status===k).length;const susp=all.filter(b=>b.status==="mismatch").reduce((s,b,i,arr)=>arr.findIndex(x=>x.diffVid===b.diffVid)===i?s+Math.abs(b.diff||0):s,0);
  setTimeout(()=>{if(!J._billRecAt||Date.now()-J._billRecAt>60000){J._billRecAt=Date.now();J.billsReconcile()}},500);
  return `<div class="kpis">${J.kpi("Bills",String(all.length),money(all.reduce((s,b)=>s+b.total,0)))}${J.kpi("Matched to payment",String(sum("matched")),"exact amount")}${J.kpi("Difference in Suspense",String(sum("mismatch")),money(susp))}${J.kpi("Payment not found",String(sum("unpaid")),"upload the bank statement")}</div>
  <div class="filters">${fld("Search",`<input data-ui="bills.q" id="bl-q" value="${esc(U.q)}" placeholder="Invoice, order, item…">`)}${fld("Vendor",`<select data-ui="bills.vn" aria-label="Vendor"><option value="">All vendors</option>${vnames.map(n=>{const c=all.filter(b=>J.accName(b.vendor)===n&&open(b)).length;return `<option value="${esc(n)}" ${U.vn===n?"selected":""}>${esc(n)}${c?` · ${c} to reconcile`:""}</option>`}).join("")}</select>`)}<div class="seg">${[["recon","To reconcile"],["","All"],["paid","Paid"],["matched","Matched"],["mismatch","Difference"],["unpaid","Unpaid"],["unverified","Not verified"]].map(([k,l])=>`<button data-set="bills.st=${k}" aria-pressed="${(U.st||"")===k}">${l}</button>`).join("")}</div>
    <div class="row" style="margin-left:auto;gap:6px"><button class="btn" data-a="billTally">Match payments</button>${J.readOnly()?"":`<button class="btn" data-a="billFees" title="Read the saved Flipkart invoices again and add any fee invoice (Plus benefit fee, handling fee) the bill is missing">Add missing fees</button>`}${J.readOnly()?"":`<button class="btn primary w" data-a="billUpload">Upload bill</button>`}</div></div>
  ${list.length?`<div class="panel"><div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Supplier · bill</th><th>Belongs to</th><th>Lines</th><th class="num">Amount</th><th>Accounts entry</th><th>Payment</th><th>Verified</th><th></th></tr></thead><tbody>
  ${list.map(b=>{const s=ST[b.status]||ST.unpaid;const v=J.get("vouchers",b.vid);return `<tr><td class="nowrap">${fmtDate(b.date)}</td><td><b>${esc(J.accName(b.vendor))}</b><div class="mono hint">${esc(b.invNo)}${b.orderNo?" · "+esc(b.orderNo):""}</div><span class="chip plain">${esc(b.docType||"")}</span></td>
    <td>${!J.seePersonal()||J.readOnly()?`<span class="chip ${(b.div||"jcgg")==="jcgg"?"ok":"warn"}">${esc((J.DIVS.find(d=>d[0]===(b.div||"jcgg"))||[0,"JCGG"])[1])}</span>`:`<select data-ach="billDiv" data-x="${b.id}" aria-label="Belongs to — switch JCGG / Personal" title="Switch between JCGG and Personal">${J.DIVS.filter(d=>J.divsSeen().has(d[0])).map(([d,l])=>`<option value="${d}" ${(b.div||"jcgg")===d?"selected":""}>${l}</option>`).join("")}</select>`}</td>
    <td class="hint" style="max-width:520px"><details><summary>${(b.lines||[]).length} item${(b.lines||[]).length===1?"":"s"} · price breakup</summary><table class="fit"><thead><tr><th>Item</th><th>Category › sub</th><th class="num">MRP</th><th class="num">Disc.</th><th class="num">Net</th><th class="num">Qty</th><th class="num">GST</th><th class="num">Amount</th></tr></thead><tbody>${(b.lines||[]).map(l=>`<tr><td>${esc(l.desc)}</td><td>${esc([l.cat,l.sub].filter(Boolean).join(" › ")||(l.map?.kind==="exp"?"Expense":""))}</td><td class="num">${l.mrp?inr.format(l.mrp):""}</td><td class="num">${l.disc?inr.format(l.disc):""}</td><td class="num">${inr.format(l.net||l.price||0)}</td><td class="num">${l.qty}</td><td class="num">${l.gstPct?l.gstPct+"%":""}</td><td class="num">${inr.format(l.total)}</td></tr>`).join("")}</tbody></table>${b.payMode?`<div class="hint">Paid: ${esc(b.payMode)}${b.payRef?" · ref "+esc(b.payRef):""}</div>`:""}</details></td><td class="num"><b>${money(b.total)}</b>${b.groupTotal&&Math.abs(b.groupTotal-b.total)>0.01?`<div class="hint">order ${money(b.groupTotal)}</div>`:""}</td>
    <td>${v?`<button class="linkbtn vno" data-a="editv" data-x="${v.id}">${esc(v.no)}</button>`:'<span class="chip bad">missing</span>'}${b.moveId?`<div class="hint">+ stock received</div>`:""}</td>
    <td><span class="chip ${s[0]}">${s[1]}</span>${b.pay?`<div class="hint">${esc(b.pay.no||"")} · ${fmtDate(b.pay.date)} · ${money(b.pay.amt)}</div>`:""}${b.status==="mismatch"?`<div class="hint">Difference ${money(Math.abs(b.diff))} ${b.diff>0?"paid extra":"short paid"} → <button class="linkbtn vno" data-a="editv" data-x="${b.diffVid}">${esc(J.get("vouchers",b.diffVid)?.no||"entry")}</button></div>`:""}${b.status==="unpaid"&&!J.readOnly()?`<div><button class="linkbtn" data-a="billPay" data-x="${b.id}">Record payment</button></div>`:""}</td>
    <td>${b.verified?`<button class="chip ok" data-a="billVerify" data-x="${b.id}" title="${esc(b.verified.by)}">✓ ${fmtDate(new Date(b.verified.at).toISOString().slice(0,10))}</button>`:J.readOnly()?"—":`<button class="btn small" data-a="billVerify" data-x="${b.id}">Mark verified</button>`}</td>
    <td class="nowrap">${b.file?`<button class="btn small" data-a="billFile" data-x="${b.id}">📄 Bill</button>`:""}${J.readOnly()?"":` <button class="btn small" data-a="billEdit" data-x="${b.id}">Edit</button> <button class="btn small danger" data-a="billDel" data-x="${b.id}">Delete</button>`}</td></tr>`}).join("")}</tbody></table></div></div>`
  :`<div class="panel"><div class="empty"><strong>No bills yet</strong><span>Upload Hyperpure (or other supplier) PDF bills — items go into stock, charges to expenses, and the bill is matched to your bank payment.</span></div></div>`}
  <p class="hint">Hyperpure bills of one order (tax invoice + bill of supply) are matched together against one payment. Payments are looked for 7 days either side of the bill date, in the supplier's ledger and in Suspense (bank lines not yet classified). Item photos: open an item in Item master → “Find on Hyperpure”, copy the picture's address and paste it into the item's image.</p>`};
})();
