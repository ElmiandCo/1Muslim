import {HUDHUD_PUBLIC_PHOTO_TOPICS} from "./hudhud-public-scene-topics.ts";
import {hudHudSourceMatchesSubject} from "./hudhud-media-relevance.ts";
import {hudHudVisualKeywordCues,type HudHudKeywordCue} from "./hudhud-visual-keyword-timeline.ts";
import {hudHudScreenPosterSubject,hudHudScreenPosterCaptionMatches,hudHudScreenPortraitSubject,hudHudScreenPortraitCaptionMatches} from "./hudhud-screen-media.ts";
import {hudHudExactPublicEntityCaptionMatches} from "./hudhud-exact-public-entities.ts";
import {hudHudMediaTitleMatchesCaption} from "./hudhud-scene-topics.ts";

/** This is only an in-memory visual decision. The first-party storyboard's
 * activeChar is a real browser speech boundary where supported, otherwise its
 * already-existing best-effort audio progress estimate. Never invent audio
 * timestamps and never submit speech, profiles, or transcripts to a provider.
 */
export type HudHudCueImage={title:string;imageUrl:string;thumbnailUrl?:string;source?:string;pageUrl?:string};
export type HudHudSpokenPhoto<T extends HudHudCueImage>={cue:HudHudKeywordCue;photo:T};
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
 const topic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(entry=>entry.query===cue.query);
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
  const key=cue.query.trim().toLowerCase();
  if(key&&!unique.has(key))unique.set(key,cue);
 }
 const subjects=[...unique.values()];
 if(subjects.length<2)return photos.slice(0,cap);
 const chosen:T[]=[];
 const seen=new Set<string>();
 const add=(photo:T)=>{
  const key=assetKey(photo.imageUrl);
  if(!key||seen.has(key)||chosen.length>=cap)return false;
  seen.add(key);chosen.push(photo);return true;
 };
 // Retain overview precedence only when it cannot crowd out an actual beat.
 const opening=cap>subjects.length?photos[0]:undefined;
 if(opening)add(opening);
 const openingCue=opening?subjects.find(cue=>hudHudPhotoMatchesSpokenCue(opening.title,cue)):undefined;
 for(const cue of subjects){
  if(chosen.length>=cap)break;
  if(cue===openingCue)continue;
  const candidate=photos.find(photo=>!seen.has(assetKey(photo.imageUrl))&&
   hudHudPhotoMatchesSpokenCue(photo.title,cue));
  if(candidate)add(candidate);
 }
 for(const photo of photos){
  if(chosen.length>=cap)break;
  add(photo);
 }
 return chosen;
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
 const cue=hudHudSpokenCueAtChar(hudHudVisualKeywordCues(question,narration,20),activeChar);
 if(!cue)return null;
 const photo=photos.find(item=>hudHudPhotoMatchesSpokenCue(item.title,cue));
 return photo?{cue,photo}:null;
}

/** One look-ahead photo is warmed in the browser's existing image cache. */
export function hudHudNextSpokenPhoto<T extends HudHudCueImage>(
 question:string,narration:string,activeChar:number,photos:readonly T[]
):HudHudSpokenPhoto<T>|null{
 const cues=hudHudVisualKeywordCues(question,narration,20);
 const next=cues.find(cue=>cue.start>activeChar);
 if(!next)return null;
 const photo=photos.find(item=>hudHudPhotoMatchesSpokenCue(item.title,next));
 return photo?{cue:next,photo}:null;
}
