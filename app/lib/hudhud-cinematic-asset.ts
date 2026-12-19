/**
 * A single narration-cued visual-media contract. Existing source/rights and
 * semantic-relevance gates MUST approve candidates before presentation.
 * Only the Delivery owner should mount this in the existing photo director.
 */
export type HudHudCinematicAssetKind="photo"|"gif"|"icon"|"gif-video";
export type HudHudCinematicAsset={
 id:string;cueId:string;kind:HudHudCinematicAssetKind;src:string;alt:string;
 /** Exact GIF loop counts require a licensed GIF converted to video. */
 loops?:2|3;poster?:string;sourcePage:string;credit:string;license:string;
};
const hasSafeUrl=(value:unknown):value is string=>{
 if(typeof value!=="string"||value.length>1800||value.startsWith("//")||value.startsWith("\\"))return false;
 try{
  const url=new URL(value,"https://1muslim.live");
  const relative=value.startsWith("/")&&!value.startsWith("//");
  if(!relative&&!value.startsWith("https://"))return false;
  return url.protocol==="https:"&&!url.username&&!url.password&&
   !/^(?:localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(url.hostname)&&
   !/(?:\.local|\.internal)$/i.test(url.hostname);
 }catch{return false;}
};
export function hudHudCinematicAssetIsSafe(value:HudHudCinematicAsset|null|undefined):value is HudHudCinematicAsset{
 if(!value||!value.id||!value.cueId||!value.alt.trim()||!value.credit.trim()||!value.license.trim()||
  !hasSafeUrl(value.src)||!hasSafeUrl(value.sourcePage))return false;
 if(value.poster&&!hasSafeUrl(value.poster))return false;
 if(value.kind==="icon"&&!/\.(?:png|webp)(?:[?#]|$)/i.test(value.src))return false;
 if(value.kind==="gif"&&!/\.gif(?:[?#]|$)/i.test(value.src))return false;
 if(value.kind==="gif-video"&&!/\.(?:webm|mp4)(?:[?#]|$)/i.test(value.src))return false;
 return ["photo","icon","gif","gif-video"].includes(value.kind);
}
export function hudHudCinematicCueMatches(value:HudHudCinematicAsset|null|undefined,cueId:string):boolean{
 return hudHudCinematicAssetIsSafe(value)&&value.cueId===cueId;
}
/** A raw GIF <img> has no portable repeat-count control. Converted video does. */
export function hudHudCinematicLoopCount(value:HudHudCinematicAsset,requested:2|3=2):number{
 return value.kind==="gif-video"?value.loops===3?3:requested:0;
}
export const HUDHUD_MEDIA_EXIT_MS=450;
export const HUDHUD_MEDIA_ENTER_MS=550;
