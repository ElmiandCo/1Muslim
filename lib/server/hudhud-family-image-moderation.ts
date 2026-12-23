import type {ImageSearchResult} from "./one-muslim-image-search";
import {hudHudFamilyPhotoMetadataAllowed} from "../../app/lib/hudhud-family-visual-safety.ts";

/** Scan the actual public image before returning it to any HudHud/Explore UI.
 * Strict provider SafeSearch and a relevant caption alone are insufficient.
 * Fail closed: a timeout, missing key, unreachable URL or malformed moderation
 * response is NOT authorization to display an unreviewed third-party image.
 */
const reviewed=new Map<string,{safe:boolean;expires:number}>();
const pending=new Map<string,Promise<boolean>>();
const CACHE_MS=10*60_000;
const MAX_REVIEWS=15;
const WORKERS=6;
const scoresWithinFamilyPolicy=(value:unknown):boolean=>{
 if(!value||typeof value!=="object")return false;
 const scores=value as Record<string,unknown>;
 const thresholds:Record<string,number>={
  sexual:.035,"sexual/minors":.001,
  violence:.075,"violence/graphic":.012,
  "self-harm":.04,"self-harm/intent":.04,"self-harm/instructions":.04
 };
 return Object.entries(thresholds).every(([key,limit])=>
  typeof scores[key]==="number"&&Number.isFinite(scores[key])&&(scores[key] as number)<limit);
};
async function inspectPhoto(photo:ImageSearchResult,deadline:number):Promise<boolean>{
 if(!hudHudFamilyPhotoMetadataAllowed(photo))return false;
 const url=photo.imageUrl;
 const hit=reviewed.get(url);
 if(hit&&hit.expires>Date.now())return hit.safe;
 const active=pending.get(url);
 if(active)return active;
 const task=(async()=>{
  const key=process.env.OPENAI_API_KEY;
  if(!key)return false;
  try{
   const response=await fetch("https://api.openai.com/v1/moderations",{
    method:"POST",headers:{
     Authorization:"Bearer "+key,
     "Content-Type":"application/json"
    },
    body:JSON.stringify({
     model:"omni-moderation-latest",
     input:[{type:"image_url",image_url:{url}}]
    }),signal:AbortSignal.timeout(Math.max(1,deadline-Date.now())),cache:"no-store"
   });
   if(!response.ok)return false;
   const data=await response.json() as {
    results?:Array<{flagged?:boolean;categories?:Record<string,boolean>;
      category_scores?:Record<string,number>}>;
   };
   const first=data?.results?.[0];
   if(!first||first.flagged!==false||!first.category_scores||
    Object.values(first.categories||{}).some(Boolean))return false;
   const safe=scoresWithinFamilyPolicy(first.category_scores);
   if(reviewed.size>400)reviewed.clear();
   reviewed.set(url,{safe,expires:Date.now()+CACHE_MS});
   return safe;
  }catch{return false;}
 })().finally(()=>pending.delete(url));
 pending.set(url,task);
 return task;
}
export async function moderateHudHudPublicImages(items:ImageSearchResult[]):Promise<ImageSearchResult[]>{
 const candidates=items.filter(hudHudFamilyPhotoMetadataAllowed).slice(0,MAX_REVIEWS);
 if(!candidates.length)return [];
 const safe=new Array<boolean>(candidates.length).fill(false);
 // One shared deadline, even if three waves of reviews are needed.
 // A delayed review never enters the returned subset without a verdict.
 const deadline=Date.now()+4600;
 let cursor=0;
 await Promise.all(Array.from({length:Math.min(WORKERS,candidates.length)},async()=>{
  while(cursor<candidates.length&&Date.now()<deadline){
   const index=cursor++;
   safe[index]=await inspectPhoto(candidates[index],deadline);
  }
 }));
 return candidates.filter((_,index)=>safe[index]);
}
