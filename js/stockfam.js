/* Ingredient families: one kitchen ingredient ("medium onions, sliced") ↔ every stock item that is that ingredient (all brands and pack sizes).
   Generic kitchen words only. Pure functions, node-tested (tests/stockfam.test.js); used by Inventory → Daily Stock Out (js/recipestock.js). */
(()=>{
/* id, label, ingredient pattern, stock item pattern, item exclusions, {pc: grams of one piece, d: grams in one ml, k: stock grams used per gram in the recipe [[pattern,factor]]}. First match wins, so narrow ones stand first. */
const F=[
 ["springonion","Spring Onion",/spring onion|scallion/,/spring onion/],
 ["sambaronion","Sambar Onion",/shallot|sambar onion/,/sambar onion/],
 ["onion","Onion",/\bonions?\b/,/\bonions?\b/,/spring|sambar|chip|powder|flake|\bcream\b|paste/,{pc:100}],
 ["gingergarlic","Ginger-Garlic Paste",/ginger.?garlic/,/ginger.?garlic/],
 ["ginger","Ginger",/\bginger\b|adrak/,/\bginger\b|adrak/,/garlic|cordial|powder|lime|tea/],
 ["garlic","Garlic",/garlic|lasun|clove cloves/,/garlic|lasun/,/powder|bread|chutney|mayo|ginger/,{pc:4}],
 ["sweetpotato","Sweet Potato",/sweet potato/,/sweet potato/],
 ["fries","French Fries",/french fries|\bfries\b/,/french fries|\bfries\b/],
 ["tikki","Aloo Tikki",/frozen.*tikki|ready.*tikki/,/aloo tikki/],
 ["potato","Potato",/potato(es)?\b|\baloo\b/,/potato|\baloo\b|\baalu\b/,/chip|ball|tikki|sweet|starch|bukhara|wedge|smil/,{pc:100}],
 ["ketchup","Tomato Ketchup",/ketchup|tomato sauce/,/ketchup|tomato (sweet )?sauce/],
 ["tomatopuree","Tomato Puree",/tomato (puree|paste)/,/tomato (puree|paste)/],
 ["tomato","Tomato",/tomato(es)?\b/,/tomato/,/ketchup|sauce|puree|paste|soup|sweet|chatpata|powder/,{pc:80}],
 ["redcapsicum","Red Capsicum",/red (capsicum|bell)/,/red capsicum/],
 ["yellowcapsicum","Yellow Capsicum",/yellow (capsicum|bell)/,/yellow capsicum/],
 ["capsicum","Green Capsicum",/capsicum|bell pepper|shimla/,/capsicum/,/red |yellow/,{pc:100}],
 ["kashmiri","Kashmiri Chilli Powder",/kashmiri/,/kashmiri/],
 ["chilliflakes","Chilli Flakes",/chill?i(es)? flakes|red pepper flakes/,/chill?i flakes/],
 ["sweetchilli","Sweet Chilli Sauce",/sweet chill?i/,/sweet chill?i/],
 ["chillisauce","Red Chilli Sauce",/(red )?chill?i sauce|hot sauce/,/red chill?i sauce/],
 ["schezwan","Schezwan Sauce",/schezwan|szechuan/,/schezwan|szechuan/],
 ["greenchilli","Green Chilli",/green chill?(i|ie|y)s?\b|green chillies/,/green chill?i/,/sauce|pickle/,{pc:4}],
 ["dryredchilli","Whole Red Chilli",/(dry|dried|whole) red chill?i|red chillies|dried chill?i/,/chilli whole|whole (red )?chill?i|dry red chill?i|winn red chill?i/,/kashmiri/,{pc:1}],
 ["redchillipowder","Red Chilli Powder",/red chill?i( powder)?|chill?i powder/,/red chill?i powder/],
 ["corianderpowder","Coriander Powder / Seeds",/coriander (powder|seeds?)|dhania powder|dhaniya powder/,/coriander (powder|seeds?)|dhaniya seeds/],
 ["corianderchutney","Green Chutney",/coriander chutney|green chutney|mint chutney/,/coriander base chutney/],
 ["coriander","Coriander Leaves",/coriander|cilantro|dhone ?pata|dhania/,/coriander|dhone ?pata/,/powder|seed|chutney/],
 ["curryleaves","Curry Leaves",/curry lea(f|ves)|kari ?patta/,/curry leaves/,null,{pc:0.1}],
 ["mintpowder","Mint Powder",/mint powder|pudina powder/,/mint.*powder|pudina.*powder/],
 ["mint","Mint Leaves",/\bmint\b|pudina/,/mint leaves|pudina|organic mint/,/powder|syrup/,{pc:0.2}],
 ["basil","Basil Leaves",/basil/,/basil/],
 ["parsley","Parsley",/parsley/,/parsley/],
 ["celery","Celery",/celery/,/celery/],
 ["leek","Leeks",/\bleeks?\b/,/\bleeks?\b/],
 ["babycorn","Baby Corn",/baby ?corn/,/baby corn/,null,{pc:10}],
 ["cornflour","Corn Flour",/corn ?(flour|starch)/,/corn ?(flour|starch)/],
 ["sweetcorn","Sweet Corn",/sweet ?corn|corn kernels|\bcorn\b/,/sweet corn/],
 ["mixveg","Mixed Vegetables",/mix(ed)? veg|chopped vegetables|\bvegetables\b/,/mix(ed)? vegetables/,null],
 ["redcabbage","Red Cabbage",/red cabbage/,/red cabbage/],
 ["cabbage","Cabbage",/cabbage/,/cabbage/,/red cabbage/,{pc:900}],
 ["carrot","Carrot",/carrots?\b|gajar/,/carrot/,/juice/,{pc:70}],
 ["broccoli","Broccoli",/broccoli/,/broccoli/],
 ["cauliflower","Cauliflower",/cauliflower|\bgobi\b/,/cauliflower/,null,{pc:450}],
 ["peas","Green Peas",/\bpeas\b|matar/,/green peas/],
 ["beans","French Beans",/french beans|green beans|\bbeans\b/,/french beans|frozen beans|farsi/,/baked|long|broad/],
 ["bakedbeans","Baked Beans",/baked beans/,/baked beans/],
 ["mushroom","Mushroom",/mushrooms?/,/mushroom/,/soup/,{pc:15}],
 ["cucumber","Cucumber",/cucumber/,/cucumber/,null,{pc:200}],
 ["brinjal","Brinjal",/brinjal|eggplant|aubergine|baingan/,/brinjal/,null,{pc:250}],
 ["okra","Lady Finger",/okra|bhindi|lady'?s? finger/,/lady'?s? finger|bhindi/],
 ["karela","Bitter Gourd",/bitter gourd|karela/,/bitter gourd|karela/],
 ["lauki","Bottle Gourd",/bottle gourd|lauki/,/bottle gourd|lauki/,null,{pc:800}],
 ["pumpkin","Pumpkin",/pumpkin|kumro/,/pumpkin|kumro/],
 ["palak","Palak",/spinach|palak/,/palak|spinach/],
 ["parwal","Parwal",/parwal|potol|pointed gourd/,/parwal/],
 ["drumstick","Drumstick",/drumsticks?/,/drumstick/],
 ["coconutchutney","Coconut Chutney",/coconut chutney/,/coconut chutney/],
 ["desiccated","Desiccated Coconut",/desiccated coconut|coconut powder/,/desiccated coconut/],
 ["coconut","Coconut",/coconut/,/^coconut/,/chutney|powder|oil|milk/,{pc:220}],
 ["lemon","Lemon",/lemons?\b|\blimes?\b|nimbu/,/^lemon|lemon \(/,/cordial|tea|drink|sprite|soda|concentrate/,{pc:50,k:[[/juice/,1.7]]}],
 ["kasuri","Kasuri Methi",/kasuri|dried fenugreek/,/kasuri/],
 ["methiseed","Fenugreek Seeds",/fenugreek seeds?|methi seeds?|methi dana/,/fenugreek seeds?|methi (seeds?|dana)/],
 ["methi","Fresh Methi",/methi|fenugreek/,/fresh methi/],
 ["curd","Curd",/\bcurd\b|yogh?urt|\bdahi\b/,/\bcurd\b|\bdahi\b/,/mishti|amrit/,{k:[[/hung/,2]]}],
 ["paneer","Paneer",/paneer/,/paneer/,/masala/,{pc:15}],
 ["cheese","Cheese",/cheese|mozzarella/,/cheese/,/ball|cheese cream|spread/,{pc:20}],
 ["condensed","Condensed Milk",/condensed milk|milkmaid/,/condensed|milkmaid/],
 ["milkpowder","Milk Powder",/milk powder/,/milk powder/],
 ["whipcream","Whipping Cream",/whip(ped|ping) cream/,/whip(ping)? cream/],
 ["cream","Fresh / Cooking Cream",/\bcream\b/,/fresh cream|cooking cream|cooking rich|dairy cream/,/ice cream|whip|chip/],
 ["mustardoil","Mustard Oil",/mustard oil/,/mustard oil|kachi ghani|premium kachi/,null,{d:0.92}],
 ["sesameoil","Sesame Oil",/sesame oil/,/sesame oil/],
 ["ghee","Ghee",/\bghee\b/,/\bghee\b/,null,{d:0.91}],
 ["butter","Butter / Fat Spread",/\bbutter\b|margarine/,/butter|fat spread|margarine|creamylicious/,/peanut|milk|masala|biscuit|cookie/,{pc:10}],
 ["oil","Refined Oil",/\boil\b/,/refined soyabean oil|soyabean oil|refined oil|sunflower oil/,null,{d:0.92}],
 ["milk","Milk",/\bmilk\b/,/\bmilk\b/,/powder|condensed|coconut|lactose|contains|curd|shake/],
 ["maida","Maida",/maida|all.?purpose flour|refined flour|plain flour/,/maida/],
 ["atta","Atta",/\batta\b|whole ?wheat|wheat flour/,/\batta\b/,/chawal|rice/],
 ["besan","Besan",/besan|gram flour/,/besan|gram flour/],
 ["sattu","Sattu",/sattu/,/sattu/],
 ["riceflour","Rice Flour",/rice flour/,/rice flour|chawal atta/],
 ["suji","Suji",/sooji|\bsuji\b|semolina|\brava\b/,/sooji|suji|rava/],
 ["poha","Poha",/poha|flattened rice|chire/,/poha/],
 ["puffed","Puffed Rice",/puffed rice|\bmuri\b|murmura|pop rice/,/pop rice|puffed rice|\bmuri\b/],
 ["vermicelli","Vermicelli",/vermicelli|semiya/,/vermicelli/],
 ["batter","Dosa / Idli Batter",/batter/,/batter/],
 ["gobindobhog","Gobindobhog Rice",/gobindo ?bhog/,/gobindo ?bhog/],
 ["rice","Rice",/\brice\b/,/basmati|staff rice/,/flour|vermicelli/,{k:[[/cooked|boiled|steamed/,0.38]]}],
 ["maggi","Maggi Noodles",/maggi/,/maggi.*noodles|maggie.*noodles/,/magic/,{pc:70}],
 ["noodles","Noodles",/noodles?/,/noodles/,/magg|vermicelli/],
 ["pasta","Pasta",/pasta|penne|macaroni/,/pasta|penne/,/sauce/],
 ["bread","Bread",/bread|\bpav\b/,/bread/,/crumb/,{pc:28}],
 ["toor","Arhar Dal",/toor|arhar|\btur\b/,/arhar|toor/],
 ["masoor","Masoor Dal",/masoor|red lentils?/,/masoor/],
 ["moongwhole","Green Moong Whole",/green moong|whole moong/,/green moong/],
 ["moong","Moong Dal",/moong/,/moong/,/green moong/],
 ["uraddal","Urad Dal",/urad/,/urad/,/papad/],
 ["roastedchana","Roasted Chana Dal",/roasted chana|roasted gram|fried gram|pottukadalai/,/roasted.*gram|chana dal roasted/],
 ["chanadal","Chana Dal",/chana dal|bengal gram/,/chana dal/,/besan|roasted/],
 ["kabuli","Kabuli Chana",/kabuli|chickpea|chole\b|chhole\b/,/kabuli|chick peas/,/masala/],
 ["soya","Soya Chunks",/soya ?(bean|chunk|bodi|bari)|soyabean|nutri/,/soya chunks|soya bodi/],
 ["soysauce","Soy Sauce",/soy(a)? sauce/,/soy(a)? sauce/],
 ["vinegar","Vinegar",/vinegar/,/vinegar/],
 ["mayo","Mayonnaise",/mayo/,/mayo/],
 ["imli","Tamarind",/tamarind|imli/,/tamarind|tettul|^imli/,/sauce/],
 ["cashew","Cashew",/cashews?|\bkaju\b/,/cashew/,/cookie|biscuit/,{pc:1.5}],
 ["badam","Badam",/almonds?|badam/,/badam|almond/,/milk|drink/,{pc:1.2}],
 ["raisin","Raisins",/raisins?|kishmish/,/raisin/,null,{pc:0.5}],
 ["magaz","Magaz",/magaz|melon seeds?/,/magaz/],
 ["sesame","Sesame Seeds",/sesame|\btil\b/,/sesame/,/oil/],
 ["turmeric","Turmeric Powder",/turmeric|haldi/,/turmeric|haldi/],
 ["garammasala","Garam Masala",/garam masala/,/garam masala/],
 ["chaat","Chat Masala",/cha+t masala/,/cha+t masala/],
 ["sambharmasala","Sambhar Masala",/samb(h)?ar (masala|powder)/,/samb(h)?ar masala/],
 ["biryanimasala","Biryani Masala",/bir[iy]yani masala/,/bir[iy]+yani masala|biriyani masala/],
 ["cholemasala","Chhole Masala",/chh?ole masala/,/chh?ole masala/],
 ["kitchenking","Kitchen King Masala",/kitchen king/,/kitchen king/],
 ["magicmasala","Masala Magic",/masala.?ae.?magic|magic masala|masala magic/,/masala magic/],
 ["blackcardamom","Black Cardamom",/black cardamom|badi elaichi/,/black cardamom/],
 ["cardamom","Green Cardamom",/cardamom|elaichi/,/cardamom|elaichi/,/black/,{pc:0.3}],
 ["cumin","Jeera",/cumin|jeera/,/cumin|jeera/],
 ["fennel","Saunf",/fennel|saunf/,/saunf|fennel/],
 ["mustardseed","Mustard Seeds",/mustard seeds?|\brai\b|mustard/,/mustard/,/oil|sauce/],
 ["kalonji","Kalonji",/kalonji|nigella/,/kalonji/],
 ["panch","Panch Phoron",/panch ?phoron|panchforan/,/panch ?phoron|panchforan/],
 ["amchur","Amchoor Powder",/amch(u|oo)r|dry mango/,/amch(u|oo)r/],
 ["hing","Hing",/\bhing\b|asafoetida/,/\bhing\b/],
 ["javitri","Javitri",/javitri|\bmace\b/,/javitri/],
 ["oregano","Oregano",/oregano|italian (herbs|seasoning)/,/oregano/],
 ["whitepepper","White Pepper",/white pepper/,/white pepper/],
 ["pepper","Black Pepper",/pepper|kali mirch/,/black pepper/,null,{pc:0.05}],
 ["blacksalt","Black Salt",/black salt|kala namak/,/black salt/],
 ["salt","Salt",/\bsalt\b|\bnamak\b/,/\bsalt\b/,/black/],
 ["msg","MSG (Ajinomoto)",/ajinomoto|\bmsg\b/,/\bmsg\b|ajinomot/],
 ["sugar","Sugar",/\bsugar\b/,/\bsugar\b/,/free|sachet/],
 ["jaggery","Jaggery",/jaggery|\bgur\b/,/jaggery/],
 ["honey","Honey",/\bhoney\b/,/\bhoney\b/,null,{d:1.4}],
 ["bakingsoda","Baking Soda",/baking soda|soda bicarb/,/baking soda/],
 ["bakingpowder","Baking Powder",/baking powder/,/baking powder/],
 ["eno","Eno",/\beno\b|fruit salt/,/^eno/],
 ["teagreen","Green Tea",/green tea/,/green tea/,null,{pc:1.5}],
 ["coffeedecoction","Coffee",/filter coffee|decoction|coffee|espresso/,/filter coffee|coffee/,/maker|cup|mug/,{pc:2}],
 ["tea","Tea Leaves",/tea (leaves|powder|dust)|\btea\b|chai patti/,/\btea\b/,/green|iced|maker|cup|towel/],
 ["bluecuracao","Blue Curacao Syrup",/blue cura/,/blue cura/,null,{d:1.3}],
 ["rosesyrup","Rose Syrup",/rose (syrup|sherbet)|rooh ?afza/,/rose syrup|rose-e-khas/,null,{d:1.3}],
 ["mintsyrup","Mint Syrup",/mint syrup|mojito syrup/,/mint mocktail syrup/,null,{d:1.3}],
 ["mangocrush","Mango Crush",/mango (crush|pulp|syrup)/,/mango crush/,null,{d:1.3}],
 ["chocsyrup","Chocolate Syrup",/chocolate (syrup|sauce)/,/chocolate syrup/,null,{d:1.3}],
 ["soda","Soda Water",/soda water|club soda|chilled soda|\bsoda\b/,/kinley.*soda|soda \(kinley|bisleri.*soda/,null,{pc:320}],
 ["kewra","Kewra Water",/kewra/,/kewra/],
 ["papad","Papad",/papad/,/papad/,null,{pc:15}],
 ["bhujiya","Bhujiya / Sev",/bhujiya|\bsev\b/,/bhujiya/],
 ["boondi","Boondi",/boondi/,/boondi/],
 ["sprite","Sprite",/sprite/,/sprite/,null,{pc:250}],
 ["cinnamon","Cinnamon",/cinnamon|dalchini/,/cinnamon|dalchini/],
 ["bayleaf","Bay Leaf",/bay lea(f|ves)|tej ?patta/,/bay lea|tej ?patta/],
 ["ajwain","Ajwain",/ajwain|carom/,/ajwain/],
 ["peanut","Peanuts",/peanuts?|groundnuts?/,/peanut|badam bhaja|groundnut/,/butter|oil|chikki/],
 ["pickle","Pickle",/pickle|achar/,/pickle/]
];
const NOT=/^(?:(?:hot|cold|warm|lukewarm|boiling|ice|crushed|chilled|water for\w*)\s+)*(?:water|ice)\b|^ice( cubes?)?$/i; /* tap water and ice are never stock */
/* an ingredient names its family by the word that comes last when two families fit ("cornflour in 1 cup water" is corn flour) — order of F decides */
const ingFam=name=>{const s=String(name||"").toLowerCase().replace(/\s+/g," ").trim();if(!s||NOT.test(s))return null;return F.find(f=>f[2].test(s))||null};
const isItem=(f,name)=>{const s=String(name||"").toLowerCase();return f[3].test(s)&&!(f[4]&&f[4].test(s))};
const W="(\\d+(?:\\.\\d+)?)\\s*(kg|gms?|g|ltr|litres?|ml|l)\\b";
const base=(q,u)=>{u=u.toLowerCase();return u==="kg"?[q*1000,"g"]:u[0]==="g"?[q,"g"]:u==="ml"?[q,"ml"]:[q*1000,"ml"]};
/* weight / volume of one stock piece from its name: "750 gm Pouch (Pack of 12)" = 9000 g, "2.8 - 3.2 Kg" = 3000 g, "700 gm - 1.25 Kg" = 975 g */
function pack(name){const s=String(name||"").replace(/@\s*rs.*$/i,"");let m,r=null;
  if((m=s.match(new RegExp(W+"\\s*[-–]\\s*"+W,"i")))){const a=base(+m[1],m[2]),b=base(+m[3],m[4]);r=a[1]===b[1]?[(a[0]+b[0])/2,a[1]]:null}
  else if((m=s.match(new RegExp("(\\d+(?:\\.\\d+)?)\\s*[-–]\\s*"+W,"i")))){r=base((+m[1]+ +m[2])/2,/^kg$/i.test(m[3])&&+m[2]>=100?"gm":m[3])}/* "950 -1050 Kg" is a print mistake for gm */
  else if((m=s.match(new RegExp(W,"i"))))r=base(+m[1],m[2]);
  if(!r||!(r[0]>0))return null;const n=s.match(/pack of (\d+)/i);if(n&&+n[1]>1)r=[r[0]*+n[1],r[1]];return {amt:r[0],base:r[1]}}
/* a piece whose pack size is not in its name: its weight is estimated from its price against the pool's price per gram */
const guess=(rate,perG)=>{if(!(rate>0&&perG>0))return null;const g=rate/perG;return g>=20&&g<=12000?g:null};
/* how many stock units of `item` hold `amt` of `b` (g / ml / pc) of an ingredient; null when the size of the pack is not known */
function units(amt,b,item,fam,est){const o=fam?.[5]||{},d=o.d||1,u=String(item.unit||"").toUpperCase();let g=null,ml=null,pc=null;if(b==="g"){g=amt;ml=amt/d}else if(b==="ml"){ml=amt;g=amt*d}else{pc=amt;if(o.pc){g=amt*o.pc;ml=g/d}}
  if(u==="KG")return g==null?null:g/1000;if(u==="GM"||u==="G")return g;if(u==="LTR"||u==="L")return ml==null?null:ml/1000;if(u==="ML")return ml;
  const p=pack(item.name);if(p){const x=p.base==="g"?g:ml;return x==null?null:x/p.amt}
  if(pc!=null)return pc;if(est>0&&g!=null&&!/^(lemon|coconut)/i.test(item.name))return g/est;return o.pc&&g!=null&&/^(lemon|coconut)/i.test(item.name)?g/o.pc:null}
const factor=(fam,name)=>{for(const [re,k] of fam?.[5]?.k||[])if(re.test(String(name).toLowerCase()))return k;return 1};
/* running stock of each item by day, never below nil: free(id,day) = what can still go out on that day without any later day going negative.
   A physical count (anchors[id] = [{d,q}], sorted) closes everything up to its day: the days after it start again from the counted quantity,
   so nothing that happens to older entries later can disturb a counted stock. Count adjustments themselves are left out (skip them). */
function ledger(moves,skip,moved,anchors){const net={};for(const m of moves){if(m.cnt||skip(m))continue;for(const l of m.lines||[]){const q=+l.qty||0;if(!q)continue;if(moved&&moved(m,l))continue;const s=m.type==="purchase"||(m.type==="adjust"&&q>0)?q:-Math.abs(q);const x=net[l.item]??={};x[m.date]=(x[m.date]||0)+s}}
  const L={};for(const id of new Set([...Object.keys(net),...Object.keys(anchors||{})])){const x=net[id]||{},A=anchors?.[id]||[];const segs=[];const days=Object.keys(x).sort();
    for(let k=0;k<=A.length;k++){const lo=k?A[k-1].d:"",hi=k<A.length?A[k].d:"9999";const d=days.filter(v=>v>lo&&v<=hi);let c=k?A[k-1].q:0;const op=c;const cum=d.map(v=>c+=x[v]);for(let i=cum.length-2;i>=0;i--)cum[i]=Math.min(cum[i],cum[i+1]);segs.push({lo,hi,d,cum,op:k?Math.max(0,cum.length?Math.min(op,cum[0]):op):0,used:0})}
    L[id]=segs}
  const seg=(id,day)=>L[id]?.find(s=>day>s.lo&&day<=s.hi);
  return {free(id,day){const s=seg(id,day);if(!s)return 0;let i=-1;for(let k=0;k<s.d.length&&s.d[k]<=day;k++)i=k;return Math.max(0,(i<0?s.op:s.cum[i])-s.used)},use(id,q,day){const s=day?seg(id,day):L[id]?.[0];if(s)s.used+=q},first(id){return L[id]?.[0]?.d[0]||""}}}
/* what each approved count changes: counted quantity − stock by the entries up to that day. counts = [{id,d,lines:[{i,q}]}] → {sheetId:[{item,qty,sys}]} */
function countDiffs(moves,counts,moved){const net={};for(const m of moves){if(m.cnt)continue;for(const l of m.lines||[]){const q=+l.qty||0;if(!q||(moved&&moved(m,l)))continue;const s=m.type==="purchase"||(m.type==="adjust"&&q>0)?q:-Math.abs(q);(net[l.item]??=[]).push([m.date,s])}}
  const by={};for(const c of counts)for(const l of c.lines)(by[l.i]??=[]).push({d:c.d,q:+l.q||0,s:c.id,at:c.at||0});const out={};
  for(const [id,A] of Object.entries(by)){A.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.at-b.at);let pd="",pq=0;A.forEach((a,k)=>{if(A[k+1]?.d===a.d)return;/* a second count of the same day replaces the first */let sys=pq;for(const [d,s] of net[id]||[])if(d>pd&&d<=a.d)sys+=s;sys=Math.round(sys*1000)/1000;const diff=Math.round((a.q-sys)*1000)/1000;(out[a.s]??=[]).push({item:id,qty:diff,sys});pd=a.d;pq=a.q})}
  return out}
const anchorsOf=counts=>{const A={};for(const c of counts.slice().sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:(a.at||0)-(b.at||0)))for(const l of c.lines){const L=A[l.i]??=[];if(L.at(-1)?.d===c.d)L.at(-1).q=+l.q||0;else L.push({d:c.d,q:+l.q||0})}return A};
/* real use against recipe use between two counts (or from the start to the first count): in = bought and added, out = sold drinks, wastage, other issues */
function usage(moves,id,A,moved,from){const res=[];const a=[{d:from||"",q:0,start:1},...A];for(let k=1;k<a.length;k++){const p=a[k-1],c=a[k];let inn=0,oth=0,rec=0;for(const m of moves){if(m.cnt||!(m.date<=c.d)||!(p.start||m.date>p.d))continue;for(const l of m.lines||[]){if(l.item!==id||(moved&&moved(m,l)))continue;const q=+l.qty||0;if(m.type==="purchase"||(m.type==="adjust"&&q>0))inn+=q;else if(m.rcp)rec+=Math.abs(q);else oth+=Math.abs(q)}}
    res.push({from:p.start?"":p.d,to:c.d,first:!!p.start,actual:p.q+inn-oth-c.q,recipe:rec})}return res}
/* one bill line against the stock line booked from it: null when fine, else {suggest,why}. Lines whose amounts do not agree are not the same line. */
const famOf=n=>F.find(f=>isItem(f,n));
function lineIssue(l,s,it){const q=+s.qty,val=q*(+s.rate||0),n=+l.qty||1;if(![l.total,l.taxable].some(t=>t>0&&Math.abs(val-t)<=Math.max(1.5,t*0.06)))return null;const why=[];let suggest="";const p=pack(l.desc),u=String(it.unit||"").toUpperCase();
  const a=famOf(l.desc),b=famOf(it.name);if(a&&b&&a!==b){why.push("booked on another item");suggest=l.desc}
  if((u==="KG"||u==="LTR")&&p){const ex=p.amt/1000*n;if(q/ex>1.6||q/ex<0.6){why.push("quantity");suggest+=(suggest?" · ":"")+(Math.round(ex*1000)/1000)+(p.base==="g"?" KG":" LTR")}}
  else if(u==="PCS"&&Math.abs(q-n)>0.001&&!/pack of|\/pc|pcs/i.test(l.desc)){why.push("quantity");suggest+=(suggest?" · ":"")+n+" PCS"}
  return why.length?{why:why.join(", "),suggest}:null}
/* bill lines "Plain Puri*4|Masala Tea*2" */
const packBill=rows=>rows.map(r=>String(r[0]).replace(/[|*]/g," ").trim()+"*"+(Math.round(r[1]*1000)/1000)).join("|");
const readBill=s=>String(s||"").split("|").filter(Boolean).map(x=>{const i=x.lastIndexOf("*");return [x.slice(0,i),+x.slice(i+1)||1]});
/* Petpooja "Item Wise Report With Bill No." → {month: {bill: "item*qty|…"}}; null when it is another file */
function parseReport(rows){const hi=rows.findIndex(r=>r.some(c=>/^invoice\s*no/i.test(String(c||"").trim()))&&r.some(c=>/^qty/i.test(String(c||"").trim()))&&r.some(c=>/^item/i.test(String(c||"").trim())));if(hi<0)return null;
  const h=rows[hi].map(c=>String(c||"").trim());const ix=re=>h.findIndex(c=>re.test(c));const iD=ix(/^date/i),iN=ix(/^invoice/i),iI=ix(/^item/i),iQ=ix(/^qty/i),iV=ix(/^variation/i);const by={};let n=0,qty=0;
  for(const r of rows.slice(hi+1)){let d=String(r[iD]||"").trim();const no=String(r[iN]??"").trim(),q=parseFloat(String(r[iQ]).replace(/,/g,"")),it=String(r[iI]||"").trim();const m=d.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);if(m)d=`${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`;d=d.slice(0,10);
    if(!/^\d{4}-\d\d-\d\d$/.test(d)||!no||!it||!(q>0))continue;const v=iV>=0?String(r[iV]||"").trim():"";const k=((by[d.slice(0,7)]??={})[no]??=[]);const nm=v?it+" ["+v+"]":it;const e=k.find(x=>x[0]===nm);if(e)e[1]+=q;else k.push([nm,q]);n++;qty+=q}
  if(!n)return null;for(const m of Object.values(by))for(const k of Object.keys(m))m[k]=packBill(m[k]);return {by,n,qty}}
/* fizzy drinks: a bottle leaves the stock whole on the day it is opened; later serves use the open one until it is `days` old, then the rest is flat wastage.
   st = {ml (left in the open bottle), day, flat:[{d,ml}]}; take() opens a new bottle and gives its size, 0 when none is left. Returns what could not be served. */
const dayNo=d=>Date.parse(d)/864e5;
function goFlat(st,d,days){if(st.ml>1e-6&&dayNo(d)-dayNo(st.day)>=days){(st.flat??=[]).push({d:st.day,ml:st.ml,...(st.item?{i:st.item}:{})});st.ml=0}return st}
function pour(st,d,amt,days,take){goFlat(st,d,days);let left=amt;for(;;){const u=Math.min(left,st.ml||0);st.ml=(st.ml||0)-u;left-=u;if(left<=1e-6)return 0;const b=take();if(!(b>0))return left;st.ml=b;st.day=d}}
const api={pour,goFlat,lineIssue,guess,countDiffs,anchorsOf,usage,F,ingFam,isItem,pack,units,factor,ledger,packBill,readBill,parseReport};
if(typeof window==="undefined")module.exports=api;else window.STOCKFAM=api;
})();
