"use client";
import {useEffect,useRef,useState} from "react";
import {useHudHudPublicMotion} from "../search/useHudHudPublicMotion";
import type {HudHudPublicMotion} from "../../lib/server/hudhud-public-motion";
import "./hudhud-motion-overlay.css";

type Props={subject:string|null;enabled:boolean;paused?:boolean;idleMode?:boolean;onStart?:()=>void;onComplete?:()=>void;maxVideoSeconds?:number};

function MotionClip({motion,onStart,onComplete,maxVideoSeconds,paused=false}:{
 motion:HudHudPublicMotion;onStart?:()=>void;onComplete?:()=>void;maxVideoSeconds?:number;paused?:boolean
}){
 const video=useRef<HTMLVideoElement|null>(null);
 const pausedNow=useRef(paused);pausedNow.current=paused;
 const onCompleteRef=useRef(onComplete);
 const onStartRef=useRef(onStart);
 onCompleteRef.current=onComplete;onStartRef.current=onStart;
 const started=useRef(false);
 const stallTimer=useRef<number|null>(null);
 const startupTimer=useRef<number|null>(null);
 const startupDeadline=useRef<number|null>(null);
 const startupRemaining=useRef(6000);
 const [phase,setPhase]=useState<"loading"|"playing"|"fading"|"finished">("loading");
 const ended=useRef(false);
 const fadeTimer=useRef<number|null>(null);
 const finishTimer=useRef<number|null>(null);
 const clearStartup=()=>{
  if(startupTimer.current!==null)window.clearTimeout(startupTimer.current);
  if(startupDeadline.current!==null){
   startupRemaining.current=Math.max(0,startupDeadline.current-performance.now());
  }
  startupTimer.current=null;startupDeadline.current=null;
 };
 const cancelTimers=()=>{
  clearStartup();
  if(fadeTimer.current!==null)window.clearTimeout(fadeTimer.current);
  if(finishTimer.current!==null)window.clearTimeout(finishTimer.current);
  fadeTimer.current=null;finishTimer.current=null;
  if(stallTimer.current!==null){window.clearTimeout(stallTimer.current);stallTimer.current=null;}
 };
 const finish=()=>{
  if(ended.current)return;
  ended.current=true;cancelTimers();
  video.current?.pause();
  setPhase("finished");
  onCompleteRef.current?.();
 };
 // A blocked autoplay or a clip that never produces its first playable
 // frame must yield to the existing still. Do not call onStart optimistically.
 const armStartup=()=>{
  if(started.current||ended.current||pausedNow.current||document.hidden||startupTimer.current!==null)return;
  // Spend one cumulative visible, unpaused startup budget per clip.
  // Repeated pause/resume or tab changes must not restart six seconds.
  if(startupRemaining.current<=0){finish();return;}
  startupDeadline.current=performance.now()+startupRemaining.current;
  startupTimer.current=window.setTimeout(finish,startupRemaining.current);
 };
 const cutoff=(node:HTMLVideoElement)=>{
  // GIPHY delivers a real finite MP4 rendition: play EXACTLY one pass.
  // Long stock videos become one bounded idle scene, never a loop.
  const duration=Number.isFinite(node.duration)&&node.duration>0?node.duration:
   (motion.kind==="gif"?8:14);
  return motion.kind==="gif"?duration:Math.min(duration,maxVideoSeconds??30);
 };
 const syncTimers=()=>{
  const node=video.current;
  if(!node||!started.current||node.paused||document.hidden||ended.current||pausedNow.current)return;
  cancelTimers();
  const remaining=Math.max(0,cutoff(node)-node.currentTime);
  if(remaining<=1)setPhase("fading");
  fadeTimer.current=window.setTimeout(()=>setPhase(old=>old==="finished"?old:"fading"),
   Math.max(0,(remaining-1)*1000));
  finishTimer.current=window.setTimeout(finish,Math.max(100,remaining*1000));
 };
 // Suspend the existing MP4/GIF video element at its exact media time.
 // Never unmount or switch media when the presenter pauses on the photo.
 useEffect(()=>{
  const node=video.current;
  if(!node||ended.current)return;
  if(paused){node.pause();cancelTimers();}
  else if(!document.hidden){armStartup();if(!ended.current)void node.play().catch(()=>{});}
 },[paused]);
 useEffect(()=>{
  const onVisibility=()=>{
   const node=video.current;
   if(!node||ended.current)return;
   if(document.hidden){node.pause();cancelTimers();}
   else if(!pausedNow.current){armStartup();if(!ended.current)void node.play().catch(()=>{});}
  };
  document.addEventListener("visibilitychange",onVisibility);
  return()=>{document.removeEventListener("visibilitychange",onVisibility);
   cancelTimers();video.current?.pause();};
 },[]);
 return <div className="hudMotionOverlay" data-active={phase} data-provider={motion.source}
  aria-label={"Moving "+motion.title}>
  <video ref={video} src={motion.src} poster={motion.poster}
   muted playsInline autoPlay preload="metadata" disablePictureInPicture
   controls={false} aria-label={motion.title}
   onPlaying={()=>{if(ended.current)return;if(pausedNow.current||document.hidden){video.current?.pause();cancelTimers();return;}if(!started.current){clearStartup();if(startupRemaining.current<=0){finish();return;}started.current=true;onStartRef.current?.();}
    setPhase(current=>current==="fading"?"fading":"playing");syncTimers();}}
   onLoadedMetadata={syncTimers} onDurationChange={syncTimers}
   onTimeUpdate={event=>{
    if(ended.current)return;
    const node=event.currentTarget;
    if(cutoff(node)-node.currentTime<=1)setPhase("fading");
   }}
   onEnded={finish} onError={finish} onAbort={finish}
   onWaiting={()=>{if(started.current&&!document.hidden&&!pausedNow.current){setPhase("fading");cancelTimers();stallTimer.current=window.setTimeout(finish,1100);}}}
   onStalled={()=>{if(started.current&&!document.hidden&&!pausedNow.current){setPhase("fading");cancelTimers();stallTimer.current=window.setTimeout(finish,1100);}}}
  />
  {phase!=="loading"&&phase!=="finished"&&<span className="hudMotionCredit">
   <a href={motion.sourceUrl} target="_blank" rel="noopener noreferrer"
    aria-label={motion.source+" motion source and credit"}>
    {motion.kind==="gif"?"GIF":"VIDEO"} · {motion.source}
   </a>
   <span aria-hidden="true"> · {motion.credit}</span>
   {motion.licenseUrl&&<a href={motion.licenseUrl} target="_blank"
    rel="noopener noreferrer" aria-label={"Media license "+(motion.license||"")}>
    {motion.license}
   </a>}
  </span>}
 </div>;
}

/** ONE muted motion layer in the existing photo window, never page-wide.
 * Preserve the still underneath while a clip loads or if none is verified. */
export default function HudHudMotionOverlay({subject,enabled,paused=false,idleMode=false,onStart,onComplete,maxVideoSeconds}:Props){
 // Fail closed until the browser has actually reported its preferences.
 // Otherwise the first hook effect can start a metered request before
 // reduced-motion or Save-Data has been checked.
 const [quiet,setQuiet]=useState(true);
 const motion=useHudHudPublicMotion(subject,enabled&&!quiet,idleMode);
 useEffect(()=>{
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  const connection=(navigator as Navigator&{connection?:EventTarget&{saveData?:boolean}}).connection;
  const update=()=>setQuiet(reduced.matches||Boolean(connection?.saveData));
  update();reduced.addEventListener("change",update);
  connection?.addEventListener?.("change",update);
  return()=>{reduced.removeEventListener("change",update);connection?.removeEventListener?.("change",update);};
 },[]);
 if(!motion||!enabled||quiet)return null;
 return <MotionClip key={(subject||"")+"|"+motion.src} motion={motion} paused={paused}
  maxVideoSeconds={maxVideoSeconds} onStart={onStart} onComplete={onComplete}/>;
}
