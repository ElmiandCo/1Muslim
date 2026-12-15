/** Temporary, atomic, independent outage budgets. No Supabase dependency.
 * Uses the existing R2 account via conditional PutObject. No raw IP, prompt,
 * account ID or member data is stored. Fail closed on any uncertain write.
 */
import {createHash,createHmac} from "node:crypto";
import type {NextRequest} from "next/server";
export const MAINTENANCE_GUEST_TURNS=10;
export const MAINTENANCE_GLOBAL_TURNS=300;
type Decision="allowed"|"limited"|"unavailable";
const digest=(v:string)=>createHash("sha256").update(v).digest("hex");
const hmac=(key:string|Buffer,v:string)=>createHmac("sha256",key).update(v).digest();
function credentials(){
 const access=process.env.R2_ACCESS_KEY_ID,secret=process.env.R2_SECRET_ACCESS_KEY;
 const bucket=process.env.R2_BUCKET_NAME?.trim();
 const endpoint=process.env.R2_ENDPOINT?.trim()||("https://"+process.env.R2_ACCOUNT_ID+".r2.cloudflarestorage.com");
 const u=new URL(endpoint);
 if(!access||!secret||!bucket||!/^[a-z0-9][a-z0-9.-]{1,62}$/.test(bucket)||
  u.protocol!=="https:"||u.username||u.password||u.port||! /^[a-z0-9]+(?:\.[a-z0-9-]+)?\.r2\.cloudflarestorage\.com$/i.test(u.hostname))
  throw Error("Emergency quota store not configured");
 return {access,secret,bucket,origin:u.origin,host:u.host};
}
function identity(req:NextRequest){
 const secret=process.env.HUDHUD_SESSION_SECRET||process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!secret)throw Error("Emergency quota identity unavailable");
 // Trust only Vercel's overwritten forwarding header; otherwise share a
 // conservative unknown bucket. Never trust a client-selected identity.
 const ip=req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()||"unknown";
 return createHmac("sha256",secret).update(ip).digest("hex").slice(0,40);
}
function objectKey(namespace:string,subject:string,seconds:number){
 if(!/^[a-z0-9:-]{1,80}$/.test(namespace)||!/^[a-z0-9:-]{1,80}$/.test(subject))throw Error("Invalid quota key");
 return ["__maintenance","2026-12-14","quota-v1",namespace,subject,String(Math.floor(Date.now()/(seconds*1000)))].map(encodeURIComponent).join("/");
}
async function signed(method:"GET"|"PUT",key:string,body="",condition?:{name:string;value:string}){
 const c=credentials();
 const path="/"+c.bucket+"/"+key;
 const stamp=new Date().toISOString().replace(/[:-]|\.\d{3}/g,"");
 const day=stamp.slice(0,8),scope=day+"/auto/s3/aws4_request";
 const hash=digest(body);
 const values:Record<string,string>={host:c.host,"x-amz-content-sha256":hash,"x-amz-date":stamp};
 if(condition)values[condition.name]=condition.value;
 const names=Object.keys(values).sort();
 const canonical=names.map(k=>k+":"+values[k].trim()+"\n").join("");
 const signedHeaders=names.join(";");
 const request=[method,path,"",canonical,signedHeaders,hash].join("\n");
 const toSign=["AWS4-HMAC-SHA256",stamp,scope,digest(request)].join("\n");
 const signingKey=hmac(hmac(hmac(hmac("AWS4"+c.secret,day),"auto"),"s3"),"aws4_request");
 const signature=createHmac("sha256",signingKey).update(toSign).digest("hex");
 const headers:Record<string,string>={...values,Authorization:"AWS4-HMAC-SHA256 Credential="+c.access+"/"+scope+", SignedHeaders="+signedHeaders+", Signature="+signature};
 if(method==="PUT")headers["Content-Type"]="application/json";
 return fetch(c.origin+path,{method,headers,...(method==="PUT"?{body}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(3000)});
}
async function read(key:string):Promise<{count:number;etag:string|null}>{
 const response=await signed("GET",key);
 if(response.status===404)return {count:0,etag:null};
 if(!response.ok)throw Error("Emergency quota read failed");
 const etag=response.headers.get("etag");
 if(!etag||!/^"[^"\r\n]+"$/.test(etag))throw Error("Missing quota ETag");
 const data=await response.json();
 if(!Number.isSafeInteger(data?.count)||data.count<0)throw Error("Invalid quota record");
 return {count:data.count,etag};
}
export async function maintenanceClaim(namespace:string,subject:string,max:number,seconds:number):Promise<{decision:Decision;count?:number}>{
 try{
  const key=objectKey(namespace,subject,seconds);
  for(let attempt=0;attempt<4;attempt++){
   const old=await read(key);
   if(old.count>=max)return {decision:"limited",count:old.count};
   const response=await signed("PUT",key,JSON.stringify({count:old.count+1}),old.etag?{name:"if-match",value:old.etag}:{name:"if-none-match",value:"*"});
   if(response.ok)return {decision:"allowed",count:old.count+1};
   if(response.status!==412&&response.status!==409)return {decision:"unavailable"};
  }
 }catch{/* No reservation means no upstream paid call. */}
 return {decision:"unavailable"};
}
export async function maintenanceRemaining(req:NextRequest):Promise<number|null>{
 try{return Math.max(0,MAINTENANCE_GUEST_TURNS-(await read(objectKey("presentation","ip:"+identity(req),86400))).count)}
 catch{return null}
}
export async function reserveMaintenancePresentation(req:NextRequest):Promise<{decision:Decision;remaining?:number}>{
 try{
  const visitor=await maintenanceClaim("presentation","ip:"+identity(req),MAINTENANCE_GUEST_TURNS,86400);
  if(visitor.decision!=="allowed")return {decision:visitor.decision,remaining:visitor.decision==="limited"?0:undefined};
  const global=await maintenanceClaim("presentation","global",MAINTENANCE_GLOBAL_TURNS,86400);
  if(global.decision!=="allowed")return {decision:global.decision};
  return {decision:"allowed",remaining:Math.max(0,MAINTENANCE_GUEST_TURNS-(visitor.count??MAINTENANCE_GUEST_TURNS))};
 }catch{return {decision:"unavailable"}}
}
export async function maintenanceProviderQuota(req:NextRequest,kind:string,perVisitor:number,seconds:number,globalDaily:number):Promise<Decision>{
 try{
  const visitor=await maintenanceClaim("provider:"+kind,"ip:"+identity(req),perVisitor,seconds);
  if(visitor.decision!=="allowed")return visitor.decision;
  return (await maintenanceClaim("provider:"+kind,"global",globalDaily,86400)).decision;
 }catch{return "unavailable"}
}
