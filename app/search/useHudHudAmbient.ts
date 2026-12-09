"use client";
import {useLayoutEffect,useRef,useState,type RefObject} from "react";
import {ambientStep,ambientTiming} from "../lib/hudhud-continuity";

// The normal interest gallery still selects, verifies and decodes the actual slides.
// This clock owns only the white veil between them. Answers do not run this clock.
export function useHudHudAmbient(host:RefObject<HTMLDivElement|null>,idle:boolean,offer:boolean,
 resolved:boolean,advance:()=>void){
 const [phase,setPhase]=useState("intro");
 const entered=useRef(false);
 const [restart,setRestart]=useState(0);
 const invited=useRef(false);
 if(offer)invited.current=true;
 const canInvite=invited.current;
 const next=useRef(advance);next.current=advance;
 const topic=useRef(resolved);topic.current=resolved;
 useLayoutEffect(()=>{
  const root=host.current;
  if(!root||!idle){setPhase("off");return}
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches||
   (navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData;
  let timer=0,off=false,started=0,hiddenAt=0,departing=false;
  const schedule=(fn:()=>void,ms:number)=>{
   clearTimeout(timer);timer=window.setTimeout(()=>{if(!off)fn()},ms);
  };
  function step(){
   if(off||document.hidden)return;
   const now=performance.now(),elapsed=Math.max(0,now-started);
   const state=ambientStep(elapsed);
   if(topic.current){setPhase("handoff");return}
   if(root?.querySelector("[data-media-dragging=true],[data-media-framing=true],[data-media-zoomed=true],:focus-visible")){
    setPhase("show");started+=300;schedule(step,300);return;
   }
   setPhase(state.phase);
   if(state.phase==="white")next.current();
   schedule(step,Math.max(12,state.next-elapsed+2));
  }
  function begin(){
   if(!departing||off)return;
   departing=false;entered.current=true;started=performance.now();
   clearTimeout(timer);
   if(reduced)setPhase("show");else step();
  }
  function depart(){
   if(topic.current){setPhase("handoff");return}
   departing=true;setPhase("depart");
   // A hidden or unavailable renderer must never strand the welcome screen.
   schedule(begin,reduced?0:1050);
  }
  function visibility(){
   if(!started||reduced)return;
   if(document.hidden){clearTimeout(timer);hiddenAt=performance.now()}
   else {if(hiddenAt)started+=performance.now()-hiddenAt;hiddenAt=0;step()}
  }
  root.addEventListener("hudhud:clear-intro",begin);
  document.addEventListener("visibilitychange",visibility);
  if(topic.current){setPhase("handoff")}
  else if(entered.current){setPhase("white");schedule(depart,ambientTiming.rest)}
  else if(canInvite){setPhase("invite");schedule(depart,ambientTiming.invitation)}
  else {setPhase("intro");schedule(depart,4350)}
  return()=>{
   off=true;clearTimeout(timer);root.removeEventListener("hudhud:clear-intro",begin);
   document.removeEventListener("visibilitychange",visibility);
  };
 },[idle,canInvite,host,restart]);
 useLayoutEffect(()=>{
  if(!resolved||!idle)return;
  if(phase==="intro"||phase==="invite"||phase==="white"||phase==="depart"||matchMedia("(prefers-reduced-motion: reduce)").matches||
     (navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)
   setPhase("handoff");
 },[idle,resolved,phase]);
 useLayoutEffect(()=>{
  if(!idle||resolved||phase!=="handoff")return;
  const timer=window.setTimeout(()=>{entered.current=true;setRestart(n=>n+1)},150);
  return()=>clearTimeout(timer);
 },[idle,resolved,phase]);
 return idle?phase:"off";
}
