"use client";
import {useEffect,useRef,useState} from "react";
import {SPACE_INTRO_VIDEO_ID,SPACE_INTRO_END_SECONDS,spaceIntroReachedEnd} from "../lib/hudhud-space-intro";

type Player={
 mute:()=>void;playVideo:()=>void;pauseVideo:()=>void;destroy:()=>void;
 getCurrentTime:()=>number;getPlayerState:()=>number;getVideoUrl:()=>string;
};
type Api={Player:new(frame:HTMLIFrameElement,options:{events:{
 onReady:(event:{target:Player})=>void;onStateChange:(event:{data:number})=>void;
 onError:()=>void;onAutoplayBlocked:()=>void;
}})=>Player};
function visible(node:HTMLElement){
 if(document.hidden||!node.isConnected)return false;
 const r=node.getBoundingClientRect();
 if(r.width<200||r.height<200)return false;
 const area=Math.max(0,Math.min(r.right,innerWidth)-Math.max(r.left,0))*Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0));
 if(area<=r.width*r.height/2)return false;
 const x=(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2,y=(Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2;
 const top=document.elementFromPoint(x,y);
 return !!top&&(top===node||node.contains(top));
}
const anotherVisiblePlayer=(own:HTMLIFrameElement)=>Array.from(document.querySelectorAll("iframe")).some(frame=>frame!==own&&/https:\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/embed\//i.test(frame.src)&&visible(frame));
export default function HudHudSpaceIntro({paused,onFinish,onSkip,onClose}:{paused:boolean;onFinish:()=>void;onSkip:()=>void;onClose:()=>void}){
 const mount=useRef<HTMLDivElement>(null);
 const latest=useRef({paused,onFinish});latest.current={paused,onFinish};
 const [status,setStatus]=useState("Preparing educational video…");
 useEffect(()=>{
  const host=mount.current;if(!host)return;
  let live=true,finished=false,ready=false,attempted=false,held=false,started=false,blocked=false;
  let frame:HTMLIFrameElement|null=null,player:Player|null=null;
  const began=performance.now();
  const finish=()=>{if(!live||finished)return;finished=true;try{player?.pauseVideo()}catch{}latest.current.onFinish()};
  const makeFrame=()=>{
   const node=document.createElement("iframe");
   node.title="YouTube educational space video";node.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";
   node.allowFullscreen=true;node.referrerPolicy="strict-origin-when-cross-origin";
   const url=new URL("https://www.youtube-nocookie.com/embed/"+SPACE_INTRO_VIDEO_ID);
   for(const [key,value] of Object.entries({autoplay:"0",playsinline:"1",controls:"1",enablejsapi:"1",end:String(SPACE_INTRO_END_SECONDS),origin:window.location.origin}))url.searchParams.set(key,value);
   node.src=url.toString();host.replaceChildren(node);frame=node;
   if(!document.querySelector('script[src="https://www.youtube.com/iframe_api"],script[data-yt-iframe-api]')){
    const script=document.createElement("script");script.src="https://www.youtube.com/iframe_api";script.dataset.ytIframeApi="true";script.async=true;document.head.appendChild(script);
   }
  };
  const tick=()=>{
   if(!live||finished)return;
   if(!frame){
    if(visible(host)&&!latest.current.paused)makeFrame();
    else if(!document.hidden&&performance.now()-began>2500&&!latest.current.paused)finish();
    return;
   }
   if(!player){
    const api=(window as unknown as {YT?:Api}).YT;
    if(api?.Player){
     try{player=new api.Player(frame,{events:{
      onReady:e=>{if(!live||finished)return;player=e.target;try{player.mute()}catch{}ready=true;setStatus("YouTube · narration by HudHud")},
      onStateChange:e=>{if(!live||finished)return;if(e.data===1){started=true;blocked=false;setStatus("YouTube · narration by HudHud")}else if(e.data===0&&started)finish()},
      onError:finish,
      onAutoplayBlocked:()=>{if(!live||finished)return;blocked=true;held=false;setStatus("Tap Play in YouTube, or skip to NASA.")}
     }})}catch{finish();return}
    }
   }
   if(!ready||!player){
    if(!document.hidden&&performance.now()-began>12000)finish();
    return;
   }
   try{
    const state=player.getPlayerState();
    const canPlay=visible(frame)&&!latest.current.paused&&!anotherVisiblePlayer(frame);
    if(!canPlay){if(state===1){held=true;player.pauseVideo()}return}
    if((!attempted||held)&&!blocked){attempted=true;held=false;player.playVideo()}
    if(started&&state===1&&player.getVideoUrl().includes(SPACE_INTRO_VIDEO_ID)&&spaceIntroReachedEnd(player.getCurrentTime()))finish();
   }catch{finish()}
  };
  const timer=window.setInterval(tick,150);tick();
  const hide=()=>{if(document.hidden&&player){try{if(player.getPlayerState()===1){held=true;player.pauseVideo()}}catch{}}};
  document.addEventListener("visibilitychange",hide);
  return()=>{live=false;window.clearInterval(timer);document.removeEventListener("visibilitychange",hide);try{player?.destroy()}catch{}host.replaceChildren()};
 },[]);
 return <section className="hhNasa" aria-label="Space video introduction" data-no-page-swipe="" data-state="preview"
  onPointerDown={event=>event.stopPropagation()} onClick={event=>event.stopPropagation()}>
  <header className="hhNasaBar"><span><strong>Explore space</strong><small>Solar system formation · 00:44</small></span>
   <button type="button" className="hhNasaExpand" onClick={onSkip}>Skip to NASA</button>
   <button type="button" className="hhNasaClose" aria-label="Close space video" onClick={onClose}>×</button>
  </header>
  <div className="hhNasaViewport" ref={mount}/>
  <div className="hhNasaFooter"><span role="status">{status}</span><a href={"https://www.youtube.com/shorts/"+SPACE_INTRO_VIDEO_ID} target="_blank" rel="noopener noreferrer">Original video ↗</a></div>
 </section>;
}
