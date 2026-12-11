"use client";
import {createContext,useContext,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {HOME_GALLERY_PHOTOS} from "./search-home-gallery-data";
import {parseHomeQuranChapter} from "../lib/hudhud-home-quran-reader";
import type {HudHudChapterRow} from "../lib/hudhud-quran-chapter";
import {HUDHUD_CHAPTER_ATTRIBUTION} from "../lib/hudhud-quran-chapter";
import {hudHudVoiceEnabled,setHudHudVoiceEnabled} from "../lib/hudhud-voice-preference";
import {HOME_ENTRY_EXIT_MS,HOME_ENTRY_REVEALED,HOME_ENTRY_VERSES,homeEntryAllowed,nextEntryIndex,offerHomeEntryNarration,requestHomeEntryNarration,watchHomeEntryPhoto} from "./hudhud-entry";
import "./hudhud-entry.css";

const EntryReady=createContext(true);
export const useHomeEntryReady=()=>useContext(EntryReady);
let claimed=false;
export function suppressHomeIntro(){claimed=true}
const pictures=HOME_GALLERY_PHOTOS.filter(photo=>photo.topic==="Community");
let chapterRequest:Promise<ReturnType<typeof parseHomeQuranChapter>>|null=null;
function entryChapter(){
 return chapterRequest??=fetch("/api/hudhud/quran-chapter?chapter=94&translation=en.itani",{signal:AbortSignal.timeout(6500)})
  .then(response=>response.ok?response.json():null).then(payload=>parseHomeQuranChapter(payload,94)).catch(()=>null);
}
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

export default function HomeIntroBoundary({children,onSignUp,onSignIn,onReveal}:{
 children:ReactNode;onSignUp:()=>void;onSignIn:()=>void;onReveal?:()=>void;
}){
 const [open,setOpen]=useState(true);
 const checked=useRef(false),allowed=useRef(false);
 useLayoutEffect(()=>{
  if(checked.current)return;checked.current=true;allowed.current=claim();setOpen(allowed.current);
 },[]);
 const [exiting,setExiting]=useState(false);
 const [sound,setSound]=useState(true),[night,setNight]=useState(false);
 const [photo,setPhoto]=useState(0),[photoReady,setPhotoReady]=useState(false);
 const photoImage=useRef<HTMLImageElement>(null);
 const [verse,setVerse]=useState<HudHudChapterRow|null>(null);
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
  let active=true;
  setSound(hudHudVoiceEnabled());
  const changed=()=>setSound(hudHudVoiceEnabled());
  const theme=()=>{
   let mode="";try{mode=localStorage.getItem("1muslim-theme-mode")||localStorage.getItem("1muslim-theme")||""}catch{}
   setNight(mode==="night"||mode==="dark"||(mode==="auto"&&matchMedia("(prefers-color-scheme: dark)").matches));
  };theme();window.addEventListener("1muslim:theme-changed",theme);
  window.addEventListener("1muslim:hudhud-voice-preference",changed);
  let previousPhoto=-1,previousVerse=-1;
  try{previousPhoto=Number(sessionStorage.getItem("1muslim:entry-photo")??-1);previousVerse=Number(sessionStorage.getItem("1muslim:entry-verse")??-1)}catch{}
  const selected=nextEntryIndex(previousPhoto,pictures.length),selectedVerse=nextEntryIndex(previousVerse,HOME_ENTRY_VERSES.length);
  setPhotoReady(false);setPhoto(selected);
  try{sessionStorage.setItem("1muslim:entry-photo",String(selected));sessionStorage.setItem("1muslim:entry-verse",String(selectedVerse))}catch{}
  // Preload the next source-backed image without changing Home's own reel.
  const preload=new Image();preload.referrerPolicy="no-referrer";preload.src=pictures[(selected+1)%pictures.length].imageUrl;
  void entryChapter().then(chapter=>{
   if(active)setVerse(chapter?.verses.find(row=>row.key===HOME_ENTRY_VERSES[selectedVerse])||null);
  });
  // Home owns the sole narrator. The overlay never creates another voice player.
  const stopOffering=offerHomeEntryNarration();
  return()=>{active=false;stopOffering();window.removeEventListener("1muslim:hudhud-voice-preference",changed);window.removeEventListener("1muslim:theme-changed",theme)};
 },[open]);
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
  requestHomeEntryNarration(true);entrySound();setExiting(true);
  timer.current=window.setTimeout(finish,matchMedia("(prefers-reduced-motion: reduce)").matches?0:HOME_ENTRY_EXIT_MS);
 };
 const account=(action:()=>void)=>{if(exit.current)return;exit.current=true;setOpen(false);action()};
 return <EntryReady.Provider value={!open}>
  <div className="hhEntryHost" data-ready={!open}>
   <div ref={content} className="hhEntryHome" inert={open||undefined}>{children}</div>
   {open&&<section ref={gate} className="hhEntryOverlay" data-state={exiting?"exiting":"ready"} data-night={night}
    role="dialog" aria-modal="true" aria-labelledby="hhEntryTitle" onClick={event=>{
     if(event.target instanceof Element&&event.target.closest("[data-entry-action]"))return;enter();
    }} onKeyDown={event=>{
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
    <header className="hhEntryPart hhEntryHeader"><strong>1Muslim<span>.Live</span></strong>
     <button data-entry-action type="button" onClick={()=>account(onSignIn)}>Sign in</button></header>
    <div className="hhEntryBody">
     <section className="hhEntryCopy">
      <span className="hhEntryPart hhEntryReady"><i aria-hidden="true"/> HUDHUD IS HERE</span>
      <h1 id="hhEntryTitle" className="hhEntryPart hhEntryTitle">As-salāmu ʿalaykum,<br/><span>yā Muslimīna wa Muslimāt!</span></h1>
      <p className="hhEntryPart hhEntrySpeech">As-salamu alaykum. Ask HudHud, explore together, and make yourself at home.</p>
      <button data-entry-action className="hhEntryPart hhEntrySound" type="button" aria-pressed={sound} onClick={()=>{
       const next=!sound;setHudHudVoiceEnabled(next);setSound(next);if(next)requestHomeEntryNarration(true);
      }}>{sound?"Sound on · tap to mute":"Hear HudHud"}</button>
      <div className="hhEntryActions">
       <button data-entry-action className="hhEntryPart hhEntryGo" type="button" onClick={enter} aria-label="Enter Home">
        <span className="hhEntryOrb" aria-hidden="true"/><strong>Enter</strong><small>Explore for free</small></button>
       <button data-entry-action className="hhEntryPart hhEntryPay" type="button" onClick={()=>account(onSignUp)}>
        <strong>Join 1Muslim</strong><span>$1 lifetime Security Access ↗</span></button>
      </div>
     </section>
     <div className="hhEntryArt">
      <figure className="hhEntryPart hhEntryPhoto" data-ready={photoReady}>
       <div className="hhEntryPhotoFallback" aria-hidden="true">One community.<br/>Many stories.</div>
       <img ref={photoImage} key={pictures[photo].imageUrl} src={pictures[photo].imageUrl} alt={pictures[photo].title}
        referrerPolicy="no-referrer"/>
       <figcaption><span>{pictures[photo].title}</span><a data-entry-action href={pictures[photo].pageUrl} target="_blank" rel="noopener noreferrer">{pictures[photo].attribution} · Pexels ↗</a></figcaption>
      </figure>
      <article className="hhEntryPart hhEntryVerse" aria-label="A source-verified Quran verse">
       {verse?<><span>QUR’AN · {verse.key}</span><p lang="ar" dir="rtl">{verse.arabic}</p><p>{verse.english}</p>
        <a data-entry-action href={HUDHUD_CHAPTER_ATTRIBUTION.publisherUrl} target="_blank" rel="noopener noreferrer">{HUDHUD_CHAPTER_ATTRIBUTION.credit} ↗</a></>:
        <><span>DISCOVER THE QUR’AN</span><p>Read, listen, and reflect.</p><small>Verified Arabic and English from the existing Qur’an reader.</small></>}
      </article>
     </div>
    </div>
    <footer className="hhEntryPart hhEntryFooter">Tap anywhere to begin <span>Faith · Discovery · Community</span></footer>
   </section>}
  </div>
 </EntryReady.Provider>;
}
