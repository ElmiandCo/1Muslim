"use client";
import {useLayoutEffect,useRef,useState,type RefObject} from "react";
import {useHomeEntryReady} from "./HomeIntroBoundary";
import {mountPaneIntro} from "./hudhud-pane-exchange";
import {ambientStep,ambientTiming} from "../lib/hudhud-continuity";

// Each phase gets its own foreground time. A late decode extends the still,
// never the white gap. Nothing advances while the visitor inspects the photo.
export function useHudHudAmbient(host:RefObject<HTMLDivElement|null>,idle:boolean,offer:boolean,
 resolved:boolean,frame:number,canAdvance:()=>boolean,advance:()=>void){
 const entryReady=useHomeEntryReady();
 const [phase,setPhase]=useState("intro");
 const intro=useRef<ReturnType<typeof mountPaneIntro>|null>(null);
 const entered=useRef(false),invited=useRef(false),shown=useRef(0);
 const actions=useRef({canAdvance,advance});
 actions.current={canAdvance,advance};
 if(offer)invited.current=true;
 const canInvite=invited.current;
 useLayoutEffect(()=>{
  if(!host.current||!entryReady)return;
  const demo=mountPaneIntro(host.current);
  intro.current=demo;
  return demo.dismiss;
 },[host,entryReady]);
 useLayoutEffect(()=>{
  if(resolved||entered.current&&!idle)intro.current?.dismiss();
  if(!idle){setPhase("off");return}
  if(resolved){setPhase("handoff");return}
  shown.current=0;
  setPhase(entered.current?"rest":canInvite?"invite":"intro");
 },[idle,canInvite,resolved]);
 useLayoutEffect(()=>{
  const root=host.current;
  if(!entryReady||!root||!idle||resolved||phase==="off"||phase==="handoff")return;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches||
   (navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData;
  // Give the first decoded photo its reveal before the half-flip demo.
  // Cancel the scheduled demo if the visitor begins a real interaction.
  const previewTimer=phase==="show"&&!reduced&&!document.hidden?window.setTimeout(()=>intro.current?.reveal(false),1050):0;
  if(phase==="show"&&reduced)intro.current?.reveal(true);
  let timer=0,started=0,remaining=0;
  const begin=()=>{entered.current=true;setPhase("waiting")};
  function step(){
   if(document.hidden)return;
   if(phase==="intro"||phase==="invite"){setPhase("depart");return}
   if(phase==="depart"||phase==="rest"){begin();return}
   if(phase==="show"&&(root?.dataset.exchanging||root?.dataset.introPreview||!actions.current.canAdvance()||
    root?.querySelector("[data-media-dragging=true],[data-media-framing=true],[data-media-zoomed=true],dialog[open],:focus-visible"))){
    schedule(250);return;
   }
   if(phase==="fade"){
    if(actions.current.canAdvance()){shown.current++;actions.current.advance()}
    // Incoming pixels are already dissolved over the old frame. Never
    // cover both with a blank interstitial or remount the media surface.
    setPhase("show");
   }else setPhase(phase==="show"?"fade":"show");
  }
  function schedule(ms:number){
   remaining=ms;started=performance.now();
   clearTimeout(timer);
   if(!document.hidden)timer=window.setTimeout(step,ms);
  }
  function visibility(){
   if(document.hidden){
    clearTimeout(timer);remaining=Math.max(0,remaining-(performance.now()-started));
   }else schedule(remaining);
  }
  if(phase==="waiting"){
   if(frame>=0)setPhase("show");
   return;
  }
  if(phase==="show"&&reduced)return()=>clearTimeout(previewTimer);
  const veil=root.querySelector(".hhAmbientVeil");
  function revealed(event:Event){
   if(event.target===veil&&phase==="show")schedule(ambientTiming.hold+350);
  }
  // Anchor the hold to the actual CSS reveal, including delayed first paints.
  veil?.addEventListener("transitionend",revealed);
  if(phase==="depart")root.addEventListener("hudhud:clear-intro",begin);
  document.addEventListener("visibilitychange",visibility);
  // A missing canvas still has a bounded fallback. A running canvas signals
  // completion itself, after deceleration rather than on crossing the divider.
  schedule(phase==="intro"?1450:phase==="invite"?ambientTiming.invitation:
   phase==="depart"?(reduced?0:2400):phase==="rest"?ambientTiming.rest:
   ambientStep(phase,shown.current));
  return()=>{
   veil?.removeEventListener("transitionend",revealed);
   clearTimeout(timer);clearTimeout(previewTimer);root.removeEventListener("hudhud:clear-intro",begin);
   document.removeEventListener("visibilitychange",visibility);
  };
 },[entryReady,idle,host,resolved,phase,phase==="waiting"||phase==="show"?frame:-1]);
 return idle?phase:"off";
}
