"use client";
import {createContext,useCallback,useContext,useEffect,useLayoutEffect,useRef,useState,type ReactNode,type PointerEvent as ReactPointerEvent} from "react";
import {createPortal} from "react-dom";
import HomeEntryTopicWallpaper from "./HomeEntryTopicWallpaper";
import {hudHudVoiceEnabled,setHudHudVoiceEnabled} from "../lib/hudhud-voice-preference";
import {HOME_ENTRY_EXIT_MS,HOME_ENTRY_REVEALED,HOME_ENTRY_PROGRESS,HOME_ENTRY_PRIME,HOME_ENTRY_CANCEL,homeEntryAllowed,offerHomeEntryNarration,requestHomeEntryNarration} from "./hudhud-entry";
import HudHudNanoOrb from "../components/HudHudNanoOrb";
import HomeEntryOrbitMenu,{EntryDestinationIcon} from "./HomeEntryOrbitMenu";
import {entryOrbContains} from "../lib/hudhud-entry-sphere";
import {HUDHUD_GAME_OPEN_EVENT} from "../lib/hudhud-game-intent";
import HomeEntryGameLens from "./HomeEntryGameLens";
import {ENTRY_TOPICS,entryRoute,type EntryTopic,type EntryRoute} from "../lib/hudhud-entry-launch";
import {EntryCelestialDial,useEntryDirection} from "./HomeEntryCelestial";
import "./hudhud-entry.css";
import "./hudhud-entry-commercial.css";
import "./hudhud-entry-promo-dock.css";
import "./hudhud-entry-owner-polish.css";

const EntryReady=createContext(true);
export const useHomeEntryReady=()=>useContext(EntryReady);
const EntryLaunch=createContext<{topic:EntryTopic|null;clear:()=>void;open:(topic:EntryTopic)=>void}>({topic:null,clear:()=>{},open:()=>{}});
export const useHomeEntryLaunch=()=>useContext(EntryLaunch);
type EntryMicPort={active:boolean;available:boolean;status:string;start:()=>void;stop:()=>void};
const EntryMicRegister=createContext<((port:EntryMicPort|null)=>void)|null>(null);
/** Existing Home owns recognition. The gate only calls its registered gesture
 * handlers, and reflects the actual browser/recognizer state. */
export function useHomeEntryMic(port:EntryMicPort){
 const register=useContext(EntryMicRegister);
 const current=useRef(port);current.current=port;
 useLayoutEffect(()=>{
  if(!register)return;
  register({active:port.active,available:port.available,status:port.status,start:()=>current.current.start(),stop:()=>current.current.stop()});
  return()=>register(null);
 },[register,port.active,port.available,port.status]);
}
let claimed=false;
export function suppressHomeIntro(){claimed=true}
const waves=Array.from({length:6},(_,line)=>{
 const radius=92+line*5.8;
 const path=Array.from({length:161},(_,index)=>{
  const angle=index*2*Math.PI/160;
  const r=radius+Math.sin(angle*5+line*.72)*2.7+Math.sin(angle*9-line*.4)*1.1;
  return (index?"L":"M")+(140+Math.cos(angle)*r).toFixed(2)+" "+(140+Math.sin(angle)*r).toFixed(2);
 }).join(" ")+" Z";
 return {path,line};
});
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

export default function HomeIntroBoundary({children,onReveal,onSignIn,onSignUp,onSignOut,onOpenFeature,onOpenPlans,bypassIntro=false}:{
 children:ReactNode;onSignUp:()=>void;onSignIn:()=>void;onSignOut?:()=>void|Promise<void>;onReveal?:()=>void;onOpenFeature?:(href:EntryRoute)=>void;onOpenPlans?:()=>void;bypassIntro?:boolean;
}){
 const [open,setOpen]=useState(!bypassIntro);
 const [portalTarget,setPortalTarget]=useState<HTMLElement|null>(null),[revealed,setRevealed]=useState(false);
 const checked=useRef(false),allowed=useRef(false);
 useLayoutEffect(()=>{
  if(checked.current)return;checked.current=true;allowed.current=!bypassIntro&&claim();setPortalTarget(document.body);setOpen(allowed.current);
 },[bypassIntro]);
 const [exiting,setExiting]=useState(false),[night,setNight]=useState(false);
 const [adActive,setAdActive]=useState(false);
 const [watchAd,setWatchAd]=useState(false);
 const [adPortrait,setAdPortrait]=useState(false),[adLeaving,setAdLeaving]=useState(false);
 const [introActive,setIntroActive]=useState(false),[introSpeaking,setIntroSpeaking]=useState(false),[introEnergy,setIntroEnergy]=useState(0);
 const intro=useRef(false),interacted=useRef(false),introTimer=useRef(0),adTimer=useRef(0);
 const promoAnchor=useRef<HTMLElement>(null);
 const [promoHandoff,setPromoHandoff]=useState(false),[promoFailed,setPromoFailed]=useState(false);
 const transferRef=useRef(false);
 const direction=useEntryDirection(open&&!exiting);
 const [navigationStarted,setNavigationStarted]=useState(false);
 const [navigationFocused,setNavigationFocused]=useState(false);
 const [qiblaPrompt,setQiblaPrompt]=useState(false);
 // A portrait ad can resize the lower panel. Hold its geometry through the
 // gesture so a stationary finger never changes the rotation angle.
 const [orbitHold,setOrbitHold]=useState<boolean|null>(null);
 const [handoff,setHandoff]=useState(false);
 const [selectedTopic,setSelectedTopic]=useState<EntryTopic>("kaaba");
 const [orbLoaded,setOrbLoaded]=useState(false);
 const lens=useRef<HTMLDivElement>(null);
 const coreDrag=useRef<{pointer:number;x:number;y:number;moved:boolean}|null>(null),suppressCoreClick=useRef(0);
 const [launch,setLaunch]=useState<EntryTopic|null>(null);
 const clearLaunch=useCallback(()=>setLaunch(null),[]);
 const queuedTopic=useRef<EntryTopic|null>(null);
 const chosen=ENTRY_TOPICS.find(item=>item.id===selectedTopic)||ENTRY_TOPICS[0];
 const captured=navigationStarted&&selectedTopic==="kaaba"&&direction.aligned;
 const wasCaptured=useRef(false);
 useEffect(()=>{
  if(captured&&!wasCaptured.current&&!matchMedia("(prefers-reduced-motion: reduce)").matches){try{navigator.vibrate?.(14)}catch{}}
  wasCaptured.current=captured;
 },[captured]);
 const [speaker,setSpeaker]=useState(false);
 const [mic,setMic]=useState<EntryMicPort|null>(null);
 const [micRequested,setMicRequested]=useState(false);
 const registerMic=useCallback((port:EntryMicPort|null)=>setMic(port),[]);
 const toggleMic=()=>{
  if(!mic)return;
  if(mic.active||micRequested){mic.stop();setMicRequested(false);return}
  if(!mic.available)return;
  setMicRequested(true);mic.start(); // preserve the native Safari tap gesture
 };
 useEffect(()=>{if(mic?.active||mic?.status)setMicRequested(false)},[mic?.active,mic?.status]);
 const speakerRef=useRef(false);
 const gate=useRef<HTMLElement>(null),content=useRef<HTMLDivElement>(null);
 const exit=useRef(false),timer=useRef(0),previousFocus=useRef<HTMLElement|null>(null);
 const closeRef=useRef(onReveal);closeRef.current=onReveal;
 useLayoutEffect(()=>{
  if(!open||!portalTarget)return;
  const root=document.documentElement;
  const prior=root.getAttribute("data-hudhud-entry-open");
  const scrollX=window.scrollX,scrollY=window.scrollY;
  previousFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  root.setAttribute("data-hudhud-entry-open","true");
  gate.current?.querySelector<HTMLButtonElement>(".hhEntryGo")?.focus({preventScroll:true});
  return()=>{
   if(prior===null)root.removeAttribute("data-hudhud-entry-open");else root.setAttribute("data-hudhud-entry-open",prior);
   clearTimeout(timer.current);clearTimeout(introTimer.current);clearTimeout(adTimer.current);
   if(scrollX||scrollY)window.scrollTo({left:scrollX,top:scrollY,behavior:"instant"});
  };
 },[open,portalTarget]);
 useLayoutEffect(()=>{
  if(!open||!portalTarget)return;
  const root=document.documentElement,prior=root.getAttribute("data-hudhud-entry-night");
  root.setAttribute("data-hudhud-entry-night",String(night));
  return()=>{if(prior===null)root.removeAttribute("data-hudhud-entry-night");else root.setAttribute("data-hudhud-entry-night",prior)};
 },[open,portalTarget,night]);
 useEffect(()=>{
  if(!open||!allowed.current)return;
  const theme=()=>{
   let mode="";try{mode=localStorage.getItem("1muslim-theme-mode")||localStorage.getItem("1muslim-theme")||""}catch{}
   setNight(mode==="night"||mode==="dark"||(mode==="auto"&&matchMedia("(prefers-color-scheme: dark)").matches));
  };theme();window.addEventListener("1muslim:theme-changed",theme);
  // Home remains the sole narrator; respect its existing speaker preference.
  const syncSpeaker=()=>{const enabled=hudHudVoiceEnabled();speakerRef.current=enabled;setSpeaker(enabled)};
  syncSpeaker();window.addEventListener("1muslim:hudhud-voice-preference",syncSpeaker);
  return()=>{window.removeEventListener("1muslim:theme-changed",theme);window.removeEventListener("1muslim:hudhud-voice-preference",syncSpeaker)};
 },[open]);
 const primeIntro=()=>window.dispatchEvent(new Event(HOME_ENTRY_PRIME));
 const cancelIntro=()=>{
  clearTimeout(introTimer.current);clearTimeout(adTimer.current);
  if(intro.current)window.dispatchEvent(new Event(HOME_ENTRY_CANCEL));
  intro.current=false;setIntroActive(false);setIntroSpeaking(false);setIntroEnergy(0);setAdLeaving(false);
 };
 const toggleSpeaker=()=>{
  const next=!speakerRef.current;
  setHudHudVoiceEnabled(next);speakerRef.current=next;setSpeaker(next);
  if(next){primeIntro();if(intro.current)requestHomeEntryNarration(true)}
  else if(intro.current){window.dispatchEvent(new Event(HOME_ENTRY_CANCEL));setIntroSpeaking(false);setIntroEnergy(0)}
 };
 // The mounted Search Home is the only narrator. Ad and welcome never overlap.
 useEffect(()=>{if(!open||!introActive||exiting||!speaker)return;return offerHomeEntryNarration()},[open,introActive,exiting,speaker]);
 const finish=()=>{
  const topic=queuedTopic.current;queuedTopic.current=null;
  setLaunch(topic);setRevealed(true);setOpen(false);closeRef.current?.();
  window.dispatchEvent(new Event(HOME_ENTRY_REVEALED));
  const route=topic&&entryRoute(topic);if(route){onOpenFeature?.(route);return}
  if(topic==="games"){requestAnimationFrame(()=>window.dispatchEvent(new Event(HUDHUD_GAME_OPEN_EVENT)));return}
  if(transferRef.current)return;
  requestAnimationFrame(()=>{
   const focus=content.current?.querySelector<HTMLElement>('textarea:not([disabled]),button');
   (focus||previousFocus.current)?.focus({preventScroll:true});
  });
 };
 const beginExit=(manual:boolean)=>{
  if(exit.current)return;exit.current=true;
  clearTimeout(introTimer.current);
  // The commercial plays once in the top pane. Navigation is its only early exit.
  const transfer=false;
  transferRef.current=transfer;setPromoHandoff(transfer);
  if(!transfer)setAdActive(false);
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(!transfer&&manual&&!intro.current&&(!queuedTopic.current||queuedTopic.current==="search"))requestHomeEntryNarration(true);
  if(!transfer&&manual&&!intro.current)entrySound();
  if(manual&&!reduced){try{navigator.vibrate?.(12)}catch{/* Unsupported device. */}}
  setExiting(true);
  timer.current=window.setTimeout(finish,reduced?0:HOME_ENTRY_EXIT_MS);
 };
 const enter=()=>beginExit(true);
 const beginIntro=(gesture:boolean)=>{
  if(exit.current||interacted.current||intro.current)return;
  intro.current=true;setIntroActive(true);setIntroSpeaking(false);
  setAdLeaving(adActive);setAdActive(false);
  adTimer.current=window.setTimeout(()=>setAdLeaving(false),420);
  if(hudHudVoiceEnabled())requestHomeEntryNarration(gesture);
  // Silent/blocked browser fallback. Real narration progress is preferred.
  introTimer.current=window.setTimeout(()=>{if(intro.current&&!interacted.current)beginExit(false)},16000);
 };
 const autoExit=useRef(()=>beginExit(false));autoExit.current=()=>beginExit(false);
 // Leave the gate after seven seconds without a button or gesture. Keep the
 // countdown paused while viewing a requested ad or calibrating Qibla.
 useEffect(()=>{
  if(!open||exiting||watchAd||navigationFocused)return;
  let timeout=0;
  const reset=()=>{
   clearTimeout(timeout);
   if(!document.hidden)timeout=window.setTimeout(()=>{if(!exit.current)autoExit.current()},7000);
  };
  const target=gate.current;
  target?.addEventListener("pointerdown",reset,{capture:true,passive:true});
  target?.addEventListener("keydown",reset,true);
  document.addEventListener("visibilitychange",reset);
  reset();
  return()=>{clearTimeout(timeout);target?.removeEventListener("pointerdown",reset,true);target?.removeEventListener("keydown",reset,true);document.removeEventListener("visibilitychange",reset)};
 },[open,exiting,watchAd,navigationFocused]);
 useEffect(()=>{
  if(!open)return;
  const progress=(event:Event)=>{
   if(!intro.current||interacted.current||exit.current)return;
   const detail=(event as CustomEvent<{fraction:number;finished?:boolean}>).detail;
   if(!detail)return;
   if(detail.fraction>0&&!detail.finished)setIntroSpeaking(true);
   if(detail.finished){setIntroSpeaking(false);setIntroEnergy(0)}
   if(detail.fraction>=.5||detail.finished)autoExit.current();
  };
  const energy=(event:Event)=>{
   if(!intro.current||interacted.current||exit.current)return;
   const peak=Number((event as CustomEvent<{peak:number}>).detail?.peak)||0;
   setIntroEnergy(Math.max(0,Math.min(1,peak)));if(peak>0)setIntroSpeaking(true);
  };
  window.addEventListener(HOME_ENTRY_PROGRESS,progress);window.addEventListener("1muslim:hudhud:audio-bands",energy);
  return()=>{window.removeEventListener(HOME_ENTRY_PROGRESS,progress);window.removeEventListener("1muslim:hudhud:audio-bands",energy)};
 },[open]);
 const chooseManually=()=>{interacted.current=true;cancelIntro()};
 const offerQibla=()=>{if(exiting||navigationFocused)return;chooseManually();setSelectedTopic("kaaba");setOrbLoaded(true);setQiblaPrompt(true)};
 const releaseDirection=()=>{direction.stop();setNavigationStarted(false);setNavigationFocused(false);setQiblaPrompt(false)};
 const activateDirection=()=>{if(exiting)return;chooseManually();setSelectedTopic("kaaba");setOrbLoaded(true);setQiblaPrompt(false);setNavigationStarted(true);setNavigationFocused(true);direction.enable()};
 const launchTopic=(topic:EntryTopic)=>{chooseManually();queuedTopic.current=topic;setHandoff(true);enter()};
 const activateOrb=()=>{
  if(orbitHold!==null||performance.now()<suppressCoreClick.current||exiting)return;
  if(intro.current){beginExit(false);return}
  if(!orbLoaded){launchTopic("search");return}
  if(selectedTopic==="kaaba"){
   if(navigationFocused){releaseDirection();return}
   // Kaaba always offers direction; never navigate to Hajj on the next tap.
   offerQibla();return;
  }
  launchTopic(selectedTopic);
 };
 const selectTopic=(topic:EntryTopic)=>{
  if(exiting||navigationFocused)return;
  if(topic==="kaaba"){offerQibla();return}
  chooseManually();setSelectedTopic(topic);setOrbLoaded(true);setQiblaPrompt(false);
  requestAnimationFrame(()=>{if(gate.current?.contains(document.activeElement))gate.current.querySelector<HTMLButtonElement>(".hhEntryGo")?.focus({preventScroll:true})});
 };
 const clearOrb=()=>{setOrbLoaded(false);setQiblaPrompt(false);if(navigationStarted)releaseDirection();};
 const coreDown=(e:ReactPointerEvent<HTMLButtonElement>)=>{
  if(!orbLoaded||navigationFocused||exiting||!e.isPrimary||e.button!==0)return;
  const core=e.currentTarget.querySelector(".hhEntryOrb")?.getBoundingClientRect();
  if(!core||Math.hypot(e.clientX-core.left-core.width/2,e.clientY-core.top-core.height/2)>core.width*.55)return;
  coreDrag.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
  try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
 };
 const coreMove=(e:ReactPointerEvent<HTMLButtonElement>)=>{
  const d=coreDrag.current;if(!d||d.pointer!==e.pointerId)return;
  const dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.moved&&Math.hypot(dx,dy)<6)return;
  d.moved=true;const node=lens.current;if(node){node.dataset.dragging="true";node.style.setProperty("--lens-dx",dx+"px");node.style.setProperty("--lens-dy",dy+"px")}
  if(e.cancelable)e.preventDefault();
 };
 const coreUp=(e:ReactPointerEvent<HTMLButtonElement>,commit:boolean)=>{
  const d=coreDrag.current;if(!d||d.pointer!==e.pointerId)return;coreDrag.current=null;
  if(!d.moved)return;
  suppressCoreClick.current=performance.now()+400;const node=lens.current;if(node){node.dataset.dragging="false";node.style.removeProperty("--lens-dx");node.style.removeProperty("--lens-dy")}
  const rect=e.currentTarget.getBoundingClientRect();
  if(commit&&rect.width&&rect.height&&!entryOrbContains((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height,true)){clearOrb();if(!matchMedia("(prefers-reduced-motion: reduce)").matches){try{navigator.vibrate?.(18)}catch{}}}
 };
 const spinStarted=()=>{if(exiting||navigationFocused)return;setOrbitHold((adActive||adLeaving)&&adPortrait);chooseManually();setQiblaPrompt(false)};
 const spinEnded=()=>setOrbitHold(null);
 const dismissTransferredPromo=()=>{transferRef.current=false;setPromoHandoff(false);setAdActive(false)};
 const commercialEnded=()=>{
  if(transferRef.current){dismissTransferredPromo();return false}
  setAdActive(false);setAdLeaving(false);return false;
 };
 const commercialFailed=()=>{setPromoFailed(true);dismissTransferredPromo();if(!exit.current&&!interacted.current)beginIntro(false)};
 // No idle replay: the app moons and lens are independent of the commercial.
 useEffect(()=>{
  if(open||!promoHandoff)return;
  const dismiss=()=>dismissTransferredPromo();
  const outside=(e:Event)=>{if(!(e.target instanceof Element&&e.target.closest(".hhEntryPromoDock")))dismiss()};
  document.addEventListener("pointerdown",outside,true);document.addEventListener("keydown",outside,true);
  window.addEventListener("scroll",dismiss,{capture:true,passive:true});
  const inspect=()=>{if(content.current?.querySelector('.hhPanes[data-mic-live="true"],.hhPanes[data-cinema],.hhPanes[data-nasa=true],.shcStack[data-has-reply=true],.shcStack[data-preparing=true],.shcStack[data-speaking=true]'))dismiss()};
  const observer=new MutationObserver(inspect);if(content.current)observer.observe(content.current,{subtree:true,attributes:true,attributeFilter:["data-mic-live","data-cinema","data-nasa","data-has-reply","data-preparing","data-speaking"]});
  inspect();
  return()=>{observer.disconnect();document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",outside,true);window.removeEventListener("scroll",dismiss,true)};
 },[open,promoHandoff]);
 const openPlans=()=>{chooseManually();onOpenPlans?.()};
 const toggleTheme=()=>{
  const next=!night;setNight(next);
  try{localStorage.setItem("1muslim-theme-mode",next?"night":"day");localStorage.setItem("1muslim-theme",next?"dark":"light")}catch{}
  document.documentElement.classList.toggle("light",!next);
  window.dispatchEvent(new Event("1muslim:appearance-updated"));
  window.dispatchEvent(new Event("1muslim:theme-changed"));
 };
 const utilities=(position:"top"|"bottom")=><div className="hhEntryUtilities" data-position={position} role="group" aria-label={position==="top"?"Top entrance preferences and account":"Bottom entrance preferences and account"}>
       <button type="button" className="hhEntryMic" aria-label={mic?.active?"Turn microphone off":"Enable HudHud microphone"} aria-pressed={!!mic?.active}
        aria-busy={micRequested} disabled={!mic?.available&&!mic?.active&&!micRequested} title={mic?.status||(mic?.active?"Microphone on":"Microphone off")} onClick={toggleMic}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-3 0h6"/>{!mic?.active&&!micRequested&&<path d="M3 3l18 18"/>}</svg>
       </button>
       <button type="button" className="hhEntrySpeaker" aria-label={speaker?"Mute HudHud voice":"Enable HudHud voice"} aria-pressed={speaker} title={speaker?"HudHud sound on":"HudHud sound off"} onClick={toggleSpeaker}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4"/>{speaker?<><path d="M16 9a4 4 0 0 1 0 6"/><path d="M19 6a8 8 0 0 1 0 12"/></>:<path d="m17 9 5 6m0-6-5 6"/>}</svg>
       </button>
       <button type="button" className="hhEntryTheme" onClick={toggleTheme} aria-pressed={night} aria-label={night?"Switch to day mode":"Switch to night mode"} title={night?"Day mode":"Night mode"}><span aria-hidden="true">{night?"☀":"☾"}</span></button>
        {onOpenPlans&&<button type="button" className="hhEntryPro" onClick={openPlans}>Pro · Plans</button>}
        {position==="bottom"&&<span className="hhEntrySrOnly" role="status">{micRequested?"Waiting for microphone permission.":mic?.status||(mic?.active?"Microphone listening.":"Microphone off.")}</span>}
       <span className="hhEntryAccount"><button type="button" className="hhEntryContinue" aria-label="Enter Home" onClick={enter}>Enter ↗</button>{onSignOut?<button type="button" onClick={()=>void onSignOut()}>Sign out</button>:<><button type="button" onClick={onSignIn}>Sign in</button><button type="button" onClick={onSignUp}>Create account</button></>}</span>
      </div>;
 return <EntryReady.Provider value={!open}><EntryLaunch.Provider value={{topic:launch,clear:clearLaunch,open:setLaunch}}><EntryMicRegister.Provider value={open?registerMic:null}>
  <div className="hhEntryHost" data-ready={!open} data-entered={revealed}>
   <div ref={content} className="hhEntryHome" inert={open||undefined}>{children}</div>
   {(open||promoHandoff)&&portalTarget&&createPortal(<section ref={gate} className="hhEntryOverlay" data-state={!open?"home":exiting?"exiting":"ready"} data-night={night} data-qibla-captured={captured}
    role={open?"dialog":undefined} aria-modal={open||undefined} aria-labelledby={open?"hhEntryTitle":undefined} onKeyDown={event=>{
     if(!open)return;
     if(event.key==="Escape"){event.preventDefault();if(watchAd)setWatchAd(false);else enter();return}
     if(event.key==="Tab"){
      const buttons=Array.from(gate.current?.querySelectorAll<HTMLElement>('button:not([disabled]):not([tabindex="-1"]),a[href]:not([tabindex="-1"])')||[]);
      const first=buttons[0],last=buttons.at(-1);
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
     }
    }}>
    {open&&<>
    <div className="hhEntryHalf hhEntryLeft" aria-hidden="true"/><div className="hhEntryHalf hhEntryRight" aria-hidden="true"/>
    <div className="hhEntrySeam" aria-hidden="true"/>
    <h1 id="hhEntryTitle" className="hhEntrySrOnly">As-salāmu ʿalaykum — welcome to 1Muslim.Live</h1>
    <div className="hhEntryBody" data-portrait-ad={orbitHold??((adActive||adLeaving)&&adPortrait)} data-intro={introActive} data-single-orb={introActive&&!adLeaving}>
     {utilities("top")}
     <div className="hhEntryWordmark" aria-hidden="true"><strong>One Muslim</strong><span>.Live</span></div>
     <div className="hhEntryLockZone" data-navigation={navigationStarted?"active":"idle"} data-navigation-focused={navigationFocused} data-qibla-offer={qiblaPrompt} data-handoff={handoff} data-visual-night={night} data-captured={captured} data-topic={selectedTopic} data-intro-speaking={introSpeaking}>
      <svg className="hhEntryConstellations" viewBox="0 0 400 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
       <g fill="none" stroke="currentColor" strokeWidth=".65" opacity=".5"><path d="M16 58l34-24 30 18 23-35M306 30l28 29 43-11 11 40M12 245l37-28 29 15 24 42M292 268l27-32 37 16 32-31"/></g>
       {Array.from({length:44},(_,i)=><circle key={i} cx={(i*79+16)%397} cy={(i*53+23)%317} r={i%7===0?1.5:.65} fill="currentColor" opacity={.25+(i%5)*.12}/>)}
      </svg>
      <div className="hhEntryDialStage" data-orb-loaded={orbLoaded&&!navigationFocused}>
      <button className="hhEntryGo" type="button" onClick={activateOrb} onPointerDown={coreDown} onPointerMove={coreMove} onPointerUp={e=>coreUp(e,true)} onPointerCancel={e=>coreUp(e,false)} onLostPointerCapture={e=>coreUp(e,false)} aria-label={introActive?"Enter HudHud":!orbLoaded?"Enter Search Home":navigationFocused?(captured?"Open Kaaba presentation":"Unlock destinations"):"Open "+chosen.label} aria-disabled={exiting}>
       <svg className="hhEntryWaveField" viewBox="0 0 280 280" fill="none" aria-hidden="true">
        <defs><linearGradient id="hhEntryWaveSpectrum" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#72d5f6"/><stop offset=".48" stopColor="#7664eb"/><stop offset="1" stopColor="#c19bf8"/></linearGradient></defs>
        {waves.map(({path,line})=><path key={line} d={path} stroke="url(#hhEntryWaveSpectrum)" strokeWidth={line===3?1.65:.8} opacity={.45+line*.065} style={{animationDelay:line*-.43+"s"}}/>)}
       </svg>
       <EntryCelestialDial bearing={navigationStarted?direction.bearing:null} angle={direction.angle} north={direction.north} captured={captured} magnification={selectedTopic==="kaaba"?direction.magnification:1}/>
       <span className="hhEntryRing hhEntryRingOuter" aria-hidden="true"/>
       <span className="hhEntryRing hhEntryRingMiddle" aria-hidden="true"/>
       <span className="hhEntryRing hhEntryRingInner" aria-hidden="true"/>
       <span className="hhEntryIris" aria-hidden="true"/>
       <span className="hhEntryOrb" aria-hidden="true" data-aligned={captured}>
        <HudHudNanoOrb listening={handoff&&!!mic?.active} speaking={introSpeaking} soundLevel={introEnergy} processing={navigationStarted&&direction.status==="locating"}/>
       </span>
       <span className="hhEntryType" aria-hidden="true" key={exiting?"unlock":selectedTopic}>
        <strong>{introActive||!orbLoaded?"HudHud":chosen.label}</strong>
        <small>{exiting?"Opening…":!orbLoaded?"Tap for Search · drag an app in":introActive?"Welcome · tap for Search":selectedTopic==="commercial"?"Commercial · tap to play":!navigationFocused?"Tap to open ↗":captured?"Aligned · open ↗":navigationFocused?(direction.status==="locating"?"Finding direction…":"Tap to unlock menu"):qiblaPrompt?"Choose Yes to navigate":navigationStarted?"Tap to find Qibla":"Tap to align"}</small>
       </span>
      </button>
      {orbLoaded&&!navigationFocused&&<div ref={lens} className="hhEntryOrbLens" aria-label={chosen.label+" preview"} data-topic={selectedTopic}>
       {selectedTopic==="games"?<HomeEntryGameLens/>:<HomeEntryTopicWallpaper topic={selectedTopic} active={open&&!exiting} showCredit lens/>}
       <span className="hhEntryLensIcon" aria-hidden="true"><EntryDestinationIcon id={selectedTopic}/></span>
      </div>}
      <HomeEntryOrbitMenu selected={selectedTopic} loaded={orbLoaded&&!navigationFocused} onSelect={selectTopic} onSpinStart={spinStarted} onSpinEnd={spinEnded} captured={captured} focused={navigationFocused}/>
      </div>
      {qiblaPrompt&&!navigationFocused&&!exiting&&selectedTopic==="kaaba"&&<section className="hhEntryQiblaOffer" aria-label="Qibla navigation option">
        <p role="status">Find the direction of the Kaaba?</p>
        <div><button type="button" className="hhEntryQiblaYes" onClick={activateDirection}>Enable direction</button><button type="button" onClick={()=>setQiblaPrompt(false)}>Not now</button></div>
       </section>}
      <div className="hhEntryStatusRow" role="group" aria-label="Entrance quick actions">
       {orbLoaded&&!navigationFocused&&selectedTopic!=="kaaba"&&<button type="button" className="hhEntryClearLens" onClick={clearOrb} aria-label="Release app from orb">Release {chosen.label} ↗</button>}
       <button type="button" className="hhEntryWatchAdAction" onClick={()=>setWatchAd(true)}>Watch Ad</button>
       <span className="hhEntryStatusDivider" aria-hidden="true"/>
       <button type="button" className="hhEntryOpenSiteAction" onClick={enter}>Open Site ↗</button>
      </div>
      {utilities("bottom")}
     </div>
    </div>
    </>}
    {watchAd&&<div className="hhEntryOnDemandAd" role="dialog" aria-modal="true" aria-label="Watch 1Muslim introduction">
      <button type="button" className="hhEntryAdClose" onClick={()=>setWatchAd(false)} aria-label="Close advertisement">✕ Close</button>
      <video src="/videos/1muslim-commercial.mp4" controls autoPlay playsInline preload="metadata" onEnded={()=>setWatchAd(false)} aria-label="1Muslim introduction video"/>
     </div>}
   </section>,portalTarget)}
  </div>
 </EntryMicRegister.Provider></EntryLaunch.Provider></EntryReady.Provider>;
}
