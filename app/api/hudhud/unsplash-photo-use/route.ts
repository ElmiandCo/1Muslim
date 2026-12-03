import {NextRequest,NextResponse} from "next/server";
import {claimSearchQuota} from "../../../../lib/server/search-api-quota";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
/** Only the documented photo-specific Unsplash event endpoint is reachable.
 * This is NOT an arbitrary external URL fetcher or an image download proxy.
 */
export function safeUnsplashDownloadLocation(raw:unknown):string|null{
 if(typeof raw!=="string"||raw.length>1100)return null;
 try{
  const u=new URL(raw);
  if(u.protocol!=="https:"||u.hostname!=="api.unsplash.com"||u.port||u.username||u.password||
   !/^\/photos\/[A-Za-z0-9_-]{3,64}\/download$/.test(u.pathname)||u.hash)return null;
  // Preserve Unsplash's original ixid but reject unrelated URL parameters.
  if([...u.searchParams.keys()].some(key=>key!=="ixid"))return null;
  return u.href;
 }catch{return null}
}
export async function POST(req:NextRequest){
 const origin=req.headers.get("origin");
 if(origin&&origin!==req.nextUrl.origin)return NextResponse.json({error:"Invalid origin."},{status:403,headers});
 if(req.headers.get("content-type")?.split(";")[0].trim()!=="application/json")return NextResponse.json({error:"Invalid content type."},{status:415,headers});
 const size=Number(req.headers.get("content-length")||"0");
 if(!Number.isSafeInteger(size)||size>1400)return NextResponse.json({error:"Invalid request size."},{status:413,headers});
 let data:unknown;
 try{data=await req.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400,headers})}
 const body=data&&typeof data==="object"?data as Record<string,unknown>:{};
 const downloadLocation=safeUnsplashDownloadLocation(body.downloadLocation);
 if(!downloadLocation)return NextResponse.json({error:"Invalid Unsplash photo."},{status:400,headers});
 const key=process.env.UNSPLASH_ACCESS_KEY;
 if(!key)return NextResponse.json({error:"Unsplash API is not configured."},{status:503,headers});
 const quota=await claimSearchQuota(req,"unsplash");
 if(quota!=="allowed")return NextResponse.json({error:"Photo event limit reached."},{status:quota==="limited"?429:503,headers});
 try{
  const response=await fetch(downloadLocation,{headers:{"Accept":"application/json",
   "Accept-Version":"v1","Authorization":"Client-ID "+key},
   redirect:"error",cache:"no-store",signal:AbortSignal.timeout(3500)});
  if(!response.ok)return NextResponse.json({error:"Photo event unavailable."},{status:502,headers});
  // Track the event only; never return photo bytes or redirect to Unsplash.
  return NextResponse.json({tracked:true},{status:200,headers});
 }catch{return NextResponse.json({error:"Photo event unavailable."},{status:503,headers})}
}
