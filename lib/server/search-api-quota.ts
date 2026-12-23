import {GUEST_MAINTENANCE} from "../../app/lib/guest-maintenance.ts";
import {maintenanceProviderQuota} from "./maintenance-quota.ts";
/** Shared, fail-closed budget guard for public search APIs.
 * Uses an atomic Supabase RPC so every Vercel instance shares the same limits.
 * Client IPs are HMAC-hashed (never stored in plain text).
 */
import {createHmac} from "node:crypto";
import type {NextRequest} from "next/server";
import type {ImageQuotaNotice,ImageQuotaScope} from "../../app/lib/hudhud-image-quota-notice";

export type SearchQuotaKind="web"|"images"|"summary"|"voice"|"unsplash"|"shop";
export type SearchQuotaDecision="allowed"|"limited"|"unavailable";
const policies:Record<SearchQuotaKind,{perVisitor:number;windowSeconds:number;globalDaily:number}>={
  shop:{perVisitor:8,windowSeconds:300,globalDaily:120},
  web:{perVisitor:30,windowSeconds:300,globalDaily:1500},
  images:{perVisitor:15,windowSeconds:300,globalDaily:1000},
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
export type ImageQuotaCapture={pending?:Promise<ImageQuotaNotice|null>};
async function imageLimitStatus(url:string,key:string,requestKey:string,scope:ImageQuotaScope,limit:number,denied:boolean):Promise<ImageQuotaNotice|null>{
 const unknown:ImageQuotaNotice={scope,limit,resetAt:null};
 try{
  const endpoint=new URL(url+"/rest/v1/search_api_rate_limits");
  endpoint.searchParams.set("request_key","eq."+requestKey);
  endpoint.searchParams.set("select","hit_count,expires_at");
  endpoint.searchParams.set("limit","1");
  const response=await fetch(endpoint.href,{headers:{apikey:key,Authorization:"Bearer "+key},
   cache:"no-store",signal:AbortSignal.timeout(650)});
  if(!response.ok)return denied?unknown:null;
  const rows=await response.json();
  const row=Array.isArray(rows)?rows[0]:null;
  const reset=typeof row?.expires_at==="string"?Date.parse(row.expires_at):NaN;
  if(!Number.isFinite(reset)||reset<=Date.now()||typeof row?.hit_count!=="number"||row.hit_count<limit)
   return denied?unknown:null;
  return {scope,limit,resetAt:new Date(reset).toISOString()};
 }catch{return denied?unknown:null}
}
export async function claimSearchQuota(req:NextRequest,kind:SearchQuotaKind,capture?:ImageQuotaCapture):Promise<SearchQuotaDecision>{
  if(GUEST_MAINTENANCE){
    // The active image rejection policy is unavailable: never bypass it.
    if(kind!=="voice"&&kind!=="web"&&kind!=="summary")return "unavailable";
    const p=policies[kind];
    return maintenanceProviderQuota(req,kind,p.perVisitor,p.windowSeconds,Math.min(p.globalDaily,kind==="voice"?900:300));
  }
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
      const requestKey="images:owner:"+ownerKey;
      const allowed=await claim(supabaseUrl,serviceKey,requestKey,1000,86400);
      if(capture&&allowed!==null)capture.pending=imageLimitStatus(supabaseUrl,serviceKey,requestKey,"owner-daily",1000,!allowed);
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
    if(kind==="images"){
      if(capture)capture.pending=Promise.all([
       imageLimitStatus(supabaseUrl,serviceKey,kind+":v:"+hashed,"visitor-window",policy.perVisitor,true),
       imageLimitStatus(supabaseUrl,serviceKey,"images:global","shared-daily",policy.globalDaily,false)
      ]).then(([visitorLimit,sharedLimit])=>sharedLimit&&(!visitorLimit?.resetAt||
       Date.parse(sharedLimit.resetAt||"")>=Date.parse(visitorLimit.resetAt))?sharedLimit:visitorLimit);
      return "limited";
    }
    if(kind==="shop")return "limited";
    const {visualOwner}=await import("./hudhud-visual-owner");
    if(!await visualOwner())return "limited";
  }
  const global=await claim(supabaseUrl,serviceKey,kind+":global",policy.globalDaily,86400);
  if(kind==="images"&&capture&&global!==null)
   capture.pending=imageLimitStatus(supabaseUrl,serviceKey,"images:global","shared-daily",policy.globalDaily,!global);
  return global===null?"unavailable":global?"allowed":"limited";
}

// One atomic reservation per image, across regions, preview and production.
// Bound local image downloads and decoding even when providers are free.
export async function claimVisionUnit():Promise<SearchQuotaDecision>{
 if(GUEST_MAINTENANCE)return "unavailable";
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/,"");
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return "unavailable";
 const ok=await claim(url,key,"vision:global",200,86400,650);
 return ok===null?"unavailable":ok?"allowed":"limited";
}

// Independent, shared daily limits for paid lookups and batched image checks.
// No retry on a denied reservation, RPC failure, or provider failure.
export async function claimIntelligenceUnit(feature:"discovery"|"verification"|"merchant"){
 if(GUEST_MAINTENANCE)return false;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/,"");
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return false;
 const limits={discovery:40,verification:120,merchant:30};
 return await claim(url,key,"hh60-"+feature+":global",limits[feature],86400,650)===true;
}

/** Independent Serper pilot budget shared by all guests/members/instances.
 * Every provider call needs a successful reservation; no client overrides. */
export async function claimSerperImageUnit():Promise<boolean>{
 if(GUEST_MAINTENANCE)return false;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/,"");
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return false;
 return await claim(url,key,"images:serper:global",100,86400,650)===true;
}
