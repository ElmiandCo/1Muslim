import type {ImageSearchResult} from "./one-muslim-image-search";
import {isPublicCommonsImageQuery} from "./one-muslim-commons-images.ts";
import {claimSerperImageUnit} from "./search-api-quota.ts";
import {hudHudGoogleThumbnailIdentity} from "../../app/lib/hudhud-smart-photo-filmstrip.ts";

/** Google Images discovery via Serper, not a Google license or direct Google API.
 * Never send account data, transcripts, or arbitrary remote image fetches.
 * One bounded request per eligible uncached public subject, no paid retries. */
const ENDPOINT="https://google.serper.dev/images";
const MAX_RESULTS=10;
let blockedUntil=0;
const sensitive=/\b(?:my|mine|our|ours|your|yours|private|confidential|password|passphrase|secret|token|api\s*key|account|email|address|phone number|social security|ssn|credit card|bank|medical records?|health records?|diagnosis|symptoms|messages?|text[- ]only|no photos|no images|without images|without photos)\b/i;
export function serperSubjectAllowed(subject:string):boolean{
 return isPublicCommonsImageQuery(subject)&&subject.length<=100&&subject.trim().split(/\s+/).length<=12
  &&!sensitive.test(subject)&&!/[<>{}\[\]@:/\\\r\n!?]|\b\d{5,}\b/.test(subject)
  &&!/^(?:i|we|you|he|she|they|tell me|what|who|why|how|where|when|can you|could you|would you|do you)\b/i.test(subject.trim());
}
function publicHttps(raw:unknown):URL|null{
 if(typeof raw!=="string"||raw.length>2048)return null;
 try{
  const u=new URL(raw),h=u.hostname.toLowerCase();
  if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash||
   !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(h)||
   /(?:^|\.)(?:localhost|local|internal|lan|home|onion|test|invalid)$/.test(h)||
   Array.from(u.searchParams.keys()).some(k=>/^(?:token|access_token|key|api[-_]?key|signature|sig|auth|password|x-amz-.*)$/i.test(k)))return null;
  return u;
 }catch{return null;}
}
/** Only Google's fixed thumbnail CDN and image endpoint may be decoded locally.
 * Reject lookalike hosts, arbitrary paths, credentials, and unexpected parameters. */
export function isSerperGoogleThumbnail(raw:unknown):boolean{
 const u=publicHttps(raw);
 if(!u||!/^encrypted-tbn[0-9]\.gstatic\.com$/.test(u.hostname)||u.pathname!=="/images")return false;
 return u.searchParams.getAll("q").length===1&&/^tbn:[A-Za-z0-9_-]{12,500}$/.test(u.searchParams.get("q")||"")
  &&Array.from(u.searchParams.keys()).every(k=>["q","s","usqp"].includes(k));
}
function trustedOriginal(raw:unknown):URL|null{
 const u=publicHttps(raw);
 if(!u)return null;
 // Keep the initial connector on the existing public media CDNs. Arbitrary
 // origins remain thumbnail-only, avoiding unsafe fetches and hotlink failures.
 if(u.hostname==="upload.wikimedia.org"&&u.pathname.startsWith("/wikipedia/commons/"))return u;
 if(u.hostname==="live.staticflickr.com"&&/^\/\d+\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(u.pathname))return u;
 return null;
}
type Row={title?:unknown;link?:unknown;imageUrl?:unknown;thumbnailUrl?:unknown;imageWidth?:unknown;imageHeight?:unknown;thumbnailWidth?:unknown;thumbnailHeight?:unknown};
const dimension=(value:unknown):number|undefined=>
 typeof value==="number"&&Number.isSafeInteger(value)&&value>=32&&value<=20000?value:undefined;
export function parseSerperPhotos(raw:unknown):ImageSearchResult[]{
 const rows=(raw as {images?:unknown}|null)?.images;
 if(!Array.isArray(rows))return [];
 const out:ImageSearchResult[]=[],seen=new Set<string>();
 for(const item of rows.slice(0,MAX_RESULTS)){
  if(!item||typeof item!=="object")continue;
  const row=item as Row,page=publicHttps(row.link),original=trustedOriginal(row.imageUrl);
  const thumbnail=isSerperGoogleThumbnail(row.thumbnailUrl)?publicHttps(row.thumbnailUrl):null;
  const media=original||thumbnail;
  const title=typeof row.title==="string"?row.title.replace(/<[^>]*>/g," ").replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,160):"";
  if(!page||!media||!title)continue;
  const id=hudHudGoogleThumbnailIdentity(media.href)??media.href;
  if(seen.has(id))continue;
  seen.add(id);
  const width=dimension(original?row.imageWidth:row.thumbnailWidth),height=dimension(original?row.imageHeight:row.thumbnailHeight);
  out.push({title,pageUrl:page.href,imageUrl:media.href,thumbnailUrl:media.href,
   source:page.hostname.replace(/^www\./,"")+" · Google Images via Serper",
   ...(width?{width}:{}),...(height?{height}:{})});
  // Google result metadata does not establish copyright or export rights.
 }
 return out;
}
type Options={key?:string;enabled?:boolean;fetchImpl?:typeof fetch;reserve?:()=>Promise<boolean>};
export async function searchSerperPhotos(subject:string,options:Options={}):Promise<ImageSearchResult[]>{
 const key=options.key??process.env.SERPER_API_KEY;
 const enabled=options.enabled??(process.env.HUDHUD_SERPER_IMAGES!=="off");
 if(!enabled||!key?.trim()||!serperSubjectAllowed(subject)||Date.now()<blockedUntil)return [];
 try{
  if(!await (options.reserve??claimSerperImageUnit)())return [];
  const response=await (options.fetchImpl??fetch)(ENDPOINT,{
   method:"POST",headers:{"X-API-KEY":key,"Content-Type":"application/json",Accept:"application/json"},
   body:JSON.stringify({q:subject.trim(),gl:"us",hl:"en",num:MAX_RESULTS,safe:"active"}),
   redirect:"error",cache:"no-store",signal:AbortSignal.timeout(2600)
  });
  console.info("[HudHud images] Serper",response.status);
  if([401,402,403,429].includes(response.status))blockedUntil=Date.now()+300_000;
  if(!response.ok)return [];
  return parseSerperPhotos(await response.json());
 }catch{return [];}
}

/** A maximum of two already caption-ranked Google results enter the front
 * of the existing review batch. No extra provider request or review slots.
 * Protected official, curated, community and named-source results retain
 * their existing order. Safety, verification and owner feedback run later. */
export function preferSerperPhotos(ranked:ImageSearchResult[],serperRanked:ImageSearchResult[],protectedSource:boolean):ImageSearchResult[]{
 if(protectedSource||!serperRanked.length)return ranked;
 const seen=new Set<string>(),out:ImageSearchResult[]=[];
 for(const photo of [...serperRanked.slice(0,2),...ranked]){
  const id=hudHudGoogleThumbnailIdentity(photo.imageUrl)??photo.imageUrl.split("?")[0].toLowerCase();
  if(seen.has(id))continue;
  seen.add(id);out.push(photo);
  if(out.length===15)break;
 }
 return out;
}
