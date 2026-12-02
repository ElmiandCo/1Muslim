"use client";

import {useEffect,useMemo,useState} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {planHudHudMedia} from "../lib/hudhud-media-director";
import {hudHudCuratedPlacePhotos} from "../lib/hudhud-visual-places";
import {rankHudHudImageResults} from "../../lib/server/hudhud-image-rank";
import {hudHudSourceMatchesSubject} from "../lib/hudhud-media-relevance";
import type {ImageSearchResponse} from "../../lib/server/one-muslim-image-search";

const cache=new Map<string,{time:number;images:HudHudImage[]}>();
const inflight=new Map<string,Promise<HudHudImage[]>>();
const TTL=180_000;

/** One fetch per public subject across both mounted Home/Storyboard components.
 * A second mounted hook reuses the same provider request rather than spending
 * two quota claims for the identical keyword. Retain successful photos briefly.
 */
function sourcePhotos(subject:string):Promise<HudHudImage[]>{
 const key=subject.toLowerCase().trim();
 const cached=cache.get(key);
 if(cached&&Date.now()-cached.time<TTL)return Promise.resolve(cached.images);
 const running=inflight.get(key);
 if(running)return running;
 const promise=fetch("/api/web-search/images?q="+encodeURIComponent(subject),{
  cache:"no-store",signal:AbortSignal.timeout(10500)
 }).then(async response=>{
  if(!response.ok)throw new Error("HudHud image provider returned "+response.status);
  const payload=await response.json() as ImageSearchResponse;
  const images=Array.isArray(payload.results)?rankHudHudImageResults(payload.results,subject):[];
  // A provider error/timeout must not poison this subject for three minutes.
  if(images.length){
   cache.set(key,{time:Date.now(),images});
   if(cache.size>42)cache.delete(cache.keys().next().value!);
  }
  return images;
 }).finally(()=>inflight.delete(key));
 inflight.set(key,promise);
 return promise;
}

/** Give each public response subject-grounded photos, not a generic Nature photo.
 * Uses the existing Brave API through our rate-limited strict SafeSearch route.
 * Never transmits the full question or answer to image providers. Responses
 * start speaking immediately; photographs hydrate in as they are found.
 */
export function useHudHudTopicImages(question:string,answer:string,hasVerifiedImages:boolean):HudHudImage[]{
 const decision=useMemo(()=>planHudHudMedia(question,answer),[question,answer]);
 // Source-credited real photos of named public places are available on the
 // very first render, regardless of Brave API availability or network delay.
 const curated=useMemo(()=>hasVerifiedImages?[]:hudHudCuratedPlacePhotos(question,answer),
  [question,answer,hasVerifiedImages]);
 // Reviewed location photos outrank unverified provider captions. When we
 // already have a manually checked Hira catalog, do not mix in loosely
 // matched web results: captions cannot prove an unrelated photo's content.
 // Warm a public topic's browser images in parallel with the first AI answer.
 // Only normalized topic labels leave this component, never private free text.
 // Limit concurrent provider requests; one exact keyword can already
 // return up to 24 photos. Four subjects cover the main answer and 3 beats
 // without exhausting a visitor's image quota in a single narration.
 const subjects=hasVerifiedImages||curated.length?[]:decision.topics.slice(0,4);
 const imageLimit=decision.photoTarget;
 const key=subjects.join("|")+"|"+imageLimit;
 const [data,setData]=useState<{key:string;images:HudHudImage[]}>({key:"",images:[]});
 useEffect(()=>{
  if(!subjects.length){setData({key:"",images:[]});return}
  let active=true;
  const results:HudHudImage[][]=subjects.map(()=>[]);
  const publish=()=>{
   if(!active)return;
   const seen=new Set<string>();
   const combined:HudHudImage[]=[];
   // Interleave exact scene keywords rather than showing 15 identical photos.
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
   void sourcePhotos(subject).then(found=>{
    if(!active)return;
    let images=found.slice(0,imageLimit);
    // For later beats, a photo must genuinely name that subject, rather
    // than simply match the umbrella topic (Toyota != Toyota Supra).
    if(index>0)images=images.filter(photo=>
     hudHudSourceMatchesSubject(photo.title,subject));
    results[index]=images;publish();
   }).catch(()=>{
    if(active){results[index]=[];publish()}
   });
  });
  return()=>{active=false};
 // Only a change to actual subject or the media budget triggers new searches.
 },[key]);
 const searched=key&&data.key===key?data.images:[];
 const combined=[...curated,...searched];
 const seen=new Set<string>();
 return combined.filter(photo=>{
  if(seen.has(photo.imageUrl))return false;
  seen.add(photo.imageUrl);return true;
 }).slice(0,Math.max(1,imageLimit));
}
