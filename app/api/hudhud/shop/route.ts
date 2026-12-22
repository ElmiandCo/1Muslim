import {NextRequest,NextResponse} from "next/server";
import {unstable_cache} from "next/cache";
import {hudHudShoppingIntent} from "../../../lib/hudhud-shopping-intent";
import {SHOP_HOME_CATEGORIES} from "../../../lib/hudhud-shop-home";
import {GUEST_MAINTENANCE} from "../../../lib/guest-maintenance";
import {approvedShopProductVideo} from "../../../lib/one-shop-media.mjs";
import {merchantProducts} from "../../../../lib/server/hudhud-merchant-search";
import {claimSearchQuota} from "../../../../lib/server/search-api-quota";

export const runtime="nodejs";
export const maxDuration=30;
const headers={"Cache-Control":"private, no-store"};
const publicCategories=new Set(SHOP_HOME_CATEGORIES.map(c=>hudHudShoppingIntent("shop for "+c.query)).filter(Boolean));
class LookupFailure extends Error{
 constructor(readonly status:number){super("Shop lookup "+status)}
}
export async function GET(req:NextRequest){
 const subject=hudHudShoppingIntent(req.nextUrl.searchParams.get("q")||"");
 if(!subject)return NextResponse.json({error:"Ask to shop for an item."},{status:400,headers});
 if(GUEST_MAINTENANCE||process.env.HUDHUD_SHOP==="off")return NextResponse.json({error:"Shop unavailable."},{status:503,headers});
 // Next wraps the incoming request with a proxy that rejects headers access
 // inside unstable_cache. Snapshot only the quota inputs before entering it;
 // never cache cookies, credentials, a visitor identity, or the raw query.
 const quotaHeaders=new Headers();
 for(const name of ["x-vercel-forwarded-for","x-real-ip","x-forwarded-for"]){
  const value=req.headers.get(name);
  if(value!==null)quotaHeaders.set(name,value);
 }
 const quotaRequest=new NextRequest(req.nextUrl.origin+"/api/hudhud/shop",{headers:quotaHeaders});
 const fresh=async()=>{
  const quota=await claimSearchQuota(quotaRequest,"shop");
  if(quota!=="allowed"){console.info("[1SHOP] quota",quota);throw new LookupFailure(quota==="limited"?429:503)}
  return merchantProducts(subject);
 };
 try{
  // Cache only fixed, public category results, never arbitrary user queries or
  // identities. Cold reads and refreshes still claim the existing search quota.
  const products=publicCategories.has(subject)?await unstable_cache(async()=>{
   const found=await fresh();
   if(!found.length)throw new LookupFailure(200);
   return found;
  },["1shop-public-category-v1",subject],{revalidate:1800})():await fresh();
  const now=Date.now();
  let reviewed:unknown=null;
  try{reviewed=JSON.parse(process.env.ONESHOP_REVIEWED_PRODUCT_VIDEOS||"null")}catch{}
  // A failed refresh can retain verified listings, but not indefinitely or
  // with outdated price/stock claims. Recheck video approval on every reply.
  const current=products.filter(p=>{const age=now-Date.parse(p.checkedAt);return Number.isFinite(age)&&age<86_400_000}).map(p=>{
   const stale=now-Date.parse(p.checkedAt)>1_800_000;
   return {...p,price:stale?null:p.price,availability:stale?null:p.availability,
    videoUrl:approvedShopProductVideo(p.videoUrl,p.productUrl,reviewed)};
  });
  if(products.length&&!current.length)throw new LookupFailure(503);
  return NextResponse.json({subject,products:current},{headers});
 }catch(error){
  const status=error instanceof LookupFailure?error.status:503;
  if(status===200)return NextResponse.json({subject,products:[]},{headers});
  if(status!==429)console.info("[1SHOP] lookup unavailable",status);
  return NextResponse.json({error:status===429?"Live shopping search limit reached. Try again later.":"Store search is temporarily unavailable."},{status,headers});
 }
}
