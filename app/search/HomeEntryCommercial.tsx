"use client";
import {useEffect,useRef,useState} from "react";
const SRC="/videos/1muslim-commercial.mp4";

/** Landing ad is intentionally muted: existing Home owns welcome narration and
 * microphone/speaker preferences. Only one play/pause action is exposed. */
export default function HomeEntryCommercial({exiting,onFinish}:{exiting:boolean;onFinish:()=>void}){
 const video=useRef<HTMLVideoElement>(null),finishRef=useRef(onFinish);
 finishRef.current=onFinish;
 const [ready,setReady]=useState(false),[playing,setPlaying]=useState(false);
 const done=useRef(false);
 const finish=()=>{if(done.current)return;done.current=true;video.current?.pause();finishRef.current()};
 useEffect(()=>{
  const node=video.current;if(!node)return;
  let active=true,hiddenPlaying=false;
  const play=()=>{if(active&&!document.hidden)void node.play().catch(()=>{if(active)setPlaying(false)})};
  if(node.readyState>=2)setReady(true);
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches)play();
  const deadline=window.setTimeout(()=>{if(active&&node.readyState<2)finish()},8000);
  const visibility=()=>{
   if(document.hidden){hiddenPlaying=!node.paused;node.pause()}
   else if(hiddenPlaying&&!done.current){hiddenPlaying=false;play()}
  };
  document.addEventListener("visibilitychange",visibility);
  return()=>{active=false;clearTimeout(deadline);document.removeEventListener("visibilitychange",visibility);node.pause()};
 },[]);
 useEffect(()=>{if(exiting)video.current?.pause()},[exiting]);
 return <div className="hhEntryCommercial" data-ready={ready}>
  <video ref={video} src={SRC} muted playsInline preload="auto" aria-label="1Muslim.Live commercial"
   onLoadedData={()=>setReady(true)} onPlaying={()=>setPlaying(true)} onPause={()=>setPlaying(false)}
   onEnded={finish} onError={finish}/>
  <button type="button" className="hhEntryAdToggle" aria-label={playing?"Pause commercial":"Play commercial"}
   onClick={()=>{const node=video.current;if(!node||exiting)return;if(node.paused)void node.play().catch(()=>setPlaying(false));else node.pause()}}>
   <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true">
    {playing?<path d="M7 5h4v14H7zm6 0h4v14h-4z"/>:<path d="M8 5v14l11-7z"/>}
   </svg>
  </button>
 </div>;
}
