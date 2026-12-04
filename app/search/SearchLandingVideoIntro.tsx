"use client";

import {useCallback,useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import styles from "./SearchLandingVideoIntro.module.css";

const VIDEO_SRC="/videos/1muslim-live-hudhud-intro-v2.mp4";
const INTRO_MS=5000;
type Phase="checking"|"playing"|"fading"|"done";

/**
 * The owner-approved full-screen white landing film runs on each new
 * entrance to Search Home (including reloads and new tab visits).
 * It lives at the /search layout boundary, not inside HudHud's presenter.
 * The page and slideshow stay mounted beneath the white canvas.
 */
export default function SearchLandingVideoIntro(){
 const [phase,setPhase]=useState<Phase>("checking");
 const [ready,setReady]=useState(false);
 const video=useRef<HTMLVideoElement|null>(null);
 const finished=useRef(false);
 const finish=useCallback(()=>{
  if(finished.current)return;
  finished.current=true;
  video.current?.pause();
  setPhase("done");
  window.dispatchEvent(new Event("1muslim:landing-film-finished"));
 },[]);

 useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const deepLink=Boolean(params.get("q")?.trim()||params.get("auth")||params.get("intro"));
  // Never hijack existing queries, auth screens, or reduced-motion settings.
  if(reduced||deepLink){finish();return;}

  let begun=false;
  let watchdog:number|undefined;
  const start=()=>{
   if(begun||finished.current)return;
   begun=true;
   setReady(true);
   setPhase("playing");
   window.dispatchEvent(new Event("1muslim:landing-film-started"));
   watchdog=window.setTimeout(finish,INTRO_MS+650);
  };
  const onVisibility=()=>{
   if(document.visibilityState!=="visible"){
    // Do not finish a video that hasn't started in a background tab.
    if(begun)finish();
    return;
   }
   if(!begun)start();
  };
  const dismiss=()=>finish();
  // Mobile browsers may open a tab initially hidden: play when it becomes
  // visible instead of silently marking the intro as seen forever.
  window.addEventListener("pointerdown",dismiss,{capture:true,once:true,passive:true});
  window.addEventListener("keydown",dismiss,{capture:true,once:true});
  document.addEventListener("visibilitychange",onVisibility);
  if(document.visibilityState==="visible")start();
  return()=>{
   if(watchdog!==undefined)window.clearTimeout(watchdog);
   window.removeEventListener("pointerdown",dismiss,true);
   window.removeEventListener("keydown",dismiss,true);
   document.removeEventListener("visibilitychange",onVisibility);
  };
 },[finish]);

 useEffect(()=>{
  if(phase!=="playing")return;
  const node=video.current;
  if(!node)return;
  // Safari and Android can autoplay muted, inline MP4 on page arrival.
  void node.play().catch(()=>finish());
 },[phase,finish]);

 if(!ready||phase==="done")return null;
 return createPortal(
  <div className={styles.overlay+(phase==="fading"?" "+styles.fading:"")}
   aria-hidden="true" data-landing-intro="1muslim-live-white-v2">
   <video ref={video} className={styles.video} src={VIDEO_SRC}
    muted autoPlay playsInline preload="auto" disablePictureInPicture
    controls={false} aria-hidden="true"
    onTimeUpdate={event=>{
     if(event.currentTarget.currentTime>=4.35&&phase==="playing")setPhase("fading");
    }}
    onEnded={finish} onError={finish} onAbort={finish}
   />
  </div>,document.body
 );
}
