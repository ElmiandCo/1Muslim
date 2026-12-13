"use client";
import {forwardRef,useEffect,useImperativeHandle,useRef,useState} from "react";
const SRC="/videos/1muslim-commercial.mp4";
const CONTROL_MS=1800;
export type EntryCommercialHandle={setSound:(enabled:boolean)=>void;stop:()=>void};
type Props={exiting:boolean;autoPlay?:boolean;onSoundChange?:(enabled:boolean)=>void;onPortraitChange?:(portrait:boolean)=>void;onAudioGesture?:()=>void;onEnded?:()=>void;onFinish:()=>void};
/** A single inline media element owns playback, seek and real mute state.
 * Initial autoplay is muted; an explicit gesture enables audible media on iOS.
 * Home's existing narrator takes over only after the commercial stops. */
const HomeEntryCommercial=forwardRef<EntryCommercialHandle,Props>(function HomeEntryCommercial(
 {exiting,autoPlay=true,onSoundChange,onPortraitChange,onAudioGesture,onEnded,onFinish},ref){
 const video=useRef<HTMLVideoElement>(null),finishRef=useRef(onFinish),soundRef=useRef(onSoundChange),portraitRef=useRef(onPortraitChange);
 finishRef.current=onFinish;soundRef.current=onSoundChange;portraitRef.current=onPortraitChange;
 const [ready,setReady]=useState(false),[playing,setPlaying]=useState(false),[muted,setMuted]=useState(true);
 const [controls,setControls]=useState(true),[duration,setDuration]=useState(0),[time,setTime]=useState(0),[portrait,setPortrait]=useState(false);
 const done=useRef(false),leaving=useRef(false),attempt=useRef(0),hideTimer=useRef(0);
 const clearHide=()=>window.clearTimeout(hideTimer.current);
 const reveal=()=>{clearHide();setControls(true);if(video.current&&!video.current.paused)hideTimer.current=window.setTimeout(()=>setControls(false),CONTROL_MS)};
 const syncSound=(node:HTMLVideoElement)=>{setMuted(node.muted);soundRef.current?.(!node.muted&&node.volume>0)};
 const stop=()=>{leaving.current=true;attempt.current++;clearHide();video.current?.pause()};
 const finish=()=>{if(done.current)return;done.current=true;stop();finishRef.current()};
 const setSound=(enabled:boolean)=>{
  const node=video.current;if(!node||done.current||leaving.current)return;
  const run=++attempt.current;
  node.muted=!enabled;syncSound(node);
  if(enabled){
   onAudioGesture?.();
   // Keep play() inside the original tap. Safari may still reject audio;
   // if so, restore the real muted state and leave an honest speaker control.
   void node.play().catch(()=>{
    if(run!==attempt.current||leaving.current||done.current)return;
    node.muted=true;syncSound(node);
    if(!document.hidden)void node.play().catch(()=>setPlaying(false));
   });
  }
 };
 useImperativeHandle(ref,()=>({setSound,stop}));
 const metadata=(node:HTMLVideoElement)=>{
  const p=node.videoHeight>node.videoWidth&&node.videoWidth>0;setPortrait(p);portraitRef.current?.(p);
  setDuration(Number.isFinite(node.duration)?node.duration:0);
 };
 const rewind=(node:HTMLVideoElement)=>{
  attempt.current++;clearHide();node.pause();try{node.currentTime=0}catch{}
  setTime(0);setPlaying(false);setControls(true);
 };
 useEffect(()=>{
  const node=video.current;if(!node)return;
  leaving.current=false;let active=true,hiddenPlaying=false;
  const play=()=>{if(active&&!document.hidden&&!leaving.current)void node.play().catch(()=>{if(active)setPlaying(false)})};
  node.muted=true;syncSound(node);
  if(node.readyState>=1)metadata(node);
  if(node.readyState>=2)setReady(true);
  if(autoPlay&&!matchMedia("(prefers-reduced-motion: reduce)").matches)play();
  const deadline=window.setTimeout(()=>{if(active&&node.readyState<2)finish()},8000);
  const visibility=()=>{
   if(document.hidden){hiddenPlaying=!node.paused;node.pause()}
   else if(hiddenPlaying&&!done.current&&!leaving.current){hiddenPlaying=false;play()}
  };
  document.addEventListener("visibilitychange",visibility);
  return()=>{active=false;attempt.current++;clearHide();clearTimeout(deadline);document.removeEventListener("visibilitychange",visibility);node.pause()};
 },[]);
 useEffect(()=>{if(exiting)stop()},[exiting]);
 const toggle=()=>{
  const node=video.current;if(!node||exiting||leaving.current)return;
  if(node.paused){setSound(true)}
  else node.pause();
  reveal();
 };
 return <div className="hhEntryCommercial" data-ready={ready} data-portrait={portrait} data-controls={controls||!playing} data-muted={muted} onClick={reveal}>
  <video ref={video} src={SRC} muted={muted} playsInline preload="auto" aria-label="1Muslim.Live commercial"
   onLoadedMetadata={event=>metadata(event.currentTarget)} onDurationChange={event=>metadata(event.currentTarget)}
   onLoadedData={()=>setReady(true)} onVolumeChange={event=>syncSound(event.currentTarget)}
   onTimeUpdate={event=>setTime(event.currentTarget.currentTime)}
   onPlaying={()=>{setPlaying(true);reveal()}} onPause={()=>{setPlaying(false);clearHide();setControls(true)}}
   onEnded={event=>{rewind(event.currentTarget);onEnded?.()}} onError={finish}/>
  <button type="button" className="hhEntryAdToggle" aria-label={playing?"Pause commercial":"Play commercial"}
   onClick={event=>{event.stopPropagation();toggle()}} onFocus={reveal}>
   <svg viewBox="0 0 24 24" width="36" height="36" fill="currentColor" aria-hidden="true">
    {playing?<path d="M7 5h4v14H7zm6 0h4v14h-4z"/>:<path d="M8 5v14l11-7z"/>}
   </svg>
  </button>
  <button type="button" className="hhEntryAdVolume" aria-pressed={!muted} aria-label={muted?"Unmute commercial":"Mute commercial"} title={muted?"Commercial sound off":"Commercial sound on"}
   onClick={event=>{event.stopPropagation();setSound(muted);reveal()}} onFocus={reveal}>
   <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4"/>{muted?<path d="m17 9 5 6m0-6-5 6"/>:<><path d="M16 9a4 4 0 0 1 0 6"/><path d="M19 6a8 8 0 0 1 0 12"/></>}</svg>
  </button>
  {duration>0&&<input type="range" className="hhEntryAdSeek" aria-label="Seek commercial" min={0} max={duration} step={.1}
   value={Math.min(time,duration)} onPointerDown={()=>{clearHide();setControls(true)}} onPointerUp={reveal} onFocus={reveal}
   onChange={event=>{const node=video.current;if(node){const next=Number(event.target.value);node.currentTime=next;setTime(next)}}}/>}
 </div>;
});
export default HomeEntryCommercial;
