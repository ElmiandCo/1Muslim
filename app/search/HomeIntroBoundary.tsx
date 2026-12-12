"use client";
import {createContext,useCallback,useContext,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {HOME_GALLERY_PHOTOS,homeHeroPhotoUrl} from "./search-home-gallery-data";
import {hudHudSpeakerOptedIn,hudHudVoiceEnabled,setHudHudVoiceEnabled} from "../lib/hudhud-voice-preference";
import {HOME_ENTRY_EXIT_MS,HOME_ENTRY_REVEALED,homeEntryAllowed,nextEntryIndex,offerHomeEntryNarration,requestHomeEntryNarration,watchHomeEntryPhoto} from "./hudhud-entry";
import HomeEntryCommercial from "./HomeEntryCommercial";
import HudHudNanoOrb from "../components/HudHudNanoOrb";
import HomeEntryOrbitMenu from "./HomeEntryOrbitMenu";
import {ENTRY_TOPICS,entryRoute,type EntryTopic,type EntryRoute} from "../lib/hudhud-entry-launch";
import {EntryCelestialDial,useEntryDirection} from "./HomeEntryCelestial";
import "./hudhud-entry.css";

const EntryReady=createContext(true);
export const useHomeEntryReady=()=>useContext(EntryReady);
const EntryLaunch=createContext<{topic:EntryTopic|null;clear:()=>void}>({topic:null,clear:()=>{}});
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
const showcaseTitles=["Muslim women and community","Ocean and coastline","Reflecting on creation","Stars and galaxies","Muslim women praying together outdoors","Mountain landscapes","Technology and innovation","Muslim men praying together at a mosque"];
const pictures=showcaseTitles.flatMap(title=>HOME_GALLERY_PHOTOS.filter(photo=>photo.title===title)).map(photo=>({...photo,imageUrl:homeHeroPhotoUrl(photo.imageUrl)||photo.imageUrl}));
const dwell=[2000,3200,3800,2100,4600,1800,3000,4200];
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

export default function HomeIntroBoundary({children,onReveal,onSignIn,onSignUp,onSignOut,onOpenFeature}:{
 children:ReactNode;onSignUp:()=>void;onSignIn:()=>void;onSignOut?:()=>void|Promise<void>;onReveal?:()=>void;onOpenFeature?:(href:EntryRoute)=>void;
}){
 const [open,setOpen]=useState(true);
 const [portalTarget,setPortalTarget]=useState<HTMLElement|null>(null),[revealed,setRevealed]=useState(false);
 const checked=useRef(false),allowed=useRef(false);
 useLayoutEffect(()=>{
  if(checked.current)return;checked.current=true;allowed.current=claim();setPortalTarget(document.body);setOpen(allowed.current);
 },[]);
 const [exiting,setExiting]=useState(false),[night,setNight]=useState(false);
 const [photo,setPhoto]=useState(0),[photoReady,setPhotoReady]=useState(false);
 const [adActive,setAdActive]=useState(true);
 const direction=useEntryDirection(open&&!exiting);
 const [navigationStarted,setNavigationStarted]=useState(false);
 const [handoff,setHandoff]=useState(false);
 const [selectedTopic,setSelectedTopic]=useState<EntryTopic>("kaaba");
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
 const [previousPhotoIndex,setPreviousPhotoIndex]=useState<number|null>(null);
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
 const activePhoto=useRef(0);
 const photoImage=useRef<HTMLImageElement>(null);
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
   clearTimeout(timer.current);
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
  let previousPhoto=-1;
  try{previousPhoto=Number(sessionStorage.getItem("1muslim:entry-photo")??-1)}catch{}
  const selected=nextEntryIndex(previousPhoto,pictures.length);
  setPhotoReady(false);setPhoto(selected);activePhoto.current=selected;
  try{sessionStorage.setItem("1muslim:entry-photo",String(selected))}catch{}
  const preload=new Image();preload.referrerPolicy="no-referrer";preload.src=pictures[(selected+1)%pictures.length].imageUrl;
  // Home remains the sole narrator; respect its existing speaker preference.
  const syncSpeaker=()=>{const enabled=hudHudVoiceEnabled();speakerRef.current=enabled;setSpeaker(enabled)};
  syncSpeaker();window.addEventListener("1muslim:hudhud-voice-preference",syncSpeaker);
  // Only previously opted-in speakers can offer an automatic narration.
  const stopOffering=hudHudSpeakerOptedIn()?offerHomeEntryNarration():()=>{};
  return()=>{stopOffering();window.removeEventListener("1muslim:theme-changed",theme);window.removeEventListener("1muslim:hudhud-voice-preference",syncSpeaker)};
 },[open]);
 useEffect(()=>{
  const img=photoImage.current;
  if(open&&img)return watchHomeEntryPhoto(img,setPhotoReady);
 },[open,photo]);
 // Keep a decoded, source-linked frame visible during slow or failed fetches.
 useEffect(()=>{
  if(!open||exiting||adActive||pictures.length<2||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  let alive=true,timer=0,nextImage:HTMLImageElement|null=null;
  const rotate=()=>{
   if(!alive)return;
   if(document.hidden){timer=window.setTimeout(rotate,1000);return}
   const index=(activePhoto.current+1)%pictures.length;
   const preload=new Image();nextImage=preload;preload.referrerPolicy="no-referrer";
   const failed=()=>{if(!alive||nextImage!==preload)return;activePhoto.current=index;timer=window.setTimeout(rotate,1400)};
   preload.onload=async()=>{
    try{if(preload.decode)await preload.decode();if(!alive||nextImage!==preload)return;
     if(!preload.naturalWidth){failed();return}
     setPreviousPhotoIndex(current=>photoReady?photo:current);
     setPhoto(index);activePhoto.current=index;
     try{sessionStorage.setItem("1muslim:entry-photo",String(index))}catch{}
    }catch{failed()}
   };
   preload.onerror=failed;preload.src=pictures[index].imageUrl;
  };
  timer=window.setTimeout(rotate,dwell[photo%dwell.length]);
  return()=>{alive=false;clearTimeout(timer);if(nextImage){nextImage.onload=null;nextImage.onerror=null}};
 },[open,exiting,adActive,photo,photoReady]);
 const toggleSpeaker=()=>{
  const next=!speakerRef.current;
  setHudHudVoiceEnabled(next);speakerRef.current=next;setSpeaker(next);
  if(next){requestHomeEntryNarration(true);window.dispatchEvent(new CustomEvent("1muslim:media-audio-gesture",{detail:{source:"hudhud-entry-speaker"}}))}
 };
 const finish=()=>{
  const topic=queuedTopic.current;queuedTopic.current=null;
  setLaunch(topic);setRevealed(true);setOpen(false);closeRef.current?.();
  window.dispatchEvent(new Event(HOME_ENTRY_REVEALED));
  const route=topic&&entryRoute(topic);if(route){onOpenFeature?.(route);return}
  requestAnimationFrame(()=>{
   const focus=content.current?.querySelector<HTMLElement>('textarea:not([disabled]),button');
   (focus||previousFocus.current)?.focus({preventScroll:true});
  });
 };
 const enter=()=>{
  if(exit.current)return;exit.current=true;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(!queuedTopic.current||queuedTopic.current==="search")requestHomeEntryNarration(true);entrySound();
  if(!reduced){try{navigator.vibrate?.(12)}catch{/* Unsupported device. */}}
  setExiting(true);
  timer.current=window.setTimeout(finish,reduced?0:HOME_ENTRY_EXIT_MS);
 };
 const activateDirection=()=>{setNavigationStarted(true);direction.enable()};
 const launchTopic=(topic:EntryTopic)=>{queuedTopic.current=topic;setHandoff(true);enter()};
 const activateOrb=()=>{
  if(!navigationStarted&&selectedTopic==="kaaba"){activateDirection();return}
  if(selectedTopic!=="kaaba"||captured){launchTopic(selectedTopic);return}
  if(direction.status!=="locating")activateDirection();
 };
 const selectTopic=(topic:EntryTopic)=>{if(!exiting)setSelectedTopic(topic)};
 const selected=pictures[photo];
 return <EntryReady.Provider value={!open}><EntryLaunch.Provider value={{topic:launch,clear:clearLaunch}}><EntryMicRegister.Provider value={open?registerMic:null}>
  <div className="hhEntryHost" data-ready={!open} data-entered={revealed}>
   <div ref={content} className="hhEntryHome" inert={open||undefined}>{children}</div>
   {open&&portalTarget&&createPortal(<section ref={gate} className="hhEntryOverlay" data-state={exiting?"exiting":"ready"} data-night={night} data-qibla-captured={captured}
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
      {previousPhotoIndex!==null&&previousPhotoIndex!==photo&&<img className="hhEntryPreviousPhoto" src={pictures[previousPhotoIndex].imageUrl} alt="" aria-hidden="true" referrerPolicy="no-referrer"/>}
      <img ref={photoImage} key={selected.imageUrl} src={selected.imageUrl} alt={selected.title} referrerPolicy="no-referrer"/>
      {!adActive&&<figcaption><span>{selected.title}</span><a href={selected.pageUrl} target="_blank" rel="noopener noreferrer" aria-label={selected.title+" · "+selected.source}>{selected.attribution?selected.attribution+" · ":""}{selected.source}</a></figcaption>}
      {adActive&&<HomeEntryCommercial exiting={exiting} onFinish={()=>setAdActive(false)}/>}
     </figure>
     <div className="hhEntryLockZone" data-navigation={navigationStarted?"active":"idle"} data-handoff={handoff} data-visual-night={night} data-captured={captured} data-topic={selectedTopic}>
      <div className="hhEntryDialStage">
      <button className="hhEntryGo" type="button" onClick={activateOrb} aria-label={selectedTopic!=="kaaba"?"Open "+chosen.label:captured?"Open Kaaba presentation":!navigationStarted?"Find Qibla direction":"Recalibrate Qibla direction"} aria-disabled={exiting}>
       <svg className="hhEntryWaveField" viewBox="0 0 280 280" fill="none" aria-hidden="true">
        <defs><linearGradient id="hhEntryWaveSpectrum" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#72d5f6"/><stop offset=".48" stopColor="#7664eb"/><stop offset="1" stopColor="#c19bf8"/></linearGradient></defs>
        {waves.map(({path,line})=><path key={line} d={path} stroke="url(#hhEntryWaveSpectrum)" strokeWidth={line===3?1.65:.8} opacity={.45+line*.065} style={{animationDelay:line*-.43+"s"}}/>)}
       </svg>
       <EntryCelestialDial bearing={navigationStarted&&selectedTopic==="kaaba"?direction.bearing:null} angle={direction.angle} north={direction.north} captured={captured} magnification={direction.magnification}/>
       <span className="hhEntryRing hhEntryRingOuter" aria-hidden="true"/>
       <span className="hhEntryRing hhEntryRingMiddle" aria-hidden="true"/>
       <span className="hhEntryRing hhEntryRingInner" aria-hidden="true"/>
       <span className="hhEntryIris" aria-hidden="true"/>
       <span className="hhEntryOrb" aria-hidden="true" data-aligned={captured}>
        <HudHudNanoOrb listening={handoff&&!!mic?.active} processing={navigationStarted&&direction.status==="locating"}/>
       </span>
       <span className="hhEntryType" aria-hidden="true" key={exiting?"unlock":selectedTopic}>
        <strong>{chosen.label}</strong>
        <small>{exiting?"Opening…":selectedTopic!=="kaaba"?"Tap to open ↗":captured?"Aligned · open ↗":!navigationStarted?"Tap to align":direction.status==="locating"?"Finding direction…":direction.bearing!==null?(direction.live?"Turn toward star":"North reference"):"Allow location"}</small>
       </span>
      </button>
      <HomeEntryOrbitMenu selected={selectedTopic} onSelect={selectTopic} captured={captured}/>
      </div>
      <div className="hhEntryStatusRow">
      {selectedTopic==="kaaba"&&navigationStarted&&!captured&&<button type="button" className="hhEntryKaabaManual" onClick={()=>launchTopic("kaaba")}>Explore Kaaba ↗</button>}
      <button type="button" className="hhEntryDirectionAction" data-live={direction.live} onClick={()=>{setSelectedTopic("kaaba");activateDirection()}} disabled={direction.status==="locating"}
       aria-label={direction.bearing===null?"Enable location and motion to find the direction of the Kaaba":direction.live?"Recalibrate direction to the Kaaba": "Enable live direction; bearing "+Math.round(direction.bearing)+" degrees from true north"}>
       <span aria-hidden="true">✧</span> {direction.status==="locating"?"Finding direction…":direction.bearing!==null?(direction.live?(direction.aligned?"Qibla aligned":"Direction active"):Math.round(direction.bearing)+"° · north reference"):direction.status==="denied"?"Allow direction access":direction.status==="unavailable"?"Retry direction":"Enable direction"}
      </button>
      </div>
      <div className="hhEntryUtilities" aria-label="Entrance preferences and account">
       <button type="button" className="hhEntryMic" aria-label={mic?.active?"Turn microphone off":"Enable HudHud microphone"} aria-pressed={!!mic?.active}
        aria-busy={micRequested} disabled={!mic?.available&&!mic?.active&&!micRequested} title={mic?.status||(mic?.active?"Microphone on":"Microphone off")} onClick={toggleMic}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-3 0h6"/>{!mic?.active&&!micRequested&&<path d="M3 3l18 18"/>}</svg>
       </button>
       <button type="button" className="hhEntrySpeaker" aria-label={speaker?"Mute HudHud voice":"Enable HudHud voice"} aria-pressed={speaker} title={speaker?"Sound on":"Sound off"} onClick={toggleSpeaker}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4"/>{speaker?<><path d="M16 9a4 4 0 0 1 0 6"/><path d="M19 6a8 8 0 0 1 0 12"/></>:<path d="m17 9 5 6m0-6-5 6"/>}</svg>
       </button>
       <span className="hhEntrySrOnly" role="status">{micRequested?"Waiting for microphone permission.":mic?.status||(mic?.active?"Microphone listening.":"Microphone off.")}</span>
       <span className="hhEntryAccount"><button type="button" className="hhEntryContinue" aria-label="Enter Home" onClick={enter}>Enter ↗</button>{onSignOut?<button type="button" onClick={()=>void onSignOut()}>Sign out</button>:<><button type="button" onClick={onSignIn}>Sign in</button><button type="button" onClick={onSignUp}>Create account</button></>}</span>
      </div>
     </div>
    </div>
   </section>,portalTarget)}
  </div>
 </EntryMicRegister.Provider></EntryLaunch.Provider></EntryReady.Provider>;
}
