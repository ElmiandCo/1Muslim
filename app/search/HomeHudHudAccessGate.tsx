"use client";

import {useEffect,useRef,useState} from "react";
import {createHudHudAiVoicePlayer} from "../lib/hudhud-ai-voice-player";
import {hudHudVoiceEnabled} from "../lib/hudhud-voice-preference";
import FridayOwnershipCelebration from "./FridayOwnershipCelebration";
import "./home-hudhud-access-gate.css";

const WELCOME_PHOTO="https://images.pexels.com/photos/8070602/pexels-photo-8070602.jpeg?auto=compress&cs=tinysrgb&w=1280";
const WELCOME_VOICE="As-salamu alaykum. Welcome to 1Muslim.Live. You can explore our membership plans, including one dollar lifetime Security Access, or continue to Search and use your available free HudHud responses. You are welcome either way.";

export default function HomeHudHudAccessGate({onYes,onNo}:{onYes:()=>void;onNo:()=>void}){
 const voice=useRef<ReturnType<typeof createHudHudAiVoicePlayer>|null>(null);
 const [voiceState,setVoiceState]=useState<"starting"|"speaking"|"ready"|"needs-tap"|"muted">("starting");
 const [imageReady,setImageReady]=useState(true);
 const [voiceAllowed,setVoiceAllowed]=useState(true);
 const [selectedAction,setSelectedAction]=useState<"membership"|"free"|null>(null);
 const choiceLock=useRef(false);
 const choiceTimer=useRef<number|null>(null);
 const isLive=useRef(true);
 const play=()=>{
  if(!hudHudVoiceEnabled()){setVoiceState("muted");return}
  const player=voice.current||(voice.current=createHudHudAiVoicePlayer({allowNativeFallback:false}));
  // Mobile browsers often require a tap before audio may start.
  player.prime();
  setVoiceState("starting");
  void player.play(WELCOME_VOICE,()=>{if(isLive.current)setVoiceState("speaking")})
   .then(played=>{if(isLive.current)setVoiceState(played?"ready":"needs-tap")})
   .catch(()=>{if(isLive.current)setVoiceState("needs-tap")});
 };
 useEffect(()=>{
  isLive.current=true;
  const enabled=hudHudVoiceEnabled();setVoiceAllowed(enabled);
  if(enabled)play();else setVoiceState("muted");
  const onPreference=()=>{
   const next=hudHudVoiceEnabled();
   setVoiceAllowed(next);
   if(!next){voice.current?.stop();setVoiceState("muted")}
  };
  window.addEventListener("1muslim:hudhud-voice-preference",onPreference);
  return()=>{isLive.current=false;window.removeEventListener("1muslim:hudhud-voice-preference",onPreference);
   if(choiceTimer.current!==null)window.clearTimeout(choiceTimer.current);
   voice.current?.dispose();voice.current=null};
 },[]);
 const choose=(pay:boolean)=>{
  if(choiceLock.current)return;
  choiceLock.current=true;
  setSelectedAction(pay?"membership":"free");
  voice.current?.stop();
  // Give touch, mouse and keyboard users a brief, visible confirmation
  // before the existing onYes/onNo navigation. No checkout occurs here.
  choiceTimer.current=window.setTimeout(()=>{
   if(!isLive.current)return;
   if(pay)onYes();else onNo();
  },220);
 };
 return <main className="hgeScreen" role="dialog" aria-modal="true" aria-labelledby="hgeQuestion" aria-describedby="hgeExplainer">
  <header className="hgeHeader">
   <div className="hgeBrand"><span>1Muslim<small>.Live</small></span><i className="hgeBrandOnline" aria-hidden="true"/></div>
   <span className="hgeLabel"><i aria-hidden="true"/> HUDHUD WELCOME</span>
  </header>
  <div className="hgeInner">
   <div className="hgeVoice" aria-live="polite">
    <span className={"hgeWave"+(voiceState==="speaking"?" hgeWaveSpeaking":"")} aria-hidden="true"><i/><i/><i/><i/><i/></span>
    <span>HUDHUD <em>{voiceState==="speaking"?"SPEAKING":voiceState==="starting"?"PREPARING VOICE":voiceState==="needs-tap"?"AUDIO NEEDS TAP":voiceState==="muted"?"VOICE OFF":"READY"}</em></span>
    {voiceState==="speaking"||voiceState==="starting"
      ?<button type="button" className="hgeVoiceButton" onClick={()=>{voice.current?.stop();setVoiceState("ready")}}>■ Stop audio</button>
      :voiceAllowed&&<button type="button" className="hgeVoiceButton" onClick={play}>▶ Hear HudHud</button>}
   </div>
   <section className="hgeDecision">
    <span className="hgeEyebrow"><i aria-hidden="true"/> A MESSAGE FROM HUDHUD</span>
    <h1 id="hgeQuestion">Welcome to 1Muslim.Live</h1>
    <p id="hgeExplainer">Explore 1Muslim freely, or discover <strong>$1 lifetime Security Access</strong> and our HudHud plans. Your choice.</p>
    <div className="hgeSpeech"><span>HUDHUD SAYS</span><p>“Your journey is yours. You can continue to Search, or explore membership.”</p></div>
    <div className="hgeDecisions" role="group" aria-label="Choose to view membership or enter free Search" data-busy={selectedAction!==null?"true":"false"}>
     <button type="button" className="hgeYes hgeChoiceButton" data-selected={selectedAction==="membership"?"true":"false"} disabled={selectedAction!==null} aria-busy={selectedAction==="membership"} onClick={()=>choose(true)}>
      <span className="hgeChoiceIcon" aria-hidden="true">
       <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2.8 19.5 6v5.7c0 4.5-3 7.7-7.5 9.5-4.5-1.8-7.5-5-7.5-9.5V6L12 2.8Z"/><path d="m9 11.9 2.1 2.1 4.1-4.2"/></svg>
      </span>
      <span className="hgeChoiceText"><strong aria-live="polite">{selectedAction==="membership"?"Opening plans…":"Explore membership"}</strong><small>$1 lifetime Security Access &amp; plans</small></span>
      <span className="hgeChoiceArrow" aria-hidden="true">→</span>
     </button>
     <button type="button" className="hgeNo hgeChoiceButton" data-selected={selectedAction==="free"?"true":"false"} disabled={selectedAction!==null} aria-busy={selectedAction==="free"} onClick={()=>choose(false)}>
      <span className="hgeChoiceIcon" aria-hidden="true">
       <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 4.1 4.1"/></svg>
      </span>
      <span className="hgeChoiceText"><strong aria-live="polite">{selectedAction==="free"?"Opening Search…":"Continue to Search"}</strong><small><span className="hgeFreePill">Free</span><span className="hgeFreeCaption"> · No payment needed</span></small></span>
      <span className="hgeChoiceArrow" aria-hidden="true">→</span>
     </button>
    </div>
    <p className="hgeFootnote">Continue to Search and your available free HudHud responses, or review plans. This screen never charges you.</p>
   </section>
   <div className="hgeDeck">
    <div className="hgePhotoCard">
     {imageReady?<img src={WELCOME_PHOTO} alt="Members of the Muslim community" onError={()=>setImageReady(false)} referrerPolicy="no-referrer" loading="eager"/>:
      <div className="hgePhotoFallback" aria-hidden="true">1Muslim.Live</div>}
     <span className="hgePhotoText"><small>WELCOME TO</small><strong>HudHud</strong><em>Your Islamic AI companion</em></span>
    </div>
    <article className="hgeQuranCard" aria-label="A welcoming passage from Surah Al-Hujurat">
     <span>THE QUR'AN · 49:13</span>
     <p lang="ar" dir="rtl" className="hgeArabic">وَجَعَلْنَاكُمْ شُعُوبًا وَقَبَائِلَ لِتَعَارَفُوا</p>
     <p className="hgeTranslation">“And made you peoples and tribes that you may know one another.”</p>
     <small>Excerpt of an English translation · Al-Hujurat 49:13</small>
    </article>
   </div>
   <FridayOwnershipCelebration/>
  </div>
  <footer className="hgeFooter"><span>1MUSLIM.LIVE · HUDHUD WELCOME</span><span>THE CHOICE IS YOURS</span></footer>
 </main>;
}
