"use client";
import {createContext,useContext,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {HOME_GALLERY_PHOTOS} from "./search-home-gallery-data";
import {hudHudVoiceEnabled} from "../lib/hudhud-voice-preference";
import {HOME_ENTRY_EXIT_MS,HOME_ENTRY_REVEALED,homeEntryAllowed,nextEntryIndex,offerHomeEntryNarration,requestHomeEntryNarration,watchHomeEntryPhoto} from "./hudhud-entry";
import "./hudhud-entry.css";

const EntryReady=createContext(true);
export const useHomeEntryReady=()=>useContext(EntryReady);
let claimed=false;
export function suppressHomeIntro(){claimed=true}
const pictures=HOME_GALLERY_PHOTOS.filter(photo=>photo.topic==="Community");
const copy=[
 {title:"As-salāmu ʿalaykum",detail:"yā Muslimīna wa Muslimāt!"},
 {title:"Meet HudHud",detail:"Ask, explore, and discover."},
 {title:"1Muslim.Live",detail:"Make yourself at home."},
 {title:"Enter",detail:"Explore for free."}
];
function claim(){
 if(typeof window==="undefined"||claimed)return false;
 const nav=performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming|undefined;
 if(!homeEntryAllowed(location.search,nav?.type))return false;
 claimed=true;return true;
}
// A short filtered air movement, never music. Created only by an eligible
// gesture while sound is enabled, then disposed; no microphone is accessed.
function entrySound(){
 if(!hudHudVoiceEnabled()||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 try{
  const context=new AudioContext();void context.resume();
  const buffer=context.createBuffer(1,Math.ceil(context.sampleRate*.65),context.sampleRate);
  const samples=buffer.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*.15;
  const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
  source.buffer=buffer;filter.type="lowpass";filter.frequency.value=700;
  gain.gain.setValueAtTime(0,context.currentTime);gain.gain.linearRampToValueAtTime(.045,context.currentTime+.1);
  gain.gain.exponentialRampToValueAtTime(.0001,context.currentTime+.65);
  source.connect(filter);filter.connect(gain);gain.connect(context.destination);
  source.onended=()=>{void context.close().catch(()=>{})};source.start();
 }catch{/* Silent browser fallback. */}
}

export default function HomeIntroBoundary({children,onReveal}:{
 children:ReactNode;onSignUp:()=>void;onSignIn:()=>void;onReveal?:()=>void;
}){
 const [open,setOpen]=useState(true);
 const checked=useRef(false),allowed=useRef(false);
 useLayoutEffect(()=>{
  if(checked.current)return;checked.current=true;allowed.current=claim();setOpen(allowed.current);
 },[]);
 const [exiting,setExiting]=useState(false),[night,setNight]=useState(false),[word,setWord]=useState(0);
 const [photo,setPhoto]=useState(0),[photoReady,setPhotoReady]=useState(false);
 const photoImage=useRef<HTMLImageElement>(null);
 const gate=useRef<HTMLElement>(null),content=useRef<HTMLDivElement>(null);
 const exit=useRef(false),timer=useRef(0),previousFocus=useRef<HTMLElement|null>(null);
 const closeRef=useRef(onReveal);closeRef.current=onReveal;
 useLayoutEffect(()=>{
  if(!open)return;
  previousFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const overflow=document.body.style.overflow;document.body.style.overflow="hidden";
  gate.current?.querySelector<HTMLButtonElement>(".hhEntryGo")?.focus({preventScroll:true});
  return()=>{document.body.style.overflow=overflow;clearTimeout(timer.current)};
 },[open]);
 useEffect(()=>{
  if(!open||!allowed.current)return;
  const theme=()=>{
   let mode="";try{mode=localStorage.getItem("1muslim-theme-mode")||localStorage.getItem("1muslim-theme")||""}catch{}
   setNight(mode==="night"||mode==="dark"||(mode==="auto"&&matchMedia("(prefers-color-scheme: dark)").matches));
  };theme();window.addEventListener("1muslim:theme-changed",theme);
  let previousPhoto=-1;
  try{previousPhoto=Number(sessionStorage.getItem("1muslim:entry-photo")??-1)}catch{}
  const selected=nextEntryIndex(previousPhoto,pictures.length);
  setPhotoReady(false);setPhoto(selected);
  try{sessionStorage.setItem("1muslim:entry-photo",String(selected))}catch{}
  const preload=new Image();preload.referrerPolicy="no-referrer";preload.src=pictures[(selected+1)%pictures.length].imageUrl;
  // Home remains the sole narrator; respect its existing speaker preference.
  const stopOffering=offerHomeEntryNarration();
  return()=>{stopOffering();window.removeEventListener("1muslim:theme-changed",theme)};
 },[open]);
 useEffect(()=>{
  if(!open||exiting)return;
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  let interval=0;
  const sync=()=>{
   clearInterval(interval);
   if(!motion.matches)interval=window.setInterval(()=>setWord(n=>(n+1)%copy.length),2500);
   else setWord(0);
  };
  sync();motion.addEventListener("change",sync);
  return()=>{clearInterval(interval);motion.removeEventListener("change",sync)};
 },[open,exiting]);
 useEffect(()=>{
  const img=photoImage.current;
  if(open&&img)return watchHomeEntryPhoto(img,setPhotoReady);
 },[open,photo]);
 const finish=()=>{
  setOpen(false);closeRef.current?.();
  window.dispatchEvent(new Event(HOME_ENTRY_REVEALED));
  requestAnimationFrame(()=>{
   const focus=content.current?.querySelector<HTMLElement>('textarea:not([disabled]),button');
   (focus||previousFocus.current)?.focus({preventScroll:true});
  });
 };
 const enter=()=>{
  if(exit.current)return;exit.current=true;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  requestHomeEntryNarration(true);entrySound();
  if(!reduced){try{navigator.vibrate?.(12)}catch{/* Unsupported device. */}}
  setExiting(true);
  timer.current=window.setTimeout(finish,reduced?0:HOME_ENTRY_EXIT_MS);
 };
 const selected=pictures[photo];
 return <EntryReady.Provider value={!open}>
  <div className="hhEntryHost" data-ready={!open}>
   <div ref={content} className="hhEntryHome" inert={open||undefined}>{children}</div>
   {open&&<section ref={gate} className="hhEntryOverlay" data-state={exiting?"exiting":"ready"} data-night={night}
    role="dialog" aria-modal="true" aria-labelledby="hhEntryTitle" onKeyDown={event=>{
     if(event.key==="Escape"){event.preventDefault();enter();return}
     if(event.key==="Tab"){
      const buttons=Array.from(gate.current?.querySelectorAll<HTMLElement>('button,a[href]')||[]);
      const first=buttons[0],last=buttons.at(-1);
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
     }
    }}>
    <div className="hhEntryHalf hhEntryLeft" aria-hidden="true"/><div className="hhEntryHalf hhEntryRight" aria-hidden="true"/>
    <div className="hhEntrySeam" aria-hidden="true"/>
    <h1 id="hhEntryTitle" className="hhEntrySrOnly">As-salāmu ʿalaykum — welcome to 1Muslim.Live</h1>
    <div className="hhEntryBody">
     <figure className="hhEntryPhoto" data-ready={photoReady}>
      <div className="hhEntryPhotoFallback" aria-hidden="true"><span>1Muslim.Live</span></div>
      <img ref={photoImage} key={selected.imageUrl} src={selected.imageUrl} alt={selected.title} referrerPolicy="no-referrer"/>
      <figcaption><a href={selected.pageUrl} target="_blank" rel="noopener noreferrer" aria-label={selected.title+" · Photo by "+selected.attribution+" on Pexels"}>{selected.attribution} · Pexels</a></figcaption>
     </figure>
     <div className="hhEntryLockZone">
      <button className="hhEntryGo" type="button" onClick={enter} aria-label="Enter 1Muslim.Live for free" aria-disabled={exiting}>
       <span className="hhEntryRing hhEntryRingOuter" aria-hidden="true"/>
       <span className="hhEntryRing hhEntryRingMiddle" aria-hidden="true"/>
       <span className="hhEntryRing hhEntryRingInner" aria-hidden="true"/>
       <span className="hhEntryIris" aria-hidden="true"/>
       <span className="hhEntryOrb" aria-hidden="true"/>
       <span className="hhEntryType" aria-hidden="true" key={exiting?"unlock":word}>
        <strong>{exiting?"Unlocked":copy[word].title}</strong>
        <small>{exiting?"Welcome home":copy[word].detail}</small>
       </span>
       <span className="hhEntryEnter" aria-hidden="true">{exiting?"OPEN":"ENTER"} <span>↗</span></span>
      </button>
     </div>
    </div>
   </section>}
  </div>
 </EntryReady.Provider>;
}
