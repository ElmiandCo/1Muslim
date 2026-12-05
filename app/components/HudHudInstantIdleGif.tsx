"use client";
import {useEffect,useRef,useState} from "react";
import type {HudHudTrustedIdleGif} from "../lib/hudhud-trusted-idle-gifs";
import "./hudhud-instant-idle-gif.css";

type Props={clip:HudHudTrustedIdleGif;onStart:()=>void;onComplete:()=>void};

/** Direct source-credited motion, inside the existing Home media stage.
 * A GIF works even if iOS blocks video autoplay. Data saver and reduced-motion
 * visitors retain the established still photo, with no media downloads. */
export default function HudHudInstantIdleGif({clip,onStart,onComplete}:Props){
 const [allowMotion,setAllowMotion]=useState(false);
 const [phase,setPhase]=useState<"loading"|"gif"|"video"|"fading">("loading");
 const video=useRef<HTMLVideoElement|null>(null);
 const done=useRef(false);
 const playing=useRef(false);
 const timer=useRef<number|null>(null);
 const startCallback=useRef(onStart),endCallback=useRef(onComplete);
 startCallback.current=onStart;endCallback.current=onComplete;
 const clear=()=>{
  if(timer.current!==null)window.clearTimeout(timer.current);
  timer.current=null;
 };
 const later=(fn:()=>void,ms:number)=>{
  clear();
  if(!document.hidden)timer.current=window.setTimeout(fn,Math.max(0,ms));
 };
 const finish=()=>{
  if(document.hidden)return; // Never drop a scene while the parent is hidden.
  clear();video.current?.pause();endCallback.current();
 };
 const fade=()=>{
  if(done.current||document.hidden)return;
  done.current=true;clear();setPhase("fading");
  // Dissolve the rendition that actually started, never an unplayed MP4.
  later(finish,1000);
 };
 const armVideoTimer=()=>{
  const node=video.current;
  if(!node||document.hidden||done.current)return;
  const seconds=Number.isFinite(node.duration)&&node.duration>0?
   Math.max(.5,node.duration-node.currentTime):7;
  // Real GIPHY scenes can run only 1.8 seconds. When played at 1x,
  // that first scene nearly vanishes before a visitor can see motion.
  // Preserve one REAL playback, but slow short source videos so the
  // moving first-visit visual stays visible ~5.5 wall-clock seconds.
  const desiredRate=Math.max(.35,Math.min(1,seconds/5.5));
  try{node.playbackRate=desiredRate}catch{/* Browser may enforce a minimum. */}
  const effectiveRate=Math.max(.25,node.playbackRate||1);
  const playMs=Math.min(seconds*1000/effectiveRate,16000);
  // The final second is reserved for a smooth cross-fade.
  later(fade,Math.max(300,playMs-1000));
 };
 const startVideo=()=>{
  if(done.current)return;
  if(!playing.current){playing.current=true;setPhase("video");}
  armVideoTimer();
 };
 const gifLoaded=()=>{
  if(done.current||playing.current)return;
  setPhase("gif");
  // Bounded fallback: the GIF itself may loop, but the scene does not.
  later(fade,9000);
 };
 useEffect(()=>{
  // Do not render either eager GIF or preload MP4 until preferences are known.
  const saver=Boolean((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData);
  if(!saver&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
   setAllowMotion(true);
 },[]);
 useEffect(()=>{
  if(!allowMotion)return;
  startCallback.current();
  later(fade,16000); // no-network/no-autoplay watchdog
  const onVisibility=()=>{
   if(document.hidden){clear();video.current?.pause();return;}
   // A fade paused by backgrounding must finish on return, otherwise the
   // parent's idleClipStarted flag prevents the still carousel advancing.
   if(done.current){finish();return;}
   if(playing.current){
    const node=video.current;
    if(!node){playing.current=false;setPhase("gif");later(fade,9000);return;}
    void node.play().then(armVideoTimer).catch(()=>{
     // iOS may reject resume: retain the real moving GIF for its bounded pass.
     playing.current=false;setPhase("gif");later(fade,9000);
    });
   }else{
    // Start a fresh, visible-only deadline; never complete while backgrounded.
    later(fade,phase==="loading"?16000:9000);
   }
  };
  document.addEventListener("visibilitychange",onVisibility);
  return()=>{
   document.removeEventListener("visibilitychange",onVisibility);
   clear();video.current?.pause();
  };
 },[allowMotion]);
 if(!allowMotion)return null;
 return <div className="hudInstantIdleMotion" data-phase={phase}
  data-video-started={playing.current?"true":"false"}
  role="group" aria-label={"Animated educational scene: "+clip.title}>
  <span className="hudInstantIdleLoading" aria-hidden="true"/>
  <img className="hudInstantIdleGif" src={clip.gifUrl} alt={clip.title+" (animated GIF)"}
   loading="eager" fetchPriority="high" decoding="async"
   onLoad={gifLoaded} onError={()=>{if(!playing.current)later(fade,2400)}}/>
  <video ref={video} src={clip.videoUrl} preload="auto" muted autoPlay playsInline
   controls={false} disablePictureInPicture aria-hidden="true"
   onPlaying={startVideo} onEnded={fade} onError={()=>{}}
   onTimeUpdate={e=>{
    if(!playing.current||done.current||document.hidden)return;
    const node=e.currentTarget;
    if(Number.isFinite(node.duration)&&
     node.duration-node.currentTime<Math.max(.1,node.playbackRate)*1.05)fade();
   }}/>
  <a className="hudInstantIdleCredit" href={clip.pageUrl} target="_blank"
   rel="noopener noreferrer" aria-label={"Original moving image by "+clip.creator+" on GIPHY"}>
   GIF · {clip.creator} · Powered by GIPHY
  </a>
 </div>;
}
