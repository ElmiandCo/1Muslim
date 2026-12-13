import {publicRevision} from "../../../../lib/server/hudhud-visual-releases";
import {rankedVisuals} from "../../../../lib/server/hudhud-visual-feedback";
import {searchTerm} from "../../../lib/hudhud-visual-training";
import { NextRequest, NextResponse } from "next/server";
import {claimSearchQuota,type ImageQuotaCapture} from "../../../../lib/server/search-api-quota";
import {IMAGE_QUOTA_CODE,imageQuotaMessage} from "../../../lib/hudhud-image-quota-notice";
import { normalizeQuery, SearchProviderError } from "../../../../lib/server/one-muslim-web-search";
import { searchImages,cachedSearchImages } from "../../../../lib/server/one-muslim-image-search";
import {hudHudCellScienceQuery} from "../../../lib/hudhud-cell-science-media";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
  if(req.nextUrl.searchParams.has("revision")){
    try{return NextResponse.json({revision:await publicRevision()},{headers:{"Cache-Control":"private, no-store"}})}
    catch{return NextResponse.json({error:"Revision unavailable"},{status:503})}
  }
  const input=normalizeQuery(req.nextUrl.searchParams.get("q"));
  const query=searchTerm(input);
  if(query.length<2)return NextResponse.json({error:"Enter at least two characters."},{status:400});
  // Wikimedia Commons is a bounded licensed-media fallback when Brave is unavailable.
  // Serving a verified cached PUBLIC image search never calls Brave again;
  // do not charge the shared provider-request quota for this duplicate.
  // Exact biology terms are public, finite source labels. "First cell
  // reproducing" must not search the ambiguous literal word "cell".
  // The cache/quota applies to this same canonical query for all clients.
  const mediaQuery=hudHudCellScienceQuery(query)||query;
  const cached=cachedSearchImages(mediaQuery);
  if(cached){
   try{return NextResponse.json(await rankedVisuals(cached,input),{headers:{"Cache-Control":"private, no-store"}})}
   catch{return NextResponse.json({error:"Images unavailable."},{status:503,headers:{"Cache-Control":"no-store"}})}
  }
  const capture:ImageQuotaCapture={};
  const decision=await claimSearchQuota(req,"images",capture);
  if(decision!=="allowed"){
   const imageQuota=await capture.pending;
   const headers:Record<string,string>={"Cache-Control":"private, no-store"};
   if(imageQuota?.resetAt)headers["Retry-After"]=String(Math.max(1,Math.ceil((Date.parse(imageQuota.resetAt)-Date.now())/1000)));
   return NextResponse.json({
    error:imageQuota?imageQuotaMessage(imageQuota,"UTC"):decision==="limited"?"Too many image searches. Try again soon.":"Image search temporarily unavailable.",
    ...(imageQuota?{code:IMAGE_QUOTA_CODE,imageQuota}:{})
   },{status:decision==="limited"?429:503,headers});
  }
  try{
   // The reset lookup runs in parallel with the actual provider search; the
   // final permitted request can still return images and the cap notice.
   const [result,imageQuota]=await Promise.all([searchImages(mediaQuery).then(found=>rankedVisuals(found,input)),capture.pending]);
   return NextResponse.json({...result,...(imageQuota?{imageQuota}:{})},{headers:{"Cache-Control":"private, no-store"}});
  }catch(error){
   const imageQuota=await capture.pending;
   return NextResponse.json({error:error instanceof SearchProviderError?error.message:"Images unavailable.",
    ...(imageQuota?{imageQuota}:{})},{status:error instanceof SearchProviderError?error.status:503,headers:{"Cache-Control":"no-store"}});
  }
}
