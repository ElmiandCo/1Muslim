"use client";
import {useEffect,useLayoutEffect,useRef,useSyncExternalStore,type RefObject} from "react";
import {createNasaPresentation,isNasaPresentationTopic,nasaCommand,NASA_REMINDER,NASA_SOLAR_SYSTEM_URL,NASA_EXIT_MS} from "../lib/hudhud-nasa";
import "./hudhud-nasa.css";

type Options={
 host:RefObject<HTMLDivElement|null>;session:string;owner:unknown;question:string;narration:string;
 enabled:boolean;answered:boolean;preparing:boolean;playing:boolean;paused:boolean;
 pause?:()=>void;stopWelcome?:()=>void;welcome:boolean;
};
const reduced=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const limited=()=>{
 const connection=(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection;
 return !!connection?.saveData||/^(slow-)?2g$/.test(connection?.effectiveType||"");
};

export function useHudHudNasa(options:Options){
 const latest=useRef(options);latest.current=options;
 const framing=useRef<{host:HTMLDivElement;before:string|undefined}|null>(null);
 const control=useRef<ReturnType<typeof createNasaPresentation>|null>(null);
 if(!control.current)control.current=createNasaPresentation({
  now:()=>performance.now(),later:(fn,ms)=>window.setTimeout(fn,ms),cancel:id=>window.clearTimeout(id),
  playback:()=>{const o=latest.current;return {session:o.session,owner:o.owner,playing:o.playing,paused:o.paused,canPause:!!o.pause}},
  togglePause:()=>latest.current.pause?.(),exitMs:()=>reduced()?0:NASA_EXIT_MS,
  frame:expanded=>{
   const host=latest.current.host.current;
   if(expanded&&host){
    if(!framing.current)framing.current={host,before:host.dataset.focusPane};
    host.dataset.focusPane="top";
   }else if(framing.current){
    const saved=framing.current;framing.current=null;
    if(saved.host.dataset.focusPane==="top"){
     if(saved.before)saved.host.dataset.focusPane=saved.before;
     else delete saved.host.dataset.focusPane;
    }
   }
  }
 });
 const model=control.current;
 const state=useSyncExternalStore(model.subscribe,model.snapshot,model.snapshot);
 const seen=useRef("");
 const focus=useRef<HTMLElement|null>(null);
 const button=useRef<HTMLButtonElement>(null);
 const open=state.phase!=="off";
 useLayoutEffect(()=>{
  model.reset();seen.current="";focus.current=null;
  return()=>{model.reset()};
 },[model,options.session]);
 useLayoutEffect(()=>{
  if(!options.enabled){model.reset();focus.current=null}
 },[model,options.enabled]);
 useEffect(()=>{
  const sync=()=>model.suspend(document.hidden||latest.current.paused);
  sync();document.addEventListener("visibilitychange",sync);
  return()=>document.removeEventListener("visibilitychange",sync);
 },[model,options.paused]);
 useEffect(()=>{
  if(!options.enabled||options.preparing||!options.answered||open||seen.current===options.session||document.hidden)return;
  if(!isNasaPresentationTopic(options.question)&&!isNasaPresentationTopic(options.narration))return;
  seen.current=options.session;
  model.begin(!reduced()&&!limited());
 },[model,options.enabled,options.preparing,options.answered,options.session,options.question,options.narration,open]);
 useEffect(()=>{
  if(!open)return;
  const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();model.close()}};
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
  if(action==="expand")model.expand();
  return true;
 }
 const layer=!options.enabled||!open?null:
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
    {(state.phase==="offer"||state.phase==="failed")&&<div className="hhNasaFallback" role="status">
     <strong>{state.phase==="offer"?"Explore the solar system in 3D":"NASA’s view is taking longer to open."}</strong>
     <p>{state.phase==="offer"?"Load the interactive map when you’re ready.":"You can try again or open NASA directly."}</p>
     <button type="button" onClick={model.retry}>{state.phase==="offer"?"Load 3D view":"Try again"}</button>
    </div>}
   </div>
   <footer className="hhNasaFooter">
    <span role="status">{NASA_REMINDER}</span>
    <a href={NASA_SOLAR_SYSTEM_URL} target="_blank" rel="noopener noreferrer">NASA/JPL-Caltech ↗</a>
   </footer>
  </section>;
 return {open,expanded:state.expanded,layer,command};
}
