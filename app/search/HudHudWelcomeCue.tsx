"use client";
import {useEffect,useRef,useState} from "react";
import ProfileQiblaCompass from "../components/ProfileQiblaCompass";
import {welcomeCanLoadGame} from "../lib/hudhud-conversational-welcome";
import "./hudhud-welcome-cue.css";

function WelcomeTour({active,spoken,stop}:{active:boolean;spoken:string;stop:()=>void}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [compass,setCompass]=useState(false);
 const [engaged,setEngaged]=useState(false);
 const [painted,setPainted]=useState(false);
 const game=/\bour game\b/i.test(spoken);
 useEffect(()=>{
  if(!active||compass)return;
  let cancelled=false,frame=0,timer=0;
  let camera:ReturnType<typeof import("../components/SharedGameLobby").welcomeCityCamera>|undefined;
  const finish=()=>{if(!cancelled)setCompass(true)};
  const cleanup=()=>{
   cancelled=true;cancelAnimationFrame(frame);clearTimeout(timer);camera?.release();
  };
  // Narration owns the transition even if the game chunk never arrives.
  // Leave a lightweight title visible until the first successful draw.
  const cueAt=performance.now();
  if(game)timer=window.setTimeout(finish,3000);
  const connection=(navigator as Navigator&{connection?:Parameters<typeof welcomeCanLoadGame>[0]}).connection;
  if(!welcomeCanLoadGame(connection,matchMedia("(prefers-reduced-data: reduce)").matches,navigator.onLine))
   return cleanup;
  // Warm during the greeting. Never start a late flyover on the compass cue.
  void import("../components/SharedGameLobby").then(({welcomeCityCamera})=>{
   if(cancelled||!game||!canvas.current||performance.now()-cueAt>650)return;
   camera=welcomeCityCamera(canvas.current);
   const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
   const start=performance.now();
   const draw=(now:number)=>{
    if(cancelled||!camera)return;
    if(now-start>=3000){finish();return}
    try{
     camera.frame(Math.min(1,(now-start)/3000),now);
     if(now===start)setPainted(true);
     if(!reduce)frame=requestAnimationFrame(draw);
    }catch{finish()}
   };
   clearTimeout(timer);
   timer=window.setTimeout(finish,3000);
   draw(start);
  }).catch(()=>{/* Retain the lightweight title and the independent deadline. */});
  return cleanup;
 },[game,active,compass]);
 if(!active&&!engaged)return null;
 return <div className="hhWelcomeDemo" data-stage={compass?"compass":game?"game":"welcome"}>
  {compass?<ProfileQiblaCompass embedded mode="compass" onActivate={()=>{setEngaged(true);stop()}}/>:
   game?<><canvas ref={canvas} data-painted={painted} aria-hidden={!painted}
    aria-label="Live flyover of Future City in the One Muslim game"/>
    {!painted&&<strong>Future City</strong>}</>:
   <strong>Welcome to One Muslim</strong>}
  <button type="button" className="hhTourStop" onClick={()=>{setEngaged(false);stop()}}
    aria-label={engaged?"Close compass":"Stop HudHud’s welcome"}>{engaged?"Close":"Tap to stop"}</button>
 </div>;
}

/** Speaker activation is independent of speech recognition. Keep the example
 * entirely local and leave the real presentation and controls mounted. */
export default function HudHudWelcomeCue({enable,stop,active,spoken}:{
 enable?:()=>void;stop?:()=>void;active:boolean;spoken:string;
}){
 const [ready,setReady]=useState(false);
 const waiting=Boolean(enable)&&!active;
 useEffect(()=>{
  setReady(false);
  if(!waiting)return;
  const timer=setTimeout(()=>setReady(true),2000);
  return()=>clearTimeout(timer);
 },[waiting]);
 if(stop&&(active||!waiting))return <WelcomeTour active={active} spoken={spoken} stop={stop}/>;
 if(!ready||!waiting)return null;
 return <button type="button" className="hhTapCluster" aria-label="Enable sound and hear the HudHud welcome"
  onClick={()=>{setReady(false);enable?.()}}>
  {[0,1,2].map(i=><span key={i} aria-hidden="true">Tap</span>)}
 </button>;
}
