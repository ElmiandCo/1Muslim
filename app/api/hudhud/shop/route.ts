import {NextRequest,NextResponse} from "next/server";
import {hudHudShoppingIntent,hudHudShopRankedProducts} from "../../../lib/hudhud-shopping-intent";
import {searchWholeWeb,SearchProviderError} from "../../../../lib/server/one-muslim-web-search";
import {claimSearchQuota} from "../../../../lib/server/search-api-quota";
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
  const products=hudHudShopRankedProducts(results.results,subject);
  return NextResponse.json({subject,products,priceNote:"Final prices and checkout are controlled by the retailer.",partial:results.partial},{
   headers:{"Cache-Control":"private, max-age=0, must-revalidate"}});
 }catch(error){
  return NextResponse.json({error:error instanceof SearchProviderError?error.message:"Retailer lookup could not complete."},{
   status:error instanceof SearchProviderError?error.status:503,headers:{"Cache-Control":"no-store"}});
 }
}
