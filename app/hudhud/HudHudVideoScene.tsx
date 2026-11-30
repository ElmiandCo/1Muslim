"use client";

import {useEffect,useRef,useState} from "react";
import type {HudHudVideoClip} from "../lib/hudhud-video-scene";

type Player={
 mute:()=>void;unMute:()=>void;playVideo:()=>void;pauseVideo:()=>void;
 seekTo:(seconds:number,allowSeekAhead:boolean)=>void;
 getCurrentTime:()=>number;getPlayerState:()=>number;destroy:()=>void;
};
type VideoApi={Player:new(target:HTMLIFrameElement,opts:{
 events:{onReady:(event:{target:Player})=>void;onStateChange:(event:{data:number})=>void}
})=>Player};

/** A video scene gets exactly one short, reviewer-approved segment.
 * Silent autoplay is a browser requirement on iOS. A real tap may unmute.
 * HudHud's TTS is suspended while this scene owns the media channel.
 */
export default function HudHudVideoScene({clip,onComplete,active=true}:{
 clip:HudHudVideoClip;onComplete:(completed:boolean)=>void;active?:boolean
}){
 const mount=useRef<HTMLDivElement>(null);
 const player=useRef<Player|null>(null);
 const done=useRef(onComplete);done.current=onComplete;
 const activeRef=useRef(active);activeRef.current=active;
 const [playing,setPlaying]=useState(false);
 const [muted,setMuted]=useState(true);
 const [seconds,setSeconds]=useState(clip.startSeconds);
 const [needsTap,setNeedsTap]=useState(false);
 useEffect(()=>{
  try{if(!active){player.current?.pauseVideo();setPlaying(false)}
   else{player.current?.playVideo();setPlaying(true)}}catch{}
 },[active]);
 useEffect(()=>{
  let live=true,finished=false,ready=false;
  let ticker:ReturnType<typeof setInterval>|null=null;
  let timeout:ReturnType<typeof setTimeout>|null=null;
  let startup:ReturnType<typeof setTimeout>|null=null;
  const root=mount.current;if(!root)return;
  const complete=(completed:boolean)=>{
   if(!live||finished)return;
   finished=true;
   try{player.current?.pauseVideo()}catch{}
   done.current(completed);
  };
  const frame=document.createElement("iframe");
  frame.title=clip.title+" · short HudHud storyline video";
  frame.allow="autoplay; encrypted-media; picture-in-picture";
  frame.allowFullscreen=true;
  frame.loading="eager";
  frame.referrerPolicy="strict-origin-when-cross-origin";
  const url=new URL("https://www.youtube-nocookie.com/embed/"+encodeURIComponent(clip.videoId));
  for(const [key,value] of Object.entries({
   autoplay:"1",mute:"1",playsinline:"1",controls:"0",rel:"0",
   enablejsapi:"1",origin:window.location.origin,
   start:String(clip.startSeconds),end:String(clip.endSeconds)
  }))url.searchParams.set(key,value);
  frame.src=url.toString();
  root.replaceChildren(frame);
  const onVisibility=()=>{if(document.hidden){try{player.current?.pauseVideo()}catch{}setPlaying(false)}};
  document.addEventListener("visibilitychange",onVisibility);
  const connect=()=>{
   if(!live||player.current||!frame.isConnected)return;
   const api=(window as unknown as {YT?:VideoApi}).YT;
   if(!api?.Player)return;
   try{player.current=new api.Player(frame,{events:{
    onReady:({target})=>{
     if(!live)return;ready=true;
     try{target.mute();target.seekTo(clip.startSeconds,true);
      if(activeRef.current)target.playVideo();else target.pauseVideo()
     }catch{setNeedsTap(true)}
    },
    onStateChange:({data})=>{
     if(!live||finished)return;
     if(!activeRef.current){try{player.current?.pauseVideo()}catch{}return}
     setPlaying(data===1);
     if(data===0){
      let nearEnd=false;
      try{nearEnd=Boolean(player.current&&player.current.getCurrentTime()>=clip.endSeconds-.5)}catch{}
      complete(nearEnd);
     }
    }
   }})}catch{setNeedsTap(true)}
  };
  let previous:typeof window.onYouTubeIframeAPIReady|undefined;
  let callback:typeof window.onYouTubeIframeAPIReady|undefined;
  if((window as unknown as {YT?:VideoApi}).YT?.Player)connect();
  else{
   previous=window.onYouTubeIframeAPIReady;
   callback=()=>{previous?.();connect()};
   window.onYouTubeIframeAPIReady=callback;
   if(!document.querySelector("script[data-yt-iframe-api]")){
    const script=document.createElement("script");
    script.src="https://www.youtube.com/iframe_api";
    script.async=true;
    script.dataset.ytIframeApi="true";
    document.head.appendChild(script);
   }
  }
  ticker=setInterval(()=>{
   if(!live||finished||document.hidden||!activeRef.current)return;
   const p=player.current;
   if(!p)return;
   try{
    const current=p.getCurrentTime();
    if(Number.isFinite(current)){
     setSeconds(Math.max(clip.startSeconds,Math.min(current,clip.endSeconds)));
     if(current>=clip.endSeconds-.12)complete(true);
    }
   }catch{}
  },120);
  // A failed/unavailable embed must not stall the entire spoken storyline.
  startup=setTimeout(()=>{if(live&&!ready){setNeedsTap(true)}},7000);
  timeout=setTimeout(()=>complete(false),(clip.endSeconds-clip.startSeconds)*1000+12000);
  return()=>{
   live=false;
   document.removeEventListener("visibilitychange",onVisibility);
   if(ticker)clearInterval(ticker);
   if(timeout)clearTimeout(timeout);
   if(startup)clearTimeout(startup);
   if(callback&&window.onYouTubeIframeAPIReady===callback)
    window.onYouTubeIframeAPIReady=previous;
   try{player.current?.destroy()}catch{}
   player.current=null;
   root.replaceChildren();
  };
 },[clip.videoId,clip.startSeconds,clip.endSeconds,clip.title]);
 const tapToHear=()=>{
  window.dispatchEvent(new Event("1muslim:audio-focus"));
  try{player.current?.unMute();player.current?.playVideo();setMuted(false);setNeedsTap(false)}catch{setNeedsTap(true)}
 };
 const togglePlay=()=>{
  try{
   if(playing){player.current?.pauseVideo();setPlaying(false)}
   else{player.current?.playVideo();setPlaying(true);setNeedsTap(false)}
  }catch{setNeedsTap(true)}
 };
 const elapsed=Math.max(0,seconds-clip.startSeconds);
 const duration=clip.endSeconds-clip.startSeconds;
 const fmt=(s:number)=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
 return <div className="hudStoryVideoPlayer" role="group" aria-label={"Timed video scene: "+clip.title}>
  <div className="hudStoryVideoFrame">
   <div ref={mount} className="hudStoryVideoMount" aria-label={clip.title}/>
   <div className="hudStoryVideoBadge">VIDEO MOMENT · {fmt(clip.startSeconds)}–{fmt(clip.endSeconds)}</div>
  </div>
  <div className="hudStoryVideoMeta">
   <strong>{clip.title}</strong>
   {clip.caption&&<p>{clip.caption}</p>}
   <small>{clip.editorialReviewed?"Editorially reviewed clip":clip.viewerTimestamp?"Approved DeepWatch episode · time selected by you":"Approved DeepWatch episode · possible transcript match (not verified)"} · plays this moment only</small>
  </div>
  <div className="hudStoryVideoTimeline" aria-label={"Video "+fmt(seconds)+" of "+fmt(clip.endSeconds)}>
   <span style={{width:(elapsed/duration*100)+"%"}}/>
  </div>
  <div className="hudStoryVideoActions">
   <button type="button" onClick={togglePlay} aria-label={playing?"Pause video":"Play video"}>{playing?"Ⅱ Pause":"▶ Play"}</button>
   {muted?<button className="hudStoryVideoHear" type="button" onClick={tapToHear}>♬ Tap to hear</button>:
    <button type="button" onClick={()=>{try{player.current?.mute();setMuted(true)}catch{}}}>Mute video</button>}
   <a href={clip.sourceUrl} target="_blank" rel="noopener noreferrer">Original ↗</a>
  </div>
  {needsTap&&<small className="hudStoryVideoHint" role="status">Video may need a tap to play on this browser.</small>}
  <small className="hudStoryVideoHint">Story continues automatically after this clip.</small>
 </div>;
}
