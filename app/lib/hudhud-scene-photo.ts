import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {hudHudImageSubject} from "./hudhud-image-subject";

/** Pick media whose credited title actually describes the passage now being
 * narrated. Source-backed image data only; no synthetic captions or guesses.
 */
export function selectHudHudScenePhoto(images:HudHudImage[],passage:string,question:string):HudHudImage|null{
 if(!images.length)return null;
 const phrase=hudHudImageSubject(passage);
 const base=hudHudImageSubject(question);
 if(phrase&&phrase.toLowerCase()!==base?.toLowerCase()){
  const terms=phrase.toLowerCase().split(/\s+/).filter(word=>word.length>2);
  const exact=images.find(image=>{
   const title=(image.title+" "+image.pageUrl).toLowerCase();
   return title.includes(phrase.toLowerCase())||
    (terms.length>1&&terms.every(word=>title.includes(word)));
  });
  if(exact)return exact;
 }
 if(base){
  const terms=base.toLowerCase().split(/\s+/).filter(word=>word.length>2);
  const matched=images.find(image=>{
   const title=(image.title+" "+image.pageUrl).toLowerCase();
   return title.includes(base.toLowerCase())||
    (terms.length>1&&terms.every(word=>title.includes(word)));
  });
  if(matched)return matched;
 }
 return images[0];
}
