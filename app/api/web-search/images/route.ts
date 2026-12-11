import {publicRevision} from "../../../../lib/server/hudhud-visual-releases";
import {rankedVisuals} from "../../../../lib/server/hudhud-visual-feedback";
import {searchTerm} from "../../../lib/hudhud-visual-training";
import { NextRequest, NextResponse } from "next/server";
import {claimSearchQuota} from "../../../../lib/server/search-api-quota";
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
  const decision=await claimSearchQuota(req,"images");
  if(decision!=="allowed")return NextResponse.json({
    error:decision==="limited"?"Too many image searches. Try again soon.":"Image search temporarily unavailable."
  },{status:decision==="limited"?429:503});
  try{return NextResponse.json(await rankedVisuals(await searchImages(mediaQuery),input),{headers:{"Cache-Control":"private, no-store"}});}
  catch(error){return NextResponse.json({error:error instanceof SearchProviderError?error.message:"Images unavailable."},{status:error instanceof SearchProviderError?error.status:503,headers:{"Cache-Control":"no-store"}});}
}
