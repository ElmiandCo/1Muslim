"use client";

import {useCallback,useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import styles from "./SearchLandingVideoIntro.module.css";

const VIDEO_SRC="/videos/1muslim-live-hudhud-intro-v2.mp4";
const SESSION_KEY="1muslim:search-intro-white-v2:seen";
const INTRO_MS=5000;
type Phase="checking"|"playing"|"fading"|"done";

/**
 * Five-second, white-on-white landing film made from the owner-approved
 * 1Muslim.Live intro. The Home slideshow remains mounted and preloading
 * underneath, then is revealed at the video's white tail.
 *
 * No second Home, no pricing/layout changes, no auth or query interruptions.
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
  setReady(true);
  const params=new URLSearchParams(window.location.search);
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const directQuery=Boolean(params.get("q")?.trim()||params.get("auth")||params.get("intro"));
  let seen=false;
  try{seen=sessionStorage.getItem(SESSION_KEY)==="1"}catch{}
  if(reduced||directQuery||seen||document.visibilityState==="hidden"){
   finish();return;
  }
  try{sessionStorage.setItem(SESSION_KEY,"1")}catch{}
  setPhase("playing");
  window.dispatchEvent(new Event("1muslim:landing-film-started"));

  // The first user request must win over the intro, even on iPhone Safari.
  const dismiss=()=>finish();
  const onHide=()=>{if(document.visibilityState!=="visible")finish()};
  window.addEventListener("pointerdown",dismiss,{capture:true,once:true,passive:true});
  window.addEventListener("keydown",dismiss,{capture:true,once:true});
  document.addEventListener("visibilitychange",onHide);
  // Fast-fail if the codec/network stalls: never hold search hostage.
  const timer=window.setTimeout(finish,INTRO_MS+650);
  return()=>{
   window.clearTimeout(timer);
   window.removeEventListener("pointerdown",dismiss,true);
   window.removeEventListener("keydown",dismiss,true);
   document.removeEventListener("visibilitychange",onHide);
  };
 },[finish]);

 useEffect(()=>{
  if(phase!=="playing")return;
  const node=video.current;
  if(!node)return;
  // Muted inline autoplay is required by mobile browsers. The HudHud voice
  // preference and user's active narration remain independently controlled.
  void node.play().catch(()=>finish());
 },[phase,finish]);

 if(!ready||phase==="done")return null;
 return createPortal(
  <div className={styles.overlay+(phase==="fading"?" "+styles.fading:"")} aria-hidden="true"
   data-landing-intro="1muslim-live-white-v2">
   <video ref={video} className={styles.video} src={VIDEO_SRC}
    muted autoPlay playsInline preload="auto" disablePictureInPicture
    controls={false} aria-hidden="true"
    onTimeUpdate={event=>{
     if(event.currentTarget.currentTime>=4.35&&phase==="playing")setPhase("fading");
    }}
    onEnded={finish} onError={finish} onAbort={finish}
   />
  </div>,
  document.body
 );
}
