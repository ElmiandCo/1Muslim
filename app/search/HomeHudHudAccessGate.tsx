"use client";

import {useEffect,useRef,useState} from "react";
import {hudHudVoiceEnabled} from "../lib/hudhud-voice-preference";
import {
 hudHudStartAccessWelcome,hudHudStopAccessWelcome,
 hudHudHandOffAccessWelcome
} from "../lib/hudhud-access-voice-handoff";
import FridayOwnershipCelebration from "./FridayOwnershipCelebration";
import "./home-hudhud-access-gate.css";

/** Sourced photographs: actual prayer spaces, not arbitrary portraits.
 * Unsplash CDN URLs remain hotlinked; credit links remain available in every
 * frame. No image is downloaded, rehosted, or misrepresented as a person.
 */
const WELCOME_SLIDES=[
 {image:"https://images.unsplash.com/photo-1761939998860-6ccd2ed9198d?auto=format&fit=crop&w=1280&q=82",
  alt:"A person quietly praying in a sunlit mosque in Malaysia",
  author:"Alim",authorUrl:"https://unsplash.com/@apyfz?utm_source=1muslim.live&utm_medium=referral",
  photoUrl:"https://unsplash.com/photos/5HefAHe-poc?utm_source=1muslim.live&utm_medium=referral"},
 {image:"https://images.unsplash.com/photo-1577561426384-62154a1e9457?auto=format&fit=crop&w=1280&q=82",
  alt:"The wooden architecture of Cambridge Central Mosque",
  author:"Rumman Amin",authorUrl:"https://unsplash.com/@rumanamin?utm_source=1muslim.live&utm_medium=referral",
  photoUrl:"https://unsplash.com/photos/sMB8l9j1PQ8?utm_source=1muslim.live&utm_medium=referral"},
 {image:"https://images.unsplash.com/photo-1761939998833-7a746e01f31f?auto=format&fit=crop&w=1280&q=82",
  alt:"A person sitting in quiet reflection in a grand mosque",
  author:"Esra Afşar",authorUrl:"https://unsplash.com/@esraafsar?utm_source=1muslim.live&utm_medium=referral",
  photoUrl:"https://unsplash.com/photos/vcwojZ0IrrQ?utm_source=1muslim.live&utm_medium=referral"}
] as const;
const WELCOME_VOICE="Welcome to 1Muslim.Live, where Security Access can be unlocked for one dollar for life, or you can continue to free Search.";
const SLIDE_MS=6300;
type Decision="idle"|"paid"|"free";

export default function HomeHudHudAccessGate({onYes,onNo,verifiedUnpaid=false}:{
 onYes:()=>void;onNo:()=>void;verifiedUnpaid?:boolean
}){
 const [voiceState,setVoiceState]=useState<"starting"|"speaking"|"ready"|"needs-tap"|"muted">("starting");
 const [voiceAllowed,setVoiceAllowed]=useState(true);
 const [slide,setSlide]=useState(0);
 const [failedSlides,setFailedSlides]=useState<number[]>([]);
 const [freeTaps,setFreeTaps]=useState(2);
 const [decision,setDecision]=useState<Decision>("idle");
 const live=useRef(true);
 const leaving=useRef(false);
 const navigationTimer=useRef<number|null>(null);
 const play=()=>{
  if(!hudHudVoiceEnabled()){setVoiceState("muted");return}
  setVoiceState("starting");
  hudHudStartAccessWelcome(WELCOME_VOICE,
   ()=>{if(live.current)setVoiceState("speaking")},
   played=>{if(live.current)setVoiceState(played?"ready":"needs-tap")});
 };
 useEffect(()=>{
  live.current=true;
  const allowed=hudHudVoiceEnabled();
  setVoiceAllowed(allowed);
  if(allowed)play();else setVoiceState("muted");
  const preference=()=>{
   const next=hudHudVoiceEnabled();setVoiceAllowed(next);
   if(!next){hudHudStopAccessWelcome();setVoiceState("muted")}
  };
  window.addEventListener("1muslim:hudhud-voice-preference",preference);
  return()=>{
   live.current=false;
   window.removeEventListener("1muslim:hudhud-voice-preference",preference);
   if(navigationTimer.current!==null)window.clearTimeout(navigationTimer.current);
   // A deliberate user route selection transfers this one sentence to the
   // next page. Otherwise unmount disposes its private playback normally.
   if(!leaving.current)hudHudStopAccessWelcome();
  };
 },[]);
 useEffect(()=>{
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const timer=window.setInterval(()=>{if(!document.hidden)setSlide(n=>(n+1)%WELCOME_SLIDES.length)},SLIDE_MS);
  return()=>clearInterval(timer);
 },[]);
 const navigate=(pay:boolean)=>{
  if(leaving.current)return;
  leaving.current=true;
  hudHudHandOffAccessWelcome();
  // Give the selected button one small acknowledgment; route immediately
  // thereafter. Audio continues and is not restarted or cut on unmount.
  setDecision(pay?"paid":"free");
  navigationTimer.current=window.setTimeout(()=>{if(pay)onYes();else onNo()},180);
 };
 const chooseFree=()=>{
  if(decision!=="idle")return;
  if(freeTaps>1){setFreeTaps(1);return}
  navigate(false);
 };
 const markPhotoFailed=(index:number)=>{
  setFailedSlides(old=>old.includes(index)?old:[...old,index]);
  setSlide(old=>old===index?(index+1)%WELCOME_SLIDES.length:old);
 };
 return <main className="hgeScreen hgeAccessAlert" role="dialog" aria-modal="true"
  aria-labelledby="hgeQuestion" aria-describedby="hgeExplainer">
  <header className="hgeHeader">
   <div className="hgeBrand"><span>1Muslim<small>.Live</small></span><i className="hgeBrandOnline" aria-hidden="true"/></div>
   <span className="hgeLabel hgeAlertStatus"><i aria-hidden="true"/> ACCESS NOT VERIFIED</span>
  </header>
  <div className="hgeInner">
   <div className="hgeVoice" aria-live="polite">
    <span className={"hgeWave"+(voiceState==="speaking"?" hgeWaveSpeaking":"")} aria-hidden="true"><i/><i/><i/><i/><i/></span>
    <span>HUDHUD <em>{voiceState==="speaking"?"EXPLAINING YOUR OPTIONS":
     voiceState==="starting"?"VOICE STARTING":
     voiceState==="needs-tap"?"TAP TO HEAR":"ACCESS GUIDE"}</em></span>
    {(voiceState==="speaking"||voiceState==="starting")
      ?<button type="button" className="hgeVoiceButton" onClick={()=>{hudHudStopAccessWelcome();setVoiceState("ready")}}>■ Stop audio</button>
      :voiceAllowed&&<button type="button" className="hgeVoiceButton" onClick={play}>▶ Hear HudHud</button>}
   </div>
   <section className="hgeDecision">
    <span className="hgeEyebrow"><i aria-hidden="true"/> IMPORTANT · SECURITY ACCESS</span>
    <h1 id="hgeQuestion">{verifiedUnpaid?"Security Access not unlocked":"Security Access not verified"}</h1>
    <p id="hgeExplainer">{verifiedUnpaid?
      "Your account has not unlocked lifetime Security Access yet.":
      "We haven’t verified lifetime Security Access for this session."}
     {" "}You can unlock it for <strong>$1 for life</strong>, or continue using free Search and your available HudHud features.</p>
    <div className="hgeSpeech" aria-hidden="true"><span>HUDHUD SAYS</span><p>“Free Search stays available. The choice is yours.”</p></div>
    <div className="hgeDecisions" role="group" aria-label="Choose your access path">
     <button type="button" className={"hgeYes"+(decision==="paid"?" hgeYesConfirmed":"")}
      disabled={decision!=="idle"} onClick={()=>navigate(true)}>
      <span>{decision==="paid"?"Opening access options ✓":"Unlock $1 Security Access"}</span>
      <b aria-hidden="true">{decision==="paid"?"✓":"→"}</b>
     </button>
     <button type="button" className={"hgeNo"+(decision==="free"?" hgeNoConfirmed":freeTaps===1?" hgeNoOneLeft":"")}
      disabled={decision!=="idle"} onClick={chooseFree}
      aria-label={freeTaps===2?"Continue free, first of two taps":freeTaps===1?"Continue free, final tap":"Entering free Search"}>
      <span>{decision==="free"?"Entering free Search ✓":
       freeTaps===2?"Continue Free": "Continue Free · tap again"}</span>
      {decision==="idle"&&<span key={freeTaps} className="hgeTapCount" aria-live="polite">
       {freeTaps===2?"2":"1"}</span>}
     </button>
    </div>
    <p className="hgeFootnote">Two taps to continue free · No payment happens on this page. Payment requires your confirmation at checkout.</p>
   </section>
   <div className="hgeDeck" aria-label="Muslim community and Qur'an reflections">
    <div className="hgePhotoCard">
     {WELCOME_SLIDES.map((photo,index)=><img key={photo.image}
      className={"hgeSlide"+(slide===index&&!failedSlides.includes(index)?" hgeSlideActive":"")}
      src={photo.image} alt={slide===index?photo.alt:""}
      aria-hidden={slide!==index} loading={index===0?"eager":"lazy"}
      onError={()=>markPhotoFailed(index)} referrerPolicy="no-referrer"/>)}
     <div className="hgePhotoFallback" aria-hidden="true">1Muslim.Live</div>
     <span className="hgePhotoText"><small>LEARNING TOGETHER</small><strong>With HudHud</strong><em>Faith, learning and discovery</em></span>
     <div className="hgePhotoCredit" aria-label="Photo credit">
      {WELCOME_SLIDES.map((photo,index)=>slide===index&&!failedSlides.includes(index)?
       <span key={photo.photoUrl}>Photo by <a href={photo.authorUrl} target="_blank" rel="noopener noreferrer">{photo.author}</a>
       {" "}on <a href={photo.photoUrl} target="_blank" rel="noopener noreferrer">Unsplash</a></span>:null)}
     </div>
     <div className="hgeSlideDots" role="group" aria-label="Choose a story image">
      {WELCOME_SLIDES.map((photo,index)=><button key={photo.photoUrl} type="button"
       className={slide===index?"hgeDotActive":""} disabled={failedSlides.includes(index)}
       aria-label={"Show image "+(index+1)+" of "+WELCOME_SLIDES.length}
       aria-pressed={slide===index} onClick={()=>setSlide(index)}/>)}
     </div>
    </div>
    <article className="hgeQuranCard" aria-label="A passage from Surah Al-Hujurat">
     <span>THE QUR'AN · 49:13</span>
     <p lang="ar" dir="rtl" className="hgeArabic">وَجَعَلْنَاكُمْ شُعُوبًا وَقَبَائِلَ لِتَعَارَفُوا</p>
     <p className="hgeTranslation">“And made you peoples and tribes that you may know one another.”</p>
     <small>Excerpt of an English translation · Al-Hujurat 49:13</small>
    </article>
    <article className="hgeQuranCard hgeQuranSecondary" aria-label="A passage from Surah Ash-Sharh">
     <span>THE QUR'AN · 94:5</span>
     <p lang="ar" dir="rtl" className="hgeArabic">فَإِنَّ مَعَ الْعُسْرِ يُسْرًا</p>
     <p className="hgeTranslation">“So, surely with hardship comes ease.”</p>
     <small>Ash-Sharh 94:5 · Translation of the meaning</small>
    </article>
   </div>
   <div className="hgeAccessHighlights" aria-label="Your access options">
    <span>Free Search available</span><span>HudHud free limits</span><span>$1 lifetime Security Access</span>
   </div>
   <FridayOwnershipCelebration/>
  </div>
  <footer className="hgeFooter"><span>1MUSLIM.LIVE · ACCESS NOTICE</span><span>YOUR CHOICE, ALWAYS</span></footer>
 </main>;
}
