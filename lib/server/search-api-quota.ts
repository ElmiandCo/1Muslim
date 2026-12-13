/** Shared, fail-closed budget guard for public search APIs.
 * Uses an atomic Supabase RPC so every Vercel instance shares the same limits.
 * Client IPs are HMAC-hashed (never stored in plain text).
 */
import {createHmac} from "node:crypto";
import type {NextRequest} from "next/server";

export type SearchQuotaKind="web"|"images"|"summary"|"voice"|"unsplash"|"shop";
export type SearchQuotaDecision="allowed"|"limited"|"unavailable";
const policies:Record<SearchQuotaKind,{perVisitor:number;windowSeconds:number;globalDaily:number}>={
  shop:{perVisitor:8,windowSeconds:300,globalDaily:120},
  web:{perVisitor:30,windowSeconds:300,globalDaily:1500},
  images:{perVisitor:15,windowSeconds:300,globalDaily:400},
  unsplash:{perVisitor:20,windowSeconds:300,globalDaily:600},
  summary:{perVisitor:6,windowSeconds:900,globalDaily:100},
  voice:{perVisitor:22,windowSeconds:600,globalDaily:900}
};
async function claim(url:string,key:string,requestKey:string,max:number,seconds:number,timeout=4000):Promise<boolean|null>{
  let response:Response;
  try{
    response=await fetch(url+"/rest/v1/rpc/claim_search_api_quota",{
      method:"POST",headers:{"Content-Type":"application/json","apikey":key,"Authorization":"Bearer "+key},
      body:JSON.stringify({p_key:requestKey,p_max:max,p_window_seconds:seconds}),
      signal:AbortSignal.timeout(timeout),cache:"no-store"
    });
    if(!response.ok)return null;
    return await response.json()===true;
  }catch{return null;}
}
export async function claimSearchQuota(req:NextRequest,kind:SearchQuotaKind):Promise<SearchQuotaDecision>{
  const supabaseUrl=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/,"");
  const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!supabaseUrl||!serviceKey)return "unavailable";
  // The existing server-verified, confirmed and DB-bound visual owner has
  // an independent owner-approved image budget. Do not spend the public
  // pool, trust a client flag/email, or fall back to public quota on denial.
  if(kind==="images"){
    const {visualOwner}=await import("./hudhud-visual-owner");
    const owner=await visualOwner();
    if(owner){
      const ownerKey=createHmac("sha256",serviceKey).update(owner).digest("hex").slice(0,40);
      const allowed=await claim(supabaseUrl,serviceKey,"images:owner:"+ownerKey,1000,86400);
      return allowed===null?"unavailable":allowed?"allowed":"limited";
    }
  }
  const ip=req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
    ||req.headers.get("x-real-ip")||req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ||"unknown";
  const hashed=createHmac("sha256",serviceKey).update(ip).digest("hex").slice(0,40);
  const policy=policies[kind];
  const visitor=await claim(supabaseUrl,serviceKey,kind+":v:"+hashed,policy.perVisitor,policy.windowSeconds);
  if(visitor===null)return "unavailable";
  if(!visitor){
    // Images already checked the separate owner budget above. Keep the
    // existing per-visitor exception for other eligible non-shop requests.
    // Shared paid provider reservations and outage handling stay intact.
    if(kind==="shop"||kind==="images")return "limited";
    const {visualOwner}=await import("./hudhud-visual-owner");
    if(!await visualOwner())return "limited";
  }
  const global=await claim(supabaseUrl,serviceKey,kind+":global",policy.globalDaily,86400);
  return global===null?"unavailable":global?"allowed":"limited";
}

// One atomic reservation per image, across regions, preview and production.
// Bound local image downloads and decoding even when providers are free.
export async function claimVisionUnit():Promise<SearchQuotaDecision>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/,"");
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return "unavailable";
 const ok=await claim(url,key,"vision:global",200,86400,650);
 return ok===null?"unavailable":ok?"allowed":"limited";
}

// Independent, shared daily limits for paid lookups and batched image checks.
// No retry on a denied reservation, RPC failure, or provider failure.
export async function claimIntelligenceUnit(feature:"discovery"|"verification"|"merchant"){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/,"");
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return false;
 const limits={discovery:40,verification:120,merchant:30};
 return await claim(url,key,"hh60-"+feature+":global",limits[feature],86400,650)===true;
}
