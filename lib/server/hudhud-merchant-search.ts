import {comparisonKey,hudHudShoppingIntent,productCategory,relevantListing,shoppingBudget,priceMatchesShoppingBudget,type HudHudShopProduct} from "../../app/lib/hudhud-shopping-intent.ts";
import {findMerchantLinks} from "./hudhud-openai-intelligence.ts";
import {moderateHudHudPublicImages} from "./hudhud-family-image-moderation.ts";
import {hudHudFamilyPhotoMetadataAllowed} from "../../app/lib/hudhud-family-visual-safety.ts";
import {approvedShopProductVideo} from "../../app/lib/one-shop-media.mjs";

// Public catalogue and product pages only. No checkout endpoints, tracking
// parameters, referral codes, user-provided hosts or search snippet prices.
const stores={
 "www.hautehijab.com":"Haute Hijab",
 "veiled.com":"Veiled",
 "www.islamicplace.com":"The Islamic Place",
 "furqaanbookstore.com":"Furqaan Bookstore",
 "darussalamus.com":"Darussalam US",
 "handmadepalestine.com":"Handmade Palestine",
 "www.mybatua.com":"MyBatua",
 "www.mymodefa.com":"Modefa",
 "www.learningroots.us":"Learning Roots USA",
 "www.mysalahmat.com":"My Salah Mat"
} as const;
type Store=keyof typeof stores;
const place="www.islamicplace.com";
const modefa="www.mymodefa.com",learning="www.learningroots.us",salah="www.mysalahmat.com";
function retailersFor(subject:string):Store[]{
 switch(productCategory(subject)){
  case "hijab":return ["www.hautehijab.com","veiled.com"];
  case "abaya":case "modest fashion":return ["veiled.com","www.mybatua.com",modefa];
  case "Islamic book":return ["furqaanbookstore.com","darussalamus.com",learning];
  case "Quran":return ["furqaanbookstore.com","darussalamus.com",place];
  case "Jerusalem":case "Palestine":return ["handmadepalestine.com",place];
  case "niqab":return [place,"www.mybatua.com"];
  case "thobe":return [place,modefa,"www.mybatua.com"];
  case "kufi":return [place,modefa];
  case "prayer mat":return [modefa,salah,place];
  case "Quran stand":case "prayer beads":return [modefa,place,"furqaanbookstore.com"];
  case "prayer clothing":return [modefa,"www.mybatua.com",place];
  case "Islamic learning":return [learning,salah,"furqaanbookstore.com"];
  case "Islamic gift":case "Islamic decor":return [modefa,"handmadepalestine.com",place];
  default:return [place,"furqaanbookstore.com"];
 }
}
// Retailers use different names for the same physical category. At most two
// public, canonical queries per store; no raw speech or personal information.
function discoveryQueries(subject:string){
 const category=productCategory(subject);
 if(category==="Islamic learning"&&/\barabic\b/i.test(subject))
  return [subject.replace(category,"flashcards"),subject.replace(category,"alphabet")];
 const aliases:Record<string,string[]>={
  "prayer mat":["prayer mat","prayer rug"],
  "Quran stand":["Quran stand","rahle"],
  "prayer beads":["prayer beads","tasbih"],
  "prayer clothing":["prayer dress","prayer outfit"],
  "Islamic learning":["game","activity book"],
  "Islamic gift":["gift set","gift box"],
  "Islamic decor":["Islamic decor","Islamic wall art"]
 };
 return category&&aliases[category]?aliases[category].map(alias=>subject.replace(category,alias)):[subject];
}
export function productLink(value:string,allowed:readonly string[]){
 try{
  if(!value||value.length>600||/[\\\s]/.test(value))return null;
  const u=new URL(value);
  if(u.protocol!=="https:"||u.username||u.password||u.port||
   !Object.hasOwn(stores,u.hostname)||!allowed.includes(u.hostname))return null;
  const product=u.pathname.match(/^\/(?:collections\/[a-z0-9-]+\/)?(products\/[a-z0-9][a-z0-9_-]{0,155})\/?$/i);
  return product?u.origin+"/"+product[1]:null;
 }catch{return null}
}
async function readPublic(url:string,signal:AbortSignal,max:number){
 try{
  const r=await fetch(url,{signal,redirect:"error",credentials:"omit",cache:"no-store",
   headers:{Accept:"text/html,application/json","User-Agent":"1MuslimLive-HudHud/6.0 (+https://1muslim.live)"}});
  if(!r.ok||!r.body||!/^(?:text\/html|application\/json)/i.test(r.headers.get("content-type")||"")||
     /no(?:index|imageindex|snippet)/i.test(r.headers.get("x-robots-tag")||"")){
   await r.body?.cancel();return "";
  }
  const reader=r.body.getReader(),decoder=new TextDecoder();
  let size=0,text="";
  try{
   while(size<max){
    const {done,value}=await reader.read();
    if(done)break;
    text+=decoder.decode(value.subarray(0,max-size),{stream:true});
    size+=value.length;
   }
  }finally{await reader.cancel()}
  return text;
 }catch{return ""}
}
export type ShopFeaturedImage={url:string;width:number|null;height:number|null};
type SuggestHit={link:string;featured:ShopFeaturedImage|null};
function featuredFromSuggest(product:unknown):ShopFeaturedImage|null{
 if(!product||typeof product!=="object")return null;
 const row=product as {featured_image?:unknown;image?:unknown};
 const featured=row.featured_image&&typeof row.featured_image==="object"?row.featured_image as {url?:unknown;width?:unknown;height?:unknown}:null;
 const url=typeof featured?.url==="string"?featured.url:typeof row.image==="string"?row.image:null;
 if(!url)return null;
 const width=Number(featured?.width),height=Number(featured?.height);
 return {url,width:Number.isFinite(width)&&width>0?width:null,height:Number.isFinite(height)&&height>0?height:null};
}
async function suggestions(host:Store,query:string,subject:string,signal:AbortSignal):Promise<SuggestHit[]>{
 const endpoint=new URL("https://"+host+"/search/suggest.json");
 endpoint.search=new URLSearchParams({q:query,"resources[type]":"product","resources[limit]":"8","resources[options][unavailable_products]":"last"}).toString();
 try{
  const data=JSON.parse(await readPublic(endpoint.href,signal,256_000));
  const matches=data?.resources?.results?.products;
  if(!Array.isArray(matches))return [];
  return matches.flatMap(p=>{
   if(typeof p?.title!=="string"||!relevantListing(p.title,subject)||typeof p.handle!=="string")return [];
   const link=productLink("https://"+host+"/products/"+p.handle,[host]);
   return link?[{link,featured:featuredFromSuggest(p)}]:[];
  });
 }catch{return []}
}
const unescapeText=(s:string)=>s.replace(/&(?:amp|quot|#39|apos|gt|lt|nbsp);/gi,v=>
 ({"&amp;":"&","&quot;":'"',"&#39;":"'","&apos;":"'","&gt;":">","&lt;":"<","&nbsp;":" "}[v.toLowerCase()]||" ")).trim();
function metadata(html:string){
 const tags=new Map<string,string>();
 for(const node of html.matchAll(/<meta\s[^>]{1,4096}>/gi)){
  const attrs=new Map<string,string>();
  for(const m of node[0].matchAll(/\s(property|name|content)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi))
   attrs.set(m[1].toLowerCase(),unescapeText(m[2]??m[3]));
  const name=(attrs.get("property")||attrs.get("name"))?.toLowerCase();
  if(name&&!tags.has(name))tags.set(name,attrs.get("content")||"");
 }
 return (key:string)=>tags.get(key)||"";
}
/** Card photos are shown around 180-240 CSS px. Request a 960px CDN width
 * so 2x/3x screens stay sharp without downloading the original master. */
export const SHOP_CARD_IMAGE_WIDTH=960;
export const SHOP_MIN_IMAGE_SIDE=400;
function listingImage(raw:string,host:Store){
 try{
  const u=new URL(raw,"https://"+host);
  // A merchant-published link preview belongs only to this attributed card.
  if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash||u.href.length>1500||
   !((u.hostname===host&&u.pathname.startsWith("/cdn/shop/"))||
    (u.hostname==="cdn.shopify.com"&&u.pathname.startsWith("/s/files/")))||
   !/\.(?:jpe?g|webp|png|avif)$/i.test(u.pathname)||
   Array.from(u.searchParams.keys()).some(k=>!["v","width","height","crop","format"].includes(k)))return null;
  const requested=Number(u.searchParams.get("width")||"");
  if(!Number.isFinite(requested)||requested<800)u.searchParams.set("width",String(SHOP_CARD_IMAGE_WIDTH));
  else if(requested>1000)u.searchParams.set("width","1000");
  const height=Number(u.searchParams.get("height")||"");
  // A tiny explicit height would crop the sharper width request.
  if(Number.isFinite(height)&&height>0&&height<SHOP_MIN_IMAGE_SIDE)u.searchParams.delete("height");
  return u.href.length>1500?null:u.href;
 }catch{return null}
}
function knownImageSide(width:unknown,height:unknown){
 const w=Number(width),h=Number(height);
 if(Number.isFinite(w)&&w>0&&Number.isFinite(h)&&h>0)return Math.min(w,h);
 if(Number.isFinite(w)&&w>0)return w;
 if(Number.isFinite(h)&&h>0)return h;
 return null;
}
function imageVersion(url:string|null){
 if(!url)return null;
 try{return new URL(url).searchParams.get("v")}catch{return null}
}
function usableListingImage(raw:string|null|undefined,host:Store,width:unknown,height:unknown){
 if(!raw)return null;
 const side=knownImageSide(width,height);
 if(side!==null&&side<SHOP_MIN_IMAGE_SIDE)return null;
 return listingImage(raw,host);
}
/** Prefer the current Shopify catalog image when it is larger, or when the
 * Open Graph URL is missing, tiny, or carrying an older cache-buster. */
export function chooseShopListingImage(ogUrl:string,ogWidth:unknown,ogHeight:unknown,featured:ShopFeaturedImage|null|undefined,host:Store){
 const og=usableListingImage(ogUrl,host,ogWidth,ogHeight);
 const featuredImage=featured?usableListingImage(featured.url,host,featured.width,featured.height):null;
 if(!featuredImage)return og;
 if(!og)return featuredImage;
 const ogSide=knownImageSide(ogWidth,ogHeight),featuredSide=knownImageSide(featured?.width,featured?.height);
 if(featuredSide!==null&&(ogSide===null||featuredSide>ogSide))return featuredImage;
 const ogVersion=imageVersion(og),featuredVersion=imageVersion(featuredImage);
 if(featuredVersion&&ogVersion&&featuredVersion!==ogVersion&&(featuredSide===null||ogSide===null||featuredSide>=ogSide))
  return featuredImage;
 return og;
}
function verifiedPrice(amount:unknown,currency:unknown){
 const n=String(amount);
 if(!/^\d{1,7}(?:\.\d{1,3})?$/.test(n)||typeof currency!=="string"||!/^([A-Z]{3})$/.test(currency))return null;
 if(!Intl.supportedValuesOf("currency").includes(currency))return null;
 const digits=new Intl.NumberFormat("en",{style:"currency",currency}).resolvedOptions().minimumFractionDigits??2;
 // A JSON number loses insignificant zeroes. Compare its exact value with
 // the page meta tag without rounding a more precise merchant price.
 const fraction=(n.split(".")[1]||"").replace(/0+$/,"");
 return currency+" "+Number(n).toFixed(Math.max(digits,fraction.length));
}
type Offer={price?:unknown;priceCurrency?:unknown;availability?:unknown;url?:unknown;gtin?:unknown;gtin13?:unknown};
function offers(html:string,link:string){
 const out:Offer[]=[];
 for(const script of html.matchAll(/<script\b[^>]{0,512}type=["']application\/ld\+json["'][^>]{0,512}>([\s\S]*?)<\/script>/gi)){
  try{
   const raw=JSON.parse(script[1]);
   const rows=Array.isArray(raw)?raw:raw?.["@graph"]||[raw];
   if(!Array.isArray(rows))continue;
   for(const item of rows){
    if(item?.["@type"]!=="Product"||!item.offers)continue;
    const matches=(s:unknown)=>{
     if(!s)return true;
     const u=new URL(String(s),link);
     return productLink(u.href,[new URL(link).hostname])===link;
    };
    if(!matches(item.url))continue;
    for(const o of Array.isArray(item.offers)?item.offers:[item.offers]){
     if(o?.["@type"]!=="Offer"||!matches(o.url))continue;
     out.push({...o,gtin:o.gtin||o.gtin13||item.gtin||item.gtin13});
    }
   }
  }catch{continue}
 }
 return out;
}
export function productPreview(html:string,link:string,subject:string,featured?:ShopFeaturedImage|null):HudHudShopProduct|null{
 if(!html||productLink(link,retailersFor(subject))!==link)return null;
 const host=new URL(link).hostname as Store,merchant=stores[host];
 const tag=metadata(html),title=tag("og:title").replace(/\s+/g," ");
 if(!relevantListing(title,subject)||!/^(?:og:)?product(?:\.item)?$/i.test(tag("og:type"))||
  productLink(tag("og:url"),[host])!==link||/no(?:index|imageindex|snippet)/i.test(tag("robots")))return null;
 const imageUrl=chooseShopListingImage(tag("og:image:secure_url")||tag("og:image"),tag("og:image:width"),tag("og:image:height"),featured,host);
 if(!hudHudFamilyPhotoMetadataAllowed({title,pageUrl:link,imageUrl,source:merchant}))return null;
 const rows=offers(html,link);
 // Mixed prices/variants have no single definitive price. Never pick a
 // cheaper variant, invent a currency, or infer stock from a price.
 const unique=new Set(rows.map(o=>verifiedPrice(o.price,o.priceCurrency)));
 const pagePrice=verifiedPrice(tag("product:price:amount")||tag("og:price:amount"),tag("product:price:currency")||tag("og:price:currency"));
 const price=unique.size===0?pagePrice:unique.size===1&&(!pagePrice||unique.has(pagePrice))?[...unique][0]:null;
 if(!priceMatchesShoppingBudget(price,subject))return null;
 const status=rows.map(o=>String(o.availability||"").split("/").pop()?.toLowerCase());
 if(!status.length)status.push(tag("product:availability").toLowerCase().replace(/ /g,""));
 const availability=status.includes("instock")?"In stock":status.every(s=>s==="outofstock")?"Out of stock":status.every(s=>s==="preorder")?"Preorder":null;
 let reviewed:unknown=null;
 try{reviewed=JSON.parse(process.env.ONESHOP_REVIEWED_PRODUCT_VIDEOS||"null")}catch{}
 const videoUrl=approvedShopProductVideo(tag("og:video:secure_url")||tag("og:video:url")||tag("og:video"),link,reviewed);
 return {title,merchant,productUrl:link,imageUrl,videoUrl,price,availability,checkedAt:new Date().toISOString(),
  comparison:comparisonKey(title,subject,merchant,rows.length===1?rows[0].gtin:null)};
}

async function lookup(subject:string){
 const hosts=retailersFor(subject),start=Date.now();
 const budget=shoppingBudget(subject);
 // Store autocomplete matches names, not natural-language price conditions.
 // Verify the original ceiling on each product page before showing a card.
 const discoverySubject=budget?.subject||subject;
 const source=AbortSignal.timeout(6200),discovery=AbortSignal.timeout(4900);
 const seen=new Set<string>();
 const perStore=new Map<string,number>();
 const featuredByLink=new Map<string,ShopFeaturedImage>();
 const check=async (href:string)=>{
  const link=productLink(href,hosts);
  if(!link||seen.has(link)||seen.size>=9)return null;
  const host=new URL(link).hostname,count=perStore.get(host)||0;
  // Reserve room for each relevant merchant even when a fast discovery
  // source returns many links from one store. Nine page reads maximum.
  if(count>=3)return null;
  seen.add(link);
  perStore.set(host,count+1);
  return productPreview(await readPublic(link,source,1_250_000),link,subject,featuredByLink.get(link)||null);
 };
 const groups=await Promise.all([
  ...hosts.map(async host=>{
   const hits=(await Promise.all(discoveryQueries(discoverySubject)
    .map(query=>suggestions(host,query,discoverySubject,discovery)))).flat();
   for(const hit of hits)if(hit.featured&&!featuredByLink.has(hit.link))featuredByLink.set(hit.link,hit.featured);
   const links=hits.map(hit=>hit.link);
   // A direct, known listing may still be checked if autocomplete is
   // unavailable. Its current page must pass precisely the same checks.
   if(host==="www.hautehijab.com")links.push("https://www.hautehijab.com/products/premium-jersey-hijab-jet-black",
    "https://www.hautehijab.com/products/everyday-chiffon-hijab-black");
   if(host==="veiled.com"&&productCategory(subject)==="abaya")links.push("https://veiled.com/products/signature-open-abaya-black");
   return Promise.all([...new Set(links)].slice(0,3).map(check));
  }),
  findMerchantLinks(subject,hosts,discovery).then(links=>Promise.all(links.slice(0,12).map(check))).catch(()=>[])
 ]);
 const products=groups.flat().filter((p):p is HudHudShopProduct=>!!p);
 const images=products.flatMap(p=>p.imageUrl?[{title:p.title,pageUrl:p.productUrl,imageUrl:p.imageUrl,
  thumbnailUrl:p.imageUrl,source:p.merchant}]:[]);
 const accepted=new Set((await moderateHudHudPublicImages(images)).map(p=>p.imageUrl));
 const result=products.map(p=>({...p,imageUrl:p.imageUrl&&accepted.has(p.imageUrl)?p.imageUrl:null}));
 const score=(p:HudHudShopProduct)=>(p.imageUrl?4:0)+(p.price?2:0)+(p.availability==="In stock"?1:p.availability==="Out of stock"?-8:0);
 console.info("[HH60] shop",JSON.stringify({checked:seen.size,verified:products.length,images:accepted.size,
  priced:result.filter(p=>p.price).length,ms:Date.now()-start}));
 return result.sort((a,b)=>score(b)-score(a));
}
const cache=new Map<string,{expires:number;products:HudHudShopProduct[]}>();
const pending=new Map<string,Promise<HudHudShopProduct[]>>();
export function merchantProducts(subject:string){
 if(hudHudShoppingIntent("shop for "+subject)!==subject)return Promise.resolve([]);
 const hit=cache.get(subject);
 if(hit&&hit.expires>Date.now())return Promise.resolve(hit.products);
 const active=pending.get(subject);
 if(active)return active;
 const task=lookup(subject).then(products=>{
  if(cache.size>=60)cache.delete(cache.keys().next().value!);
  if(products.length)cache.set(subject,{products,expires:Date.now()+90_000});
  return products;
 }).finally(()=>pending.delete(subject));
 pending.set(subject,task);
 return task;
}
