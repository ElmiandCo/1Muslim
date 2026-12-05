import {NextRequest,NextResponse} from "next/server";
import {hudHudShoppingIntent,hudHudShopRankedProducts} from "../../../lib/hudhud-shopping-intent";
import {searchWholeWeb,SearchProviderError} from "../../../../lib/server/one-muslim-web-search";
import {claimSearchQuota} from "../../../../lib/server/search-api-quota";
import {moderateHudHudPublicImages} from "../../../../lib/server/hudhud-family-image-moderation";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
 const subject=hudHudShoppingIntent(req.nextUrl.searchParams.get("q")||"");
 if(!subject)return NextResponse.json({error:"Ask HudHud to shop for a product."},{status:400,headers:{"Cache-Control":"no-store"}});
 if(!process.env.BRAVE_SEARCH_API_KEY)return NextResponse.json({error:"Retailer search is temporarily unavailable."},{status:503});
 const quota=await claimSearchQuota(req,"web");
 if(quota!=="allowed")return NextResponse.json({error:quota==="limited"?"Please try shopping again shortly.":"Product search is unavailable."},{status:quota==="limited"?429:503,headers:{"Cache-Control":"no-store"}});
 try{
  const results=await searchWholeWeb(subject+" buy price online","web");
  const listed=hudHudShopRankedProducts(results.results,subject);
  // Product thumbnails are still third-party pictures. Reuse the existing
  // *actual pixel* family-safety moderation, not SafeSearch or title alone.
  // A missing key/timeout/failure gives a neutral icon, never unsafe pixels.
  const candidates=listed.filter(p=>p.imageUrl).slice(0,6).map(p=>({
   title:p.title,pageUrl:p.productUrl,imageUrl:p.imageUrl!,
   thumbnailUrl:p.imageUrl!,source:p.merchant
  }));
  const approved=candidates.length?await moderateHudHudPublicImages(candidates):[];
  const safe=new Set(approved.map(p=>p.imageUrl));
  const products=listed.map(p=>({...p,imageUrl:p.imageUrl&&safe.has(p.imageUrl)?p.imageUrl:null}));
  return NextResponse.json({subject,products,priceNote:"Final prices and checkout are controlled by the retailer.",partial:results.partial},{
   headers:{"Cache-Control":"private, max-age=0, must-revalidate"}});
 }catch(error){
  return NextResponse.json({error:error instanceof SearchProviderError?error.message:"Retailer lookup could not complete."},{
   status:error instanceof SearchProviderError?error.status:503,headers:{"Cache-Control":"no-store"}});
 }
}
