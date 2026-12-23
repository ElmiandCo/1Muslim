/** Shared family-first gate for public HudHud photographs.
 * This metadata gate is defense in depth, NOT a substitute for server-side
 * moderation of the actual image pixels. It also rejects old browser caches.
 * Apply identically to the main stage, slides and Explore thumbnails.
 */
import {hudHudScreenVisualAllowed} from "./hudhud-official-screen-visual.mjs";
import {hudHudQuickGreeting} from "./hudhud-quick-greeting.ts";
import {hudHudUnresolvedPhotoReference} from "./hudhud-live-photo-intent.mjs";

export type HudHudPublicPhotoMetadata={
 title?:unknown;
 source?:unknown;
 pageUrl?:unknown;
 imageUrl?:unknown;
 thumbnailUrl?:unknown;
};

/** First-party membership questions require the real native product UI, never
 * stock pricing screenshots. Match complete product requests, not ordinary uses
 * of "one Muslim", religious freedom, or third-party pricing.
 * This is visual routing, not a quote, checkout action or account lookup. */
export function hudHudFirstPartyPricingIntent(question:string):boolean{
 if(typeof question!=="string"||question.length>240)return false;
 let q=question.normalize("NFKC").toLowerCase()
  .replace(/[’‘]/g,"'").replace(/\bwhat's\b/g,"what is")
  .replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
 q=q.replace(/^(?:(?:hey|hi|hello|okay|ok|so|well|um|uh)\s+)+/,"");
 const addressed=/^(?:hud ?hud|hood ?hood) /.test(q);
 if(addressed)q=q.replace(/^(?:hud ?hud|hood ?hood) /,"");
 q=q.replace(/^please /,"").replace(/ please$/,"");
 if(!q||/\b(?:versus|vs|compared to|compare|comparison|competitor|freedom)\b/.test(q))return false;
 const brand="(?:(?:1 ?muslim|one muslim)(?: live| com)?(?: app| website| platform)?|hud ?hud(?: ai)?)";
 const tier="(?:(?:hud ?hud|1 ?muslim|one muslim)(?: live)? (?:security access|unlocked|pro|platinum)|security access|hudhud unlocked|hudhud pro)";
 const product="(?:"+brand+"|"+tier+")";
 const terms="(?:prices?|pricing(?: plans?| page| cards?)?|membership(?: plans?)?|subscriptions?(?: plans?)?|paid plans?|free (?:access|tier|plan|limits?)|costs?|fees|plans?|usage limits?)";
 const own="(?:"+brand+" "+terms+"|"+terms+" (?:for|of|on) "+brand+"|"+brand+" (?:free|paid)|"+tier+" (?:price|pricing|cost|fee))";
 const optThe="(?:the )?";
 return [
  new RegExp("^is "+optThe+product+" (?:free|paid|free to use|free of charge|a free app|a paid app)$"),
  new RegExp("^does "+optThe+product+" (?:cost money|cost anything|have a free (?:plan|tier|version)|charge(?: for access)?)$"),
  new RegExp("^how much (?:does "+optThe+product+" (?:cost|charge)|(?:is|are) "+optThe+product+"(?: "+terms+")?|(?:do i|would i|do we) pay (?:for|to use) "+optThe+product+"|does it cost to (?:use|join) "+optThe+product+")$"),
  new RegExp("^what (?:does "+optThe+brand+" charge|(?:is|are) "+optThe+own+")$"),
  new RegExp("^(?:(?:can|could|would) you )?(?:show(?: me| us)?|open|tell me about|explain|let me see) "+optThe+own+"$"),
  new RegExp("^"+own+"$")
 ].some(re=>re.test(q))||addressed&&/^(?:is (?:your app|your service|this app) free|how much (?:do you charge|does your app cost|is your subscription)|what (?:is|are) your (?:prices|pricing|plans|membership plans|subscription prices)|show me your (?:pricing|prices|membership plans))$/.test(q);
}

/** A short voice check is a conversation, not permission to browse random
 * internet portraits. A later explicit photo request remains unaffected. */
export function hudHudConversationNeedsNoWebPhotos(question:string):boolean{
 // The same settled-turn classifier drives both Home quick replies and
 // media eligibility. Otherwise a local identity reply can still trigger
 // independent Explore, storyboard, motion and image-provider requests.
 // Until a canonical public referent is supplied by the same settled turn,
 // never turn an unrelated answer phrase or stale gallery into a photo lookup.
 if(hudHudFirstPartyPricingIntent(question)||hudHudQuickGreeting(question)||hudHudUnresolvedPhotoReference(question))return true;
 const q=question.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
 if(!q||q.length>90||/\b(?:picture|pictures|photo|photos|image|images|show|draw|visual)\b/.test(q))
  return false;
 return /^(?:(?:hey|hi|hello|salam|salaam|assalamu alaikum|as salamu alaikum)(?: (?:there|hudhud|hoodhood|hud hud))?|(?:hey |hi |hello )?(?:hudhud |hoodhood |hud hud )?(?:can you hear (?:me|us)|do you hear (?:me|us)|are you (?:there|listening)|can you listen to me|is (?:my|the) (?:mic|microphone) (?:on|working))|(?:(?:hey|hi|hello) )?(?:(?:hudhud|hoodhood|hud hud) )?(?:how are you(?: doing)?|how you doing|how s it going)|(?:okay|ok|thanks|thank you|stop|pause|go ahead|continue|yes|no)(?: hudhud)?)$/.test(q);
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

/** User-centered visual formatting. A UI screenshot, web-settings capture,
 * chart, or infographic is NOT an ordinary photographic illustration.
 * Only use these graphics when the question explicitly requests that sort
 * of visual, or a specific screen/menu walkthrough. Metadata is a fast
 * defensive check; it does not pretend to inspect the actual image pixels.
 * Crucially, do not infer this intent from an irrelevant image's caption. */
export function hudHudPhotoIsSuitableDisplayFormat(photo:HudHudPublicPhotoMetadata,question:string):boolean{
 const title=typeof photo.title==="string"?photo.title:"";
 const source=typeof photo.source==="string"?photo.source:"";
 const urls=[photo.pageUrl,photo.imageUrl,photo.thumbnailUrl]
  .filter((x):x is string=>typeof x==="string").join(" ");
 const caption=(title+" "+source+" "+urls).toLowerCase();
 const q=question.trim().toLowerCase();
 const expresslyVisual=/(?:\b(?:screenshot|screen\s*shot|screen\s*capture|diagram|infographic|flowchart|chart|graph|visual\s+(?:steps|instructions)|screen\s+recording)\b|\b(?:show|see|open|where\s+is|locate)\b.{0,30}\b(?:settings\s+screen|menu\s+screen|screen\s+menu|interface\s+screenshot)\b)/i.test(q);
 if(hudHudFirstPartyPricingIntent(question)||!hudHudScreenVisualAllowed(photo,question))return false;
 if(expresslyVisual)return true;
 // A movie-poster search has a legitimate poster requirement; don't use
 // the poster exclusion for films, shows or a named media release.
 const film=/(?:\b(?:movie|film|cinema|tv\s+show|television\s+show|series|episode|poster\s+for)\b)/i.test(q);
 if(!film&&/\b(?:infographics?|flowcharts?|slide\s*deck|slide\s*show|slideshare|prezi|text\s*(?:graphic|image)|information\s*card|educational\s*card|annotated\s*screenshot|instructions?\s*chart)\b/i.test(caption))return false;
 if(/\b(?:screenshot|screen\s*shot|screen\s*capture|screen\s*recording|screen\s*grab|ui\s*snapshot|settings\s*screen|browser\s*settings|param[eè]tres\s*(?:chrome|google)|google\s*chrome\s*(?:language|settings)|how\s*to\s*(?:change|switch|configure|set)\s*(?:the\s*)?(?:google\s*)?(?:chrome|browser)\s*language)\b/i.test(caption))return false;
 const tutorialHost=/(?:intowindows\.com|windowsreport\.com|thewindowsclub\.com|howtogeek\.com|techwiser\.com|makeuseof\.com)/i.test(caption);
 if(tutorialHost&&/(?:\b(?:settings|configur(?:ation|e)|menu|preferences|language\s*change|language\s*settings|screen\s*shot|how\s*to\s*change)\b|param[eè]tres)/i.test(caption))return false;
 return true;
}
