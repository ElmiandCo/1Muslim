/** Bounded server-only photo adapters for HudHud.
 * All providers receive a PUBLIC topic, never an account/profile, raw audio
 * or chat transcript. Credentials never leave Next.js server code.
 * Sources are not proof of visual truth: existing relevance filters still apply.
 */
import type {ImageSearchResult} from "./one-muslim-image-search";
import {isPublicCommonsImageQuery} from "./one-muslim-commons-images";

type AnyRecord=Record<string,unknown>;
const object=(x:unknown):AnyRecord=>x&&typeof x==="object"&&!Array.isArray(x)?x as AnyRecord:{};
const array=(x:unknown):unknown[]=>Array.isArray(x)?x:[];
const value=(v:unknown,max=180):string=>typeof v==="string"?v
 .replace(/<[^>]*>/g," ").replace(/[\u0000-\u001f\u007f]/g," ")
 .replace(/\s+/g," ").trim().slice(0,max):"";
const url=(v:unknown):string|null=>{
 if(typeof v!=="string"||v.length>1800)return null;
 try{
  const u=new URL(v);
  if(u.protocol!=="https:"||u.username||u.password||u.port&&u.port!=="443"||
   /^(?:localhost|127\.|10\.|192\.168\.|169\.254\.)/i.test(u.hostname)||
   /^172\.(?:1[6-9]|2\d|3[01])\./.test(u.hostname)||
   /(?:\.local|\.internal)$/i.test(u.hostname))return null;
  return u.href;
 }catch{return null;}
};
const positiveInt=(v:unknown):number|undefined=>
 typeof v==="number"&&Number.isSafeInteger(v)&&v>0&&v<=40000?v:undefined;
const safePhoto=(p:ImageSearchResult):ImageSearchResult|null=>
 url(p.pageUrl)&&url(p.imageUrl)&&url(p.thumbnailUrl)&&p.title?p:null;
const getJson=async(raw:string,headers:Record<string,string>):Promise<unknown>=>{
 try{
  const response=await fetch(raw,{headers:{"Accept":"application/json",...headers},
   cache:"no-store",signal:AbortSignal.timeout(3000),redirect:"error"});
  console.info("[HH51] provider",new URL(raw).hostname,response.status);
  if(!response.ok)return null;
  return await response.json() as unknown;
 }catch(err){
  console.info("[HH51] provider",new URL(raw).hostname,err instanceof SyntaxError?"invalid_json":
   err instanceof Error&&err.name==="TimeoutError"?"timeout":"network");
  return null;
 }
};
const safePage=(p:unknown)=>url(p)||"";
const put=(results:ImageSearchResult[],photo:ImageSearchResult)=>{
 const valid=safePhoto(photo);
 if(valid&&!results.some(item=>item.imageUrl===valid.imageUrl))results.push(valid);
};
/** Pexels lists the provider's description in alt, not in the photographer name. */
export function parsePexelsPhotos(json:unknown):ImageSearchResult[]{
 const results:ImageSearchResult[]=[];
 for(const raw of array(object(json).photos).slice(0,24)){
  const p=object(raw),src=object(p.src);
  const imageUrl=url(src.large2x)||url(src.large)||url(src.original);
  const thumbnailUrl=url(src.medium)||url(src.landscape)||imageUrl;
  const pageUrl=url(p.url);
  const title=value(p.alt,160);
  if(!title||!imageUrl||!thumbnailUrl||!pageUrl||new URL(pageUrl).hostname!=="www.pexels.com")continue;
  const photographer=value(p.photographer,75);
  put(results,{title,pageUrl,imageUrl,thumbnailUrl,
   source:("Pexels"+(photographer?" · "+photographer:"")).slice(0,135),
   ...(photographer?{attribution:photographer}:{}),
   ...(positiveInt(p.width)?{width:positiveInt(p.width)}:{}),
   ...(positiveInt(p.height)?{height:positiveInt(p.height)}:{})});
 }
 return results;
}
export async function searchPexelsPhotos(subject:string):Promise<ImageSearchResult[]>{
 if(!isPublicCommonsImageQuery(subject)||!process.env.PEXELS_API_KEY)return [];
 const endpoint=new URL("https://api.pexels.com/v1/search");
 endpoint.searchParams.set("query",subject);
 endpoint.searchParams.set("per_page","24");
 const json=await getJson(endpoint.href,{Authorization:process.env.PEXELS_API_KEY});
 return parsePexelsPhotos(json);
}
/** Unsplash requires their CDN image URL to remain unproxied. Keep a photo
 * link and photographer credit alongside it for required attribution. */
export function parseUnsplashPhotos(json:unknown):ImageSearchResult[]{
 const results:ImageSearchResult[]=[];
 for(const raw of array(object(json).results).slice(0,24)){
  const p=object(raw),sizes=object(p.urls),links=object(p.links),user=object(p.user);
  if(p.premium===true||p.plus===true)continue;
  const imageUrl=url(sizes.regular)||url(sizes.small);
  const thumbnailUrl=url(sizes.small)||imageUrl;
  const html=url(links.html),photographerBase=url(object(user.links).html);
  const downloadLocation=url(links.download_location);
  const title=value(p.alt_description||p.description,160);
  const artist=value(user.name,75);
  // Every Unsplash API photo must retain a real profile, exact attribution
  // and per-photo download event URL. Missing metadata means skip it, not
  // invent a photographer name or send an inaccurate tracking event.
  if(!title||!imageUrl||!thumbnailUrl||!html||!artist||!photographerBase||!downloadLocation||
   !["unsplash.com","www.unsplash.com"].includes(new URL(html).hostname)||
   !["unsplash.com","www.unsplash.com"].includes(new URL(photographerBase).hostname)||
   !/^\/@[A-Za-z0-9_-]{1,45}\/?$/.test(new URL(photographerBase).pathname)||
   new URL(downloadLocation).hostname!=="api.unsplash.com"||
   !/^\/photos\/[A-Za-z0-9_-]{3,64}\/download$/.test(new URL(downloadLocation).pathname))continue;
  const page=new URL(html),photographer=new URL(photographerBase);
  for(const link of [page,photographer]){
   link.searchParams.set("utm_source","1muslim_live");
   link.searchParams.set("utm_medium","referral");
  }
  const pageUrl=page.href,photographerUrl=photographer.href;
  put(results,{title,pageUrl,imageUrl,thumbnailUrl,
   source:("Unsplash · "+artist).slice(0,135),
   attribution:artist,photographerUrl,downloadLocation,
   ...(positiveInt(p.width)?{width:positiveInt(p.width)}:{}),
   ...(positiveInt(p.height)?{height:positiveInt(p.height)}:{})});
 }
 return results;
}
export async function searchUnsplashPhotos(subject:string):Promise<ImageSearchResult[]>{
 const key=process.env.UNSPLASH_ACCESS_KEY;
 if(!isPublicCommonsImageQuery(subject)||!key)return [];
 const endpoint=new URL("https://api.unsplash.com/search/photos");
 endpoint.searchParams.set("query",subject);
 endpoint.searchParams.set("per_page","24");
 endpoint.searchParams.set("orientation","landscape");
 const json=await getJson(endpoint.href,{"Authorization":"Client-ID "+key,"Accept-Version":"v1"});
 return parseUnsplashPhotos(json);
}
/** Openverse is keyless. Commercially reusable CC0 / PD / CC BY / CC BY-SA
 * are allowed, with creator and actual licence information preserved.
 * Never offer non-commercial images in a paid membership product.
 */
const openLicense=/^(?:cc0|pdm|by|by-sa)$/i;
export function parseOpenversePhotos(json:unknown):ImageSearchResult[]{
 const results:ImageSearchResult[]=[];
 for(const raw of array(object(json).results).slice(0,24)){
  const p=object(raw);
  if(p.mature===true||p.category&&p.category!=="photograph")continue;
  const license=value(p.license,25).toLowerCase();
  if(!openLicense.test(license))continue;
  const imageUrl=url(p.url),thumbnailUrl=url(p.thumbnail)||imageUrl;
  const pageUrl=url(p.foreign_landing_url);
  const title=value(p.title,160);
  if(!title||!imageUrl||!thumbnailUrl||!pageUrl)continue;
  const licenseUrl=url(p.license_url);
  const artist=value(p.creator,70);
  if((license==="by"||license==="by-sa")&&(!licenseUrl||!artist))continue;
  const licenseName=(license==="pdm"?"Public Domain":license==="cc0"?"CC0":"CC "+license.toUpperCase())+
   (value(p.license_version,8)?" "+value(p.license_version,8):"");
  put(results,{title,pageUrl,imageUrl,thumbnailUrl,
   source:("Openverse · "+(artist?artist+" · ":"")+licenseName).slice(0,180),
   attribution:artist||"Openverse",license:licenseName,
   ...(licenseUrl?{licenseUrl}:{}),
   ...(positiveInt(p.width)?{width:positiveInt(p.width)}:{}),
   ...(positiveInt(p.height)?{height:positiveInt(p.height)}:{})});
 }
 return results;
}
export async function searchOpenversePhotos(subject:string):Promise<ImageSearchResult[]>{
 if(!isPublicCommonsImageQuery(subject))return [];
 const endpoint=new URL("https://api.openverse.org/v1/images/");
 endpoint.searchParams.set("q",subject);
 endpoint.searchParams.set("page_size","20");
 endpoint.searchParams.set("license_type","commercial");
 const json=await getJson(endpoint.href,{"User-Agent":"1MuslimLive-HudHud/1.0 (https://1muslim.live; licensed media search)"});
 return parseOpenversePhotos(json);
}
/** Legacy adapter ONLY for an already-enabled Google Custom Search account.
 * This endpoint is closed to new customers and sunsets January 1, 2027.
 * Do not encourage a new API signup or use it after that date.
 */
export function parseGoogleLegacyPhotos(json:unknown):ImageSearchResult[]{
 const results:ImageSearchResult[]=[];
 for(const raw of array(object(json).items).slice(0,10)){
  const p=object(raw),image=object(p.image);
  const imageUrl=url(p.link);
  const thumbnailUrl=url(image.thumbnailLink)||imageUrl;
  const pageUrl=url(image.contextLink);
  const title=value(p.title,160);
  if(!title||!imageUrl||!thumbnailUrl||!pageUrl)continue;
  put(results,{title,pageUrl,imageUrl,thumbnailUrl,
   source:new URL(pageUrl).hostname.replace(/^www\./,""),
   ...(positiveInt(image.width)?{width:positiveInt(image.width)}:{}),
   ...(positiveInt(image.height)?{height:positiveInt(image.height)}:{})});
 }
 return results;
}
export async function searchGoogleLegacyPhotos(subject:string):Promise<ImageSearchResult[]>{
 const key=process.env.GOOGLE_CUSTOM_SEARCH_API_KEY,cx=process.env.GOOGLE_CUSTOM_SEARCH_CX;
 if(!isPublicCommonsImageQuery(subject)||!key||!cx||Date.now()>=Date.UTC(2027,0,1))return [];
 const endpoint=new URL("https://customsearch.googleapis.com/customsearch/v1");
 endpoint.searchParams.set("key",key);
 endpoint.searchParams.set("cx",cx);
 endpoint.searchParams.set("q",subject);
 endpoint.searchParams.set("num","10");
 endpoint.searchParams.set("searchType","image");
 endpoint.searchParams.set("safe","active");
 const json=await getJson(endpoint.href,{});
 return parseGoogleLegacyPhotos(json);
}
