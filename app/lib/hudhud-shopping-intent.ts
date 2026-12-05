/** Source-bound shopping suggestions. Never invent a retailer, checkout,
 * price, inventory, product photo, or affiliate redirect. */
export type HudHudShopProduct={
 title:string;merchant:string;productUrl:string;imageUrl:string|null;
 price:string|null;source:string;
};
export type HudHudWebProduct={title:string;url:string;description:string;thumbnailUrl?:string};
const secret=/\b(?:my|our|private|password|account|medical|patient|address|phone\s+number|ssn|card\s+number)\b|@|\b\d{8,}\b/i;
const goods=/\b(?:headphones?|earbuds?|airpods?|iphones?|phones?|smartphones?|laptops?|computers?|macbooks?|tablets?|ipads?|monitors?|tvs?|televisions?|speakers?|cameras?|microphones?|shoes?|sneakers?|boots?|shirts?|jackets?|coats?|bags?|backpacks?|watches?|smartwatches?|keyboards?|mice|chargers?|appliances?|blenders?|vacuums?|coffee\s+makers?|consoles?|gamepads?|printers?)\b/i;
export function hudHudShoppingIntent(value:string):string|null{
 const text=String(value||"").trim().slice(0,180);
 if(text.length<5||secret.test(text)||/\b(?:no shopping|not shopping|don't shop)\b/i.test(text))return null;
 const directive=/^(?:hey\s+hud[\s-]?hud[,!]?\s*)?(?:please\s+)?(?:shop\s+for|shopping\s+for|buy|purchase|order|compare\s+prices\s+(?:for|on)|find\s+(?:me\s+)?(?:the\s+)?best\s+(?:price|deal)\s+(?:for|on)|where\s+can\s+i\s+(?:buy|purchase)|search\s+(?:for\s+)?products?\s+(?:for)?|show\s+me\s+(?:products?|deals?)\s+(?:for|on)?)\s*/i;
 const direct=text.match(directive);
 let candidate=direct?text.slice(direct[0].length):"";
 if(!direct){
  const find=text.match(/^(?:please\s+)?(?:find\s+(?:me\s+)?|show\s+me\s+)(.+)$/i);
  if(find&&goods.test(find[1]))candidate=find[1];
 }
 candidate=candidate.replace(/^(?:a|an|the|some|one|new|best|good)\s+/i,"")
  .replace(/\b(?:to\s+buy|for\s+sale|on\s+sale|please|for\s+me|online|near\s+me)\b.*$/i,"")
  .replace(/[?.!,]+$/g,"").trim().replace(/\s+/g," ");
 if(!candidate||candidate.length<3||candidate.length>95||secret.test(candidate)||
  /^(?:time|the idea|attention|something|anything|things?|it)$/i.test(candidate))return null;
 return candidate;
}
const stores=[
 ["Amazon",/^(?:www\.)?amazon\.com$/i,/\/(?:dp|gp\/product|gp\/aw\/d)\//i],
 ["Best Buy",/^(?:www\.)?bestbuy\.com$/i,/\/site\/.+/i],
 ["Walmart",/^(?:www\.)?walmart\.com$/i,/\/ip\//i],
 ["Target",/^(?:www\.)?target\.com$/i,/\/p\//i],
 ["Apple",/^(?:www\.)?apple\.com$/i,/\/shop\/buy-/i],
 ["Sony",/^(?:electronics\.)?sony\.com$/i,/\/(?:electronics|products)\//i],
 ["Bose",/^(?:www\.)?bose\.com$/i,/\/p\//i],
 ["Samsung",/^(?:www\.)?samsung\.com$/i,/\/(?:us\/(?:smartphones|televisions|home-appliances)|products)\//i],
 ["B&H",/^(?:www\.)?bhphotovideo\.com$/i,/\/c\/product\//i],
 ["Newegg",/^(?:www\.)?newegg\.com$/i,/\/p\//i],
 ["eBay",/^(?:www\.)?ebay\.com$/i,/\/itm\//i],
 ["Etsy",/^(?:www\.)?etsy\.com$/i,/\/listing\//i],
 ["Nike",/^(?:www\.)?nike\.com$/i,/\/t\//i],
 ["adidas",/^(?:www\.)?adidas\.com$/i,/\.html$/i]
] as const;
const tokens=(s:string)=>s.toLowerCase().match(/[a-z0-9]{2,}/g)||[];
const discard=new Set(["and","the","for","with","buy","new","shop","product","price","online","from","some","good","best","on","in","to","of"]);
export function hudHudShopFromWeb(item:HudHudWebProduct,subject:string):HudHudShopProduct|null{
 let url:URL;
 try{url=new URL(item.url)}catch{return null}
 if(url.protocol!=="https:"||url.username||url.password)return null;
 const merchant=stores.find(([,host,path])=>host.test(url.hostname)&&path.test(url.pathname));
 if(!merchant)return null;
 const title=String(item.title||"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,150);
 if(title.length<5||/\b(?:review|unboxing|guide|manual|support|returns|login|gift\s+card|coupon\s+codes?)\b/i.test(title))return null;
 const requested=tokens(subject).filter(x=>!discard.has(x));
 // Match the MODEL and major product terms, not a generic shared brand
 // word. For example, iPhone 16 Pro must not stand in for iPhone 17 Pro.
 const titleWords=tokens(title);
 const hits=requested.filter(x=>titleWords.some(y=>y===x||
  (x.length>=4&&y.length>=4&&(y.startsWith(x)||x.startsWith(y))))).length;
 if(!requested.length||hits<Math.max(1,Math.ceil(requested.length*.7)))return null;
 let imageUrl:string|null=null;
 try{const img=new URL(item.thumbnailUrl||"");if(img.protocol==="https:"&&!img.username&&!img.password)imageUrl=img.href}catch{}
 const description=String(item.description||"").slice(0,550);
 // Visible snippet prices may be stale; final prices always belong to store.
 const priceMatch=(title+" "+description).match(/(?:^|[\s:])\$\s?(\d{1,4}(?:,\d{3})*(?:\.\d{2})?)(?!\d)/);
 url.hash="";
 return {title,merchant:merchant[0],productUrl:url.href,imageUrl,
  price:priceMatch?"$"+priceMatch[1]:null,source:url.hostname};
}
export function hudHudShopRankedProducts(items:HudHudWebProduct[],subject:string):HudHudShopProduct[]{
 const products:HudHudShopProduct[]=[],seen=new Set<string>(),byStore=new Map<string,number>();
 for(const item of items){
  const product=hudHudShopFromWeb(item,subject);
  if(!product||seen.has(product.productUrl)||(byStore.get(product.merchant)||0)>=2)continue;
  seen.add(product.productUrl);
  byStore.set(product.merchant,(byStore.get(product.merchant)||0)+1);
  products.push(product);if(products.length>=9)break;
 }
 return products.sort((a,b)=>Number(Boolean(b.imageUrl))-Number(Boolean(a.imageUrl)));
}
