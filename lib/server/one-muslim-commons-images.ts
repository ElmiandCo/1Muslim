import type {ImageSearchResult} from "./one-muslim-image-search";
import {constraints,matchesContext} from "../../app/lib/hudhud-visual-training.ts";

/** Second server-only discovery source. Commons metadata does not certify
 * depicted content or legal rights. HudHud still verifies topic relevance. */
type MetadataField={value?:unknown};
type CommonsImageInfo={url?:unknown;thumburl?:unknown;descriptionurl?:unknown;mime?:unknown;width?:unknown;height?:unknown;extmetadata?:Record<string,MetadataField>};
type CommonsPage={title?:unknown;index?:unknown;imageinfo?:CommonsImageInfo[]};
type CommonsPayload={query?:{pages?:CommonsPage[]}};

const MAX_RESULTS=12;
const ENTITIES:Record<string,string>={"&amp;":"&","&quot;":"\"","&apos;":"'","&lt;":"<","&gt;":">","&nbsp;":" "};
const clean=(raw:unknown,max=130):string=>typeof raw==="string"?
 raw.replace(/<[^>]*>/g," ").replace(/&(?:amp|quot|apos|lt|gt|nbsp);/gi,match=>ENTITIES[match.toLowerCase()]||" ")
 .replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,max):"";
const https=(raw:unknown):string|null=>{
 if(typeof raw!=="string"||raw.length>2048)return null;
 try{const u=new URL(raw);return u.protocol==="https:"&&!u.username&&!u.password?u.href:null}catch{return null}
};
const licensePattern=/^(?:CC0(?:\s*1\.0)?|Public\s+domain|CC\s+BY(?:-SA)?\s+(?:2\.0|2\.5|3\.0|4\.0))$/i;
const attributionLicense=/^CC\s+BY(?:-SA)?\s+/i;
const PRIVATE=/\b(?:password|passphrase|secret|token|api\s*key|confidential|private|medical\s+records?|health\s+records?|social\s+security|credit\s+card|bank\s+account|personal\s+data)\b/i;

/** A new provider only receives short PUBLIC image subjects, never personal
 * questions, transcripts, addresses, account data or audio. */
export function isPublicCommonsImageQuery(query:string):boolean{
 return typeof query==="string"&&query.trim().length>=2&&query.length<=120
  &&!PRIVATE.test(query)
  &&!/\b(?:my|our|your)\s+(?:phone|email|address|location|medical|health|profile|messages|secrets?|photos?)(?:\s+\w+)?\b/i.test(query)
  &&!/@|\b\d{6,}\b/.test(query);
}

export function parseCommonsImageResults(payload:unknown):ImageSearchResult[]{
 const pages=(payload as CommonsPayload|null)?.query?.pages;
 if(!Array.isArray(pages))return [];
 const results:ImageSearchResult[]=[],seen=new Set<string>();
 for(const page of [...pages].sort((a,b)=>Number(a.index??10000)-Number(b.index??10000))){
  const info=page.imageinfo?.[0];
  if(!info||!/^image\/(?:jpeg|png|webp)$/i.test(String(info.mime??"")))continue;
  const imageUrl=https(info.url),thumbnailUrl=https(info.thumburl)||imageUrl;
  const pageUrl=https(info.descriptionurl);
  if(!imageUrl||!thumbnailUrl||!pageUrl||seen.has(pageUrl))continue;
  if(new URL(pageUrl).hostname!=="commons.wikimedia.org"
   ||new URL(imageUrl).hostname!=="upload.wikimedia.org"
   ||new URL(thumbnailUrl).hostname!=="upload.wikimedia.org")continue;
  const meta=info.extmetadata||{};
  const license=clean(meta.LicenseShortName?.value,50);
  if(!licensePattern.test(license))continue;
  const artist=clean(meta.Artist?.value,80);
  const licenseUrl=https(meta.LicenseUrl?.value);
  // CC BY and BY-SA cannot display without visible artist+license attribution.
  if(attributionLicense.test(license)&&(!artist||!licenseUrl||
   new URL(licenseUrl).hostname!=="creativecommons.org"))continue;
  const title=clean(page.title,160).replace(/^File:/i,"").replace(/\.[a-z0-9]{2,5}$/i,"");
  if(!title)continue;
  seen.add(pageUrl);
  // The current UI displays `source` beside a link to the Commons file page.
  const source=["Wikimedia Commons",...(artist?[artist]:[]),license].join(" · ").slice(0,180);
  results.push({title,pageUrl,imageUrl,thumbnailUrl,source,license,
   ...(licenseUrl?{licenseUrl}:{}),...(artist?{attribution:artist}:{}),
   ...(typeof info.width==="number"?{width:info.width}:{}),
   ...(typeof info.height==="number"?{height:info.height}:{})
  });
  if(results.length===MAX_RESULTS)break;
 }
 return results;
}

/** Optional no-key Commons retrieval; never expose unreviewed art as evidence. */
export async function searchCommonsImages(publicSubject:string):Promise<ImageSearchResult[]>{
 if(!isPublicCommonsImageQuery(publicSubject))return [];
 const url=new URL("https://commons.wikimedia.org/w/api.php");
 for(const [name,value] of Object.entries({
  action:"query",generator:"search",gsrsearch:publicSubject,gsrnamespace:"6",gsrlimit:"24",
  prop:"imageinfo",iiprop:"url|size|mime|extmetadata",iiurlwidth:"960",iiextmetadatalanguage:"en",
  iiextmetadatafilter:"LicenseShortName|LicenseUrl|Artist",format:"json",formatversion:"2"
 }))url.searchParams.set(name,value);
 try{
  const response=await fetch(url.toString(),{
   headers:{Accept:"application/json","User-Agent":"1MuslimLive-HudHud/1.0 (https://1muslim.live; public licensed image lookup)"},
   cache:"no-store",redirect:"error",signal:AbortSignal.timeout(3000)
  });
  console.info("[HH51] Commons",response.status);
  if(!response.ok)return [];
  return parseCommonsImageResults(await response.json());
 }catch(err){
  console.info("[HH51] Commons",err instanceof SyntaxError?"invalid_json":
   err instanceof Error&&err.name==="TimeoutError"?"timeout":"network");
  return [];
 }
}

// Curated article names only. Never send a conversation, user identifier or
// guessed entity to Wikidata. P18 nominates a file, it cannot grant rights.
const articles=new Map([
 "Dog","Cat","Pelican","Squirrel","Elephant","Giraffe","Zebra","Penguin","Horse","Lion","Leopard",
 "Cheetah","Tiger","Camel","Polar bear","Red panda","Blue whale","Sea lion","Dolphin","Butterfly",
 "Oak","Sunflower","Cactus","Eiffel Tower","Great Wall of China","Colosseum","Moon","Mars","Saturn",
 "Telescope","Bicycle","Lighthouse","Volcano","Waterfall","Glacier","Mosque","Kaaba"
].map(title=>[title.toLowerCase(),title]));
export async function searchWikidataPhoto(query:string):Promise<ImageSearchResult[]>{
 const title=articles.get(query.trim().toLowerCase());
 if(!title||!isPublicCommonsImageQuery(query))return [];
 const signal=AbortSignal.timeout(2800);
 const lookup=async(host:"www.wikidata.org"|"commons.wikimedia.org",args:Record<string,string>)=>{
  const url=new URL("https://"+host+"/w/api.php");
  url.search=new URLSearchParams({...args,format:"json",formatversion:"2"}).toString();
  const res=await fetch(url.href,{headers:{Accept:"application/json",
   "User-Agent":"1MuslimLive-HudHud/5.2 (https://1muslim.live; licensed media lookup)"},
   signal,cache:"no-store",redirect:"error"});
  console.info("[HH52] reference",host,res.status);
  if(!res.ok)throw Error("Reference unavailable");
  return res.json();
 };
 try{
  const data=await lookup("www.wikidata.org",{action:"wbgetentities",sites:"enwiki",titles:title,
   languages:"en",props:"labels|claims"});
  type Entity={id?:string;labels?:{en?:{value?:string}};claims?:{P18?:{rank?:string;mainsnak?:{datavalue?:{value?:unknown}}}[]}};
  const entities=Object.values<Entity>(data?.entities||{});
  const item=entities[0];
  if(entities.length!==1||!/^Q\d+$/.test(item.id||"")||item.labels?.en?.value?.toLowerCase()!==title.toLowerCase())return [];
  const images=item.claims?.P18?.filter(c=>c.rank!=="deprecated")||[];
  const file=(images.find(c=>c.rank==="preferred")||images[0])?.mainsnak?.datavalue?.value;
  if(typeof file!=="string"||file.length>200||!/^[^|{}<>#\r\n]+\.(?:jpe?g|png|webp)$/i.test(file))return [];
  const meta=await lookup("commons.wikimedia.org",{action:"query",titles:"File:"+file,prop:"imageinfo",
   iiprop:"url|size|mime|extmetadata",iiurlwidth:"960",iiextmetadatalanguage:"en",
   iiextmetadatafilter:"LicenseShortName|LicenseUrl|Artist"});
  const pages=meta?.query?.pages;
  if(!Array.isArray(pages)||pages.length!==1||pages[0]?.title?.replaceAll("_"," ")!=="File:"+file.replaceAll("_"," "))return [];
  const [photo]=parseCommonsImageResults(meta);
  if(!photo)return [];
  // Keep the actual filename visible and retain its Commons attribution.
  return [{...photo,title:title+" — "+photo.title,imageUrl:photo.thumbnailUrl}];
 }catch{return []}
}

/** Known device categories are much cleaner than broad text search ("taken with
 * iPhone" photos, accessories and rumors). For the reported model, independently
 * checked File pages seed the live Commons API; no raw image URL or license is
 * hard-coded. Every result still passes the same rights and pixel gates. */
const exactDeviceFiles:Readonly<Record<string,readonly string[]>>={
 "iphone 18 pro":[
  "File:Apple iPhone 18 Pro (2026-11-13) 2.jpg",
  "File:IPhone 18 Pro - black 01.jpg",
  "File:IPhone 18 Pro - black 02.jpg",
  "File:IPhone 18 Pro (01).jpg",
  "File:IPhone 18 Pro (02).jpg",
  "File:IPhone 18 Pro rear.jpg",
  "File:Silver Apple iPhone 18 Pro (2026-11-13).jpg"
 ]
};
export function exactDeviceCommonsParams(raw:string):URLSearchParams|null{
 if(!isPublicCommonsImageQuery(raw))return null;
 const c=constraints(raw);
 if(!c.model)return null;
 const model=c.model;
 const category=/^iphone \d{1,2}(?:e| pro max| pro| plus| mini)?$/.test(model)?
  "IPhone "+model.slice(7).replace(/\b[a-z]/g,x=>x.toUpperCase()):
  /^galaxy s\d{2}(?: ultra)?$/.test(model)?"Samsung Galaxy "+model.slice(7).replace(/\b[a-z]/g,x=>x.toUpperCase()):
  /^macbook (?:air|pro) m\d$/.test(model)?"MacBook "+model.slice(8).replace(/\b[a-z]/g,x=>x.toUpperCase()):"";
 if(!category)return null;
 const seed=exactDeviceFiles[model];
 const lookup:Record<string,string>=seed?{titles:seed.join("|")}:{generator:"categorymembers",gcmtitle:"Category:"+category,gcmtype:"file",gcmlimit:"24"};
 return new URLSearchParams({action:"query",...lookup,prop:"imageinfo",iiprop:"url|size|mime|extmetadata",
  iiurlwidth:"960",iiextmetadatalanguage:"en",iiextmetadatafilter:"LicenseShortName|LicenseUrl|Artist",format:"json",formatversion:"2"});
}
export async function searchExactDeviceCommons(raw:string):Promise<ImageSearchResult[]>{
 const params=exactDeviceCommonsParams(raw);
 if(!params)return [];
 const endpoint=new URL("https://commons.wikimedia.org/w/api.php");
 endpoint.search=params.toString();
 try{
  const response=await fetch(endpoint,{headers:{Accept:"application/json","User-Agent":"1MuslimLive-HudHud/6 (https://1muslim.live; licensed exact product lookup)"},
   signal:AbortSignal.timeout(3000),cache:"no-store",redirect:"error"});
  console.info("[HH63] exact-device source",response.status);
  if(!response.ok)return [];
  // Review and display the SAME bounded Commons rendition, not the large
  // original that can exceed a moderation provider's file/pixel limit.
  return parseCommonsImageResults(await response.json()).filter(p=>matchesContext(p.title,raw))
   .map(p=>({...p,imageUrl:p.thumbnailUrl}));
 }catch{return []}
}
