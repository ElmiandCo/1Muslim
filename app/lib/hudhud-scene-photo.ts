import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {hudHudImageSubject} from "./hudhud-image-subject";
import {hudHudNamedSceneSubject} from "./hudhud-scene-topics";
import {hudHudSourceMatchesSubject} from "./hudhud-media-relevance";
import {hudHudPhotoIsRelevant} from "./hudhud-media-relevance";

/** Pick media whose credited title actually describes the passage now being
 * narrated. Source-backed image data only; no synthetic captions or guesses.
 */
export function selectHudHudScenePhoto(images:HudHudImage[],passage:string,question:string):HudHudImage|null{
 // Give a newly named landmark absolute priority, even when the earlier
 // paragraph featured another famous building in the same city.
 const named=hudHudNamedSceneSubject(passage);
 if(named){
  return images.find(image=>hudHudSourceMatchesSubject(image.title,named))||null;
 }
 const relevant=images.filter(image=>hudHudPhotoIsRelevant(image.title,question,passage));
 if(!relevant.length)return null;
 const phrase=hudHudImageSubject(passage);
 const base=hudHudImageSubject(question);
 if(phrase&&phrase.toLowerCase()!==base?.toLowerCase()){
  const terms=phrase.toLowerCase().split(/\s+/).filter(word=>word.length>2);
  const exact=relevant.find(image=>{
   const title=(image.title+" "+image.pageUrl).toLowerCase();
   return title.includes(phrase.toLowerCase())||
    (terms.length>1&&terms.every(word=>title.includes(word)));
  });
  if(exact)return exact;
 }
 if(base){
  const terms=base.toLowerCase().split(/\s+/).filter(word=>word.length>2);
  const matched=relevant.find(image=>{
   const title=(image.title+" "+image.pageUrl).toLowerCase();
   return title.includes(base.toLowerCase())||
    (terms.length>1&&terms.every(word=>title.includes(word)));
  });
  if(matched)return matched;
 }
 return relevant[0];
}
