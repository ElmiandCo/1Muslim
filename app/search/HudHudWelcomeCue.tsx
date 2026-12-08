"use client";
import {useEffect,useState} from "react";
import "./hudhud-welcome-cue.css";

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
 if(active&&stop){
  const sky=/sky blue/i.test(spoken);
  return <button type="button" className="hhWelcomeDemo" data-sky={sky}
    onClick={stop} aria-label="Stop HudHud’s welcome">
    <strong>{sky?"Sky blue":"Welcome to One Muslim"}</strong>
    <small>Tap to stop</small>
   </button>;
 }
 if(!ready||!waiting)return null;
 return <button type="button" className="hhTapCluster" aria-label="Enable sound and hear the HudHud welcome"
  onClick={()=>{setReady(false);enable?.()}}>
  {[0,1,2].map(i=><span key={i} aria-hidden="true">Tap</span>)}
 </button>;
}
