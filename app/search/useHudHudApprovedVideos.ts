"use client";
import {useEffect,useState} from "react";
import type {HudHudMediaPlan} from "../lib/hudhud-media-director";

export type HudHudApprovedVideo={
 videoId:string;title:string;source:"Approved DeepWatch"|"Brave Video Search"|"YouTube Video Search";url:string;thumbnail:string;
 format?:"short"|"episode";clipStartSeconds?:number;clipEndSeconds?:number;
};
const cache=new Map<string,{time:number;videos:HudHudApprovedVideo[]}>();

/** HudHud only offers videos actually approved in DeepWatch.
 * Video is never guessed from a photo or the text of a reply.
 */
export function useHudHudApprovedVideos(plan:HudHudMediaPlan):HudHudApprovedVideo[]{
 const subject=plan.videoTarget>0?(plan.videoSubject||plan.subject):null;
 const cacheKey=(subject||"").toLowerCase()+"|"+(plan.videoRequested?"expanded":"standard");
 const [state,setState]=useState<{subject:string;videos:HudHudApprovedVideo[]}>({subject:"",videos:[]});
 useEffect(()=>{
  if(!subject){setState({subject:"",videos:[]});return}
  const old=cache.get(cacheKey);
  if(old&&Date.now()-old.time<120000){setState({subject,videos:old.videos});return}
  const controller=new AbortController();
  setState({subject,videos:[]});
  void fetch("/api/hudhud/approved-videos?q="+encodeURIComponent(subject)+(plan.videoRequested?"&expand=1":""),
   {signal:controller.signal,cache:"no-store"})
   .then(async response=>response.ok?await response.json() as {videos?:HudHudApprovedVideo[]}:null)
   .then(data=>{
    if(controller.signal.aborted)return;
    const videos=(data?.videos||[]).filter(v=>
      /^[A-Za-z0-9_-]{11}$/.test(v.videoId)&&
      (v.source==="Approved DeepWatch"||v.source==="Brave Video Search"||v.source==="YouTube Video Search")&&v.url.startsWith("https://www.youtube.com/watch?v=")).slice(0,5);
    cache.set(cacheKey,{time:Date.now(),videos});
    if(cache.size>30)cache.delete(cache.keys().next().value!);
    setState({subject,videos});
   }).catch(()=>{if(!controller.signal.aborted)setState({subject,videos:[]})});
  return()=>controller.abort();
 },[subject,cacheKey,plan.videoRequested]);
 return subject&&state.subject===subject?state.videos.slice(0,plan.videoTarget):[];
}
