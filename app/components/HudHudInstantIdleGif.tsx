"use client";
import {useEffect,useRef,useState} from "react";
import type {HudHudTrustedIdleGif} from "../lib/hudhud-trusted-idle-gifs";
import "./hudhud-instant-idle-gif.css";

type Props={clip:HudHudTrustedIdleGif;onStart:()=>void;onComplete:()=>void};

/** Genuinely animated GIF as the FIRST Home media, not a still photo that
 * depends on an API lookup. An optional silent MP4 supplies clean one-pass
 * timing on browsers that allow autoplay. On restrictive iPhones the GIF
 * still moves. Never creates a microphone, ad, slideshow or extra UI card. */
export default function HudHudInstantIdleGif({clip,onStart,onComplete}:Props){
 const [phase,setPhase]=useState<"loading"|"gif"|"video"|"fading">("loading");
 const video=useRef<HTMLVideoElement|null>(null);
 const done=useRef(false);
 const playing=useRef(false);
 const timeouts=useRef<number[]>([]);
 const startCallback=useRef(onStart),endCallback=useRef(onComplete);
 startCallback.current=onStart;endCallback.current=onComplete;
 const clear=()=>{
  timeouts.current.forEach(id=>window.clearTimeout(id));
  timeouts.current=[];
 };
 const later=(fn:()=>void,ms:number)=>{
  timeouts.current.push(window.setTimeout(fn,Math.max(0,ms)));
 };
 const fade=()=>{
  if(done.current)return;
  done.current=true;clear();setPhase("fading");
  // The actual frames continue playing WHILE the stage dissolves.
  later(()=>{video.current?.pause();endCallback.current()},1000);
 };
 const startVideo=()=>{
  if(playing.current||done.current)return;
  playing.current=true;clear();
  setPhase("video");
  const node=video.current;
  const seconds=node&&Number.isFinite(node.duration)&&node.duration>0?
   Math.max(.5,node.duration-node.currentTime):7;
  const playMs=Math.min(seconds*1000,15000);
  // The last full second is reserved for fading to the next topic.
  later(fade,Math.max(150,playMs-1000));
 };
 const gifLoaded=()=>{
  if(done.current||playing.current)return;
  setPhase("gif");
  // GIF is reliable even when muted MP4 is blocked by iOS Low Power Mode.
  // A fallback GIF has one bounded display period; it cannot loop forever.
  clear();later(fade,9000);
 };
 useEffect(()=>{
  // Reserve the media director immediately so the older 12s still-photo
  // clock never races the current clip while network media decodes.
  startCallback.current();
  later(fade,16000); // no-network/no-autoplay watchdog
  const onVisibility=()=>{
   if(document.hidden){video.current?.pause();}
   else if(playing.current&&!done.current)void video.current?.play().catch(()=>{});
  };
  document.addEventListener("visibilitychange",onVisibility);
  return()=>{
   document.removeEventListener("visibilitychange",onVisibility);
   clear();video.current?.pause();
  };
 },[]);
 return <div className="hudInstantIdleMotion" data-phase={phase}
  role="group" aria-label={"Animated educational scene: "+clip.title}>
  <span className="hudInstantIdleLoading" aria-hidden="true"/>
  <img className="hudInstantIdleGif" src={clip.gifUrl} alt={clip.title+" (animated GIF)"}
   loading="eager" fetchPriority="high" decoding="async"
   onLoad={gifLoaded} onError={()=>{if(!playing.current){clear();later(fade,2400)}}}/>
  <video ref={video} src={clip.videoUrl} preload="auto" muted autoPlay playsInline
   controls={false} disablePictureInPicture aria-hidden="true"
   onPlaying={startVideo} onEnded={fade} onError={()=>{}}
   onTimeUpdate={e=>{
    if(!playing.current||done.current)return;
    const node=e.currentTarget;
    if(Number.isFinite(node.duration)&&node.duration-node.currentTime<1)fade();
   }}/>
  <a className="hudInstantIdleCredit" href={clip.pageUrl} target="_blank"
   rel="noopener noreferrer" aria-label={"Original moving image by "+clip.creator+" on GIPHY"}>
   GIF · {clip.creator} · Powered by GIPHY
  </a>
 </div>;
}
