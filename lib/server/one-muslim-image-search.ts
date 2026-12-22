import {discoverPhotos} from "./hudhud-openai-intelligence";
import {verifyTopPhotos,visionBlocked} from "./hudhud-photo-verification";
import {reserves} from "./hudhud-visual-feedback";
import {subjectOf,matchesContext} from "../../app/lib/hudhud-visual-training";
import {hudHudCommunityPhotoSubject,hudHudCommunityCaptionMatches} from "../../app/lib/hudhud-public-scene-topics";
import {publicPortraitSearch} from "./hudhud-public-portrait";
import {searchCommonsImages,isPublicCommonsImageQuery,searchWikidataPhoto} from "./one-muslim-commons-images";
import {
 searchOpenversePhotos,searchPexelsPhotos,searchUnsplashPhotos
} from "./one-muslim-image-providers";
import {rankHudHudImageResults} from "./hudhud-image-rank";
import {searchSerperPhotos,preferSerperPhotos} from "./one-muslim-serper-images";
import {hudHudGoogleThumbnailIdentity} from "../../app/lib/hudhud-smart-photo-filmstrip.ts";
import {hudHudOfficialScreenQuery} from "../../app/lib/hudhud-official-screen-visual.mjs";
import {searchOfficialMarvelArtwork} from "./one-muslim-marvel-official-artwork";
import {searchMarvelOfficialTrailerPreviews} from "./one-muslim-marvel-trailer-previews";
import {moderateHudHudPublicImages} from "./hudhud-family-image-moderation.ts";
import {hudHudConversationNeedsNoWebPhotos} from "../../app/lib/hudhud-family-visual-safety.ts";
import {normalizeQuery,SearchProviderError} from "./one-muslim-web-search";

export type ImageSearchResult={title:string;pageUrl:string;imageUrl:string;thumbnailUrl:string;source:string;width?:number;height?:number;license?:string;licenseUrl?:string;attribution?:string;photographerUrl?:string;downloadLocation?:string};
export type ImageSearchResponse={preferredUrl?:string;visualRevision?:string;query:string;results:ImageSearchResult[];total:number;provider:string};
type BraveImageResult={title?:unknown;url?:unknown;thumbnail?:{src?:unknown};properties?:{url?:unknown;width?:unknown;height?:unknown};meta_url?:{hostname?:unknown}};
const cache=new Map<string,{expires:number;response:ImageSearchResponse}>();
const inflight=new Map<string,Promise<ImageSearchResponse>>();
// A 402 is an account/billing state, not an image relevance failure.
// Avoid repeatedly spending latency on the same unavailable Brave service.
let braveImagesPaymentBlockedUntil=0;
/** Cached PUBLIC results do not consume additional provider requests.
 * A fresh paid Brave lookup happens at most once per warm Vercel instance.
 */
export function cachedSearchImages(query:string):ImageSearchResponse|null{
 const normalized=normalizeQuery(query);
 if(normalized.length<2)return null;
 const hit=cache.get(normalized.toLowerCase());
 if(!hit||hit.expires<=Date.now())return null;
 // A different query can flag an asset after this response was cached.
 const results=hit.response.results.filter(p=>!visionBlocked(p));
 return results.length===hit.response.total?hit.response:{...hit.response,results,total:results.length};
}
const httpsUrl=(value:unknown):string|null=>{
 if(typeof value!=="string"||value.length>1800)return null;
 try{
  const u=new URL(value);
  if(u.protocol!=="https:"||u.username||u.password||u.port&&u.port!=="443"||
   /^(?:localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname)||
   /^172\.(?:1[6-9]|2\d|3[01])\./.test(u.hostname)||/(?:\.local|\.internal)$/i.test(u.hostname))return null;
  return u.href;
 }catch{return null;}
};
function parseBravePhotos(raw:unknown):ImageSearchResult[]{
 const json=raw as {results?:BraveImageResult[]}|null;
 const result:ImageSearchResult[]=[];const seen=new Set<string>();
 for(const item of Array.isArray(json?.results)?json.results:[]){
  const thumbnailUrl=httpsUrl(item.thumbnail?.src);
  const imageUrl=httpsUrl(item.properties?.url)||thumbnailUrl;
  const pageUrl=httpsUrl(item.url);
  if(!thumbnailUrl||!imageUrl||!pageUrl||seen.has(pageUrl+"|"+imageUrl))continue;
  const host=new URL(pageUrl).hostname.replace(/^www\./,"");
  const title=typeof item.title==="string"?
   item.title.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,160):"";
  if(!title)continue;
  seen.add(pageUrl+"|"+imageUrl);
  result.push({title,pageUrl,imageUrl,thumbnailUrl,source:host,
   ...(typeof item.properties?.width==="number"?{width:item.properties.width}:{}),
   ...(typeof item.properties?.height==="number"?{height:item.properties.height}:{})});
 }
 return result;
}
async function searchBravePhotos(subject:string):Promise<{images:ImageSearchResult[];error:SearchProviderError|null}>{
 // An existing web-search key never opts public image queries into paid search.
 if(process.env.HUDHUD_BRAVE_IMAGES!=="on")return {images:[],error:null};
 const key=process.env.BRAVE_SEARCH_API_KEY;
 if(!key)return {images:[],error:new SearchProviderError("Brave Search is not configured.",503)};
 if(Date.now()<braveImagesPaymentBlockedUntil)
  return {images:[],error:new SearchProviderError("Brave image access requires a billing update.",503)};
 const endpoint=new URL("https://api.search.brave.com/res/v1/images/search");
 endpoint.searchParams.set("q",subject);
 // The image search API isn't paginated. A larger count costs ONE request
 // and improves exact-subject matches for tires, pets, vehicles and materials.
 endpoint.searchParams.set("count","60");
 endpoint.searchParams.set("safesearch","strict");
 let response:Response;
 try{response=await fetch(endpoint.href,{
  headers:{Accept:"application/json","X-Subscription-Token":key},
  cache:"no-store",signal:AbortSignal.timeout(3000),redirect:"error"
 })}catch(err){
  console.info("[HH51] Brave",err instanceof Error&&err.name==="TimeoutError"?"timeout":"network");
  return {images:[],error:new SearchProviderError("Image search temporarily unavailable.",503)}}
 console.info("[HH51] Brave",response.status);
 if(response.status===429)return {images:[],error:new SearchProviderError("Image search is busy. Try again shortly.",429)};
 if(response.status===402){
  braveImagesPaymentBlockedUntil=Date.now()+300_000;
  console.warn("[HudHud images] Brave Image Search returned HTTP 402 (billing/credits required); using licensed/official fallbacks.");
  return {images:[],error:new SearchProviderError("Brave image search requires an account billing update.",503)};
 }
 if(!response.ok){
  // Diagnostic contains only a provider status, NEVER token or request URL.
  if(/\b(?:avengers|iron[ -]?man)\b/i.test(subject))
   console.info("[HudHud film source] Brave image endpoint status",response.status);
  return {images:[],error:new SearchProviderError("Image search temporarily unavailable.",503)};
 }
 try{return {images:parseBravePhotos(await response.json()),error:null}}
 catch{return {images:[],error:new SearchProviderError("Image search response unavailable.",503)}}
}
/** A provider cannot turn an unrelated image into "verified" media.
 * First caption-rank the entire union, then display only relevant matches.
 * Diverse providers supply candidates; exact scene/text guards still decide.
 */
const countRelevant=(photos:ImageSearchResult[],subject:string)=>
 rankHudHudImageResults(photos.filter(photo=>matchesContext(photo.title,subject)),subject).length;
const unique=(groups:ImageSearchResult[][]):ImageSearchResult[]=>{
 const seen=new Set<string>(),out:ImageSearchResult[]=[];
 // Round robin across APIs: a noisy first API must not starve Commons or stock.
 for(let i=0;i<60;i++)for(const group of groups){
  const photo=group[i];
  if(!photo)continue;
  const id=photo.pageUrl.startsWith("https://commons.wikimedia.org/wiki/File:")?
   photo.pageUrl.split("#")[0]:(hudHudGoogleThumbnailIdentity(photo.imageUrl)??photo.imageUrl.split("?")[0].toLowerCase());
  if(seen.has(id))continue;seen.add(id);out.push(photo);
  if(out.length>=110)return out;
 }
 return out;
};
// Public, source-captioned community examples. These are CANDIDATES, not
// pre-approved pixels: they must enter the same mandatory moderation and
// owner rejection pipeline as every live result.
const communityReserves:ImageSearchResult[]=[
 {title:"Two Muslim girls talking in narrow alleyway",pageUrl:"https://www.pexels.com/photo/two-muslim-girls-talking-in-narrow-alleyway-34797717/",
  imageUrl:"https://images.pexels.com/photos/34797717/pexels-photo-34797717/free-photo-of-two-muslim-girls-talking-in-narrow-alleyway.jpeg?auto=compress&dpr=1&h=750&w=1260",
  thumbnailUrl:"https://images.pexels.com/photos/34797717/pexels-photo-34797717/free-photo-of-two-muslim-girls-talking-in-narrow-alleyway.jpeg?auto=compress&dpr=1&h=750&w=1260",
  source:"Pexels · Vikram Aditya",attribution:"Vikram Aditya",license:"Pexels License",licenseUrl:"https://www.pexels.com/license/",width:1260,height:750},
 {title:"Muslim girls at Istiqlal Mosque in Jakarta",pageUrl:"https://commons.wikimedia.org/wiki/File:Muslim_girls_at_Istiqlal_Mosque_jakarta.png",
  imageUrl:"https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Muslim_girls_at_Istiqlal_Mosque_jakarta.png/960px-Muslim_girls_at_Istiqlal_Mosque_jakarta.png",
  thumbnailUrl:"https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Muslim_girls_at_Istiqlal_Mosque_jakarta.png/960px-Muslim_girls_at_Istiqlal_Mosque_jakarta.png",
  source:"Wikimedia Commons · Henrik Hansson / Globaljuggler · CC BY-SA 3.0",attribution:"Henrik Hansson / Globaljuggler",license:"CC BY-SA 3.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/3.0/",width:960,height:658},
 {title:"Muslim women praying outdoors in colorful attire",pageUrl:"https://www.pexels.com/photo/muslim-women-praying-outdoors-in-colorful-attire-31412912/",
  imageUrl:"https://images.pexels.com/photos/31412912/pexels-photo-31412912.jpeg?auto=compress&cs=tinysrgb&w=1280",
  thumbnailUrl:"https://images.pexels.com/photos/31412912/pexels-photo-31412912.jpeg?auto=compress&cs=tinysrgb&w=1280",
  source:"Pexels · Bigshow Lamar Campton",attribution:"Bigshow Lamar Campton",license:"Pexels License",licenseUrl:"https://www.pexels.com/license/"},
 {title:"Muslim men praying together at a mosque",pageUrl:"https://www.pexels.com/photo/muslim-men-praying-5226156/",
  imageUrl:"https://images.pexels.com/photos/5226156/pexels-photo-5226156.jpeg?auto=compress&cs=tinysrgb&w=1280",
  thumbnailUrl:"https://images.pexels.com/photos/5226156/pexels-photo-5226156.jpeg?auto=compress&cs=tinysrgb&w=1280",
  source:"Pexels · Ahmet Polat",attribution:"Ahmet Polat",license:"Pexels License",licenseUrl:"https://www.pexels.com/license/"}
];
async function performSearch(normalized:string):Promise<ImageSearchResponse>{
 const allowed=isPublicCommonsImageQuery(normalized);
 // Only short, public topics can leave our server for independent providers.
 if(!allowed)throw new SearchProviderError("Only public image topics are supported.",400);
 // The consumer's image lookup has a 10.5s deadline. Source requests
 // must happen concurrently: serial Brave -> Openverse -> Commons would
 // always time out on a slow API and leave the huge photo stage empty.
 // Only public subjects reach these independent, keyless services.
 // Concurrent studio-targeted search for public Marvel screen subjects.
 // This is additional verified SOURCE discovery, not a copyright license.
 const officialQuery=hudHudOfficialScreenQuery(normalized);
 const started=Date.now();
 // Stock and public providers share the same discovery window. A miss from
 // one provider never starts a second serial round or invalidates the rest.
 const extraSources=discoverPhotos(normalized).catch(()=>[] as ImageSearchResult[]);
 const [{images:brave,error:braveFailure},openverse,preloadedCommons,{images:studio},studioArtwork,trailerPreviews,
  pexels,unsplash,wikidata,serper]=await Promise.all([
  searchBravePhotos(normalized),
  searchOpenversePhotos(normalized),
  searchCommonsImages(normalized),
  officialQuery?searchBravePhotos(officialQuery):Promise.resolve({images:[],error:null}),
  officialQuery?searchOfficialMarvelArtwork(normalized):Promise.resolve([]),
  officialQuery?searchMarvelOfficialTrailerPreviews(normalized):Promise.resolve([]),
  searchPexelsPhotos(normalized).catch(()=>[]),searchUnsplashPhotos(normalized).catch(()=>[]),
  searchWikidataPhoto(normalized).catch(()=>[]),
  searchSerperPhotos(normalized)
 ]);
 const relevantBrave=countRelevant([...studioArtwork,...trailerPreviews,...studio,...serper,...brave],normalized);
 const providerMs=Date.now()-started;
 // Keep existing Commons contract for critical first-source misses, and
 // fall back also when ALL other sources still have fewer than six matches.
 const needsCommons=relevantBrave<6&&isPublicCommonsImageQuery(normalized);
 const commons=needsCommons||countRelevant(unique([serper,brave,openverse,pexels,unsplash,wikidata]),normalized)<6?
  preloadedCommons:[];
 const curated=subjectOf(normalized)?reserves.filter(item=>matchesContext(item.title,normalized)):[];
 const community=hudHudCommunityPhotoSubject(normalized)?communityReserves.filter(p=>hudHudCommunityCaptionMatches(p.title,normalized)):[];
 const candidates=unique([studioArtwork,trailerPreviews,studio,community,serper,brave,wikidata,openverse,pexels,unsplash,commons,curated])
  .filter(p=>matchesContext(p.title,normalized));
 // The full-resolution picture, not only its caption or Brave SafeSearch
 // metadata, must pass family moderation before entering the response cache.
 const ranked=preferSerperPhotos(rankHudHudImageResults(candidates,normalized),
  rankHudHudImageResults(serper.filter(p=>matchesContext(p.title,normalized)),normalized),
  Boolean(officialQuery||community.length||curated.length||wikidata.length));
 // Verify in parallel with mandatory moderation, before the public cache.
 // All surfaces still apply context-specific owner feedback after this step.
 // Start checking the stock and public feeds as soon as they arrive. A slow
 // web search must not postpone their vision and safety checks. Only new,
 // licensed records can trigger one additional bounded verification batch.
 const [primary,additional]=await Promise.all([
  verifyTopPhotos(ranked,normalized,moderateHudHudPublicImages(ranked)),
  extraSources.then(async sources=>{
   const fresh=sources.filter(p=>matchesContext(p.title,normalized)&&!ranked.some(other=>
    other.pageUrl.split("#")[0]===p.pageUrl.split("#")[0]||(hudHudGoogleThumbnailIdentity(other.imageUrl)??other.imageUrl.split("?")[0])===(hudHudGoogleThumbnailIdentity(p.imageUrl)??p.imageUrl.split("?")[0])));
   const extra=rankHudHudImageResults(fresh,normalized).slice(0,3);
   return extra.length?verifyTopPhotos(extra,normalized,moderateHudHudPublicImages(extra)):[];
  }).catch(()=>[] as ImageSearchResult[])
 ]);
 const discovered=await extraSources;
 const results=[...primary.slice(0,4),...additional,...primary.slice(4)].slice(0,15);
 console.info("[HH51] search",JSON.stringify({providerMs,totalMs:Date.now()-started,
  serper:serper.length,serperReturned:results.filter(p=>serper.some(candidate=>candidate.imageUrl===p.imageUrl)).length,brave:brave.length,openverse:openverse.length,commons:preloadedCommons.length,discovered:discovered.length,
  unsplash:unsplash.length,pexels:pexels.length,wikidata:wikidata.length,ranked:ranked.length,returned:results.length}));
 if(officialQuery)console.info("[HudHud film source] candidate counts",{
  official:studioArtwork.length,trailers:trailerPreviews.length,studio:studio.length,brave:brave.length,openverse:openverse.length,
  commons:commons.length,ranked:ranked.length,approved:results.length
 });
 if(!results.length&&braveFailure&&
    !serper.length&&!community.length&&!trailerPreviews.length&&!studioArtwork.length&&!studio.length&&!openverse.length&&!commons.length&&!pexels.length&&!unsplash.length&&!wikidata.length)
  throw braveFailure;
 const providers=[
  ["Marvel.com official media",studioArtwork],["Marvel official YouTube previews",trailerPreviews],["Brave Studio Media",studio],["Google Images (Serper)",serper],["Brave Search",brave],["Openverse",[...openverse,...curated]],["Pexels",pexels],
  ["Unsplash",unsplash],["Wikimedia Commons",[...commons,...discovered].filter(p=>!wikidata.some(w=>p.pageUrl===w.pageUrl))],["Wikidata / Wikimedia Commons",wikidata],["Source-captioned community photos",community]
 ] as const;
 // Provider labels reflect actual USED image sources, not configured services.
 const active=providers.filter(([,photos])=>results.some(r=>photos.some(photo=>photo.imageUrl===r.imageUrl)))
  .map(([label])=>label);
 const result:ImageSearchResponse={
  // Even thumbnail-first clients must display the reviewed rendition.
  query:normalized,results:results.map(p=>({...p,thumbnailUrl:p.imageUrl})),total:results.length,
  provider:active.join(" + ")||"No exact sourced image"
 };
 // Don't poison a query with a 3-minute empty result if providers rate-limit.
 if(results.length){
  if(cache.size>100)cache.clear();
  cache.set(normalized.toLowerCase(),{expires:Date.now()+180_000,response:result});
 }
 return result;
}
export async function searchImages(query:string):Promise<ImageSearchResponse>{
 const normalized=normalizeQuery(query);
 if(normalized.length<2)throw new SearchProviderError("Enter at least 2 characters.",400);
 // A voice check is not an image query. Never search arbitrary portraits for it.
 if(hudHudConversationNeedsNoWebPhotos(normalized))return {
  query:normalized,results:[],total:0,provider:"Conversational response — no images"
 };
 const previous=cachedSearchImages(normalized);
 if(previous)return previous;
 const key=normalized.toLowerCase();
 const running=inflight.get(key);
 if(running)return running;
 const work=(key.startsWith("portrait:")?publicPortraitSearch(normalized).then(async result=>{
  if(result.results.length){
   const photos=await verifyTopPhotos(result.results,"portrait",Promise.resolve(result.results));
   if(!photos.length)return {...result,results:[],total:0,provider:"No verified portrait"};
  }
  if(result.results.length){
   if(cache.size>100)cache.clear();
   cache.set(key,{expires:Date.now()+180_000,response:result});
  }
  return result;
 }):performSearch(normalized)).finally(()=>inflight.delete(key));
 inflight.set(key,work);
 return work;
}
