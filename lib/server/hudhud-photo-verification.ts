import {evaluatePhotos} from "./hudhud-openai-intelligence.ts";
import sharp from "sharp";
import {photoLabels} from "./one-muslim-image-providers.ts";
import {createHash} from "node:crypto";
import {HUDHUD_PUBLIC_PHOTO_TOPICS,hudHudPublicBeatFocus,hudHudCommunityPhotoSubject} from "../../app/lib/hudhud-public-scene-topics.ts";
import {constraints, matchesContext} from "../../app/lib/hudhud-visual-training.ts";
import {hudHudFamilyPhotoMetadataAllowed} from "../../app/lib/hudhud-family-visual-safety.ts";
import {claimVisionUnit} from "./search-api-quota.ts";
import {isSerperGoogleThumbnail} from "./one-muslim-serper-images.ts";
import type {ImageSearchResult as Photo} from "./one-muslim-image-search";

// The local decoder and semantic verifier share the same public URL guard.
const hosts=new Set(["live.staticflickr.com","upload.wikimedia.org","images.unsplash.com",
 "images.pexels.com","images.search.brave.com","i.ytimg.com","www.apple.com","store.storeimages.cdn-apple.com"]);
const maxBytes=4*1024*1024;
const maxChecks=2;

type Pixels={colors:string[];digest:string};
const memo=new Map<string,{until:number;pixels:Pixels|null}>();
const pending=new Map<string,Promise<Pixels|null>>();
const assetId=(url:string)=>createHash("sha256").update(url).digest("hex");
export function visionBlocked(p:Photo){
 const hit=memo.get(assetId(p.imageUrl));
 return !!hit&&hit.until>Date.now()&&hit.pixels===null;
}
export function approvedAsset(raw:string){
 try{
  const u=new URL(raw);
  if(raw.length>2048||u.protocol!=="https:"||(!hosts.has(u.hostname)&&!isSerperGoogleThumbnail(raw))||u.username||u.password||u.port||u.hash)return false;
  return !Array.from(u.searchParams.keys()).some(k=>/^(?:token|access_token|key|signature|x-amz-.*|auth)$/i.test(k));
 }catch{return false}
}
async function download(url:string,signal:AbortSignal){
 if(!approvedAsset(url))return null;
 const response=await fetch(url,{signal,redirect:"error",credentials:"omit",cache:"no-store",
  headers:{"Accept":"image/jpeg,image/png,image/webp","User-Agent":"1MuslimLive-HudHud/5.2 (https://1muslim.live)"}});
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
 return bytes;
}
function swatch(r:number,g:number,b:number){
 const hi=Math.max(r,g,b),spread=hi-Math.min(r,g,b);
 if(hi<54)return "black";
 if(spread<26)return hi>210?"white":hi>165?"silver":"gray";
 const hue=(((hi===r?(g-b)/spread:hi===g?2+(b-r)/spread:4+(r-g)/spread)*60)+360)%360;
 if(hue>=330||hue<16)return hi>180&&g>98?"pink":"red";
 if(hue<48)return hi<170?"brown":hue>38?"gold":"orange";
 return hue<72?"yellow":hue<170?"green":hue<255?"blue":hue<305?"purple":"pink";
}
const wildlife=new Set(["dogs","cats","pelicans","squirrels","elephants","horses","leopards","giraffes","zebras","whales","penguins",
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

// Only a conflicting high-confidence machine tag can veto a species or
// product. Missing, generic and editorial tags are not negative evidence.
export function labelScore(target:string,machine:string[],descriptive:string[]){
 const {entity,model,current}=constraints(target);
 const kind=current||/^(iphone|galaxy)/.test(model)?"phone":model.startsWith("macbook")?"laptop":entity;
 const strong=machine.join(", "),all=strong+", "+descriptive.join(", ");
 if(kind==="phone"&&/\b(macintosh|retrocomputing|vintage computer|apple ii|rotary phone)\b/.test(strong))return -1;
 const topic=hudHudPublicBeatFocus(target);
 const animal=topic&&wildlife.has(topic.id)&&(topic.query===target||target.trim().split(/\s+/).length===1)?topic:null;
 const pattern=Object.hasOwn(subjects,kind)?subjects[kind]:animal?.caption;
 if(!pattern)return 0;
 if(pattern.test(strong))return 2;
 const competing=HUDHUD_PUBLIC_PHOTO_TOPICS.some(t=>wildlife.has(t.id)&&t.caption.test(strong));
 if(competing&&(animal||["dog","cat","pelican","squirrel"].includes(kind)))return -1;
 if(["phone","laptop","bicycle","car","running shoes","headphones"].includes(kind)&&
    ["phone","laptop","bicycle","car","running shoes","headphones"].some(k=>k!==kind&&subjects[k].test(strong)))return -1;
 return pattern.test(all)?1:0;
}

async function inspect(url:string):Promise<Pixels|null>{
 const signal=AbortSignal.timeout(2500);
 try{
  // Claim before download. A busy service or timeout leaves the mandatory
  // moderation result in charge, without negative caching a transient error.
  const budget=await claimVisionUnit();
  if(budget!=="allowed"||signal.aborted)return null;
  const bytes=await download(url,signal);
  if(!bytes||signal.aborted)return null;
  const image=sharp(bytes,{limitInputPixels:16_000_000,pages:1,failOn:"error"});
  const meta=await image.metadata();
  if(!["jpeg","webp","png"].includes(meta.format||"")||!meta.width||!meta.height||signal.aborted)return null;
  const id=assetId(url);
  const data=await image.resize(48,48,{fit:"fill"}).toColourspace("srgb").removeAlpha().raw().toBuffer();
  if(signal.aborted||data.length!==48*48*3)return null;
  const histogram=new Map<string,number>();
  let varying=false;
  for(let i=0;i<data.length;i+=3){
   const color=swatch(data[i],data[i+1],data[i+2]);
   histogram.set(color,(histogram.get(color)||0)+1);
   if(Math.abs(data[i]-data[0])+Math.abs(data[i+1]-data[1])+Math.abs(data[i+2]-data[2])>12)varying=true;
  }
  // Suppress a blank frame or tracking pixel across topics. A color mismatch
  // is specific to one query and never marks an asset globally unsuitable.
  const pixels=varying&&Math.min(meta.width,meta.height)>=32?{
   colors:Array.from(histogram).filter(([,count])=>count>=48*48*.035).map(([name])=>name),
   digest:createHash("sha256").update(data).digest("hex")
  }:null;
  if(memo.size>=400)memo.delete(memo.keys().next().value!);
  memo.set(id,{until:Date.now()+600_000,pixels});
  return pixels;
 }catch{return null}
}
function check(url:string){
 const id=assetId(url);
 const cached=memo.get(id);
 if(cached&&cached.until>Date.now())return Promise.resolve(cached.pixels);
 const active=pending.get(id);
 if(active)return active;
 if(pending.size>=4)return Promise.resolve(null);
 const work=inspect(url).finally(()=>pending.delete(id));
 pending.set(id,work);
 return work;
}

export async function verifyTopPhotos(ranked:Photo[],target:string,moderation:Promise<Photo[]>){
 const eligible=ranked.filter(p=>!visionBlocked(p)&&hudHudFamilyPhotoMetadataAllowed(p)&&matchesContext(p.title,target));
 const scores=new Map<Photo,number>();
 let tagged=0;
 for(const p of eligible){
  const tags=photoLabels(p);
  if(tags)tagged++;
  scores.set(p,tags?labelScore(target,tags.machine,tags.descriptive):0);
 }
 const score=(p:Photo)=>scores.get(p)??-1;
 const top=eligible.filter(p=>score(p)>=0&&approvedAsset(p.imageUrl))
  .sort((a,b)=>score(b)-score(a)).slice(0,maxChecks);
 const batch=eligible.slice(0,15).filter(p=>score(p)>=0&&approvedAsset(p.imageUrl)).slice(0,4);
 const [safe,checks,decisions]=await Promise.all([moderation,Promise.all(top.map(p=>check(p.imageUrl))),
  // A model cannot determine a real person\u2019s religion or identity from pixels.
  // Community relevance comes from the published caption. Mandatory family
  // moderation above still runs on every image; local decode also remains.
  hudHudCommunityPhotoSubject(target)?Promise.resolve([] as boolean[]):evaluatePhotos(target,batch.map(p=>p.imageUrl)).catch(()=>[] as boolean[])]);
 // A complete semantic review applies to the exact submitted candidates.
 // Do not promote unchecked tail results after the verifier rejects a photo.
 // An unavailable verifier is distinct from an explicit negative verdict:
 // preserve the existing moderated/source-ranked outage path, but don't
 // claim that it received a semantic review.
 const reviewedBatch=batch.length>0&&decisions.length===batch.length&&
  decisions.every(ok=>typeof ok==="boolean");
 const verified=new Set<Photo>();
 if(reviewedBatch)decisions.forEach((ok,index)=>{
  const p=batch[index];
  if(ok)verified.add(p);
  scores.set(p,ok?score(p)+5:-1);
 });
 const c=constraints(target);
 const color=c.color==="grey"?"gray":c.color;
 const checkColor=!!color&&(!!c.entity||/^(red rose|yellow flower|green apple)$/i.test(target));
 const seen=new Set<string>();
 let decoded=0;
 for(let i=0;i<top.length;i++){
  const pixels=checks[i],p=top[i];
  if(!pixels||!safe.includes(p)||score(p)<0)continue;
  decoded++;
  const match=pixels.colors.includes(color)||(["gray","silver"].includes(color)&&pixels.colors.some(v=>v==="gray"||v==="silver"));
  if((checkColor&&!match)||seen.has(pixels.digest)){scores.set(p,-1);continue}
  seen.add(pixels.digest);
  if(checkColor)scores.set(p,score(p)+1);
 }
 // A positive signal never admits an unmoderated candidate.
 const results=safe.filter(p=>!visionBlocked(p)&&score(p)>=0&&(!reviewedBatch||verified.has(p)))
  .sort((a,b)=>score(b)-score(a));
 console.info("[HH52] local",JSON.stringify({moderated:safe.length,tagged,decoded,
  semanticReviewed:reviewedBatch?batch.length:0,semanticAccepted:reviewedBatch?results.length:0,
  uncheckedExcluded:reviewedBatch?safe.filter(p=>!batch.includes(p)).length:0,
  positive:results.filter(p=>score(p)>0).length,rejected:safe.length-results.length}));
 return results;
}
