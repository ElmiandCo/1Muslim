import {createHash} from "node:crypto";
import {hudHudPublicBeatFocus} from "../../app/lib/hudhud-public-scene-topics.ts";
import {constraints, matchesContext} from "../../app/lib/hudhud-visual-training.ts";
import {hudHudFamilyPhotoMetadataAllowed} from "../../app/lib/hudhud-family-visual-safety.ts";
import {claimVisionUnit} from "./search-api-quota.ts";
import type {ImageSearchResult as Photo} from "./one-muslim-image-search";

// Public provider results only. Keep the image, user text, credentials and
// Google payload out of logs, browser data, and persistent storage.
const hosts=new Set(["live.staticflickr.com","upload.wikimedia.org","images.unsplash.com",
 "images.pexels.com","images.search.brave.com","i.ytimg.com","www.apple.com","store.storeimages.cdn-apple.com"]);
const maxBytes=4*1024*1024;
const maxChecks=2;
const version="cloud-vision-5.1.0";
type Named={description?:string;name?:string;score?:number};
type Swatch={color?:{red?:number;green?:number;blue?:number};pixelFraction?:number;score?:number};
type Annotation={
 safeSearchAnnotation?:Record<string,string>;
 labelAnnotations?:Named[];localizedObjectAnnotations?:Named[];
 imagePropertiesAnnotation?:{dominantColors?:{colors?:Swatch[]}};
 webDetection?:{webEntities?:Named[];fullMatchingImages?:{url?:string}[]};
 error?:{code?:number};
};
type Evidence={safe:boolean;labels:string;web:string;colors:string[];related:string[]};
const memo=new Map<string,{until:number;evidence:Evidence}>();
const unsafe=new Map<string,number>();
const pending=new Map<string,Promise<Evidence|null>>();
let backoff=0;

export function approvedAsset(raw:string){
 try{
  const u=new URL(raw);
  return raw.length<=2048&&u.protocol==="https:"&&hosts.has(u.hostname)&&!u.username&&!u.password&&
   !u.port&&!u.hash&&!/[?&](?:token|access_token|key|signature|x-amz-[^=]+|auth)=/i.test(u.search);
 }catch{return false}
}
async function download(url:string,signal:AbortSignal){
 if(!approvedAsset(url))return null;
 const response=await fetch(url,{signal,redirect:"error",credentials:"omit",cache:"no-store",
  headers:{"Accept":"image/jpeg,image/png,image/webp","User-Agent":"1MuslimLive-HudHud/5.1 (https://1muslim.live)"}});
 if(!response.ok||!response.body||Number(response.headers.get("content-length"))>maxBytes||
   !/^image\/(jpeg|png|webp)(;|$)/i.test(response.headers.get("content-type")||"")){
  await response.body?.cancel();
  console.info("[HH51] asset",response.status,"unavailable_or_oversize");
  return null;
 }
 const reader=response.body.getReader(),chunks:Uint8Array[]=[];
 let size=0;
 while(true){
  const {done,value}=await reader.read();
  if(done)break;
  size+=value.byteLength;
  if(size>maxBytes){await reader.cancel();return null}
  chunks.push(value);
 }
 const bytes=Buffer.concat(chunks);
 if(!(bytes.subarray(0,3).toString("hex")==="ffd8ff"||
   bytes.subarray(0,8).toString("hex")==="89504e470d0a1a0a"||
   bytes.toString("ascii",0,4)==="RIFF"&&bytes.toString("ascii",8,12)==="WEBP"))return null;
 return bytes.toString("base64");
}
function swatch({color}:Swatch){
 const {red:r=0,green:g=0,blue:b=0}=color||{};
 const hi=Math.max(r,g,b),spread=hi-Math.min(r,g,b);
 if(hi<54)return "black";
 if(spread<26)return hi>210?"white":hi>165?"silver":"gray";
 const hue=(((hi===r?(g-b)/spread:hi===g?2+(b-r)/spread:4+(r-g)/spread)*60)+360)%360;
 if(hue>=330||hue<16)return hi>180&&g>98?"pink":"red";
 if(hue<48)return hi<170?"brown":hue>38?"gold":"orange";
 return hue<72?"yellow":hue<170?"green":hue<255?"blue":hue<305?"purple":"pink";
}
const assetId=(url:string)=>createHash("sha256").update(url).digest("hex");
export function visionBlocked(p:Photo){
 return (unsafe.get(assetId(p.imageUrl))||0)>Date.now();
}
function words(list:Named[]|undefined,min:number){
 return (list||[]).filter(item=>(item.score??0)>=min)
  .map(item=>String(item.name||item.description||"").slice(0,80)).join(" ").toLowerCase();
}
export function evidenceFor(a:Annotation):Evidence{
 const safety=a.safeSearchAnnotation;
 const safe=!!safety&&["adult","racy","violence","medical"].every(k=>
  ["VERY_UNLIKELY","UNLIKELY"].includes(safety[k]));
 if(!safe)return {safe:false,labels:"",web:"",colors:[],related:[]};
 return {safe,labels:words(a.localizedObjectAnnotations,.50)+" "+words(a.labelAnnotations,.65),
  web:words(a.webDetection?.webEntities,.55),
  colors:(a.imagePropertiesAnnotation?.dominantColors?.colors||[])
   .filter(x=>x.color&&((x.pixelFraction||0)>=.035||(x.score||0)>=.12)).map(swatch),
  // Web discovery can reinforce only an independently sourced, moderated
  // result. Never fetch or return URLs supplied by Web Detection.
  related:(a.webDetection?.fullMatchingImages||[]).slice(0,12)
   .flatMap(item=>item.url&&approvedAsset(item.url)?[assetId(item.url)]:[])};
}
const wildlife=new Set(["elephants","horses","leopards","giraffes","zebras","whales","penguins",
 "camels","dolphins","butterflies","tigers","lions","wolves","cheetahs","hyenas","bears","deer"]);
const subjects:Record<string,RegExp>={
 dog:/\b(dogs?|puppy|canine|retriever|terrier|poodle|hound|shepherd|husky|bulldog)\b/,
 cat:/\b(cats?|kitten|feline|felidae|tabby)\b/,squirrel:/\b(squirrels?|sciuridae|chipmunk)\b/,
 pelican:/\b(pelicans?|pelecanidae|pelecanus)\b/,car:/\b(car|vehicle|automobile|suv|sedan|coupe)\b/,
 laptop:/\b(laptop|notebook computer|macbook)\b/,bicycle:/\b(bicycle|bike|cycling)\b/,
 headphones:/\b(headphones?|earphones?|headset|earbuds?)\b/,"running shoes":/\b(shoe|shoes|footwear|sneakers?)\b/,
 phone:/\b(phone|smartphone|mobile phone|iphone|cellphone|galaxy)\b/,
 "red panda":/\b(red panda|ailurus fulgens)\b/,"blue whale":/\b(blue whale|balaenoptera musculus)\b/,
 "sea lion":/\bsea lion\b/,"mountain lion":/\b(cougar|puma|mountain lion)\b/,"polar bear":/\bpolar bear\b/
};
// -1 excludes a contradiction, 0 preserves ordinary moderated relevance,
// 1 promotes positive pixel evidence. Exact model/year still require the source.
export function visualScore(e:Evidence,target:string){
 if(!e.safe)return -1;
 const {entity,color,model,current}=constraints(target);
 const kind=current||/^(iphone|galaxy)/.test(model)?"phone":model.startsWith("macbook")?"laptop":entity;
 const labels=e.labels+" "+e.web;
 if(kind==="phone"&&/\b(macintosh|retrocomputing|vintage computer|apple ii|rotary phone)\b/.test(labels))return -1;
 const subject=subjects[kind];
 if(subject&&!subject.test(labels))return -1;
 // Reuse the narrator's exact wildlife vocabulary for less common species.
 // Only apply a single-species check to an explicit catalog or search term.
 if(!kind){
  const topic=hudHudPublicBeatFocus(target);
  if(topic&&wildlife.has(topic.id)&&(topic.query===target||target.trim().split(/\s+/).length===1)){
   if(!topic.caption.test(labels))return -1;
   return 1;
  }
 }
 if(["dog","cat","squirrel","pelican"].includes(kind)&&
  ["dog","cat","squirrel","pelican"].some(k=>k!==kind&&subjects[k].test(e.labels)))return -1;
 if(color&&(kind||/^(red rose|yellow flower|green apple)$/i.test(target))){
  const wanted=color==="grey"?"gray":color;
  if(!e.colors.includes(wanted)&&!(["gray","silver"].includes(wanted)&&e.colors.some(c=>c==="gray"||c==="silver")))return -1;
 }
 return subject||target.toLowerCase().split(/[^a-z0-9]+/).some(t=>t.length>3&&labels.split(/\W+/).includes(t))?1:0;
}
// Never log Google's raw error text, request identifiers or metadata. Some
// denials carry ErrorInfo after localized/help entries or only a message.
export function visionErrorClass(body:unknown){
 const error=(body as {error?:{status?:unknown;message?:unknown;details?:{reason?:unknown}[]}}|null)?.error;
 const allowed=new Set(["API_KEY_INVALID","API_KEY_SERVICE_BLOCKED","API_KEY_HTTP_REFERRER_BLOCKED",
  "API_KEY_IP_ADDRESS_BLOCKED","API_KEY_ANDROID_APP_BLOCKED","API_KEY_IOS_APP_BLOCKED","API_KEY_EXPIRED",
  "API_KEY_NOT_FOUND","API_KEY_BLOCKED","SERVICE_DISABLED","CONSUMER_INVALID","BILLING_DISABLED",
  "BILLING_NOT_ACTIVE","RATE_LIMIT_EXCEEDED","QUOTA_EXCEEDED","USER_PROJECT_DENIED","ACCESS_TOKEN_SCOPE_INSUFFICIENT"]);
 if(Array.isArray(error?.details))for(const detail of error.details){
  if(typeof detail?.reason==="string"&&allowed.has(detail.reason))return detail.reason;
 }
 const msg=typeof error?.message==="string"?error.message:"";
 if(/leaked|compromised/i.test(msg))return "KEY_REPORTED_LEAKED";
 if(/billing/i.test(msg))return "BILLING_REQUIRED";
 if(/refer+er/i.test(msg))return "REFERRER_RESTRICTION";
 if(/IP address/i.test(msg))return "IP_RESTRICTION";
 if(/iOS|Android|bundle identifier/i.test(msg))return "APP_RESTRICTION";
 if(/has not been used|is disabled|not enabled/i.test(msg))return "SERVICE_DISABLED";
 if(/unregistered callers|unregistered caller|without established identity/i.test(msg))return "CALLER_UNIDENTIFIED";
 if(/blocked|restricted/i.test(msg))return "ACCESS_RESTRICTED";
 if(/quota|rate limit/i.test(msg))return "QUOTA_EXCEEDED";
 if(/API key not valid/i.test(msg))return "API_KEY_INVALID";
 return error?.status==="PERMISSION_DENIED"?"PERMISSION_DENIED":"request_error";
}
async function annotate(url:string,features:string[],key:string):Promise<Evidence|null>{
 const signal=AbortSignal.timeout(3600);
 let phase="download";
 try{
  const content=await download(url,signal);
  if(!content||signal.aborted)return null;
  phase="quota";
  const budget=await claimVisionUnit();
  if(budget!=="allowed"||signal.aborted){console.info("[HH51] budget",budget);return null}
  phase="vision";
  const res=await fetch("https://vision.googleapis.com/v1/images:annotate",{
   method:"POST",headers:{"Content-Type":"application/json","X-Goog-Api-Key":key},
   cache:"no-store",redirect:"error",signal,
   body:JSON.stringify({requests:[{image:{content},features:features.map(type=>({type,maxResults:12}))}]})
  });
  if(!res.ok){
   if([400,401,402,403,429].includes(res.status))backoff=Date.now()+120_000;
   const known=visionErrorClass(await res.json().catch(()=>null));
   console.warn("[HH51] vision",res.status,known);
   return null;
  }
  const item=(await res.json() as {responses?:Annotation[]}).responses?.[0];
  if(!item||item.error){console.warn("[HH51] annotation error",Number(item?.error?.code)||0);return null}
  const evidence=evidenceFor(item);
  console.info("[HH51] vision OK",features.length,"features",evidence.safe?"safe":"excluded");
  return evidence;
 }catch(err){
  console.warn("[HH51]",phase,signal.aborted||err instanceof Error&&err.name==="TimeoutError"?"timeout":err instanceof SyntaxError?"bad_json":"unavailable");
  return null;
 }
}
function check(url:string,features:string[],key:string){
 const id=assetId([version,...features,url].join("\n"));
 const cached=memo.get(id);
 if(cached&&cached.until>Date.now())return Promise.resolve(cached.evidence);
 const active=pending.get(id);
 if(active)return active;
 if(Date.now()<backoff||pending.size>=4)return Promise.resolve(null);
 const work=annotate(url,features,key).then(evidence=>{
  if(evidence){
   if(!evidence.safe){
    if(unsafe.size>=400)unsafe.delete(unsafe.keys().next().value!);
    unsafe.set(assetId(url),Date.now()+600_000);
   }
   if(memo.size>=400)memo.delete(memo.keys().next().value!);
   memo.set(id,{until:Date.now()+600_000,evidence});
  }
  return evidence;
 }).finally(()=>pending.delete(id));
 pending.set(id,work);
 return work;
}
export async function verifyTopPhotos(ranked:Photo[],target:string,moderation:Promise<Photo[]>){
 const key=process.env.GOOGLE_CLOUD_VISION_API_KEY?.trim();
 if(!key||process.env.HUDHUD_CLOUD_VISION==="off")return moderation;
 const c=constraints(target);
 const features=["LABEL_DETECTION","OBJECT_LOCALIZATION","SAFE_SEARCH_DETECTION"];
 if(c.color)features.push("IMAGE_PROPERTIES");
 if(c.model||c.current||!c.entity)features.push("WEB_DETECTION");
 const top=ranked.filter(p=>!visionBlocked(p)&&approvedAsset(p.imageUrl)&&hudHudFamilyPhotoMetadataAllowed(p)&&matchesContext(p.title,target)).slice(0,maxChecks);
 const [safe,checks]=await Promise.all([moderation,Promise.all(top.map(p=>check(p.imageUrl,features,key)))]);
 const scores=new Map<Photo,number>(),related=new Set<string>();
 for(let i=0;i<top.length;i++){
  const e=checks[i];
  if(!e||!safe.includes(top[i]))continue;
  const score=visualScore(e,target);
  scores.set(top[i],score);
  if(score>0)for(const hash of e.related)related.add(hash);
 }
 const score=(p:Photo)=>scores.get(p)??0;
 const results=safe.filter(p=>!visionBlocked(p)&&score(p)>=0).sort((a,b)=>score(b)-score(a)||
  Number(related.has(assetId(b.imageUrl)))-Number(related.has(assetId(a.imageUrl))));
 console.info("[HH51] results",JSON.stringify({moderated:safe.length,eligible:top.length,
  assessed:scores.size,positive:results.filter(p=>score(p)>0).length,rejected:safe.length-results.length}));
 return results;
}
