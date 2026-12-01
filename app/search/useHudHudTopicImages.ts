"use client";

import {useEffect,useMemo,useState} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {hudHudImageSubject} from "../lib/hudhud-image-subject";
import {rankHudHudImageResults} from "../../lib/server/hudhud-image-rank";
import type {ImageSearchResponse} from "../../lib/server/one-muslim-image-search";

const cache=new Map<string,{time:number;images:HudHudImage[]}>();
const TTL=120_000;

/** Reuses the existing strict-SafeSearch, quota-limited image endpoint.
 * No extra AI turn and no source-free/generated media. A request without
 * verified topic-matching results remains image-free rather than misleading.
 */
export function useHudHudTopicImages(question:string,answer:string,hasVerifiedImages:boolean):HudHudImage[]{
 const subject=useMemo(()=>hasVerifiedImages||!answer.trim()?null:hudHudImageSubject(question,answer),[question,answer,hasVerifiedImages]);
 const [data,setData]=useState<{subject:string;images:HudHudImage[]}>({subject:"",images:[]});
 useEffect(()=>{
  if(!subject){return}
  const key=subject.toLowerCase();
  const old=cache.get(key);
  if(old&&Date.now()-old.time<TTL){setData({subject,images:old.images});return}
  const controller=new AbortController();
  setData({subject,images:[]});
  void fetch("/api/web-search/images?q="+encodeURIComponent(subject),{cache:"no-store",signal:controller.signal})
   .then(async response=>response.ok?await response.json() as ImageSearchResponse:null)
   .then(payload=>{
    if(controller.signal.aborted)return;
    const images=payload?.results&&Array.isArray(payload.results)
     ?rankHudHudImageResults(payload.results,subject).slice(0,15):[];
    cache.set(key,{time:Date.now(),images});
    if(cache.size>6)cache.delete(cache.keys().next().value!);
    setData({subject,images});
   })
   .catch(()=>{if(!controller.signal.aborted)setData({subject,images:[]})});
  return()=>controller.abort();
 },[subject]);
 return subject&&data.subject===subject?data.images:[];
}
