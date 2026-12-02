"use client";

import {useEffect,useMemo,useState} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {planHudHudMedia} from "../lib/hudhud-media-director";
import {hudHudApprovedPlaceVisual,hudHudCuratedPlacePhotos} from "../lib/hudhud-visual-places";
import {safeGalleryUrl} from "./search-home-gallery-data";
import {useHomeSourcedPhotos} from "./hudhud-home-sourced-photos";
import {rankHudHudImageResults} from "../../lib/server/hudhud-image-rank";
import {hudHudPhotoIsRelevant,hudHudSourceMatchesSubject} from "../lib/hudhud-media-relevance";
import type {ImageSearchResponse} from "../../lib/server/one-muslim-image-search";

const cache=new Map<string,{time:number;images:HudHudImage[]}>();
const TTL=180_000;

/** Give each public response subject-grounded photos, not a generic Nature photo.
 * Uses the existing Brave API through our rate-limited strict SafeSearch route.
 * Never transmits the full question or answer to image providers. Responses
 * start speaking immediately; photographs hydrate in as they are found.
 */
export function useHudHudTopicImages(question:string,answer:string,hasVerifiedImages:boolean):HudHudImage[]{
 const decision=useMemo(()=>planHudHudMedia(question,answer),[question,answer]);
 // Explore has already fetched public source photos for the exact question.
 // Reuse that result before searching again, including everyday subjects
 // (e.g. engine oil) absent from the limited named-topic catalog.
 const alreadyOnHome=useHomeSourcedPhotos(question);
 const shared=useMemo(()=>alreadyOnHome.filter(photo=>{
  const src=safeGalleryUrl(photo.thumbnailUrl)||safeGalleryUrl(photo.imageUrl);
  return Boolean(src&&hudHudPhotoIsRelevant(photo.title,question,answer)&&
   hudHudApprovedPlaceVisual(src,question,answer,photo.pageUrl));
 }),[alreadyOnHome,question,answer]);
 // Source-credited real photos of named public places are available on the
 // very first render, regardless of Brave API availability or network delay.
 const curated=useMemo(()=>hasVerifiedImages?[]:hudHudCuratedPlacePhotos(question,answer),
  [question,answer,hasVerifiedImages]);
 // Reviewed location photos outrank unverified provider captions. When we
 // already have a manually checked Hira catalog, do not mix in loosely
 // matched web results: captions cannot prove an unrelated photo's content.
 // Warm a public topic's browser images in parallel with the first AI answer.
 // Only normalized topic labels leave this component, never private free text.
 const subjects=hasVerifiedImages||curated.length?[]:shared.length?[]:decision.topics;
 const imageLimit=decision.photoTarget||shared.length;
 const key=subjects.join("|")+"|"+imageLimit;
 const [data,setData]=useState<{key:string;images:HudHudImage[]}>({key:"",images:[]});
 useEffect(()=>{
  if(!subjects.length){setData({key:"",images:[]});return}
  const controller=new AbortController();
  const results:HudHudImage[][]=subjects.map(()=>[]);
  const publish=()=>{
   if(controller.signal.aborted)return;
   const seen=new Set<string>();
   const combined:HudHudImage[]=[];
   // Interleave base images and scene-topic images so each narrative beat has
   // a chance to find a directly relevant image rather than 15 similar ones.
   for(let index=0;index<imageLimit;index++){
    for(const group of results){
     const photo=group[index];
     if(!photo||seen.has(photo.imageUrl))continue;
     seen.add(photo.imageUrl);combined.push(photo);
     if(combined.length===imageLimit)break;
    }
    if(combined.length===imageLimit)break;
   }
   setData({key,images:combined});
  };
  subjects.forEach((subject,index)=>{
   const cached=cache.get(subject.toLowerCase());
   if(cached&&Date.now()-cached.time<TTL){results[index]=cached.images;publish();return}
   void fetch("/api/web-search/images?q="+encodeURIComponent(subject),{cache:"no-store",signal:controller.signal})
    .then(async response=>response.ok?await response.json() as ImageSearchResponse:null)
    .then(payload=>{
     if(controller.signal.aborted)return;
     let images=payload?.results&&Array.isArray(payload.results)
      ?rankHudHudImageResults(payload.results,subject).slice(0,imageLimit):[];
     // Secondary searches must actually match the passage-specific named place,
     // not merely the wider state/country context.
     if(index>0){
      const sceneName=subject.replace(new RegExp("\\s+"+subjects[0]+"$","i"),"").toLowerCase();
      images=images.filter(photo=>subject==="US Constitution"?
       hudHudSourceMatchesSubject(photo.title,subject):
       (photo.title+" "+photo.pageUrl).toLowerCase().includes(sceneName));
     }
     if(payload)cache.set(subject.toLowerCase(),{time:Date.now(),images});
     if(cache.size>24)cache.delete(cache.keys().next().value!);
     results[index]=images;publish();
    })
    .catch(()=>{if(!controller.signal.aborted){results[index]=[];publish()}});
  });
  return()=>controller.abort();
 // Only a change to actual subject or the media budget triggers new searches.
 },[key]);
 const searched=key&&data.key===key?data.images:[];
 const combined=[...curated,...shared,...searched];
 const seen=new Set<string>();
 return combined.filter(photo=>{
  if(seen.has(photo.imageUrl))return false;
  seen.add(photo.imageUrl);return true;
 }).slice(0,Math.max(1,imageLimit));
}
