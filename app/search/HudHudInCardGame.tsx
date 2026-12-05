"use client";
import {useEffect,useState} from "react";
import dynamic from "next/dynamic";

const GameScene=dynamic(()=>import("../components/SharedGameLobby"),{ssr:false});

type FlightStep="takeoff"|"hover"|"descend";
export default function HudHudInCardGame({phase}:{phase:"intro"|"playing"|"closing"}){
 const [ready,setReady]=useState(false);
 const [error,setError]=useState("");
 const [coach,setCoach]=useState<"learn"|"flight"|null>(null);
 const [flown,setFlown]=useState(false);
 useEffect(()=>{
  if(phase!=="playing"||!ready||error||flown)return;
  const timer=window.setTimeout(()=>setCoach("learn"),10000);
  return()=>window.clearTimeout(timer);
 },[phase,ready,error,flown]);
 useEffect(()=>{
  if(!coach)return;
  const timer=window.setTimeout(()=>setCoach(null),5000);
  return()=>window.clearTimeout(timer);
 },[coach]);
 const flight=(step:FlightStep)=>{
  if(step==="takeoff"&&!flown){setFlown(true);setCoach("flight");}
 };
 return <div className="shcCurrentGameFrame" data-phase={phase}
  onTouchStart={event=>event.stopPropagation()}
  onTouchMove={event=>event.stopPropagation()}
  onTouchEnd={event=>event.stopPropagation()}
  onClick={event=>event.stopPropagation()}
  onPointerDown={event=>event.stopPropagation()}
  onPointerUp={event=>event.stopPropagation()}>
   <div className="shcCurrentGameCanvas" aria-label="Playable 1Muslim 3D world">
    <GameScene embedded onSceneReady={()=>setReady(true)}
     onSceneError={setError} onFlightTutorialStep={flight}/>
   </div>
   {phase==="intro"&&<div className="shcCurrentGameIntro" role="status" aria-live="polite">
    <span className="shcCurrentGameBrand">ONE<span>.com</span></span>
    <span className="shcCurrentGameBrandFinal">1Muslim<span>.Live</span></span>
    <small>Entering 1Muslim Adventure</small>
   </div>}
   {phase==="playing"&&!ready&&<div className="shcCurrentGameLoading" role="status">Loading your world…</div>}
   {phase==="playing"&&error&&<div className="shcCurrentGameLoading" role="alert">{error}</div>}
   {phase==="playing"&&coach&&!error&&
    <div className="shcCurrentGameCoach" role="status" aria-live="polite">
     {coach==="learn"?"Tap to jump · double-tap and HOLD to fly":
       "You’re flying! Release to hover · hold to rise · tap to descend"}
    </div>}
 </div>;
}
