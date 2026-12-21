"use client";

import {useCallback,useEffect,useRef,useState} from "react";
import styles from "./SearchLandingVideoIntro.module.css";

const VIDEO_SRC="/videos/1muslim-live-hudhud-intro-v2.mp4";
const INTRO_MS=5000;
const FADE_MS=1000;
type Phase="checking"|"playing"|"fading"|"done";

/** One post-presentation brand card in the EXISTING hero media slot.
 * Never mount on entry/landing; the parent gates it on real story completion. */
export default function SearchLandingVideoIntro({permissionReady=true,onComplete}:{permissionReady?:boolean;onComplete?:()=>void}){
 const [phase,setPhase]=useState<Phase>("checking");
 const [ready,setReady]=useState(false);
 const video=useRef<HTMLVideoElement|null>(null);
 const complete=useRef(onComplete);complete.current=onComplete;
 const finished=useRef(false);
 const finish=useCallback(()=>{
  if(finished.current)return;
  finished.current=true;
  video.current?.pause();
  setPhase("done");
  // Preserve the existing speaker-tip handoff, now AFTER a real completed story.
  window.dispatchEvent(new Event("1muslim:landing-film-finished"));
  complete.current?.();
 },[]);

 useEffect(()=>{
  if(!permissionReady||finished.current)return;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduced){finish();return;}

  let begun=false;
  let watchdog:number|undefined;
  let fadeTimer:number|undefined;
  const start=()=>{
   if(begun||finished.current||document.visibilityState!=="visible")return;
   begun=true;
   setReady(true);
   setPhase("playing");
   // Some iOS versions delay video timeupdate; keep the one-second
   // outgoing fade even when video time callbacks are sparse.
   fadeTimer=window.setTimeout(()=>setPhase(old=>old==="playing"?"fading":old),INTRO_MS-FADE_MS);
   watchdog=window.setTimeout(finish,INTRO_MS+650);
  };
  const onVisibility=()=>{
   if(document.visibilityState!=="visible"){if(begun)finish();return;}
   start();
  };
  document.addEventListener("visibilitychange",onVisibility);
  start();
  return()=>{
   if(watchdog!==undefined)window.clearTimeout(watchdog);
   if(fadeTimer!==undefined)window.clearTimeout(fadeTimer);
   document.removeEventListener("visibilitychange",onVisibility);
  };
 },[finish,permissionReady]);

 useEffect(()=>{
  if(phase!=="playing")return;
  const node=video.current;
  if(!node)return;
  void node.play().catch(()=>finish());
 },[phase,finish]);

 if(!permissionReady||!ready||phase==="done")return null;
 return <div className={styles.overlay+(phase==="fading"?" "+styles.fading:"")}
   aria-hidden="true" data-hudhud-post-story-ad="1muslim-live-white-v2" data-hudhud-photo-intro="1muslim-live-white-v2">
   <video ref={video} className={styles.video} src={VIDEO_SRC}
    muted autoPlay playsInline preload="auto" disablePictureInPicture
    controls={false} aria-hidden="true"
    onTimeUpdate={event=>{
     if(event.currentTarget.currentTime>=(INTRO_MS-FADE_MS)/1000&&phase==="playing")
      setPhase("fading");
    }}
    onEnded={finish} onError={finish} onAbort={finish}
   />
  </div>;
}
