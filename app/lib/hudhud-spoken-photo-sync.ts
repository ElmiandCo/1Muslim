import {HUDHUD_PUBLIC_PHOTO_TOPICS} from "./hudhud-public-scene-topics.ts";
import {hudHudSourceMatchesSubject} from "./hudhud-media-relevance.ts";
import {hudHudVisualKeywordCues,type HudHudKeywordCue} from "./hudhud-visual-keyword-timeline.ts";
import {hudHudScreenPosterSubject,hudHudScreenPosterCaptionMatches,hudHudScreenPortraitSubject,hudHudScreenPortraitCaptionMatches} from "./hudhud-screen-media.ts";
import {hudHudExactPublicEntityCaptionMatches} from "./hudhud-exact-public-entities.ts";
import {hudHudMediaTitleMatchesCaption} from "./hudhud-scene-topics.ts";
import {hudHudPhotoAssetKey} from "./hudhud-smart-photo-filmstrip.ts";

/** This is only an in-memory visual decision. The first-party storyboard's
 * activeChar is a real browser speech boundary where supported, otherwise its
 * already-existing best-effort audio progress estimate. Never invent audio
 * timestamps and never submit speech, profiles, or transcripts to a provider.
 */
/** Check the existing image API's echoed canonical public query before its
 * images can enter a different segment's cache. Case/spacing differences
 * are expected on a cache hit; distinct subjects are not interchangeable. */
export function hudHudImageResponseMatches(expected:string,actual:unknown):boolean{
 const identity=(value:string)=>value.trim().replace(/\s+/g," ").toLowerCase();
 return typeof actual==="string"&&Boolean(identity(expected))&&identity(expected)===identity(actual);
}

export type HudHudCueImage={title:string;imageUrl:string;thumbnailUrl?:string;source?:string;pageUrl?:string};
export type HudHudSpokenPhoto<T extends HudHudCueImage>={cue:HudHudKeywordCue;photo:T};
/** Resolve both display URL and Commons File page to one original asset
 * within the candidate pool. Ordinary article pages can contain many images.
 * Preserve URL aliases even when only one source record supplies a page. */
function hudHudCueAssetKeys(photos:readonly HudHudCueImage[],assetKey:(url:string)=>string){
 const parents=new Map<string,string>();
 const root=(key:string):string=>{
  let current=key;
  while(parents.has(current))current=parents.get(current)!;
  return current;
 };
 const pageOwners=new Map<string,string>();
 for(const photo of photos){
  const key=assetKey(photo.imageUrl);
  const page=photo.pageUrl?.startsWith("https://commons.wikimedia.org/wiki/File:")?
   photo.pageUrl.split("#")[0]:"";
  if(!key||!page)continue;
  const earlier=pageOwners.get(page);
  if(!earlier){pageOwners.set(page,key);continue}
  const first=root(earlier),current=root(key);
  if(current!==first)parents.set(current,first);
 }
 return (photo:HudHudCueImage)=>root(assetKey(photo.imageUrl));
}

/** Explore may contain later narration photos or resized copies of one asset.
 * Skip the first planned lookup only when three distinct, already vetted
 * shared photos actually cover that opening subject. */
export function hudHudSharedOpeningCovered(
 photos:readonly HudHudCueImage[],subject:string,
 assetKey:(url:string)=>string=hudHudPhotoAssetKey,
 cues:readonly HudHudKeywordCue[]=[]
):boolean{
 if(!subject.trim())return false;
 const identity=hudHudCueAssetKeys(photos,assetKey);
 const seen=new Set<string>();
 for(const photo of photos){
  const key=identity(photo);
  if(!key||seen.has(key)||!photo.title.trim())continue;
  // Apply the same narrated-subject evidence as an actual lookup. A loose
  // catalog caption must not suppress retrieval for a stricter spoken cue.
  if(!hudHudLookupPhotoMatches(photo.title,subject,cues,true))continue;
  seen.add(key);
  if(seen.size>=3)return true;
 }
 return false;
}


/** Shared Explore coverage may remove the overview lookup. Enforce the
 * narrated caption predicate at every queue position, including the first. */
export function hudHudLookupPhotoMatches(
 title:string,subject:string,cues:readonly HudHudKeywordCue[],
 _opening:boolean,facet?:RegExp
):boolean{
 const identity=(value:string)=>value.trim().replace(/\s+/g," ").toLowerCase();
 const key=identity(subject);
 if(!key||!title.trim())return false;
 const narrated=cues.filter(cue=>identity(cue.query)===key);
 // A shared query assignment must satisfy every narrated cue instance.
 if(narrated.length&&!narrated.every(cue=>hudHudPhotoMatchesSpokenCue(title,cue)))return false;
 if(facet)return facet.test(title);
 const topic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(entry=>identity(entry.query)===key);
 if(topic)return topic.caption.test(title);
 if(narrated.length)return true;
 // Even the first lookup must describe its current public subject. A
 // provider result with no caption evidence is not a safe opening image.
 return hudHudSourceMatchesSubject(title,subject);
}

/** A shared Explore photo can illustrate any independently narrated beat.
 * A whole-answer predicate can lock onto the first or last named subject
 * and discard otherwise vetted images before segment reservation. The
 * caller retains the existing question-level safety and explicit constraints. */
export function hudHudSharedPhotoMatchesPresentation(
 title:string,cues:readonly HudHudKeywordCue[],
 isRelevant:(passage:string)=>boolean,fallbackPassage=""
):boolean{
 if(!title.trim())return false;
 if(!cues.length)return isRelevant(fallbackPassage);
 if(isRelevant(""))return true;
 return cues.some(cue=>hudHudLookupPhotoMatches(title,cue.query,cues,false)&&isRelevant(cue.spoken));
}

/** Render-time ownership guard for user-selected visual frames. A turn
 * switch must not wait for a passive React reset to hide the old pin. */
export function hudHudPhotoForPresentation<T>(
 selection:{presentationKey:string;photo:T}|null,presentationKey:string
):T|null{
 return selection?.presentationKey===presentationKey?selection.photo:null;
}

/** Failure feedback belongs to the active presentation instance, not its
 * URL or title. Ignore obsolete callbacks and allow a fresh turn to retry.
 * This never modifies the separate explicit user-rejection list. */
export function hudHudRecordPhotoFailure<T extends object>(
 previous:{scope:T;urls:string[]}|null,activeScope:T|null,eventScope:T,url:string,limit:number
):{scope:T;urls:string[]}|null{
 if(activeScope!==eventScope||!url||limit<1)return previous;
 const urls=previous?.scope===eventScope?previous.urls:[];
 if(urls.includes(url))return previous;
 return {scope:eventScope,urls:[...urls,url].slice(-limit)};
}

/** Automatic visuals follow the current narration in the same render. Only
 * manual browsing may retain a debounced slide, and only within its own turn. */
export function hudHudVisualIndexForPresentation(
 selection:{presentationKey:string;index:number}|null,presentationKey:string,
 chosen:number,browsing:boolean,sceneCount:number
):number{
 const index=browsing&&selection?.presentationKey===presentationKey?selection.index:chosen;
 return Math.min(Math.max(0,index),Math.max(0,sceneCount-1));
}

/** Rotation must not borrow an asset allocated to another numbered scene.
 * Compare canonical asset identity, not the provider's resized URL. */
export function hudHudPhotoReservedForOtherScene(
 url:string,photos:readonly ({src:string}|null)[],activeIndex:number,
 assetKey:(url:string)=>string=hudHudPhotoAssetKey
):boolean{
 const key=assetKey(url);
 return Boolean(key&&photos.some((item,index)=>
  index!==activeIndex&&item&&assetKey(item.src)===key));
}

/** Carry only an actually relevant earlier frame within the same category.
 * Category alone is not evidence of relevance; blocked or mismatched photos
 * must be rejected by the active scene's existing approval predicate. */
export function hudHudCarryPhotoForScene<T extends {src:string}>(
 photos:readonly (T|null)[],categories:readonly (string|undefined)[],activeIndex:number,
 isRelevant:(photo:T)=>boolean
):T|null{
 const category=categories[activeIndex];
 if(!category||category==="unmatched")return null;
 for(let index=activeIndex-1;index>=0;index--){
  const photo=photos[index];
  if(photo&&categories[index]===category&&isRelevant(photo))return photo;
 }
 return null;
}

const strictWildlife=new Set([
 "cheetahs","leopards","jaguars","lions","tigers","hyenas","elephants",
 "giraffes","zebras","wolves","horses","greyhounds","dogs","cats"
]);

// Open headings require evidence of the actual detail. In "ink defense",
// the short word ink is essential; an unrelated defense caption is not enough.
function openHeadingCaptionMatches(title:string,heading:string):boolean{
 const tokens=(value:string)=>value.toLowerCase().normalize("NFKD")
  .replace(/[\u0300-\u036f]/g,"").match(/[a-z0-9]+/g)||[];
 const stop=new Set(["the","and","with","from","for","into","about"]);
 const required=tokens(heading).filter(word=>word.length>=3&&!stop.has(word));
 const caption=tokens(title);
 const variants=(word:string)=>[word,word+"s",
  word.endsWith("ies")?word.slice(0,-3)+"y":word,
  word.endsWith("es")?word.slice(0,-2):word,
  word.endsWith("s")?word.slice(0,-1):word];
 return required.length>0&&required.every(word=>caption.some(token=>
  variants(word).includes(token)||variants(token).includes(word)));
}

export function hudHudPhotoMatchesSpokenCue(title:string,cue:HudHudKeywordCue):boolean{
 if(!title.trim())return false;
 const screen=hudHudScreenPosterSubject(cue.query);
 if(screen)return hudHudScreenPosterCaptionMatches(title,screen);
 const actor=hudHudScreenPortraitSubject(cue.query);
 if(actor)return hudHudScreenPortraitCaptionMatches(title,actor);
 if(cue.kind==="person"||cue.kind==="vehicle")
  return hudHudExactPublicEntityCaptionMatches(title,{kind:cue.kind,query:cue.query});
 // A different mountain/monument cannot stand in for the named landmark.
 // Retain Hira's established source-verified alternative titles.
 if(cue.kind==="landmark"&&!/^(?:Cave of Hira|Jabal al Nour)$/i.test(cue.query))
  return hudHudMediaTitleMatchesCaption(title,cue.query);
 const identity=(value:string)=>value.trim().replace(/\s+/g," ").toLowerCase();
 const topic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(entry=>identity(entry.query)===identity(cue.query));
 if(topic){
  if(!topic.caption.test(title))return false;
  // A photo titled "cheetah and leopard" is not safe to describe as a
  // single cheetah. Retain the existing species-identity contradiction gate.
  if(strictWildlife.has(topic.id)&&!hudHudSourceMatchesSubject(title,cue.spoken))return false;
  return true;
 }
 // Search labels are normalized separately from exact spoken character spans.
 // Use explicit parser metadata rather than guessing a suffix of the raw span:
 // "The  camouflage" and "camouflage" have different spelling/spacing.
 // An overview-only caption is not evidence of this segment.
 if(cue.openHeading)return hudHudSourceMatchesSubject(title,cue.openHeading.subject)&&
  openHeadingCaptionMatches(title,cue.openHeading.heading);
 // For a new subject, heading alone may be generic ("Lubrication");
 // match the bounded combined source search query ("engine oil lubrication").
 const suffix=" "+cue.spoken.toLowerCase();
 if(cue.query.toLowerCase().endsWith(suffix)&&cue.query.toLowerCase()!==cue.spoken.toLowerCase()){
  const subject=cue.query.slice(0,-suffix.length);
  // An open-topic numbered beat must match BOTH the original subject and
  // that beat. An old engine-oil thumbnail cannot falsely explain Cooling.
  return hudHudSourceMatchesSubject(title,subject)&&
   hudHudSourceMatchesSubject(title,cue.spoken);
 }
 return hudHudSourceMatchesSubject(title,cue.query);
}

/** Preserve the opening photo when there is room, then reserve one distinct
 * eligible asset per spoken subject before overview alternatives fill the cap.
 * All input photos have already passed the caller's source/safety gates.
 * Missing subjects stay missing; never fabricate a match or duplicate an asset.
 */
export function hudHudReserveSpokenPhotos<T extends HudHudCueImage>(
 photos:readonly T[],cues:readonly HudHudKeywordCue[],limit:number,
 assetKey:(url:string)=>string
):T[]{
 const cap=Math.max(0,Math.floor(limit));
 if(!cap)return [];
 const unique=new Map<string,HudHudKeywordCue>();
 for(const cue of cues){
  const key=cue.query.trim().replace(/\s+/g," ").toLowerCase();
  if(key&&!unique.has(key))unique.set(key,cue);
 }
 const subjects=[...unique.values()];
 // Even a single recognized beat needs reservation before overview photos.
 // With no cues, retain input order but still canonical-deduplicate.
 const identity=hudHudCueAssetKeys(photos,assetKey);
 const chosen:T[]=[];
 const seen=new Set<string>();
 const add=(photo:T)=>{
  const key=identity(photo);
  if(!key||seen.has(key)||chosen.length>=cap)return false;
  seen.add(key);chosen.push(photo);return true;
 };
 // Retain overview precedence only when it cannot crowd out an actual beat.
 const opening=cap>subjects.length?photos[0]:undefined;
 // Use the same distinct-asset matching as live narration. Greedy
 // reservation can consume the only photo for a later subject even when
 // the earlier subject has another match. Keep the opening only when the
 // cap has room for every narrated subject plus that opening.
 const assignments=hudHudAssignSpokenPhotos(cues,photos,assetKey);
 // A generic overview alias must not consume the canonical asset before its
 // segment-specific, vetted caption can be retained. The assignment wins.
 if(opening&&!Array.from(assignments.values()).some(photo=>
  identity(photo)===identity(opening)))add(opening);
 for(const cue of subjects){
  if(chosen.length>=cap)break;
  const candidate=assignments.get(cue.query.trim().replace(/\s+/g," ").toLowerCase());
  if(candidate)add(candidate);
 }
 for(const photo of photos){
  if(chosen.length>=cap)break;
  add(photo);
 }
 return chosen;
}

/** Allocate distinct source assets across different narration subjects.
 * A repeated subject may reuse its own photo. Prefer the first available
 * match; move an earlier assignment only if that frees a match for another
 * subject without losing the earlier subject. Never match by URL alone.
 */
export function hudHudAssignSpokenPhotos<T extends HudHudCueImage>(
 cues:readonly HudHudKeywordCue[],photos:readonly T[],
 assetKey:(url:string)=>string=hudHudPhotoAssetKey
):Map<string,T>{
 const identity=hudHudCueAssetKeys(photos,assetKey);
 const assignments=new Map<string,T>();
 const owners=new Map<string,string>();
 const candidates=new Map<string,{key:string;photo:T}[]>();
 // Equivalent public labels share an asset; preserve every cue's
 // heading evidence instead of assigning from the first cue alone.
 const grouped=new Map<string,HudHudKeywordCue[]>();
 for(const cue of cues){
  const subject=cue.query.trim().replace(/\s+/g," ").toLowerCase();
  if(!subject)continue;
  const group=grouped.get(subject);
  if(group)group.push(cue);else grouped.set(subject,[cue]);
 }
 for(const [subject,group] of grouped){
  const seen=new Set<string>();
  candidates.set(subject,photos.flatMap(photo=>{
   const key=identity(photo);
   if(!key||seen.has(key)||!group.every(cue=>hudHudPhotoMatchesSpokenCue(photo.title,cue)))return [];
   seen.add(key);return [{key,photo}];
  }));
 }
 const assign=(subject:string,visited:Set<string>):boolean=>{
  if(visited.has(subject))return false;
  visited.add(subject);
  const options=candidates.get(subject)||[];
  const use=(option:{key:string;photo:T})=>{
   assignments.set(subject,option.photo);owners.set(option.key,subject);return true;
  };
  // Keep earlier selections when an unused matching asset is available.
  for(const option of options)if(!owners.has(option.key))return use(option);
  for(const option of options){
   const previous=owners.get(option.key);
   if(previous&&assign(previous,visited))return use(option);
  }
  return false;
 };
 for(const subject of candidates.keys())assign(subject,new Set<string>());
 return assignments;
}

/** Find which meaningful phrase is being said, NOT which word elapsed from a
 * wall-clock interval. Hold the last meaningful cue across connector words.
 * No cue is emitted before speech reaches its first referenced word. */
export function hudHudSpokenCueAtChar(
 cues:readonly HudHudKeywordCue[],activeChar:number
):HudHudKeywordCue|null{
 if(!Number.isFinite(activeChar)||activeChar<0)return null;
 let current:HudHudKeywordCue|null=null;
 for(const cue of cues){
  if(cue.start>activeChar)break;
  current=cue;
 }
 return current;
}

/** Select exact source-caption-matched photo at narration cursor.
 * Missing media returns null rather than claiming a photo of the wrong city,
 * animal, product or historical subject. Caller keeps the previous decoded
 * frame until its next image is ready; manual pins always override.
 */
export function hudHudPhotoForSpokenChar<T extends HudHudCueImage>(
 question:string,narration:string,activeChar:number,photos:readonly T[]
):HudHudSpokenPhoto<T>|null{
 const cues=hudHudVisualKeywordCues(question,narration,20);
 const cue=hudHudSpokenCueAtChar(cues,activeChar);
 if(!cue)return null;
 const photo=hudHudAssignSpokenPhotos(cues,photos).get(cue.query.trim().replace(/\s+/g," ").toLowerCase());
 return photo?{cue,photo}:null;
}

/** One look-ahead photo is warmed in the browser's existing image cache. */
export function hudHudNextSpokenPhoto<T extends HudHudCueImage>(
 question:string,narration:string,activeChar:number,photos:readonly T[]
):HudHudSpokenPhoto<T>|null{
 const cues=hudHudVisualKeywordCues(question,narration,20);
 if(!Number.isFinite(activeChar)||activeChar<0)return null;
 const identity=hudHudCueAssetKeys(photos,hudHudPhotoAssetKey);
 const assignments=hudHudAssignSpokenPhotos(cues,photos);
 const current=hudHudSpokenCueAtChar(cues,activeChar);
 const currentPhoto=current&&assignments.get(current.query.trim().replace(/\s+/g," ").toLowerCase());
 const currentAsset=currentPhoto?identity(currentPhoto):"";
 for(const next of cues){
  if(next.start<=activeChar)continue;
  const photo=assignments.get(next.query.trim().replace(/\s+/g," ").toLowerCase());
  if(photo&&identity(photo)!==currentAsset)return {cue:next,photo};
 }
 return null;
}

/** Warm the first available future assignment, not an unrelated fallback.
 * Missing or blocked beats do not prevent prefetching the next eligible beat.
 * The caller supplies the current presentation's already vetted allocation. */
export function hudHudNextAssignedPhotoSrc(
 cues:readonly HudHudKeywordCue[],activeChar:number,
 resolve:(cue:HudHudKeywordCue)=>string|null,maxAhead=180
):string|null{
 if(!Number.isFinite(activeChar)||activeChar<0||!Number.isFinite(maxAhead)||maxAhead<=0)return null;
 const current=hudHudSpokenCueAtChar(cues,activeChar);
 const currentSrc=current?resolve(current):null;
 const currentAsset=currentSrc?hudHudPhotoAssetKey(currentSrc):"";
 for(const cue of cues){
  if(cue.start<=activeChar||cue.start-activeChar>maxAhead)continue;
  const src=resolve(cue);
  if(src&&hudHudPhotoAssetKey(src)!==currentAsset)return src;
 }
 return null;
}
