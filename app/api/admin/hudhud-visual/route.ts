import {NextRequest,NextResponse} from "next/server";
import {createHmac, timingSafeEqual} from "node:crypto";
import {adminDb,authenticatedUser} from "../../../../lib/stripe-unlocked";
import {canStartAdminVoice} from "../hudhud-voice/authorization";
import {claimSearchQuota} from "../../../../lib/server/search-api-quota";
import {cachedSearchImages,searchImages,type ImageSearchResult} from "../../../../lib/server/one-muslim-image-search";
import {candidateId,provenance,rankedVisuals,verifyPixels} from "../../../../lib/server/hudhud-visual-feedback";
import {bestRated,concepts,contextKey,matchesContext,visualVersion,type Review} from "../../../lib/hudhud-visual-training";
import {hudHudFamilyPhotoMetadataAllowed} from "../../../lib/hudhud-family-visual-safety";
import {HUDHUD_PUBLIC_PHOTO_TOPICS} from "../../../lib/hudhud-public-scene-topics";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const respond=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
const denied=()=>respond({error:"Owner access required."},403);
const unavailable=()=>respond({error:"Visual review is temporarily unavailable."},503);
const invalid=()=>respond({error:"Invalid or expired review. Please start a new drill."},400);
const uuid=(s:unknown)=>typeof s==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
async function owner(){
 const user=await authenticatedUser();
 if(!user?.email_confirmed_at||!canStartAdminVoice(user,null))return null;
 const {data,error}=await adminDb().from("hudhud_visual_owner").select("user_id").eq("user_id",user.id).maybeSingle();
 return !error&&data?.user_id===user.id?user.id:null;
}
const table=()=>adminDb().from("hudhud_visual_reviews");
const fields="id,round,target,candidate,action,score,created_at,mode,version,latency_ms,blank_ms,repeated,switched,held_out,correction";
async function history(id:string){
 const {data,error}=await table().select(fields).eq("owner_id",id).eq("version",visualVersion).is("undone_at",null)
  .order("created_at",{ascending:false}).limit(500);
 if(error)throw error;
 return data as Review[];
}
export async function GET(req:NextRequest){
 try{
  const id=await owner();
  if(!id)return denied();
  return respond({owner:true,version:visualVersion,rows:req.nextUrl.searchParams.has("history")?await history(id):undefined});
 }catch{return unavailable()}
}
// A signature binds reviewed pixels, target, attribution, round and owner.
// Client input can neither introduce a provider URL nor assert a safe verdict.
const sign=(data:string)=>createHmac("sha256",process.env.SUPABASE_SERVICE_ROLE_KEY!)
 .update("hudhud-visual-5:"+data).digest("hex");
function stamp(id:string,round:string,p:ImageSearchResult,target:string,held:boolean,mode:string,rejectOnly:boolean){
 const data=Buffer.from(JSON.stringify({id,round,held,mode,rejectOnly,until:Date.now()+1800000,review:provenance(p,target)})).toString("base64url");
 return data+"."+sign(data);
}
function unpack(value:unknown,id:string,round:string){
 if(typeof value!=="string"||value.length>15000||value.split(".").length!==2)return null;
 const [data,tag]=value.split(".");
 if(!data||!tag||!/^[a-f0-9]{64}$/.test(tag)||!timingSafeEqual(Buffer.from(tag),Buffer.from(sign(data))))return null;
 const ticket=JSON.parse(Buffer.from(data,"base64url").toString());
 return ticket.id===id&&ticket.round===round&&ticket.until>Date.now()&&ticket.review.version===visualVersion?ticket:null;
}
const ms=(n:unknown)=>typeof n==="number"&&Number.isFinite(n)?Math.max(0,Math.min(120000,Math.round(n))):null;
export async function POST(req:NextRequest){
 if(req.headers.get("origin")!==req.nextUrl.origin||!req.headers.get("content-type")?.startsWith("application/json"))return denied();
 try{
  const id=await owner();
  if(!id)return denied();
  const raw=await req.text();
  if(raw.length>20000)return invalid();
  const b=JSON.parse(raw),{op,round,target,mode}=b;
  if(op==="undo"&&uuid(b.id)){
   const {error}=await table().update({undone_at:new Date().toISOString()}).eq("owner_id",id).eq("id",b.id).is("undone_at",null);
   return error?unavailable():respond({rows:await history(id)});
  }
  if(!uuid(round)||!["home","visual","act"].includes(mode)||!concepts.includes(target))return invalid();
  if(op==="find"){
   const query=HUDHUD_PUBLIC_PHOTO_TOPICS.find(t=>t.spoken.test(target))?.query;
   const term=b.expanded===true&&query?query:target;
   const cached=cachedSearchImages(term);
   if(!cached&&await claimSearchQuota(req,"images")!=="allowed")return respond({error:"Search limit reached. Try again later or skip."},429);
   const base=cached||await searchImages(term);
   const held=mode!=="home"&&parseInt(sign(round).slice(0,4),16)%5===0;
   const result=await rankedVisuals(base,target);
   const seen=new Set<string>();
   const eligible=result.results.filter(p=>{
    if(!p.license&&!/^(Pexels|Unsplash)\b/i.test(p.source))return false;
    if(!hudHudFamilyPhotoMetadataAllowed(p)||!matchesContext(p.title,target)||seen.has(candidateId(p)))return false;
    seen.add(candidateId(p));return true;
   });
   // Evaluate a held-out round in provider order, keeping prior rejections out.
   if(held)eligible.sort((a,b)=>base.results.indexOf(a)-base.results.indexOf(b));
   const offset=b.more===true?4:0;
   const group=mode==="home"?eligible.filter(p=>p.pageUrl===b.match).slice(0,1):eligible.slice(offset,offset+4);
   // A negative Home vote may report a visual mismatch. Its ticket can
   // never be used to promote an image that failed visual verification.
   const rejectOnly=mode==="home"&&b.rejectOnly===true;
   const verified=rejectOnly?group.map(()=>true):await Promise.all(group.map(p=>verifyPixels(p,target)));
   const photos=group.flatMap((p,i)=>verified[i]?[{...p,candidate:candidateId(p),ticket:stamp(id,round,p,target,held,mode,rejectOnly)}]:[]);
   return respond({photos,held,more:offset===0&&eligible.length>4});
  }
  if(!uuid(b.id))return invalid();
  if(op==="skip"){
   const {data,error}=await table().select("*").eq("owner_id",id).eq("round",round).eq("target",target)
    .eq("version",visualVersion).is("undone_at",null).order("created_at",{ascending:false}).limit(32);
   if(error)return unavailable();
   const best=bestRated(data as Review[]);
   if(!best)return respond({rows:await history(id),retained:null});
   const {error:write}=await table().insert({...best,id:b.id,created_at:new Date().toISOString(),action:"skip"});
   if(write&&write.code!=="23505")return unavailable();
   return respond({rows:await history(id),retained:best.score});
  }
  if(op!=="rate"||!Number.isInteger(b.score)||b.score<1||b.score>5)return invalid();
  const ticket=unpack(b.ticket,id,round);
  if(!ticket||ticket.mode!==mode||ticket.rejectOnly&&b.score!==1||ticket.review.target!==target||ticket.review.context_key!==contextKey(target))return invalid();
  const correction=typeof b.correction==="string"?b.correction.trim().slice(0,100):"";
  if(correction&&b.score===5)return invalid();
  const {error}=await table().insert({...ticket.review,id:b.id,round,mode,owner_id:id,
   score:b.score,action:b.score===1||correction?"reject":"rate",correction,held_out:ticket.held,
   latency_ms:ms(b.latency),blank_ms:ms(b.blank),repeated:b.repeat===true,switched:b.switched===true});
  if(error&&error.code!=="23505")return unavailable();
  return respond({rows:await history(id)});
 }catch(e){return e instanceof SyntaxError?invalid():unavailable()}
}
