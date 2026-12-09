"use client";

import {useEffect,useRef,useState} from "react";
export type HudHudSceneClip={
 videoId:string;title:string;sourceUrl:string;startSeconds:number;endSeconds:number|null;
 format:"short"|"episode";note?:string;provenance:"caption"|"viewer"|"catalog"|"preview"|"full"|"short";
};

/** All times are relative to the approved excerpt, including for full episodes. */
export type HudHudClipTransport={
 snapshot:()=>{ready?:boolean;playing:boolean;currentTime:number;duration:number;canSeek:boolean};
 play:()=>void;
 playWithSound?:()=>void;
 pause:()=>void;
 seek:(seconds:number)=>void;
};

type Player={
 mute:()=>void;unMute:()=>void;playVideo:()=>void;pauseVideo:()=>void;
 seekTo:(seconds:number,allowSeekAhead:boolean)=>void;
 getCurrentTime:()=>number;getDuration:()=>number;getPlayerState:()=>number;destroy:()=>void;
};
type VideoApi={Player:new(target:HTMLIFrameElement,opts:{
 events:{onReady:(event:{target:Player})=>void;onStateChange:(event:{data:number})=>void;onError:()=>void;onAutoplayBlocked:()=>void}
})=>Player};

/** A video scene gets exactly one short, reviewer-approved segment.
 * Silent autoplay is a browser requirement on iOS. A real tap may unmute.
 * HudHud's TTS is suspended while this scene owns the media channel.
 */
export default function HudHudClipPlayer({clip,onComplete,active=true,cinema,onMediaPlayer}:{
 clip:HudHudSceneClip;onComplete:(completed:boolean)=>void;active?:boolean;
 onMediaPlayer?:(player:HudHudClipTransport|null)=>void;
 cinema?:{onFrame:()=>void;onFailed:()=>void;onPause:()=>void;onPlay?:()=>void;toggle:()=>void}
}){
 const callbacks=useRef(cinema);callbacks.current=cinema;
 const mount=useRef<HTMLDivElement>(null);
 const player=useRef<Player|null>(null);
 const transport=useRef<HudHudClipTransport|null>(null);
 const held=useRef(false);
 const gestureRequired=useRef(Boolean(onMediaPlayer));
 const done=useRef(onComplete);done.current=onComplete;
 const activeRef=useRef(active);activeRef.current=active;
 const [playing,setPlaying]=useState(false);
 const [muted,setMuted]=useState(true);
 const [seconds,setSeconds]=useState(clip.startSeconds);
 const [needsTap,setNeedsTap]=useState(false);
 useEffect(()=>{
  try{
   if(callbacks.current){
    held.current=!active||gestureRequired.current;
    if(active&&!held.current&&!document.hidden)player.current?.playVideo();
    else player.current?.pauseVideo();
    return;
   }
   if(!active){
    // An overlay may suspend an already paused source. Only a clip that
    // actually owned playback at suspension can restart when it closes.
    held.current=held.current||player.current?.getPlayerState()!==1;
    player.current?.pauseVideo();player.current?.mute();setPlaying(false);setMuted(true);
   }else if(!held.current&&!document.hidden){
    player.current?.mute();setMuted(true);player.current?.playVideo();
   }
  }catch{setNeedsTap(true)}
 },[active]);
 useEffect(()=>{
  let live=true,finished=false,ready=false,painted=false;
  gestureRequired.current=Boolean(onMediaPlayer);
  held.current=gestureRequired.current||!activeRef.current;
  setMuted(true);
  let ticker:ReturnType<typeof setInterval>|null=null;
  let timeout:ReturnType<typeof setTimeout>|null=null;
  let startup:ReturnType<typeof setTimeout>|null=null;
  const root=mount.current;if(!root)return;
  const complete=(completed:boolean)=>{
   if(!live||finished||document.hidden)return;
   finished=true;
   try{player.current?.pauseVideo()}catch{}
   done.current(completed);
  };
  const frame=document.createElement("iframe");
  if(callbacks.current)frame.tabIndex=-1;
  frame.title=clip.title+(callbacks.current?" · DeepWatch":" · short HudHud storyline video");
  frame.allow="autoplay; encrypted-media; picture-in-picture";
  frame.allowFullscreen=true;
  frame.loading="eager";
  frame.referrerPolicy="strict-origin-when-cross-origin";
  const url=new URL("https://www.youtube-nocookie.com/embed/"+encodeURIComponent(clip.videoId));
  for(const [key,value] of Object.entries({
   autoplay:"1",mute:"1",playsinline:"1",controls:"0",rel:"0",
   ...(callbacks.current?{disablekb:"1"}:{}),
   enablejsapi:"1",origin:window.location.origin,
   start:String(clip.startSeconds),
   ...(clip.endSeconds!==null?{end:String(clip.endSeconds)}:{})
  }))url.searchParams.set(key,value);
  // A pause during the catalog check must apply before the iframe mounts.
  if(gestureRequired.current||!activeRef.current||document.hidden)url.searchParams.set("autoplay","0");
  frame.src=url.toString();
  root.replaceChildren(frame);
  // When a tab is backgrounded, immediately silence YouTube and require a
  // fresh gesture after foregrounding. Never auto-resume audible media.
  const onVisibility=()=>{
   if(document.hidden){
    gestureRequired.current=Boolean(onMediaPlayer);
    held.current=true;
    try{player.current?.pauseVideo();player.current?.mute()}catch{}
    setPlaying(false);setMuted(true);callbacks.current?.onPause();
   }else if(ready&&activeRef.current)setNeedsTap(true);
  };
  document.addEventListener("visibilitychange",onVisibility);
  const connect=()=>{
   if(!live||player.current||!frame.isConnected)return;
   const api=(window as unknown as {YT?:VideoApi}).YT;
   if(!api?.Player)return;
   try{player.current=new api.Player(frame,{events:{
    onReady:({target})=>{
     if(!live)return;ready=true;
     try{target.mute();target.seekTo(clip.startSeconds,true);
      if(activeRef.current&&!held.current&&!document.hidden)target.playVideo();else target.pauseVideo()
     }catch{setNeedsTap(true)}
    },
    onError:()=>{
     ready=false;
     if(!live||finished)return;
     if(callbacks.current)callbacks.current.onFailed();
     else complete(false);
    },
    onAutoplayBlocked:()=>{if(live&&!finished)setNeedsTap(true)},
    onStateChange:({data})=>{
     if(!live||finished)return;
     if(!activeRef.current||held.current||document.hidden){
      if(data===1)try{player.current?.pauseVideo()}catch{}
      setPlaying(false);return;
     }
     if(data===1){
      if(!painted)callbacks.current?.onFrame();
      painted=true;setNeedsTap(false);
     }
     setPlaying(data===1);
     if(data===0){
      let nearEnd=clip.endSeconds===null;
      try{if(clip.endSeconds!==null)nearEnd=Boolean(player.current&&player.current.getCurrentTime()>=clip.endSeconds-.5)}catch{}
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
   if(!live||finished||document.hidden||!activeRef.current||held.current)return;
   const p=player.current;
   if(!p)return;
   try{
    const current=p.getCurrentTime();
    if(Number.isFinite(current)){
     setSeconds(Math.max(clip.startSeconds,
      clip.endSeconds===null?current:Math.min(current,clip.endSeconds)));
     if(clip.endSeconds!==null&&current>=clip.endSeconds-.12)complete(true);
    }
   }catch{}
  },120);
  // A failed/unavailable embed must not stall the entire spoken storyline.
  startup=setTimeout(()=>{
   if(!live||finished||painted)return;
   if(!ready&&callbacks.current)callbacks.current.onFailed();
   else if(!ready||callbacks.current)setNeedsTap(true);
  },9000);
  // The fallback countdown runs only while the tab is visible and this scene
  // is active. A backgrounded iPhone cannot silently time out the media,
  // advance HudHud's story or reopen its microphone behind the viewer.
  let remainingMs=clip.endSeconds===null?null:(clip.endSeconds-clip.startSeconds)*1000+12000;
  // A provider iframe is the sole clock. Transferring the pane only repositions
  // the mounted player. Never seek the iframe while previewing a scrub.
  const source=()=>live&&!finished&&ready ? player.current : null;
  let seekFailed=false;
  const snapshot=()=>{
   const unavailable={ready,playing:false,currentTime:0,duration:0,canSeek:false};
   const p=source();
   if(!p)return unavailable;
   try{
    const playing=activeRef.current&&!held.current&&!document.hidden&&p.getPlayerState()===1;
    const length=p.getDuration();
    const time=p.getCurrentTime();
    if(!Number.isFinite(length)||length<=clip.startSeconds||!Number.isFinite(time))
     return {...unavailable,playing};
    const end=Math.min(length,clip.endSeconds??length);
    const duration=Math.max(0,end-clip.startSeconds);
    const currentTime=Math.max(0,Math.min(duration,time-clip.startSeconds));
    return {ready,playing,currentTime,duration,canSeek:!seekFailed&&duration>0&&typeof p.seekTo==="function"};
   }catch{return unavailable}
  };
  transport.current={
   snapshot,
   playWithSound(){
    const p=source();
    if(!p||document.hidden)return;
    if(!gestureRequired.current){this.play();return}
    gestureRequired.current=false;
    window.dispatchEvent(new Event("1muslim:audio-focus"));
    try{p.unMute();setMuted(false);setNeedsTap(false)}catch{setNeedsTap(true)}
    this.play();
   },
   play(){
    if(!live||finished||document.hidden||gestureRequired.current)return;
    held.current=false;
    callbacks.current?.onPlay?.();
    if(!activeRef.current){
     if(!callbacks.current?.onPlay)callbacks.current?.toggle();
     return;
    }
    try{source()?.playVideo()}catch{setNeedsTap(true)}
   },
   pause(){
    if(!live||finished)return;
    held.current=true;
    callbacks.current?.onPause();
    try{source()?.pauseVideo();setPlaying(false)}catch{setNeedsTap(true)}
   },
   seek(seconds){
    const p=source();
    if(!p||!Number.isFinite(seconds)||document.hidden)return;
    const {canSeek,duration,playing}=snapshot();
    if(!canSeek)return;
    // Stay just inside the final playable frame. Seeking to the end while
    // paused would fire completion and resume the bookmarked presentation.
    const offset=Math.max(0,Math.min(seconds,duration-.2));
    const target=clip.startSeconds+offset;
    try{
     p.seekTo(target,true);
     if(!playing)p.pauseVideo();
     if(clip.endSeconds!==null)remainingMs=(clip.endSeconds-target)*1000+12000;
    }catch{seekFailed=true}
   }
  };
  let lastTick=performance.now();
  timeout=setInterval(()=>{
   const now=performance.now();
   if(remainingMs!==null&&!document.hidden&&activeRef.current&&player.current?.getPlayerState()===1)remainingMs-=Math.min(1000,now-lastTick);
   lastTick=now;
   if(remainingMs!==null&&remainingMs<=0)complete(false);
  },250);
  return()=>{
   live=false;
   transport.current=null;
   document.removeEventListener("visibilitychange",onVisibility);
   if(ticker)clearInterval(ticker);
   if(timeout)clearInterval(timeout);
   if(startup)clearTimeout(startup);
   if(callback&&window.onYouTubeIframeAPIReady===callback)
    window.onYouTubeIframeAPIReady=previous;
   try{player.current?.destroy()}catch{}
   player.current=null;
   root.replaceChildren();
  };
 },[clip.videoId,clip.startSeconds,clip.endSeconds,clip.title]);
 useEffect(()=>{
  if(!onMediaPlayer||!transport.current)return;
  onMediaPlayer(transport.current);
  return()=>onMediaPlayer(null);
 },[onMediaPlayer,clip.videoId,clip.startSeconds,clip.endSeconds,clip.title]);
 const tapToHear=()=>{
  held.current=false;
  window.dispatchEvent(new Event("1muslim:audio-focus"));
  try{player.current?.unMute();player.current?.playVideo();setMuted(false);setNeedsTap(false)}catch{setNeedsTap(true)}
 };
 const togglePlay=()=>{
  try{
   if(playing){held.current=true;player.current?.pauseVideo();setPlaying(false)}
   else{held.current=false;player.current?.playVideo();setPlaying(true);setNeedsTap(false)}
  }catch{setNeedsTap(true)}
 };
 if(cinema)return <div className="hhCinemaPlayer" role="group" aria-label={clip.title}>
  <div ref={mount} className="hudStoryVideoMount"/>
  {onMediaPlayer&&<div className="hhMediaGrip" aria-hidden="true"/>}
  <div className="hhCinemaTransport">
   <button type="button" onClick={needsTap&&active?togglePlay:cinema.toggle}
    aria-label={active&&!needsTap?"Pause the movie":"Play the movie"}>{active&&!needsTap?"Pause":"Play"}</button>
   <button type="button" hidden={!!onMediaPlayer&&muted&&gestureRequired.current} onClick={()=>{
    if(muted){if(!active)cinema.toggle();tapToHear()}
    else{try{player.current?.mute();setMuted(true)}catch{}}
   }}>{muted?(onMediaPlayer?"Unmute":"Tap to hear"):"Mute"}</button>
   {clip.provenance==="preview"?<a href={"/deepwatch?video="+clip.videoId} title="Sign in to watch the full video">15s preview · Full video ↗</a>:
    <span dir="auto" title={clip.title}>{clip.title}</span>}
  </div>
 </div>;
 const elapsed=Math.max(0,seconds-clip.startSeconds);
 const duration=clip.endSeconds===null?null:clip.endSeconds-clip.startSeconds;
 const fmt=(s:number)=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
 return <div className="hudStoryVideoPlayer hldClipPlayer" data-format={clip.format} role="group" aria-label={"DeepWatch sourced video: "+clip.title}>
  <div className="hudStoryVideoFrame">
   <div ref={mount} className="hudStoryVideoMount" aria-label={clip.title}/>
   {onMediaPlayer&&<div className="hhMediaGrip" aria-hidden="true"/>}
   <div className="hudStoryVideoBadge">{clip.endSeconds===null?
    clip.format==="short"?"VERIFIED DEEPWATCH SHORT":"SOURCE VIDEO":
    "VIDEO EXCERPT · "+fmt(clip.startSeconds)+"–"+fmt(clip.endSeconds)}</div>
  </div>
  <div className="hudStoryVideoMeta">
   <strong>{clip.title}</strong>
   {clip.note&&<p>{clip.note}</p>}
   <small>{clip.provenance==="caption"?"Approved DeepWatch · possible caption match, not visually verified":
    clip.provenance==="viewer"?"Approved DeepWatch · viewer-selected time":
    clip.provenance==="catalog"?"DeepWatch-curated source preview":
    clip.provenance==="preview"?"15-second source preview, not verified scene":
    clip.format==="short"?"DeepWatch-verified Short":"Original sourced video"} · {clip.endSeconds===null?"full source playback":"limited excerpt"}</small>
  </div>
  {duration!==null&&<div className="hudStoryVideoTimeline" aria-label={"Video "+fmt(seconds)+" of "+fmt(clip.endSeconds!)}>
   <span style={{width:(elapsed/duration*100)+"%"}}/>
  </div>}
  <div className="hudStoryVideoActions">
   <button type="button" onClick={togglePlay} aria-label={playing?"Pause video":"Play video"}>{playing?"Ⅱ Pause":"▶ Play"}</button>
   {muted?<button className="hudStoryVideoHear" hidden={!!onMediaPlayer&&gestureRequired.current} type="button" onClick={tapToHear}>{onMediaPlayer?"Unmute":"Tap to hear"}</button>:
    <button type="button" onClick={()=>{try{player.current?.mute();setMuted(true)}catch{}}}>Mute video</button>}
   <button type="button" onClick={()=>onComplete(false)} aria-label="Close video and return to HudHud">Close</button>
   <a href={clip.sourceUrl} target="_blank" rel="noopener noreferrer">Original source ↗</a>
  </div>
  {needsTap&&<small className="hudStoryVideoHint" role="status">Video may need a tap to play on this browser.</small>}
  <small className="hudStoryVideoHint">HudHud returns when the video ends or you close it.</small>
 </div>;
}
