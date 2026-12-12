import {NextRequest,NextResponse} from "next/server";
import {createHmac, timingSafeEqual} from "node:crypto";
import {adminDb} from "../../../../lib/stripe-unlocked";
import {visualOwner} from "../../../../lib/server/hudhud-visual-owner";
import {edits,forStudio,publish,reviewState,revisionId} from "../../../../lib/server/hudhud-visual-releases";
import {correctionOptions} from "../../../lib/hudhud-visual-learning";
import {claimSearchQuota} from "../../../../lib/server/search-api-quota";
import {cachedSearchImages,searchImages,type ImageSearchResult} from "../../../../lib/server/one-muslim-image-search";
import {candidateId,provenance,rankedVisuals,verifyPixels,type VisualUsage} from "../../../../lib/server/hudhud-visual-feedback";
import {bestRated,concepts,contextKey,matchesContext,visualVersion,searchTerm,visualRecoveryTerm} from "../../../lib/hudhud-visual-training";
import {hudHudFamilyPhotoMetadataAllowed} from "../../../lib/hudhud-family-visual-safety";
import {HUDHUD_PUBLIC_PHOTO_TOPICS} from "../../../lib/hudhud-public-scene-topics";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const respond=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
const denied=()=>respond({error:"Owner access required."},403);
const unavailable=()=>respond({error:"Visual review is temporarily unavailable."},503);
const invalid=()=>respond({error:"Invalid or expired review. Please start a new drill."},400);
const uuid=(s:unknown)=>typeof s==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
const table=()=>adminDb().from("hudhud_visual_reviews");
const conflict=()=>respond({error:"Feedback changed. Refresh Knowledge and try again."},409);
export async function GET(req:NextRequest){
 try{
  const id=await visualOwner();
  if(!id)return denied();
  return respond({owner:true,version:visualVersion,...(req.nextUrl.searchParams.has("history")?forStudio(await reviewState(id)):{})});
 }catch{return unavailable()}
}
// A signature binds reviewed pixels, target, attribution, round and owner.
// Client input can neither introduce a provider URL nor assert a safe verdict.
const sign=(data:string)=>createHmac("sha256",process.env.SUPABASE_SERVICE_ROLE_KEY!)
 .update("hudhud-visual-5:"+data).digest("hex");
function stamp(id:string,round:string,p:ImageSearchResult,target:string,held:boolean,mode:string,rejectOnly:boolean,revision:string){
 const data=Buffer.from(JSON.stringify({id,round,held,mode,rejectOnly,revision,until:Date.now()+1800000,review:provenance(p,target)})).toString("base64url");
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
  const id=await visualOwner();
  if(!id)return denied();
  const raw=await req.text();
  if(raw.length>20000)return invalid();
  const b=JSON.parse(raw),{op,round,target,mode}=b;
  if(op==="activate"||op==="rollback"){
   if(typeof b.revision!=="string")return invalid();
   const result=await publish(id,op,b.revision);
   return result?respond(result):conflict();
  }
  if(op==="undo"&&uuid(b.id)){
   const {error}=await table().update({undone_at:new Date().toISOString()}).eq("owner_id",id)
    .eq("version",edits).eq("id",b.id).is("undone_at",null);
   return error?unavailable():respond(forStudio(await reviewState(id)));
  }
  if(!uuid(round)||!["home","visual","act"].includes(mode)||!concepts.includes(target))return invalid();
  if(op==="find"){
   const query=HUDHUD_PUBLIC_PHOTO_TOPICS.find(t=>t.spoken.test(target))?.query;
   const term=b.expanded===true?visualRecoveryTerm(target,query):searchTerm(target);
   const usage:VisualUsage={lookups:0,checks:0,tokens:0,estimate:0,incomplete:false};
   const cached=cachedSearchImages(term);
   if(!cached){
    const quota=await claimSearchQuota(req,"images");
    if(quota!=="allowed")return respond({error:"Image provider unavailable. Retry or skip."},quota==="limited"?429:503);
    usage.lookups++;
   }
   const base=cached||await searchImages(term);
   const held=mode==="visual"&&b.drill===true&&parseInt(sign(round).slice(0,4),16)%5===0;
   const result=await rankedVisuals(base,target);
   const seen=new Set<string>();
   let rightsExcluded=0;
   const eligible=result.results.filter(p=>{
    if(!p.license&&!/^(Pexels|Unsplash)\b/i.test(p.source)){rightsExcluded++;return false;}
    if(!hudHudFamilyPhotoMetadataAllowed(p)||!matchesContext(p.title,target)||seen.has(candidateId(p)))return false;
    seen.add(candidateId(p));return true;
   });
   // A held-out drill evaluates this active ranking and is excluded from training.
   const offset=b.more===true?4:0;
   const group=mode==="home"?eligible.filter(p=>p.pageUrl===b.match).slice(0,1):eligible.slice(offset,offset+4);
   // A negative Home vote may report a visual mismatch. Its ticket can
   // never be used to promote an image that failed visual verification.
   const rejectOnly=mode==="home"&&b.rejectOnly===true;
   const verified=rejectOnly?group.map(()=>true):await Promise.all(group.map(p=>verifyPixels(p,target,usage)));
   const photos=group.flatMap((p,i)=>verified[i]?[{...p,candidate:candidateId(p),ticket:stamp(id,round,p,target,held,mode,rejectOnly,result.visualRevision||"baseline")}]:[]);
   return respond({photos,held,more:offset===0&&eligible.length>4,usage,path:cached?"cache":"cold",
    revision:result.visualRevision||"baseline",diagnostics:{returned:result.results.length,eligible:eligible.length,rightsExcluded,checked:group.length,verified:photos.length,incomplete:usage.incomplete,source:base.diagnostics||null}});
  }
  if(!uuid(b.id))return invalid();
  if(op==="skip"){
   const state=await reviewState(id);
   const best=bestRated(state.rows.filter(r=>r.round===round&&r.target===target));
   // Navigation is never a vote or a promotion.
   return respond({...forStudio(state),retained:best?.score??null});
  }
  if(op!=="rate"||!Number.isInteger(b.score)||b.score<1||b.score>5)return invalid();
  const ticket=unpack(b.ticket,id,round);
  if(!ticket||ticket.mode!==mode||ticket.rejectOnly&&b.score!==1||ticket.review.target!==target||ticket.review.context_key!==contextKey(target))return invalid();
  const correction=typeof b.correction==="string"?b.correction.trim().slice(0,100):"";
  const better=typeof b.better==="string"?b.better:"";
  if(correction&&(![2,3].includes(b.score)||b.confirmed!==true))return invalid();
  if(better&&(!correction||!correctionOptions(target).includes(better)))return invalid();
  const slide=revisionId(id+":"+round+":"+ticket.review.candidate);
  const state=await reviewState(id);
  const previous=state.rows.find(row=>row.slide===slide);
  if((b.previous||null)!==(previous?.id||null))return conflict();
  const last=state.lastRevision.get(slide);
  const rowId=revisionId(slide+":"+(last||"new"));
  const timing=b.timing,latency=ms(b.latency);
  const metrics=timing&&["cold","cache","warm"].includes(timing.path)&&latency!==null?
   {path:timing.path,request:ms(timing.request),decode:ms(timing.decode),paint:latency,mic:ms(timing.mic)}:undefined;
  // The service can append a revision but cannot rewrite a published vote.
  // A deterministic key rejects two simultaneous edits of the same slide.
  const {error}=await table().insert({...ticket.review,id:rowId,round:last?rowId:round,mode,owner_id:id,
   version:edits,constraints:{...ticket.review.constraints,slide,better,revision:ticket.revision,metrics,originalRound:round},
   score:b.score,action:b.score<=2?"reject":"rate",correction,held_out:ticket.held,
   latency_ms:latency,blank_ms:ms(b.blank),repeated:b.repeat===true,switched:b.switched===true});
  if(error?.code==="23505")return conflict();
  if(error)return unavailable();
  return respond({...forStudio(await reviewState(id)),saved:rowId});
 }catch(e){return e instanceof SyntaxError?invalid():unavailable()}
}
