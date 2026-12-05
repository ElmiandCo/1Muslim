/** Shared family-first gate for public HudHud photographs.
 * This metadata gate is defense in depth, NOT a substitute for server-side
 * moderation of the actual image pixels. It also rejects old browser caches.
 * Apply identically to the main stage, slides and Explore thumbnails.
 */
export type HudHudPublicPhotoMetadata={
 title?:unknown;
 source?:unknown;
 pageUrl?:unknown;
 imageUrl?:unknown;
 thumbnailUrl?:unknown;
};

/** A short voice check is a conversation, not permission to browse random
 * internet portraits. A later explicit photo request remains unaffected. */
export function hudHudConversationNeedsNoWebPhotos(question:string):boolean{
 const q=question.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
 if(!q||q.length>90||/\b(?:picture|pictures|photo|photos|image|images|show|draw|visual)\b/.test(q))
  return false;
 return /^(?:(?:hey|hi|hello|salam|salaam|assalamu alaikum|as salamu alaikum)(?: (?:there|hudhud|hoodhood|hud hud))?|(?:hey |hi |hello )?(?:hudhud |hoodhood |hud hud )?(?:can you hear (?:me|us)|do you hear (?:me|us)|are you (?:there|listening)|can you listen to me|is (?:my|the) (?:mic|microphone) (?:on|working))|(?:okay|ok|thanks|thank you|stop|pause|go ahead|continue|yes|no)(?: hudhud)?)$/.test(q);
}

const unsafeTerms=/\b(?:nsfw|porn(?:ography|ographic)?|xxx|hentai|erotic|fetish|onlyfans|sex(?:ual|ually)?|sexy|seductive|lingerie|underwear|bikini|topless|bottomless|nude|nudity|naked|stripper|striptease|prostitut(?:e|ion)|adult[- ]?only|explicit|gore|gory|blood(?:y|ied)?|bleeding|bleeds?|wounds?|injur(?:y|ies|ed)|mutilat(?:e|ion|ed)|decapitat(?:ed|ion)|corpse|dead body|gunshot|shooting victim|stabbing|murder|suicid(?:e|al)|self[- ]?harm|torture|abuse victim|brutal|graphic violence|disturbing|horror|zombie|evil milk)\b/i;
const prohibitedHost=/(?:^|\.)(?:evilmilk\.com|pornhub\.com|xvideos\.com|xnxx\.com|redtube\.com|xhamster\.com|onlyfans\.com)$/i;
/** Third-party preview/paid image watermarks are NOT final presentation art.
 * Keep regular, freely sourced Unsplash photographs — only Unsplash+ and
 * stock-preview pages are blocked. Text/URL checks complement pixel safety.
 */
const watermarkPreview=/unsplash\s*\+|unsplash\s+plus|\b(?:watermarked?|stock\s+preview|preview\s+only|comp\s+image|sample\s+watermark|istockphoto|shutterstock|getty\s*images?|dreamstime|alamy)\b/i;

function publicUrl(value:unknown):URL|null{
 if(typeof value!=="string"||value.length>2048)return null;
 try{
  const u=new URL(value);
  if(u.protocol!=="https:"||u.username||u.password||
   /^(?:localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname)||
   /^172\.(?:1[6-9]|2\d|3[01])\./.test(u.hostname)||
   /(?:\.local|\.internal)$/i.test(u.hostname))return null;
  return u;
 }catch{return null;}
}
function descriptivePath(url:URL):string{
 let path=url.pathname;
 try{path=decodeURIComponent(path)}catch{}
 return path.replace(/[\/_.%-]+/g," ").slice(0,450);
}
export function hudHudFamilyPhotoMetadataAllowed(photo:HudHudPublicPhotoMetadata):boolean{
 if(typeof photo.title!=="string"||!photo.title.trim())return false;
 const urls=[photo.pageUrl,photo.imageUrl,photo.thumbnailUrl].filter(value=>value!==undefined&&value!==null);
 const parsed:URL[]=[];
 for(const value of urls){
  const url=publicUrl(value);
  if(!url||prohibitedHost.test(url.hostname))return false;
  parsed.push(url);
 }
 // This metadata screening also works for a photo without a source URL,
 // but the renderer separately demands HTTPS image and attribution URLs.
 const caption=[photo.title,typeof photo.source==="string"?photo.source:"",
  ...parsed.map(descriptivePath)].join(" ");
 return !unsafeTerms.test(caption)&&!watermarkPreview.test(caption)&&
  !parsed.some(url=>url.hostname==="plus.unsplash.com"||
   /(?:^|\/)plus(?:\/|$)/i.test(url.pathname)&&
   /(?:^|\.)unsplash\.com$/i.test(url.hostname));
}
