import {NextRequest,NextResponse} from "next/server";
import {hudHudShoppingIntent} from "../../../lib/hudhud-shopping-intent";
import {merchantProducts} from "../../../../lib/server/hudhud-merchant-search";
import {claimSearchQuota} from "../../../../lib/server/search-api-quota";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
export async function GET(req:NextRequest){
 const subject=hudHudShoppingIntent(req.nextUrl.searchParams.get("q")||"");
 if(!subject)return NextResponse.json({error:"Ask to shop for an item."},{status:400,headers});
 if(process.env.HUDHUD_SHOP==="off")return NextResponse.json({error:"Shop unavailable."},{status:503,headers});
 const quota=await claimSearchQuota(req,"shop");
 if(quota!=="allowed")return NextResponse.json({error:"Try shopping again shortly."},{status:quota==="limited"?429:503,headers});
 try{
  return NextResponse.json({subject,products:await merchantProducts(subject)},{headers});
 }catch{return NextResponse.json({error:"Store search is unavailable."},{status:503,headers})}
}
