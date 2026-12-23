"use client";
import {useEffect,useRef,useState} from "react";
import {welcomeCanLoadGame} from "../lib/hudhud-conversational-welcome";
/** Real preview from the existing city engine; no new game or invented screenshot. */
export default function HomeEntryGameLens(){
 const canvas=useRef<HTMLCanvasElement>(null),still=useRef<HTMLCanvasElement>(null),[painted,setPainted]=useState(false);
 useEffect(()=>{
  let cancelled=false,frame=0,hasFrame=false,camera:ReturnType<typeof import("../components/SharedGameLobby").welcomeCityCamera>|undefined;
  const connection=(navigator as Navigator&{connection?:Parameters<typeof welcomeCanLoadGame>[0]}).connection;
  if(!welcomeCanLoadGame(connection,matchMedia("(prefers-reduced-data: reduce)").matches,navigator.onLine))return;
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const release=()=>{camera?.release();camera=undefined};
  const visibility=()=>{if(document.hidden){cancelled=true;cancelAnimationFrame(frame);release()}};
  document.addEventListener("visibilitychange",visibility);
  void import("../components/SharedGameLobby").then(({welcomeCityCamera})=>{
   if(cancelled||!canvas.current||!still.current||document.hidden)return;
   camera=welcomeCityCamera(canvas.current);const start=performance.now();
   const draw=(now:number)=>{
    if(cancelled||!camera||document.hidden){release();return}
    try{
     camera.frame(Math.min(1,(now-start)/5000),now);
     if(canvas.current&&still.current){const ctx=still.current.getContext("2d");ctx?.drawImage(canvas.current,0,0,320,320);if(ctx&&!hasFrame){hasFrame=true;setPainted(true)}}
    }catch{release();return}
    if(!reduce&&now-start<5000)frame=requestAnimationFrame(draw);else release();
   };draw(start);
  }).catch(()=>{release()});
  return()=>{cancelled=true;document.removeEventListener("visibilitychange",visibility);cancelAnimationFrame(frame);release()};
 },[]);
 return <div className="hhEntryGameLens"><strong aria-hidden={painted}>1Play · Future City</strong><canvas ref={canvas} width={320} height={320} aria-hidden="true" style={{opacity:0}}/><canvas ref={still} width={320} height={320} data-painted={painted} aria-hidden={!painted} aria-label="Preview of the existing One Muslim game city"/></div>
}
