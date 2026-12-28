/* Amazon.in tax invoices ("Tax Invoice/Bill of Supply/Cash Memo"): one PDF may hold several invoices (the product seller's invoice, and Amazon's own
   "Marketplace Fees" invoice) and an invoice may run over two pages. Each invoice becomes one bill: item lines (price, discount, GST, total), charges
   (shipping, marketplace fees), payment mode, and an automatic personal category per item.
   Amazon bills are Personal by default (the owner shops on Amazon for himself); the switch to JCGG sits on each bill. */
(()=>{
const N=s=>+String(s).replace(/,/g,"");const r2=x=>Math.round((+x+Number.EPSILON)*100)/100;
const isoDate=s=>{const d=String(s).match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);return d?`${d[3]}-${d[2].padStart(2,"0")}-${d[1].padStart(2,"0")}`:""};
const rowsOf=items=>{const R=[];for(const i of [...items].sort((a,b)=>b.y-a.y||a.x-b.x)){const r=R.find(r=>Math.abs(r.y-i.y)<=2);if(r)r.t.push(i);else R.push({y:i.y,t:[i]})}R.forEach(r=>{r.t.sort((a,b)=>a.x-b.x);r.text=r.t.map(t=>t.s).join(" ")});return R};
// personal category of an item, from its words (first match wins)
const CAT=[["Groceries & Snacks",/namkeen|sev\b|bhujia|chana|snack|biscuit|chips|chocolate|tea\b|coffee|atta|dal\b|rice|oil\b|ghee|masala|spice|mixture|peanut|sauce|noodle|pasta|juice|honey|dry fruit|almond|cashew|makhana/i],
 ["Kitchen & Utensils",/utensil|steel|container|bottle|lunch box|tiffin|knife|plier|peeler|pan\b|tawa|cooker|kitchen|scrub|sponge|organi[sz]er|rack\b|jar\b/i],
 ["Electronics & Accessories",/cable|charger|\busb\b|hard drive|\bssd\b|\bhdd\b|pen ?drive|laptop|mouse|keyboard|adapter|earphone|headphone|bluetooth|speaker|watch|power ?bank|bulb|\bled\b|battery|router|camera|hdmi|vga|tripod|monitor/i],
 ["Personal Care & Health",/facial|\bface\b|\bskin|neem|shampoo|soap|cream|lotion|serum|trimmer|razor|\bdeo\b|perfume|sunscreen|\bhair|tooth|vitamin|supplement|medicine|sanitizer|\bmask\b/i],
 ["Kids, Toys & Stationery",/toy|kids?\b|stationery|pencil|eraser|sharpener|notebook|pen\b|gift|return gift|game|puzzle|colou?r/i],
 ["Clothing & Fashion",/t-?shirt|shirt|jeans|kurta|saree|dress|shoe|sandal|sock|jacket|wallet|belt|bag\b|cap\b/i],
 ["Home & Cleaning",/clean|detergent|mop|broom|brush|towel|bedsheet|curtain|pillow|mat\b|dustbin|hanger|lock\b|light|lamp|tape|glue|plug/i],
 ["Books & Media",/\bbooks?\b|novel|magazine|\bdvd\b/i]];
const amzCat=d=>(CAT.find(([,re])=>re.test(d))||[])[0]||"Other Shopping";
const ASIN=/\|?\s*\b([A-Z0-9]{10})\b\s*\(\s*(?:\1\s*\)?)?\s*\)?/;
function parseSeg(R){const b={lines:[],charges:[],warnings:[],docType:"Tax invoice",vendorKey:"amazon",vendorName:"Amazon",div:"mkj"};
  const txt=R.map(r=>r.text).join("\n");const hasOpt=(re)=>(txt.match(re)||[])[1]||"";
  const si=R.findIndex(r=>/^Sold By\s*:/i.test(r.text));b.sellerName=si>=0?(R[si+1]?.t.filter(t=>t.x<420).map(t=>t.s).join(" ")||"").trim():"";
  b.vendorGstin=hasOpt(/GST Registration No:\s*([0-9]{2}[A-Z0-9]{13})/);
  b.orderNo=hasOpt(/Order Number:\s*([\d-]+)/);b.invNo=hasOpt(/Invoice Number\s*:\s*([A-Z0-9-]+)/);
  b.date=isoDate(hasOpt(/Invoice Date\s*:\s*([\d./-]+)/))||isoDate(hasOpt(/Order Date:\s*([\d./-]+)/));b.orderDate=isoDate(hasOpt(/Order Date:\s*([\d./-]+)/));
  const hi=R.findIndex(r=>/^(Sl\.?|Sl\. No)\b/.test(r.text)&&/Unit|Net|Tax/.test(r.text)),ti=R.findIndex(r=>/^TOTAL:/i.test(r.text));
  const body=R.slice(hi<0?0:hi+1,ti<0?R.length:ti).filter(r=>!/^(Description\b|No\b|Sl\.|Tax Invoice\/Bill|\(Original|Signature valid|Digitally signed|Date:|Reason:|\*?\s*$|Page \d|Please note|\*ASSPL|Customers desirous|Whether tax|Regd|Telephone|Fax|Email|Amazon Seller Services|Amount in Words|For .*:\s*$|Authorized)/i.test(r.text)&&!/^Unit Price/i.test(r.text));
  const NUM=[],DESC=[];
  for(const r of body){const fee=/Marketplace Fees/i.test(r.text);const right=r.t.filter(t=>fee?t.x>=100:t.x>=295).map(t=>t.s).join(" ");const left=r.t.filter(t=>t.x>=55&&t.x<(fee?100:295)&&!/^HSN:/i.test(t.s)&&!/^-?₹/.test(t.s)).map(t=>t.s).join(" ").trim();
    const A=[...right.matchAll(/(-?)₹\s*([\d,]+\.\d{2})/g)];const isNum=A.length>=3&&/\d%/.test(right+" "+r.text);
    if(isNum){const tot=N(A.at(-1)[2]),tax=N(A.at(-2)[2]);const unit=N(A[0][2]);const disc=A.slice(1,-2).filter(a=>a[1]==="-").reduce((s,a)=>s+N(a[2]),0);
      const qtok=fee?1:r.t.filter(t=>t.x>=295&&/^\d{1,3}$/.test(t.s)).map(t=>+t.s)[0];const rate=+((right.match(/([\d.]+)%/)||[])[1]||0);const split=/CGST|SGST/.test(right+" "+r.text);
      // fee invoices carry the description on the same row, after the serial no.
      const own=left.replace(/^\d+\s+/,"");NUM.push({y:r.y,unit,disc,qty:qtok||1,tot,tax,gstPct:split?rate*2:rate,own,hasQ:qtok!=null})}
    else if(left&&!/^\d{1,2}$/.test(left)){DESC.push({y:r.y,s:left})}}
  const chg=n=>/^(Shipping|Delivery|Marketplace Fees|Gift Wrap|Packaging|COD|Pay on Delivery|Platform|Convenience|Handling)/i.test(n.own||"");
  const items=NUM.filter(n=>!chg(n)),fees=NUM.filter(chg);
  for(const d of DESC){if(!items.length)break;const n=items.reduce((a,x)=>Math.abs(x.y-d.y)<Math.abs(a.y-d.y)?x:a);(n.parts=n.parts||[]).push(d)}
  for(const n of items){const raw=[...(n.parts||[]),{y:n.y,s:n.own}].sort((a,b)=>b.y-a.y).map(p=>p.s).filter(Boolean).join(" ").replace(/\s+/g," ");
    const asin=(raw.match(/\b(B0[A-Z0-9]{8})\b/)||[])[1]||"";const desc=raw.replace(/\|?\s*\bB0[A-Z0-9]{8}\b\s*\(?\s*(\bB0[A-Z0-9]{8}\b)?\s*\)?/g," ").replace(/\s+\)/g," ").replace(/\s*\|\s*$/,"").replace(/\s{2,}/g," ").trim()||"Amazon item";
    const taxable=r2(n.tot-n.tax);b.lines.push({sno:b.lines.length+1,desc,asin,hsn:"",qty:n.qty,uom:"",price:r2(n.tot/Math.max(1,n.qty)),mrp:n.unit,disc:r2(n.disc),net:r2(taxable/Math.max(1,n.qty)),taxable,gstPct:n.gstPct,tax:n.tax,total:n.tot,pcat:amzCat(desc)})}
  for(const n of fees){if(n.tot<0.005)continue;const taxable=r2(n.tot-n.tax);b.charges.push({sno:b.charges.length+1,desc:n.own.replace(/^\d+\s+/,"")||"Charges",hsn:"",qty:1,uom:"",price:n.tot,taxable,gstPct:n.gstPct,tax:n.tax,total:n.tot})}
  const tl=R[ti];const tn=tl?[...tl.text.matchAll(/₹\s*([\d,]+\.\d{2})/g)].map(m=>N(m[1])):[];b.total=tn.at(-1)||r2([...b.lines,...b.charges].reduce((s,l)=>s+l.total,0));b.taxable=r2(b.total-(tn.length>1?tn.at(-2):0));
  const pi=R.findIndex(r=>/Mode of Payment/i.test(r.text));if(pi>=0){const nx=R.slice(pi+1,pi+3).flatMap(r=>r.t.map(t=>t.s));const pm=nx.join(" ").match(/\b(UPI|GiftCard|AmazonCredit|Credit Card|Debit Card|Pay on Delivery|COD|Net ?Banking|Amazon Pay[\w ]*|EMI|Wallet|Credit|Debit)\b/i);b.payMode=pm?pm[1]:"";b.payRef=pm?nx[0]||"":""}
  const sum=r2([...b.lines,...b.charges].reduce((s,l)=>s+l.total,0));if(Math.abs(sum-b.total)>1)b.warnings.push(`Lines add up to ${sum.toFixed(2)} but the bill total is ${b.total.toFixed(2)} — check the lines.`);
  b.free=b.total<0.005&&/replacement issued free of cost/i.test(txt);
  if(!b.lines.length&&!b.charges.length)b.warnings.push("No item lines could be read from this Amazon invoice. Enter them by hand.");
  return b}
// → one bill per invoice in the file
function parseAmazon(items){const R=rowsOf(items);const starts=R.map((r,i)=>/^Sold By\s*:/i.test(r.text)?i:-1).filter(i=>i>=0);if(!starts.length)return [parseSeg(R)];
  // an invoice starts a few rows above its "Sold By" row (page heading); a page-two continuation has no "Sold By" and stays with the invoice before it
  const out=starts.map((s,k)=>{let a=s;while(a>0&&!/^Tax Invoice\/Bill/i.test(R[a].text))a--;const e=k+1<starts.length?(()=>{let z=starts[k+1];while(z>s&&!/^Tax Invoice\/Bill/i.test(R[z].text))z--;return z})():R.length;return parseSeg(R.slice(a,e))});const pm={};for(const b of out)if(b.payMode&&b.orderNo)pm[b.orderNo]=b;for(const b of out)if(!b.payMode&&pm[b.orderNo]){b.payMode=pm[b.orderNo].payMode;b.payRef=pm[b.orderNo].payRef}return out}
const api={parseAmazon,amzCat};
if(typeof window==="undefined"){module.exports=api;return}
window.J.parseAmazon=parseAmazon;window.J.amzCat=amzCat;
})();
