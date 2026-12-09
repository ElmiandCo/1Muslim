import type {ImageSearchResult} from "./one-muslim-image-search";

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
  prop:"imageinfo",iiprop:"url|size|mime|extmetadata",iiurlwidth:"900",format:"json",formatversion:"2"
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
