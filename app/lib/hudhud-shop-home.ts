/** The marketplace homepage offers the complete supported category list, not
 * an invented inventory. Only three featured lanes initially claim existing
 * retailer-search budget; other categories run when deliberately selected. */
export const SHOP_HOME_CATEGORIES=[
 {label:"Prayer mats",query:"prayer mats",group:"Worship"},
 {label:"Qur’an",query:"Quran",group:"Worship"},
 {label:"Hijabs",query:"hijabs",group:"Style"},
 {label:"Qur’an stands",query:"Quran stands",group:"Worship"},
 {label:"Prayer beads",query:"prayer beads",group:"Worship"},
 {label:"Prayer clothing",query:"prayer clothing",group:"Worship"},
 {label:"Islamic books",query:"Islamic books",group:"Learning"},
 {label:"Learning & toys",query:"Islamic learning toys",group:"Learning"},
 {label:"Gifts",query:"Islamic gifts",group:"Home"},
 {label:"Abayas",query:"abayas",group:"Style"},
 {label:"Niqabs",query:"niqabs",group:"Style"},
 {label:"Thobes",query:"thobes",group:"Style"},
 {label:"Kufis",query:"kufis",group:"Style"},
 {label:"Modest fashion",query:"modest fashion",group:"Style"},
 {label:"Islamic decor",query:"Islamic decor",group:"Home"},
 {label:"Palestine",query:"Palestine",group:"Home"},
 {label:"Jerusalem",query:"Jerusalem",group:"Home"}
] as const;
export const SHOP_HOME_FEATURED=SHOP_HOME_CATEGORIES.slice(0,3);
export type ShopHomeCategory=typeof SHOP_HOME_CATEGORIES[number];

/** Standalone shelves are loaded near the viewport. Embedded Home stays compact. */
export const SHOP_STOREFRONT_FEATURED=[0,2,1,9,7,14].map(index=>SHOP_HOME_CATEGORIES[index]);
export const SHOP_STOREFRONT_LAYOUTS=["showcase","grid","rail","grid","rail","grid"] as const;

/** Public listing identity only; the detail matches the moderated feed and
 * never fetches or navigates directly to an untrusted route parameter. */
export type HomeShopProductSelection={category:string;productUrl:string};
function validHomeShopProductUrl(value:string){
 if(!value||value.length>2048)return false;
 try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password&&!url.port}
 catch{return false}
}
export function homeShopProductHref(category:string,productUrl:string){
 if(!SHOP_HOME_CATEGORIES.some(item=>item.query===category)||!validHomeShopProductUrl(productUrl))return null;
 return "/shop?"+new URLSearchParams({category,product:productUrl}).toString();
}
export function readHomeShopProductSelection(params:URLSearchParams):HomeShopProductSelection|null{
 const category=params.get("category")||"",productUrl=params.get("product")||"";
 return homeShopProductHref(category,productUrl)?{category,productUrl}:null;
}

// Listing-check timestamps are not product release dates. Compare only
// current USD prices; never manufacture popularity, discounts or inventory.
type HomeShopListingFacts={productUrl:string;price:string|null;checkedAt:string};
export type HomeShopOrder="newest"|"price";
export function homeShopUsdPrice(product:HomeShopListingFacts,now=Date.now()):number|null{
 const checked=Date.parse(product.checkedAt);
 if(!Number.isFinite(checked)||checked>now||now-checked>1_800_000||
  !product.price||!/^USD \d{1,7}(?:\.\d{1,3})?$/.test(product.price))return null;
 return Number(product.price.slice(4));
}
export function homeShopDiscoveryLanes<T extends HomeShopListingFacts>(products:readonly T[],order:HomeShopOrder,now=Date.now()){
 const seen=new Set<string>();
 const unique=products.filter(product=>{if(!product||typeof product.productUrl!=="string"||!product.productUrl||seen.has(product.productUrl))return false;seen.add(product.productUrl);return true});
 const timestamp=(p:T)=>{const t=Date.parse(p.checkedAt);return Number.isFinite(t)&&t<=now?t:-Infinity};
 const ranked=[...unique].sort((a,b)=>{
  if(order==="price"){
   const pa=homeShopUsdPrice(a,now),pb=homeShopUsdPrice(b,now);
   if(pa!==null&&pb!==null&&pa!==pb)return pa-pb;
   if(pa===null&&pb!==null)return 1;
   if(pa!==null&&pb===null)return -1;
  }
  return timestamp(b)-timestamp(a)||0;
 });
 const newest=ranked.slice(0,Math.min(5,Math.ceil(ranked.length/2)));
 const used=new Set(newest.map(item=>item.productUrl));
 const hottest=unique.filter(item=>!used.has(item.productUrl)).slice(0,5);
 return {newest,hottest};
}
export const HOME_SHOP_INTERESTS=["Worship","Style","Learning","Home"] as const;
export type HomeShopInterest=typeof HOME_SHOP_INTERESTS[number];
export function homeShopInterestOrder<T extends {group:string}>(items:readonly T[],interests:readonly string[]){
 const accepted=new Set(interests.filter(value=>HOME_SHOP_INTERESTS.some(group=>group===value)));
 return [...items].sort((a,b)=>Number(accepted.has(b.group))-Number(accepted.has(a.group)));
}
