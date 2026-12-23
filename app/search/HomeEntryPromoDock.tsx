"use client";
import {useEffect,useLayoutEffect,useRef,useState,type RefObject} from "react";
type Props={active:boolean;home:boolean;moving:boolean;anchor:RefObject<HTMLElement|null>;content:RefObject<HTMLElement|null>;
 onPortraitChange:(portrait:boolean)=>void;onAudioGesture:()=>void;onEnded:()=>boolean;onFailed:()=>void};
const SRC="/videos/1muslim-commercial.mp4";
/** A single persistent media element; only its viewport rectangle changes. */
export default function HomeEntryPromoDock({active,home,moving,anchor,content,onPortraitChange,onAudioGesture,onEnded,onFailed}:Props){
 const dock=useRef<HTMLDivElement>(null),video=useRef<HTMLVideoElement>(null);
 const [muted,setMuted]=useState(true),[ready,setReady]=useState(false),[playing,setPlaying]=useState(false);
 const manuallyPaused=useRef(false);
 const alive=useRef(active);alive.current=active;
 const failure=useRef(onFailed);failure.current=onFailed;
 const attempt=useRef(0);
 const sound=(node:HTMLVideoElement)=>setMuted(node.muted);
 const play=(node:HTMLVideoElement)=>{
  const run=++attempt.current;
  void node.play().catch(()=>{
   if(!alive.current||run!==attempt.current)return;
   if(!node.muted){node.muted=true;sound(node);void node.play().catch(()=>{})}
  });
 };
 useLayoutEffect(()=>{
  if(!active)return;
  const node=dock.current;if(!node)return;
  let frame=0,last="",mounted=true;
  const homeTarget=()=>content.current?.querySelector<HTMLElement>(".hhPanes .shcPhotoEntrance");
  const place=()=>{
   if(!mounted)return;
   const target=(home?homeTarget():null)||anchor.current;
   if(target){
    const rect=target.getBoundingClientRect();
    if(rect.width>0&&rect.height>0){
     const values=[rect.left,rect.top,rect.width,rect.height].map(n=>Math.round(n*2)/2),key=values.join(",");
     if(key!==last){last=key;["left","top","width","height"].forEach((name,index)=>node.style.setProperty(name,values[index]+"px"));node.dataset.placed="true"}
    }
   }
   frame=requestAnimationFrame(place);
  };
  place();
  const deadline=home?window.setTimeout(()=>{const rect=homeTarget()?.getBoundingClientRect();if(!rect||!rect.width||!rect.height)failure.current()},1800):0;
  return()=>{mounted=false;cancelAnimationFrame(frame);clearTimeout(deadline)};
 },[active,home,anchor,content]);
 useEffect(()=>{
  const node=video.current;if(!node)return;
  if(!active){attempt.current++;node.pause();return}
  if(node.ended||manuallyPaused.current)return;
  if(!document.hidden&&!matchMedia("(prefers-reduced-motion: reduce)").matches)play(node);
  const visibility=()=>{if(document.hidden){attempt.current++;node.pause()}else if(alive.current&&!manuallyPaused.current&&!node.ended&&!matchMedia("(prefers-reduced-motion: reduce)").matches)play(node)};
  document.addEventListener("visibilitychange",visibility);
  return()=>{attempt.current++;document.removeEventListener("visibilitychange",visibility);node.pause()};
 },[active]);
 const toggleSound=()=>{
  const node=video.current;if(!node||!active)return;
  node.muted=!node.muted;sound(node);
  if(!node.muted)onAudioGesture();
  if(!manuallyPaused.current&&!node.ended&&(node.paused||!node.muted))play(node);
 };
 const togglePlay=()=>{const node=video.current;if(!node||!active||node.ended)return;if(node.paused){manuallyPaused.current=false;play(node)}else{manuallyPaused.current=true;attempt.current++;node.pause()}};
 return <div ref={dock} className="hhEntryPromoDock" data-active={active} data-ready={ready} data-playing={playing} data-home={home} data-moving={moving} aria-hidden={!active||undefined}>
  <div className="hhEntryPromoBrand" aria-hidden={home}>1Muslim.Live</div>
  <div className="hhEntryPromoMedia" onClick={toggleSound}>
   <video ref={video} src={SRC} muted={muted} playsInline preload="auto" disablePictureInPicture aria-label="1Muslim.Live introduction"
    onLoadedMetadata={e=>{const node=e.currentTarget;onPortraitChange(node.videoHeight>node.videoWidth&&node.videoWidth>0)}}
    onLoadedData={()=>setReady(true)} onVolumeChange={e=>sound(e.currentTarget)}
    onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>{setPlaying(false);onEnded()}} onError={onFailed}/>
   <button type="button" className="hhEntryPromoPlay" tabIndex={active?0:-1} aria-label={playing?"Pause commercial":"Play commercial"} onClick={e=>{e.stopPropagation();togglePlay()}}>{playing?"Ⅱ":"▶"}</button>
   <button type="button" className="hhEntryPromoSound" tabIndex={active?0:-1} aria-pressed={!muted} aria-label={muted?"Unmute commercial":"Mute commercial"}
    onClick={e=>{e.stopPropagation();toggleSound()}}>
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4"/>{muted?<path d="m17 9 5 6m0-6-5 6"/>:<><path d="M16 9a4 4 0 0 1 0 6"/><path d="M19 6a8 8 0 0 1 0 12"/></>}</svg>
   </button>
  </div>
 </div>;
}
