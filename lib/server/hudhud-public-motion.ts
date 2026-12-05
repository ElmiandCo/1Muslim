import {hudHudFamilyPhotoMetadataAllowed} from "../../app/lib/hudhud-family-visual-safety.ts";
import {hudHudSourceMatchesSubject} from "../../app/lib/hudhud-media-relevance";
import {hudHudNamedBirdCaption} from "../../app/lib/hudhud-public-scene-topics";
import {moderateHudHudPublicImages} from "./hudhud-family-image-moderation.ts";
import type {ImageSearchResult} from "./one-muslim-image-search";

export type HudHudPublicMotion={
 kind:"video"|"gif";src:string;poster:string;title:string;
 source:"Pexels"|"Pixabay"|"Wikimedia Commons"|"GIPHY";
 sourceUrl:string;credit:string;license?:string;licenseUrl?:string;
};

/** Only finite PUBLIC narration subjects go to providers, never raw speech. */
export function hudHudPublicMotionQuery(raw:string):string|null{
 const q=raw.normalize("NFKC").replace(/\s+/g," ").trim();
 if(q.length<2||q.length>80||q.split(" ").length>8||!/[a-z]{2}/i.test(q)||
  /[@<>\\\/]|(?:https?:|www\.)/i.test(q)||/\b\d{5,}\b/.test(q)||
  /\b(?:my|mine|our|private|confidential|password|passcode|secret|ssn|address|phone|account|billing|patient|medical|diagnosis|child's|daughter|son|family photo|personal|email|login|no images|no video|text.only)\b/i.test(q)||
  /\b(?:sex|nude|porn|gore|gory|blood|murder|violence|weapon|horror|nightmare|self.harm|suicide)\b/i.test(q)||
  /\b(?:allah|prophet|muhammad|mohammed|moses|musa|isa|ibrahim|qur.?an|quran|surah|ayah|hadith|seerah|sirah)\b/i.test(q))return null;
 return /^[a-z0-9][a-z0-9 ,.'’\-()]{1,79}$/i.test(q)?q:null;
}
/** Image-catalog subjects contain photo-only modifiers that make Commons and
 * stock-motion search overly restrictive. Strip only those generic modifiers:
 * "blue jay bird wildlife" must search for the SPECIES "blue jay". */
export function hudHudMotionProviderTerms(subject:string):string{
 const stripped=subject.replace(/\b(?:wildlife|photography|photograph|photos?|pictures?|birds?|animals?|nature|landscape|stock|illustration|high quality|safari|macro|cinematic|documentary)\b/gi," ")
  .replace(/\s+/g," ").trim();
 return stripped||subject;
}
const httpsFrom=(value:unknown,hosts:readonly string[]):string|null=>{
 if(typeof value!=="string"||value.length>1800)return null;
 try{
  const u=new URL(value);
  if(u.protocol!=="https:"||u.username||u.password||u.port&&u.port!=="443")return null;
  const host=u.hostname.toLowerCase();
  return hosts.some(h=>host===h||host.endsWith("."+h))?u.href:null;
 }catch{return null}
};
const clean=(text:unknown)=>typeof text==="string"?
 text.replace(/<[^>]*>/g," ").replace(/&(?:amp|quot|lt|gt|nbsp);/g," ")
 .replace(/\s+/g," ").trim().slice(0,180):"";
const unsuitable=/\b(?:horror|scary|monster|demon|devil|nightmare|war|battle|shoot|kill|death|gore|blood|injury|sexy|nude|bikini|lingerie|adult|erotic|anime|meme|prank|fail|reaction|celebrity lookalike)\b/i;
function safeMotion(item:HudHudPublicMotion,subject:string):boolean{
 const exactBird=hudHudNamedBirdCaption(subject);
 if(exactBird&&!exactBird.test(item.title))return false;
 return Boolean(item.title&&item.credit&&!unsuitable.test(item.title+" "+item.credit)&&
  hudHudSourceMatchesSubject(item.title,subject)&&
  hudHudFamilyPhotoMetadataAllowed({title:item.title,source:item.source,
   pageUrl:item.sourceUrl,imageUrl:item.poster}));
}
const PEXELS=["pexels.com","videos.pexels.com"],PIXABAY=["pixabay.com","cdn.pixabay.com"];
const GIPHY=["giphy.com","giphyusercontent.com"];
const VIDEO_HOSTS=["videos.pexels.com","cdn.pixabay.com","upload.wikimedia.org","media.giphy.com","giphy.com"];
type PexelsClip={url?:string;image?:string;duration?:number;video_files?:Array<{
 link?:string;file_type?:string;width?:number;height?:number
 }>;user?:{name?:string}};
async function searchPexels(subject:string):Promise<HudHudPublicMotion[]>{
 const key=process.env.PEXELS_API_KEY;
 if(!key)return [];
 try{
  const endpoint=new URL("https://api.pexels.com/v1/videos/search");
  endpoint.searchParams.set("query",subject);endpoint.searchParams.set("per_page","12");
  const res=await fetch(endpoint,{headers:{Authorization:key,Accept:"application/json"},
   signal:AbortSignal.timeout(5500),cache:"no-store",redirect:"error"});
  if(!res.ok)return [];
  const data=await res.json() as {videos?:PexelsClip[]};
  return (data.videos||[]).flatMap(v=>{
   if(!v.duration||v.duration>45||v.duration<2)return [];
   const sourceUrl=httpsFrom(v.url,PEXELS),poster=httpsFrom(v.image,PEXELS);
   const slug=sourceUrl?new URL(sourceUrl).pathname.split("/").filter(Boolean)
    .filter(part=>!/^\d+$/.test(part)&&part!=="video").join(" ").replace(/-/g," "):"";
   // Pexels' API often supplies no title; a purely numeric URL supplies no
   // evidence for exact species/models. Skip instead of inventing a caption.
   const title=clean(slug);
   const files=(v.video_files||[]).filter(f=>f.file_type==="video/mp4"&&
    typeof f.width==="number"&&f.width>=320&&f.width<=1280)
    .sort((a,b)=>(a.width||9999)-(b.width||9999));
   const src=httpsFrom(files[0]?.link,VIDEO_HOSTS);
   if(!title||!poster||!sourceUrl||!src)return [];
   return [{kind:"video" as const,src,poster,title,source:"Pexels" as const,
    sourceUrl,credit:clean(v.user?.name)||"Pexels creator"}];
  }).filter(item=>safeMotion(item,subject)).slice(0,4);
 }catch{return []}
}
type PixabayClip={tags?:string;pageURL?:string;duration?:number;picture_id?:string;
 user?:string;videos?:{small?:{url?:string};medium?:{url?:string};large?:{url?:string}}};
async function searchPixabay(subject:string):Promise<HudHudPublicMotion[]>{
 const key=process.env.PIXABAY_API_KEY;
 if(!key)return [];
 try{
  const url=new URL("https://pixabay.com/api/videos/");
  url.searchParams.set("key",key);url.searchParams.set("q",subject);
  url.searchParams.set("safesearch","true");url.searchParams.set("per_page","12");
  const res=await fetch(url,{signal:AbortSignal.timeout(5500),cache:"no-store",redirect:"error"});
  if(!res.ok)return [];
  const data=await res.json() as {hits?:PixabayClip[]};
  return (data.hits||[]).flatMap(v=>{
   if(!v.duration||v.duration>45||v.duration<2||!v.picture_id)return [];
   const sourceUrl=httpsFrom(v.pageURL,PIXABAY);
   const src=httpsFrom(v.videos?.small?.url||v.videos?.medium?.url,VIDEO_HOSTS);
   const poster=httpsFrom("https://i.vimeocdn.com/video/"+v.picture_id+"_640x360.jpg",["vimeocdn.com"]);
   const title=clean(v.tags);
   if(!src||!poster||!sourceUrl||!title)return [];
   return [{kind:"video" as const,src,poster,title,source:"Pixabay" as const,
    sourceUrl,credit:clean(v.user)||"Pixabay contributor"}];
  }).filter(item=>safeMotion(item,subject)).slice(0,4);
 }catch{return []}
}
type CommonsFile={title?:string;imageinfo?:Array<{url?:string;thumburl?:string;mime?:string;size?:number;
 extmetadata?:Record<string,{value?:string}>}>};
async function searchCommons(subject:string):Promise<HudHudPublicMotion[]>{
 try{
  const url=new URL("https://commons.wikimedia.org/w/api.php");
  for(const [k,v] of Object.entries({action:"query",format:"json",generator:"search",
   gsrsearch:subject+" filetype:video",gsrnamespace:"6",gsrlimit:"12",
   prop:"imageinfo",iiprop:"url|mime|size|extmetadata",iiurlwidth:"600"}))url.searchParams.set(k,v);
  const res=await fetch(url,{signal:AbortSignal.timeout(6000),cache:"no-store",redirect:"error"});
  if(!res.ok)return [];
  const data=await res.json() as {query?:{pages?:Record<string,CommonsFile>}};
  return Object.values(data.query?.pages||{}).flatMap(file=>{
   const meta=file.imageinfo?.[0],attrs=meta?.extmetadata||{};
   if(!meta||!/video\/(?:mp4|webm|ogg)/.test(meta.mime||"")||
    !Number.isFinite(meta.size)||Number(meta.size)>25_000_000)return [];
   const license=clean(attrs.LicenseShortName?.value);
   if(!/\b(?:CC0|CC BY(?:-SA)?|Public domain|PD-)/i.test(license))return [];
   const src=httpsFrom(meta.url,["upload.wikimedia.org"]);
   const poster=httpsFrom(meta.thumburl,["upload.wikimedia.org"]);
   const title=clean(file.title?.replace(/^File:/,"").replace(/\.(?:webm|mp4|ogv|ogg)$/i,"").replace(/_/g," "));
   const sourceUrl=file.title?"https://commons.wikimedia.org/wiki/"+encodeURIComponent(file.title.replace(/ /g,"_")):"";
   const credit=clean(attrs.Artist?.value)||"Wikimedia Commons contributor";
   if(!src||!poster||!title)return [];
   return [{kind:"video" as const,src,poster,title,source:"Wikimedia Commons" as const,
    sourceUrl,credit,license,licenseUrl:httpsFrom(attrs.LicenseUrl?.value,["creativecommons.org","wikimedia.org"])||undefined}];
  }).filter(item=>safeMotion(item,subject)).slice(0,4);
 }catch{return []}
}
type GiphyClip={title?:string;rating?:string;url?:string;user?:{display_name?:string;is_verified?:boolean};
 images?:{original?:{mp4?:string};fixed_height_still?:{url?:string};original_still?:{url?:string}}};
async function searchGiphy(subject:string):Promise<HudHudPublicMotion[]>{
 const key=process.env.GIPHY_API_KEY;
 if(!key)return [];
 try{
  const url=new URL("https://api.giphy.com/v1/gifs/search");
  for(const [k,v] of Object.entries({api_key:key,q:subject,limit:"12",rating:"g",lang:"en"}))
   url.searchParams.set(k,v);
  const res=await fetch(url,{signal:AbortSignal.timeout(5500),cache:"no-store",redirect:"error"});
  if(!res.ok)return [];
  const data=await res.json() as {data?:GiphyClip[]};
  return (data.data||[]).flatMap(v=>{
   // G-rated metadata AND a verified publisher AND a moderated preview are
   // all required for family-friendly public GIF playback.
   if(v.rating!=="g"||!v.user?.is_verified)return [];
   const src=httpsFrom(v.images?.original?.mp4,VIDEO_HOSTS);
   const poster=httpsFrom(v.images?.fixed_height_still?.url||v.images?.original_still?.url,GIPHY);
   const sourceUrl=httpsFrom(v.url,GIPHY),title=clean(v.title);
   if(!src||!poster||!sourceUrl||!title)return [];
   return [{kind:"gif" as const,src,poster,title,source:"GIPHY" as const,
    sourceUrl,credit:clean(v.user?.display_name)||"GIPHY creator"}];
  }).filter(item=>safeMotion(item,subject)).slice(0,4);
 }catch{return []}
}
const cache=new Map<string,{expires:number;value:HudHudPublicMotion|null}>();
const inflight=new Map<string,Promise<HudHudPublicMotion|null>>();
export function cachedHudHudPublicMotion(subject:string):HudHudPublicMotion|null|undefined{
 const hit=cache.get(subject.toLowerCase());
 return hit&&Date.now()<hit.expires?hit.value:undefined;
}
/** Pixel-moderate the actual preview, fail closed on moderation failure.
 * The poster is not full temporal verification of every video frame.
 * Only allow short sourced clips from our explicit host allowlist. */
export async function searchHudHudPublicMotion(raw:string):Promise<HudHudPublicMotion|null>{
 const subject=hudHudPublicMotionQuery(raw);if(!subject)return null;
 const key=subject.toLowerCase(),hit=cachedHudHudPublicMotion(subject);
 if(hit!==undefined)return hit;
 const running=inflight.get(key);if(running)return running;
 const task=(async()=>{
  const lookup=hudHudMotionProviderTerms(subject);
  const groups=await Promise.all([searchPexels(lookup),searchPixabay(lookup),
   searchCommons(lookup),searchGiphy(lookup)]);
  // Search refinements don't relax the exact original subject-species gate.
  const exact=groups.map(items=>items.filter(item=>safeMotion(item,subject)));
  const choices=exact.flat().filter((m,i,a)=>a.findIndex(x=>x.src===m.src)===i).slice(0,9);
  if(!choices.length)return null;
  const imageInputs:ImageSearchResult[]=choices.map(m=>({
   title:m.title,source:m.source,pageUrl:m.sourceUrl,imageUrl:m.poster,thumbnailUrl:m.poster
  }));
  const reviewed=await moderateHudHudPublicImages(imageInputs);
  const accepted=new Set(reviewed.map(x=>x.imageUrl));
  return choices.find(m=>accepted.has(m.poster))||null;
 })().catch(()=>null).then(value=>{
  cache.set(key,{value,expires:Date.now()+(value?180_000:30_000)});
  if(cache.size>80)cache.delete(cache.keys().next().value!);
  return value;
 }).finally(()=>inflight.delete(key));
 inflight.set(key,task);return task;
}
