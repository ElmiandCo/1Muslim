"use client";
import {useEffect,useRef,useState} from "react";
import "./hudhud-welcome-cue.css";

import ProfileQiblaCompass from "../components/ProfileQiblaCompass";

function WelcomeTour({active,spoken,stop}:{active:boolean;spoken:string;stop:()=>void}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [compass,setCompass]=useState(false);
 const [engaged,setEngaged]=useState(false);
 const game=/\bour game\b/i.test(spoken);
 useEffect(()=>{
  if(!active||compass)return;
  let cancelled=false,frame=0,timer=0;
  let camera:ReturnType<typeof import("../components/SharedGameLobby").welcomeCityCamera>|undefined;
  const finish=()=>{if(!cancelled)setCompass(true)};
  // Warm the code during the greeting. Count three seconds from the first draw.
  void import("../components/SharedGameLobby").then(({welcomeCityCamera})=>{
   if(cancelled||!game||!canvas.current)return;
   camera=welcomeCityCamera(canvas.current);
   const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
   const draw=(now:number)=>{
    if(now-start>=3000){finish();return}
    if(cancelled||!camera)return;
    try{
     camera.frame(Math.min(1,(now-start)/3000),now);
     if(!reduce)frame=requestAnimationFrame(draw);
    }catch{finish()}
   };
   const start=performance.now();
   timer=window.setTimeout(finish,3000);
   draw(start);
  }).catch(finish);
  return()=>{cancelled=true;cancelAnimationFrame(frame);clearTimeout(timer);camera?.release()};
 },[game,active,compass]);
 if(!active&&!engaged)return null;
 return <div className="hhWelcomeDemo" data-stage={compass?"compass":game?"game":"welcome"}>
  {compass?<ProfileQiblaCompass embedded mode="compass" onActivate={()=>{setEngaged(true);stop()}}/>:
   game?<canvas ref={canvas} aria-label="Live flyover of Future City in the One Muslim game"/>:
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
