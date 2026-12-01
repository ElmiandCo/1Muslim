"use client";

import {useEffect,useMemo,useState} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {hudHudImageTopics} from "../lib/hudhud-image-subject";
import {rankHudHudImageResults} from "../../lib/server/hudhud-image-rank";
import type {ImageSearchResponse} from "../../lib/server/one-muslim-image-search";

const cache=new Map<string,{time:number;images:HudHudImage[]}>();
const TTL=180_000;

/** Give each public response subject-grounded photos, not a generic Nature photo.
 * Uses the existing Brave API through our rate-limited strict SafeSearch route.
 * Never transmits the full question or answer to image providers. Responses
 * start speaking immediately; photographs hydrate in as they are found.
 */
export function useHudHudTopicImages(question:string,answer:string,hasVerifiedImages:boolean):HudHudImage[]{
 const subjects=useMemo(()=>hasVerifiedImages||!answer.trim()?[]:hudHudImageTopics(question,answer),[question,answer,hasVerifiedImages]);
 const key=subjects.join("|");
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
   for(let index=0;index<15;index++){
    for(const group of results){
     const photo=group[index];
     if(!photo||seen.has(photo.imageUrl))continue;
     seen.add(photo.imageUrl);combined.push(photo);
     if(combined.length===15)break;
    }
    if(combined.length===15)break;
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
      ?rankHudHudImageResults(payload.results,subject).slice(0,15):[];
     // Secondary searches must actually match the passage-specific named place,
     // not merely the wider state/country context.
     if(index>0){
      const sceneName=subject.replace(new RegExp("\\s+"+subjects[0]+"$","i"),"").toLowerCase();
      images=images.filter(photo=>(photo.title+" "+photo.pageUrl).toLowerCase().includes(sceneName));
     }
     if(payload)cache.set(subject.toLowerCase(),{time:Date.now(),images});
     if(cache.size>24)cache.delete(cache.keys().next().value!);
     results[index]=images;publish();
    })
    .catch(()=>{if(!controller.signal.aborted){results[index]=[];publish()}});
  });
  return()=>controller.abort();
 // Stable content key prevents restarting photo searches for unrelated renders.
 },[key]);
 return key&&data.key===key?data.images:[];
}
