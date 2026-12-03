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
   voice.current?.dispose();voice.current=null};
 },[]);
 const choose=(pay:boolean)=>{
  voice.current?.stop();
  if(pay)onYes();else onNo();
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
    <div className="hgeDecisions" role="group" aria-label="Choose whether to explore payment">
     <button type="button" className="hgeYes" onClick={()=>choose(true)}><span>Explore membership</span><b aria-hidden="true">→</b></button>
     <button type="button" className="hgeNo" onClick={()=>choose(false)}>Continue to Search · free</button>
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
