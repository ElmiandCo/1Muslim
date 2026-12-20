"use client";
import {useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore,type RefObject} from "react";
import {createNasaPresentation,isNasaPresentationTopic,nasaCommand,NASA_REMINDER,NASA_SOLAR_SYSTEM_URL,NASA_EXIT_MS,registerNasaQuestionContext,NASA_NAVIGATION_GUIDE} from "../lib/hudhud-nasa";
import type {HudHudClipTransport} from "../components/HudHudClipPlayer";
import {isSpaceIntroQuestion} from "../lib/hudhud-space-intro";
import HudHudSpaceIntro from "./HudHudSpaceIntro";
import "./hudhud-nasa.css";

type Options={
 host:RefObject<HTMLDivElement|null>;session:string;owner:unknown;question:string;narration:string;
 enabled:boolean;answered:boolean;preparing:boolean;playing:boolean;paused:boolean;
 pause?:()=>void;stopWelcome?:()=>void;welcome:boolean;player?:HudHudClipTransport|null;
};
const reduced=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const limited=()=>{
 const connection=(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection;
 return !!connection?.saveData||/^(slow-)?2g$/.test(connection?.effectiveType||"");
};
let graphicsAvailable:boolean|undefined;
const canRender=()=>{
 if(graphicsAvailable!==undefined)return graphicsAvailable;
 try{
  const canvas=document.createElement("canvas");
  const context=canvas.getContext("webgl2")||canvas.getContext("webgl");
  graphicsAvailable=!!context;
  context?.getExtension("WEBGL_lose_context")?.loseContext();
 }catch{graphicsAvailable=false}
 return graphicsAvailable;
};

export function useHudHudNasa(options:Options){
 const latest=useRef(options);latest.current=options;
 const framing=useRef<{host:HTMLDivElement;before:string|undefined}|null>(null);
 const control=useRef<ReturnType<typeof createNasaPresentation>|null>(null);
 if(!control.current)control.current=createNasaPresentation({
  now:()=>performance.now(),later:(fn,ms)=>window.setTimeout(fn,ms),cancel:id=>window.clearTimeout(id),
  playback:()=>{
   const o=latest.current,playing=o.player?o.player.snapshot().playing:o.playing;
   return {session:o.session,owner:o.player||o.owner,playing,paused:o.player?!playing:o.paused,canPause:!!o.player||!!o.pause};
  },
  togglePause:()=>{
   const o=latest.current;
   if(o.player){if(o.player.snapshot().playing)o.player.pause();else o.player.play()}
   else o.pause?.();
  },exitMs:()=>reduced()?0:NASA_EXIT_MS,canRender,
  frame:expanded=>{
   const host=latest.current.host.current;
   if(expanded&&host){
    if(!framing.current)framing.current={host,before:host.dataset.focusPane};
    delete host.dataset.focusPane;
   }else if(framing.current){
    const saved=framing.current;framing.current=null;
    if(!saved.host.dataset.focusPane){if(saved.before)saved.host.dataset.focusPane=saved.before;}
   }
  }
 });
 const model=control.current;
 const state=useSyncExternalStore(model.subscribe,model.snapshot,model.snapshot);
 const seen=useRef("");
 const focus=useRef<HTMLElement|null>(null);
 const button=useRef<HTMLButtonElement>(null);
 const [intro,setIntro]=useState<{session:string;question:string}|null>(null);
 const introOwner=useRef<typeof intro>(null);
 const open=state.phase!=="off"||!!intro;
 function finishIntro(showMap:boolean,expand=false){
  const active=introOwner.current;if(!active)return;
  introOwner.current=null;setIntro(null);
  const o=latest.current;
  if(!showMap||!o.enabled||o.preparing||o.session!==active.session||o.question!==active.question)return;
  model.begin(!reduced()&&!limited()||expand);
  if(expand)model.expand();
 }
 const questionOwner=useRef({});
 useLayoutEffect(()=>{if(!options.enabled||!state.expanded||state.phase==="closing")return;return registerNasaQuestionContext(questionOwner.current)},[options.enabled,state.expanded,state.phase]);
 useLayoutEffect(()=>{
  model.reset();seen.current="";focus.current=null;introOwner.current=null;setIntro(null);
  return()=>{model.reset();introOwner.current=null};
 },[model,options.session]);
 useLayoutEffect(()=>{
  if(!options.enabled){model.reset();focus.current=null}
  if(!options.enabled||options.preparing||introOwner.current&&introOwner.current.question!==options.question){introOwner.current=null;setIntro(null)}
 },[model,options.enabled,options.preparing,options.question]);
 useEffect(()=>{
  const sync=()=>model.suspend(document.hidden||(!latest.current.player&&latest.current.paused));
  sync();document.addEventListener("visibilitychange",sync);
  return()=>document.removeEventListener("visibilitychange",sync);
 },[model,options.paused,options.player]);
 useEffect(()=>{
  if(!options.enabled||options.preparing||!options.answered||open||seen.current===options.session||document.hidden)return;
  const curated=isSpaceIntroQuestion(options.question);
  if(!curated&&!isNasaPresentationTopic(options.question)&&!isNasaPresentationTopic(options.narration))return;
  seen.current=options.session;
  if(curated&&!reduced()&&!limited()){
   const active={session:options.session,question:options.question};introOwner.current=active;setIntro(active);
  }else model.begin(!reduced()&&!limited());
 },[model,options.enabled,options.preparing,options.answered,options.session,options.question,options.narration,open]);
 useEffect(()=>{
  if(!open)return;
  const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();if(introOwner.current)finishIntro(false);else model.close()}};
  window.addEventListener("keydown",escape);
  return()=>window.removeEventListener("keydown",escape);
 },[model,open]);
 useEffect(()=>{
  if(open||!focus.current)return;
  if(!document.activeElement||document.activeElement===document.body){
   const target=focus.current.isConnected?focus.current:latest.current.host.current?.closest("main")?.querySelector<HTMLElement>('input[type="search"],input[placeholder],button');
   target?.focus({preventScroll:true});
  }
  focus.current=null;
 },[open]);
 function command(text:string){
  if(!options.enabled)return false;
  const action=nasaCommand(text);
  if(!action)return false;
  if(introOwner.current){finishIntro(action!=="continue",action!=="continue");return true}
  if(action==="continue"){
   if(!open)return false;
   model.close();return true;
  }
  if(!open){
   seen.current=options.session;
   focus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
   if(options.welcome)options.stopWelcome?.();
   model.begin(true);
  }
  if(action==="expand"||action==="open")model.expand();
  return true;
 }
 const layer=!options.enabled||!open?null:state.phase==="off"&&intro?
  <HudHudSpaceIntro key={intro.session} paused={options.paused} onFinish={()=>finishIntro(true)} onSkip={()=>finishIntro(true)} onClose={()=>finishIntro(false)}/>:
  <section className="hhNasa" aria-label="NASA space map" data-no-page-swipe="" data-state={state.phase}
   data-expanded={state.expanded} inert={state.phase==="closing"||undefined}
   onPointerDown={event=>event.stopPropagation()} onClick={event=>event.stopPropagation()}>
   <header className="hhNasaBar">
    <span><strong>NASA</strong><small>Eyes on the Solar System</small></span>
    <button ref={button} type="button" className="hhNasaExpand" aria-expanded={state.expanded}
     aria-label={state.expanded?"Continue Presentation":"Expand NASA map"} onClick={()=>{
      if(state.expanded)model.close();else {focus.current??=button.current;model.expand()}
     }}>
     <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      {state.expanded?<path d="m8 4 12 8-12 8Z"/>:<path d="M9 3H3v6M15 3h6v6M3 15v6h6M21 15v6h-6"/>}
     </svg><span>{state.expanded?"Continue Presentation":"Expand"}</span>
    </button>
    <button type="button" className="hhNasaClose" aria-label="Close NASA map" onClick={model.close}>×</button>
   </header>
   <div className="hhNasaViewport">
    {state.frame&&<iframe key={state.revision}
     src={NASA_SOLAR_SYSTEM_URL} title="NASA Eyes on the Solar System interactive 3D map"
     allow="accelerometer; fullscreen" allowFullScreen referrerPolicy="no-referrer" loading="eager"
     onLoad={()=>model.loaded(state.revision)} onError={()=>model.failed(state.revision)}/>}
    {state.phase==="loading"&&<p className="hhNasaLoading" role="status">Opening NASA’s interactive view…</p>}
    {(state.phase==="offer"||state.phase==="failed"||state.phase==="unavailable")&&<div className="hhNasaFallback" role="status">
     <strong>{state.phase==="unavailable"?"3D isn’t available in this browser.":state.phase==="offer"?"Explore the solar system in 3D":"NASA’s view is taking longer to open."}</strong>
     <p>{state.phase==="unavailable"?"Open NASA in a browser with 3D support, or continue your presentation.":state.phase==="offer"?"Load the interactive map when you’re ready.":"You can try again or open NASA directly."}</p>
     {state.phase!=="unavailable"&&<button type="button" onClick={model.retry}>{state.phase==="offer"?"Load 3D view":"Try again"}</button>}
    </div>}
   </div>
   <div className="hhNasaFooter">
    <span role="status">{state.expanded?NASA_NAVIGATION_GUIDE:NASA_REMINDER}</span>
    <a href={NASA_SOLAR_SYSTEM_URL} target="_blank" rel="noopener noreferrer">NASA/JPL-Caltech ↗</a>
   </div>
  </section>;
 return {open,expanded:state.expanded,layer,command};
}
