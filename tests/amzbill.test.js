// Amazon invoice reader: synthetic invoice (no real names or addresses)
const assert=require("assert");const {parseAmazon,amzCat}=require("../js/amzbill.js");
let y=800;const it=[];const row=(...c)=>{y-=14;for(const [x,s] of c)it.push({s,x,y})};
row([310,"Tax Invoice/Bill of Supply/Cash Memo"]);row([43,"Sold By :"],[463,"Billing Address :"]);row([43,"Test Seller Pvt Ltd"],[492,"Buyer Name"]);
row([43,"Order Number:"],[126,"405-0000000-0000001"],[387,"Invoice Number :"],[481,"ABC1-123"]);row([420,"Invoice Date :"],[496,"22.10.2026"]);
row([44,"Sl."],[303,"Unit"],[393,"Net"],[429,"Tax"],[514,"Total"]);
row([48,"1"],[58,"Scotch-Brite Heavy Duty Scrub Dots (2 Pieces)"]);
row([58,"Cookware B08QV7YZRX ( B08QV7YZRX )"],[303,"₹83.90 -₹0.84"],[381,"5"],[394,"₹415.30 9%"],[451,"CGST"],[482,"₹37.35 ₹490.05"]);
row([432,"9%"],[451,"SGST"],[481,"₹37.40"]);
row([58,"Shipping Charges"],[306,"₹3.22"],[340,"-₹3.22"],[396,"₹0.00"],[432,"9%"],[451,"CGST"],[482,"₹0.00"],[520,"₹0.00"]);
row([44,"TOTAL:"],[484,"₹74.75 ₹490.05"]);row([46,"Payment Transaction ID:"],[442,"Mode of Payment:"]);row([46,"abc"],[362,"490.05"],[442,"UPI"]);
const [b]=parseAmazon(it);
assert.strictEqual(b.invNo,"ABC1-123");assert.strictEqual(b.orderNo,"405-0000000-0000001");assert.strictEqual(b.date,"2026-10-22");
assert.strictEqual(b.total,490.05);assert.strictEqual(b.lines.length,1);assert.strictEqual(b.lines[0].qty,5);assert.strictEqual(b.lines[0].total,490.05);assert.strictEqual(b.lines[0].gstPct,18);
assert.strictEqual(b.payMode,"UPI");assert.strictEqual(b.div,"mkj");assert.strictEqual(b.warnings.length,0);assert.strictEqual(b.lines[0].pcat,"Kitchen & Utensils");
assert.strictEqual(amzCat("Video Camera with Motion Detection"),"Electronics & Accessories");assert.strictEqual(amzCat("Himalaya Neem Facial Kit"),"Personal Care & Health");
console.log("amzbill ok");
