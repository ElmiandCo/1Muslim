import {NextRequest,NextResponse} from "next/server";
import {claimSearchQuota} from "../../../../lib/server/search-api-quota";
import {hudHudIsCuratedIdleMotionSubject} from "../../../lib/hudhud-idle-motion-deck.mjs";
import {cachedHudHudPublicMotion,hudHudPublicMotionQuery,searchHudHudPublicMotion}
 from "../../../../lib/server/hudhud-public-motion";

export const runtime="nodejs";
export const dynamic="force-dynamic";
/** A public, bounded topic only. Never send transcriptions, PII, or private
 * questions to external video/GIF providers. All API keys stay server-side. */
export async function GET(req:NextRequest){
 const topic=hudHudPublicMotionQuery(req.nextUrl.searchParams.get("q")||"");
 if(!topic)return NextResponse.json({motion:null},
  {headers:{"Cache-Control":"private, no-store"}});
 const cached=cachedHudHudPublicMotion(topic);
 if(cached!==undefined)return NextResponse.json({motion:cached},{
  headers:{"Cache-Control":"public, max-age=0, s-maxage=40"}
 });
 // These fixed public Home subjects are editorial ambience, not user queries.
 // Do not spend a visitor's free search allowance during an idle reel.
 const curatedIdle=req.nextUrl.searchParams.get("idle")==="1"&&
  hudHudIsCuratedIdleMotionSubject(topic);
 if(!curatedIdle){
  const quota=await claimSearchQuota(req,"images");
  if(quota!=="allowed")return NextResponse.json({motion:null},{
   status:quota==="limited"?429:503,headers:{"Cache-Control":"no-store"}
  });
 }
 const motion=await searchHudHudPublicMotion(topic);
 return NextResponse.json({motion},{headers:{"Cache-Control":"public, max-age=0, s-maxage=40"}});
}
