"use client";

import {useEffect,useRef,useState} from "react";
import {
 hudHudCinematicAssetIsSafe,hudHudCinematicCueMatches,hudHudCinematicLoopCount,
 HUDHUD_MEDIA_EXIT_MS,type HudHudCinematicAsset
} from "../lib/hudhud-cinematic-asset";
import "./hudhud-cinematic-asset-stage.css";

type Props={
 /** Exactly one licensed, source-verified asset selected by existing director. */
 scene:HudHudCinematicAsset|null;
 /** Narration timeline is authoritative; no independent media slideshow. */
 spokenCueId:string;
 paused?:boolean;noImages?:boolean;
 onComplete?:(id:string)=>void;
};

/** One white matte: no old background photo beneath GIF or transparent PNG.
 * Rendering only. Provider licensing/subject validation happens upstream.
 */
export default function HudHudCinematicAssetStage({
 scene,spokenCueId,paused=false,noImages=false,onComplete
}:Props){
 const [visible,setVisible]=useState<HudHudCinematicAsset|null>(null);
 const [phase,setPhase]=useState<"enter"|"exit"|"hold">("hold");
 const [reduceMotion,setReduceMotion]=useState(false);
 const [blocked,setBlocked]=useState(false);
 const [pageVisible,setPageVisible]=useState(true);
 const current=useRef<HudHudCinematicAsset|null>(null);
 const video=useRef<HTMLVideoElement|null>(null);
 const completed=useRef(0);
 const onDone=useRef(onComplete);
 useEffect(()=>{onDone.current=onComplete},[onComplete]);
 useEffect(()=>{
  const query=window.matchMedia("(prefers-reduced-motion: reduce)");
  const update=()=>setReduceMotion(query.matches);
  update();query.addEventListener?.("change",update);
  return()=>query.removeEventListener?.("change",update);
 },[]);
 // Never burn animation loops in a hidden tab or resume after opt-out.
 useEffect(()=>{
  const update=()=>setPageVisible(!document.hidden);
  update();
  document.addEventListener("visibilitychange",update);
  return()=>document.removeEventListener("visibilitychange",update);
 },[]);
 const allowed=(!noImages&&hudHudCinematicCueMatches(scene,spokenCueId))?scene:null;
 useEffect(()=>{
  const next=allowed;
  // Stable IDs can be reused with a newly resolved source. Swap that source.
  if(next?.id===current.current?.id&&next?.cueId===current.current?.cueId&&
   next?.src===current.current?.src)return;
  let cancelled=false;
  // Fade outgoing item to WHITE before installing incoming media: one layer.
  setPhase("exit");
  const timer=window.setTimeout(()=>{
   if(cancelled)return;
   current.current=next;
   completed.current=0;
   setBlocked(false);
   setVisible(next);
   setPhase("enter");
  },reduceMotion?0:HUDHUD_MEDIA_EXIT_MS);
  return()=>{cancelled=true;window.clearTimeout(timer)};
 },[allowed?.id,allowed?.src,allowed?.cueId,reduceMotion,noImages]);
 useEffect(()=>{
  const element=video.current;
  if(!element)return;
  if(paused||reduceMotion||!pageVisible){element.pause();return;}
  const pending=element.play();
  if(pending&&typeof pending.catch==="function")pending.catch(()=>setBlocked(true));
 },[visible?.id,visible?.src,paused,reduceMotion,pageVisible]);
 const onEnded=()=>{
  const item=current.current,element=video.current;
  if(!item||item.kind!=="gif-video"||!element||paused||!pageVisible)return;
  completed.current+=1;
  if(completed.current>=hudHudCinematicLoopCount(item)){
   element.pause();onDone.current?.(item.id);return;
  }
  try{
   element.currentTime=0;
   const pending=element.play();
   if(pending&&typeof pending.catch==="function")pending.catch(()=>setBlocked(true));
  }catch{setBlocked(true)}
 };
 const staticPoster=visible?.poster;
 const stillRequired=Boolean(visible&&(visible.kind==="gif-video"||visible.kind==="gif")&&(reduceMotion||blocked));
 const stillSrc=stillRequired?staticPoster:visible?.src;
 return <div className="hudCinemaMatte" data-phase={phase} data-kind={visible?.kind||"none"}
  data-reduced-motion={reduceMotion?"true":"false"} aria-label="HudHud illustration">
   {visible&&hudHudCinematicAssetIsSafe(visible)&&!noImages&&
    <div key={visible.id+visible.src} className="hudCinemaContent"
     data-kind={visible.kind} role="group" aria-label={visible.alt}>
      {visible.kind==="gif-video"&&!reduceMotion&&!blocked?
       <video ref={video} className="hudCinemaVisual" src={visible.src}
        aria-label={visible.alt} muted playsInline preload="auto"
        onEnded={onEnded} onError={()=>setBlocked(true)}/>:
       stillSrc?<img className="hudCinemaVisual" src={stillSrc} alt={visible.alt} loading="eager"/>:
        <span className="hudCinemaUnavailable">{visible.alt} — motion unavailable</span>}
      <a className="hudCinemaCredit" href={visible.sourcePage} target="_blank" rel="noopener noreferrer"
        aria-label={"Media source and credit: "+visible.credit}>{visible.credit}</a>
    </div>}
 </div>;
}
