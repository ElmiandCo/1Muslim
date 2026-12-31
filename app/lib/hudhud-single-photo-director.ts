import {hudHudPhotoAssetKey} from "./hudhud-smart-photo-filmstrip.ts";
import {hudHudNamedBirdCaption} from "./hudhud-public-scene-topics.ts";

/** One source-backed cinematic photo director, shared by all HudHud cards.
 * Relevance is checked upstream; ranking never turns a rejected/unsourced
 * image into a visual. The same source queue uses a 1-second photographic dissolve on Home.
 */
export const HUDHUD_SINGLE_DIRECTOR_FADE_MS=1000;
export const HUDHUD_SINGLE_DIRECTOR_HOLD_MS=3200;
export const HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX=8;
export type HudHudDirectedPhoto={src:string;title?:string;source?:string};
export type HudHudPhotoLane="spoken"|"scene"|"rotation";
export type HudHudQueuedPhoto={photo:HudHudDirectedPhoto;lane:HudHudPhotoLane;order:number};
const weights:Record<HudHudPhotoLane,number>={spoken:300,scene:220,rotation:100};
const tokens=(value:string)=>new Set((value.toLowerCase().match(/[a-z0-9]{3,}/g)||[])
 .filter(w=>!/^(?:photo|image|stock|picture|media|source|the|and|for|with|from|scene|jpg|webp)$/.test(w)));
export function hudHudPhotoQueueScore(entry:HudHudQueuedPhoto,spokenContext:string):number{
 const context=tokens(spokenContext),caption=tokens(entry.photo.title||"");
 let overlap=0;
 for(const word of context)if(caption.has(word))overlap++;
 // A topical caption outranks a generic provider result within its lane;
 // higher-priority spoken cues outrank independent timed rotations.
 return weights[entry.lane]+Math.min(45,overlap*12)+(entry.photo.source?3:0);
}
export function hudHudChooseThreeQueuedPhotos(
 entries:readonly HudHudQueuedPhoto[],activeSrc:string|null,spokenContext:string,
 recent:readonly string[]=[]
):HudHudQueuedPhoto|null{
 const unique=new Map<string,HudHudQueuedPhoto>();
 const namedBird=hudHudNamedBirdCaption(spokenContext);
 const activeKey=activeSrc?hudHudPhotoAssetKey(activeSrc):null;
 const recentKeys=new Set(recent.map(hudHudPhotoAssetKey));
 for(const entry of entries){
  // The exact named species owns the narrated photo beat. "Bird" is not
  // sufficient evidence for a blue jay; reject a pelican before queueing.
  if(namedBird&&!namedBird.test(entry.photo.title||""))continue;
  if(!/^https:\/\//i.test(entry.photo.src))continue;
  const key=hudHudPhotoAssetKey(entry.photo.src);
  if(!key||key===activeKey)continue;
  const existing=unique.get(key);
  if(!existing||hudHudPhotoQueueScore(entry,spokenContext)>hudHudPhotoQueueScore(existing,spokenContext))
   unique.set(key,entry);
 }
 // Rank up to EIGHT distinct provider-approved photographs, not just three.
 // Once the audience has seen all relevant frames, the clock holds the last
 // frame instead of bouncing endlessly between the first couple of images.
 const pool=[...unique.values()].sort((a,b)=>a.order-b.order).slice(0,HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX);
 if(!pool.length)return null;
 const fresh=pool.filter(x=>!recentKeys.has(hudHudPhotoAssetKey(x.photo.src)));
 // Every unique photo is used at most once per narration. Hold the final
 // verified frame instead of endlessly recycling four mountain pictures.
 if(!fresh.length&&recent.length)return null;
 const choices=fresh.length?fresh:pool;
 return [...choices].sort((a,b)=>
  hudHudPhotoQueueScore(b,spokenContext)-hudHudPhotoQueueScore(a,spokenContext)||
  a.order-b.order)[0];
}

export type HudHudCinematicTransition="fade"|"slide"|"drop"|"drop-right"|"gradient"|"swipe";
const PREMIUM_TRANSITIONS:readonly HudHudCinematicTransition[]=[
 "fade","slide","drop","drop-right","gradient","swipe"
];
/** Stable cinematic variety; never run multiple transitions concurrently.
 * Each selection dissolves in one second; media layout never animates.
 */
export function hudHudCinematicTransitionFor(src:string,sceneIndex:number):HudHudCinematicTransition{
 let hash=Math.max(0,sceneIndex);
 for(let i=0;i<src.length;i++)hash=(Math.imul(hash,31)+src.charCodeAt(i))|0;
 return PREMIUM_TRANSITIONS[Math.abs(hash%PREMIUM_TRANSITIONS.length)];
}

/** Dense spoken cues use a quick visual overlap, not a wall-clock cue.
 * Character spacing only chooses the animation style; the existing
 * storyboard playback cursor still decides when each image changes. */
export const HUDHUD_RAPID_CUE_TRANSITION_MS=280;
export type HudHudRapidCueTransition="rapid-left"|"rapid-right";
export function hudHudRapidCueTransition(
 cues:readonly {start:number;query:string}[],active:{start:number;query:string}|null
):HudHudRapidCueTransition|null{
 if(!active)return null;
 const index=cues.findIndex(c=>c.start===active.start&&c.query===active.query);
 if(index<0)return null;
 const subject=active.query.trim().toLowerCase();
 const before=cues.slice(0,index).reverse().find(c=>c.query.trim().toLowerCase()!==subject);
 const after=cues.slice(index+1).find(c=>c.query.trim().toLowerCase()!==subject);
 if(!(before&&active.start-before.start<=180)&&!(after&&after.start-active.start<=180))return null;
 return index%2===0?"rapid-left":"rapid-right";
}
