/** One source-backed cinematic photo director, shared by all HudHud cards.
 * Relevance is checked upstream; ranking never turns a rejected/unsourced
 * image into a visual. All transitions use the existing 1.5s photo dissolve.
 */
export const HUDHUD_SINGLE_DIRECTOR_FADE_MS=1500;
export const HUDHUD_SINGLE_DIRECTOR_HOLD_MS=3200;
export const HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX=3;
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
 for(const entry of entries){
  if(!/^https:\/\//i.test(entry.photo.src)||entry.photo.src===activeSrc)continue;
  const existing=unique.get(entry.photo.src);
  if(!existing||hudHudPhotoQueueScore(entry,spokenContext)>hudHudPhotoQueueScore(existing,spokenContext))
   unique.set(entry.photo.src,entry);
 }
 // Three contenders form an editorial decision window. Never allow an
 // arbitrary last-arriving provider to interrupt the current photo.
 const firstThree=[...unique.values()].sort((a,b)=>a.order-b.order).slice(0,HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX);
 if(!firstThree.length)return null;
 const fresh=firstThree.filter(x=>!recent.includes(x.photo.src));
 const choices=fresh.length?fresh:firstThree;
 return [...choices].sort((a,b)=>
  hudHudPhotoQueueScore(b,spokenContext)-hudHudPhotoQueueScore(a,spokenContext)||
  a.order-b.order)[0];
}

export type HudHudCinematicTransition="fade"|"slide"|"drop"|"drop-right"|"gradient"|"swipe";
const PREMIUM_TRANSITIONS:readonly HudHudCinematicTransition[]=[
 "fade","slide","drop","drop-right","gradient","swipe"
];
/** Stable cinematic variety; never run multiple transitions concurrently.
 * Each selection uses one CSS animation of at least 1.5 seconds.
 */
export function hudHudCinematicTransitionFor(src:string,sceneIndex:number):HudHudCinematicTransition{
 let hash=Math.max(0,sceneIndex);
 for(let i=0;i<src.length;i++)hash=(Math.imul(hash,31)+src.charCodeAt(i))|0;
 return PREMIUM_TRANSITIONS[Math.abs(hash%PREMIUM_TRANSITIONS.length)];
}
