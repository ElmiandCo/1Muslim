"use client";

import Link from "next/link";
import {hudHudVoiceEnabled,setHudHudVoiceEnabled} from "../../lib/hudhud-voice-preference";
import {createHudHudAiVoicePlayer} from "../../lib/hudhud-ai-voice-player";
import {useEffect,useRef,useState,type CSSProperties,type FormEvent} from "react";
import "./shutdown-scene.css";

type Phase="intro"|"interrupted"|"warning"|"offer"|"reason"|"unlocked";
type IntroWordEvent={results:ArrayLike<ArrayLike<{transcript:string}>>};
type IntroRecognizer={
 lang:string;continuous:boolean;interimResults:boolean;
 onresult:((event:IntroWordEvent)=>void)|null;
 onerror:(()=>void)|null;onend:(()=>void)|null;
 start:()=>void;stop:()=>void;abort:()=>void;
};
const initialThreeWords=(text:string)=>text.trim().split(/\s+/u).filter(Boolean).slice(0,3).join(" ").slice(0,96);
const hasSpokenWord=(text:string)=>/[\p{L}\p{N}]{2,}/u.test(text);
const wantsAccountHelp=(text:string)=>/\b(?:find|forgot|recover|lost)\b.{0,32}\b(?:account|id|username|profile)\b|\b(?:where|what)(?:'s| is) my (?:account|id)\b/i.test(text);
const SCRIPTS:Record<Phase,{eyebrow:string;headline:string;body:string;spoken:string}>={
 intro:{
  eyebrow:"A MESSAGE FROM HUDHUD",
  headline:"Stop right there.",
  body:"Before we begin, there's something you should see.",
  spoken:"Whoa. Assalamu alaikum wa rahmatullahi wa barakatuhu."
 },
 interrupted:{
  eyebrow:"HUDHUD · AN IMPORTANT MESSAGE",
  headline:"Access interrupted.",
  body:"One moment. HudHud has a message for everyone before we continue.",
  spoken:"Whoa. One moment. Before we continue, there is something important I want to share with everyone.",
 },
 warning:{
  eyebrow:"IMPORTANT INFO · FOR GROWN-UPS",
  headline:"This part isn’t for kids.",
  body:"Hey kid, if you can read this, don’t worry. HudHud will help you find your show. Just wait a moment while HudHud talks to the grown-ups, okay?",
  spoken:"Hey, kid. If you can read this, don’t worry. HudHud will help you get to your show. Just wait a moment while I talk with the grown-ups, okay? Grown-ups, I have some important information for you.",
 },
 offer:{
  eyebrow:"ONE MUSLIM · SECURITY ACCESS",
  headline:"$1.00. For life.",
  body:"One dollar for life, $15.99 monthly Unlocked, or $100 annually for Pro. Already paid? Sign in and stay signed in.",
  spoken:"Assalamu alaikum. Security Access is only one dollar for life, with lifetime basic access. 1Muslim Unlocked, powered by HudHud Unlimited, is fifteen dollars and ninety-nine cents per month for additional presentations, DeepWatch categories, and more. 1Muslim Pro is one hundred dollars per year for annual premium membership. These are optional upgrades separate from the one dollar lifetime access. If you have already paid, no worries. Sign in and stay signed in so we can verify your membership. You should not be charged twice. Explore HudHud and DeepWatch, and you may sponsor other Muslims too. Masha Allah."
 },
 reason:{
  eyebrow:"YOUR CHOICE MATTERS",
  headline:"Kids, you're welcome here.",
  body:"Sorry for the interruption. Parents, guardians, and Muslim businesses may choose to support access for more children in our Ummah. Sharing why is optional.",
  spoken:"I'm sorry for the interruption, kids. Grown-ups and businesses may help sponsor access for other children. We're one Ummah. You can still continue."
 },
 unlocked:{
  eyebrow:"THE DOOR IS OPEN",
  headline:"Welcome to One Muslim.",
  body:"Your journey with HudHud starts here. Explore Search, the Qur’an, and DeepWatch at your own pace.",
  spoken:"Alhamdulillah. Welcome to One Muslim. What would you like to explore first? DeepWatch, the Qur'an, or Search?"
 }
};
/** Three editorial directions, same four mandatory arrival beats and timeline.
 * The original approved copy remains the default on first session arrival.
 * Other variants change *only* the spoken/visible messaging, never pricing,
 * security entitlements, religious evidence, authentication, or navigation. */
const INTRO_VIBES=["original","apology","security"] as const;
type IntroVibe=(typeof INTRO_VIBES)[number];
type VibeBeat="interrupted"|"warning"|"offer";
type SceneCopy=(typeof SCRIPTS)[Phase];
const ALTERNATE_VIBES:Record<Exclude<IntroVibe,"original">,Record<VibeBeat,SceneCopy>>={
 apology:{
  interrupted:{
   eyebrow:"A NOTE FROM HUDHUD · WE'RE SORRY",
   headline:"Sorry to interrupt.",
   body:"We know this interruption isn't ideal. We want One Muslim to be safer, and accessible to people who need help.",
   spoken:"I'm sorry for stopping you. We made a change to support a safer One Muslim community."
  },
  warning:{
   eyebrow:"A WORD FOR KIDS AND GROWN-UPS",
   headline:"Kids, this isn't your problem.",
   body:"Sorry, little ones. Please give HudHud a moment to explain our support options to your grown-ups.",
   spoken:"Hey kids, you're welcome here. I'm sorry for interrupting your fun. Let me speak to the adults for a moment. Grown-ups, we know nobody enjoys another step. Thank you for hearing us out with patience today."
  },
  offer:{
   eyebrow:"ONE UMMAH · EVERY DOLLAR HELPS",
   headline:"We're asking for just $1.",
   body:"There's still a free way to explore. If you can, a one-dollar lifetime contribution helps support safer access and optional sponsorship.",
   spoken:"We are sorry for the interruption. Our one dollar lifetime Security Access supports safer accounts and community access. Yes, you can continue exploring without paying today. We invite every member who can to contribute one dollar. It's One Muslim, one Ummah, and your support can help others through sponsorship. Unlocked is fifteen dollars and ninety-nine cents per month for extra HudHud requests and submissions. Pro is one hundred dollars per year. Both are optional upgrades. Already paid? Just sign in and stay signed in. You do not need to pay twice. Thank you for being here."
  }
 },
 security:{
  interrupted:{
   eyebrow:"HUDHUD · COMMUNITY SAFETY NOTICE",
   headline:"Safety comes first.",
   body:"A moment for community safety. We want to protect people here from harassment, abuse, and account impersonation.",
   spoken:"Important security message. We are taking steps to keep Muslims safer from online abuse and impersonation."
  },
  warning:{
   eyebrow:"A SAFETY MESSAGE · FOR GROWN-UPS",
   headline:"Protecting our community.",
   body:"Kids, you're welcome here. Grown-ups, we need to talk about online harassment and protecting each other's accounts.",
   spoken:"Hey kids, you're welcome here. This message is for adults. We want One Muslim to remain open to everyone while guarding against harassment, impersonation and threats. We judge harmful behavior, not someone's beliefs, background, or faith."
  },
  offer:{
   eyebrow:"SAFER ACCESS · ONE UMMAH",
   headline:"A safer place to belong.",
   body:"The $1 lifetime option is intended to help fund safer access and sponsorship—not to judge anyone's beliefs or guarantee safety.",
   spoken:"We protect our community from harassment, impersonation, and behavior targeting Muslims and Islam. Our one dollar lifetime Security Access supports a safer community and lets members sponsor others. A dollar does not prove anyone's faith, and payment alone cannot guarantee safety. You may continue exploring without paying today. Unlocked costs fifteen dollars and ninety-nine cents per month for extra HudHud requests and submissions. Pro costs one hundred dollars per year. Both are optional. Already paid? Sign in and stay signed in so we can verify your membership before another purchase. One Ummah, committed to your safety."
  }
 }
};
const INTRO_STAGE_MS={intro:2400,interrupted:2300,warning:3600} as const;
const isIntroVibe=(candidate:string|null):candidate is IntroVibe=>
 candidate!==null&&INTRO_VIBES.some(value=>value===candidate);

/** Stock imagery for the preview: free Pexels image for women in hijab,
 * and existing Home's Unsplash sports-car imagery. Not the store screenshot.
 */
const FRAMES=[
 {asset:"https://images.pexels.com/photos/8070602/pexels-photo-8070602.jpeg?auto=compress&cs=tinysrgb&w=1280",tag:"WELCOME TO ONE MUSLIM",name:"One community, many stories",detail:"Photo: Edmond Dantès · Pexels"},
 {asset:"https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=1280&q=80",tag:"THE FUTURE IS MOVING",name:"See what comes next",detail:"Sports car photo · Unsplash"},
 {asset:"https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1280&q=80",tag:"THERE IS MORE AHEAD",name:"Discover the journey",detail:"Automotive photo · Unsplash"}
] as const;
const EXTRAS=[1,5,10,25,100,1000,10000,1000000] as const;
const SHADE:Record<Phase,string>={intro:"quiet",interrupted:"urgent",warning:"urgent",offer:"offer",reason:"reason",unlocked:"open"};
const ONE_MUSLIM_LIFETIME_DOLLARS=1;
const UNLOCKED_MONTHLY_DOLLARS=15.99;
const PRO_ANNUAL_DOLLARS=100;
type OptionalPlan="none"|"unlocked"|"pro";
const price=(dollars:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:2}).format(dollars);

export default function HudHudShutdownScene({onExit,onWelcomeReached,memberStatus="guest",weeklyReminder=false}:{
 onExit?:()=>void;onWelcomeReached?:()=>void;
 memberStatus?:"checking"|"guest"|"member";weeklyReminder?:boolean;
}){
 const [phase,setPhase]=useState<Phase>("intro");
 const [introVibe,setIntroVibe]=useState<IntroVibe>("original");
 // Rotate per arrival, not per render. A URL override supports QA without
 // storing a user's utterance, religious identity, audio, or personal data.
 useEffect(()=>{
  const requested=new URLSearchParams(window.location.search).get("introVibe");
  if(isIntroVibe(requested)){setIntroVibe(requested);return}
  try{
   const key="1muslim:intro-vibe-cycle:v1";
   const previous=Number.parseInt(window.sessionStorage.getItem(key)||"0",10);
   const index=Number.isSafeInteger(previous)&&previous>=0?previous:0;
   setIntroVibe(INTRO_VIBES[index%INTRO_VIBES.length]);
   window.sessionStorage.setItem(key,String(index+1));
  }catch{setIntroVibe("original")}
 },[]);
 const getSceneCopy=(target:Phase):SceneCopy=>{
  if(introVibe!=="original"&&(target==="interrupted"||target==="warning"||target==="offer"))
   return ALTERNATE_VIBES[introVibe][target];
  return SCRIPTS[target];
 };
 const phaseRef=useRef<Phase>("intro");
 useEffect(()=>{phaseRef.current=phase},[phase]);
 const [activated,setActivated]=useState(false);
 const [entryWords,setEntryWords]=useState("");
 const [entryInput,setEntryInput]=useState("");
 const [entryListening,setEntryListening]=useState<"idle"|"listening"|"blocked"|"unsupported">("idle");
 const [accountHelp,setAccountHelp]=useState(false);
 const intakeRef=useRef<IntroRecognizer|null>(null);
 const narratedFirst=useRef(false);
 const accountHelpIntent=useRef(false);
 const [round,setRound]=useState(0);
 const [noThanks,setNoThanks]=useState(0);
 const [frame,setFrame]=useState(0);
 const [paused,setPaused]=useState(false);
 const [extra,setExtra]=useState(0);
 const [optionalPlan,setOptionalPlan]=useState<OptionalPlan>("none");
 const [feedback,setFeedback]=useState("");
 const [sceneSearch,setSceneSearch]=useState("");
 const [searchHint,setSearchHint]=useState("Search 1Muslim with HudHud");
 const [voiceStatus,setVoiceStatus]=useState<"off"|"speaking"|"ready"|"needs-tap"|"unavailable">("ready");
 const [holdSpeech,setHoldSpeech]=useState(false);
 const playerRef=useRef<ReturnType<typeof createHudHudAiVoicePlayer>|null>(null);
 const audioTicket=useRef(0);
 const activeNarration=useRef("");
 const activatedRef=useRef(false);
 const micOptedIn=useRef(false);
 const interruptionPending=useRef(false);
 const resumedForRates=useRef(false);
 const intakeRestart=useRef<number|null>(null);
 const interruptDelay=useRef<number|null>(null);
 const [interruptedWords,setInterruptedWords]=useState("");
 const [chosenTier,setChosenTier]=useState<"security"|"unlocked"|"pro">("security");
 const root=useRef<HTMLDivElement>(null);
 const onExitRef=useRef(onExit);
 const onWelcomeRef=useRef(onWelcomeReached);
 const welcomeRecorded=useRef(false);
 useEffect(()=>{onExitRef.current=onExit},[onExit]);
 useEffect(()=>{onWelcomeRef.current=onWelcomeReached},[onWelcomeReached]);
 useEffect(()=>{
  if(phase==="unlocked"&&!welcomeRecorded.current){
   welcomeRecorded.current=true;
   // This marks a week's dismissal even if the visitor uses browser Back,
   // Explore DeepWatch, or another link instead of Open Search Home.
   onWelcomeRef.current?.();
  }
 },[phase]);
 const initialFocus=useRef<HTMLButtonElement>(null);
 const reduced=useRef(false);
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  reduced.current=media.matches;
  const before=document.body.style.overflow;
  document.body.style.overflow="hidden";
  initialFocus.current?.focus();
  // A real modal requires keyboard containment. Escape exits the isolated
  // preview without saving anything or touching a member's session.
  const keydown=(event:KeyboardEvent)=>{
   if(event.key==="Escape"){
    event.preventDefault();
    if(onExitRef.current)onExitRef.current();
    else window.location.assign("/search");
    return;
   }
   if(event.key!=="Tab")return;
   const focusables=Array.from(root.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled])')||[]);
   if(!focusables.length)return;
   const first=focusables[0],last=focusables[focusables.length-1];
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
   if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
  };
  document.addEventListener("keydown",keydown);
  return()=>{
   document.removeEventListener("keydown",keydown);
   document.body.style.overflow=before;
   playerRef.current?.dispose();playerRef.current=null;
   if(intakeRestart.current!==null)window.clearTimeout(intakeRestart.current);
   if(interruptDelay.current!==null)window.clearTimeout(interruptDelay.current);
   const rec=intakeRef.current;
   intakeRef.current=null;
   if(rec){rec.onresult=null;rec.onerror=null;rec.onend=null;rec.abort()}
  };
 },[]);
 useEffect(()=>{
  // Reduced motion keeps the same important messages in the same order.
  // Only their animations are suppressed by CSS; no one misses the warning.
  // Hold the next transition while a visitor listens to this entire thought.
  // Avoid cancelling the opening greeting mid-syllable when the slide changes.
  if(!activated||holdSpeech||voiceStatus==="needs-tap"||interruptionPending.current)return;
  if(phase==="intro"){
   const first=window.setTimeout(()=>setPhase("interrupted"),INTRO_STAGE_MS.intro);
   return()=>clearTimeout(first);
  }
  if(phase==="interrupted"){
   const next=window.setTimeout(()=>setPhase("warning"),INTRO_STAGE_MS.interrupted);
   return()=>clearTimeout(next);
  }
  if(phase==="warning"){
   const next=window.setTimeout(()=>setPhase("offer"),INTRO_STAGE_MS.warning);
   return()=>clearTimeout(next);
  }
 },[round,phase,holdSpeech,activated,voiceStatus]);
 useEffect(()=>{
  if(paused||reduced.current||(phase!=="interrupted"&&phase!=="warning"))return;
  const id=window.setInterval(()=>setFrame(n=>n===1?2:1),2400);
  return()=>clearInterval(id);
 },[paused,phase]);
 // Animates the familiar Search Home placeholder without creating a second AI request or microphone.
 useEffect(()=>{
  if(!["offer","reason","unlocked"].includes(phase))return;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){setSearchHint("Search 1Muslim with HudHud");return}
  const hints=["Search 1Muslim with HudHud","Search the Qur’an","Explore DeepWatch and Ummah","Ask HudHud anything"];
  let word=0,letters=0,erasing=false,hold=0;
  const timer=window.setInterval(()=>{
   if(hold>0){hold--;return}
   const target=hints[word];
   if(!erasing){letters=Math.min(target.length,letters+1);setSearchHint(target.slice(0,letters));if(letters===target.length){erasing=true;hold=15}}
   else{letters=Math.max(0,letters-1);setSearchHint(target.slice(0,letters));if(letters===0){erasing=false;word=(word+1)%hints.length;hold=3}}
  },100);
  return()=>window.clearInterval(timer);
 },[phase]);
 // Share HudHud's actual low-latency streamed AI voice, not a separate intro voice.
 // Never downgrade the welcome voice to iOS/browser's generic TTS.
 // If the same AI voice used when signed in cannot play, show Tap to hear
 // for another attempt rather than speaking with a different voice.
 const voicePlayer=()=>playerRef.current||(playerRef.current=createHudHudAiVoicePlayer({allowNativeFallback:false}));
 const stopSpeech=()=>{
  audioTicket.current+=1;
  playerRef.current?.stop();activeNarration.current="";
  setHoldSpeech(false);
 };
 const narrate=(automatic:boolean,overridePhase?:Phase,overrideText?:string)=>{
  const scenePhase=overridePhase||phase;
  if(automatic&&!hudHudVoiceEnabled()){setHoldSpeech(false);setVoiceStatus("off");return}
  stopSpeech();
  const ticket=audioTicket.current;
  const own=scenePhase==="intro"&&accountHelpIntent.current
   ? getSceneCopy("intro").spoken+" To help find your 1Muslim account, I need your 1Muslim ID or registered email. I can guide you through secure recovery."
   : getSceneCopy(scenePhase).spoken;
  const voiceLine=overrideText||(scenePhase==="offer"&&resumedForRates.current
   ? "Okay, but let me finish. I have to explain our membership rates. "+own
   : own);
  activeNarration.current=voiceLine;
  setHoldSpeech(true);setVoiceStatus("ready");
  void voicePlayer().play(voiceLine,()=>{
   if(audioTicket.current!==ticket)return;
   setVoiceStatus("speaking");
  }).then(played=>{
   if(audioTicket.current!==ticket)return;
   setHoldSpeech(false);setVoiceStatus(played?"ready":"needs-tap");
   if(overrideText&&scenePhase==="offer"&&played){resumedForRates.current=true;setRound(n=>n+1)}
  }).catch(()=>{
   if(audioTicket.current!==ticket)return;
   setHoldSpeech(false);setVoiceStatus("needs-tap");
  });
 };
 // Each slide attempts narration automatically. Browser audio restrictions
 // leave a visible, user-activated fallback instead of silently failing.
 useEffect(()=>{
  if(!activated||(phase==="intro"&&narratedFirst.current))return;
  const timer=window.setTimeout(()=>narrate(true),150);
  return()=>{window.clearTimeout(timer);stopSpeech()};
 // Scene snapshot is intentional: the new slide owns its utterance.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[phase,round,activated]);
 const stopIntake=()=>{
  const rec=intakeRef.current;intakeRef.current=null;
  if(rec){rec.onresult=null;rec.onerror=null;rec.onend=null;rec.abort()}
  setEntryListening("idle");
 };
 const interruptPresentation=(text:string)=>{
  if(interruptionPending.current)return;
  if(phaseRef.current==="reason"||phaseRef.current==="unlocked")return;
  interruptionPending.current=true;
  micOptedIn.current=false;stopIntake();stopSpeech();
  resumedForRates.current=true;
  setInterruptedWords(initialThreeWords(text));
  setEntryWords(initialThreeWords(text));
  setHoldSpeech(true);
  // An acknowledgement is a real foreground presentation card, followed
  // by the complete price scene. Never bypass or abbreviate the rates.
  interruptDelay.current=window.setTimeout(()=>{
   interruptDelay.current=null;
   interruptionPending.current=false;
   setInterruptedWords("");
   setHoldSpeech(false);
   setPhase("offer");setRound(n=>n+1);
  },1650);
 };
 const beginPresentation=(firstWords="")=>{
  if(activatedRef.current)return;
  activatedRef.current=true;
  const shouldContinueListening=micOptedIn.current;
  stopIntake();
  if(firstWords.trim()){
   setEntryWords(initialThreeWords(firstWords));
   if(wantsAccountHelp(firstWords)){accountHelpIntent.current=true;setAccountHelp(true)}
  }
  narratedFirst.current=true;
  setActivated(true);
  // Prime during the explicit tap, when iOS grants WebAudio activation.
  if(hudHudVoiceEnabled()){voicePlayer().prime();narrate(false)}
  else setVoiceStatus("off");
  // Only a visitor who explicitly enabled Listen has interruption listening.
  // Re-arm after the originating phrase has finished, not during its interim
  // transcription, to avoid treating "Hey, are you..." as multiple turns.
  if(shouldContinueListening){
   intakeRestart.current=window.setTimeout(()=>{
    intakeRestart.current=null;
    if(micOptedIn.current&&activatedRef.current&&!interruptionPending.current)startIntake(true);
   },2100);
  }
 };
 const startIntake=(automatic=false)=>{
  if(intakeRef.current){
   if(!automatic){micOptedIn.current=false;stopIntake()}
   return;
  }
  if(!automatic)micOptedIn.current=true;
  if(automatic&&!micOptedIn.current)return;
  const browser=window as unknown as {
   SpeechRecognition?:new()=>IntroRecognizer;
   webkitSpeechRecognition?:new()=>IntroRecognizer;
  };
  const Recognizer=browser.SpeechRecognition||browser.webkitSpeechRecognition;
  if(!Recognizer){setEntryListening("unsupported");return}
  try{
   const rec=new Recognizer();
   rec.lang="en-US";rec.continuous=false;rec.interimResults=true;
   rec.onresult=event=>{
    const transcript=Array.from(event.results)
      .map(result=>result[0]?.transcript||"").join(" ").trim();
    if(!hasSpokenWord(transcript))return;
    if(activatedRef.current){
     // Exclude the recognizable words from our own audible TTS; this is
     // a low-cost echo guard, not an assumption about the person's identity.
     const normalized=transcript.toLowerCase().replace(/[^a-z0-9 ]/g,"").trim();
     const own=activeNarration.current.toLowerCase().replace(/[^a-z0-9 ]/g,"");
     if(normalized.length>=3&&own.includes(normalized))return;
     interruptPresentation(transcript);
    }else beginPresentation(transcript);
   };
   rec.onerror=()=>{intakeRef.current=null;setEntryListening("blocked")};
   rec.onend=()=>{intakeRef.current=null;setEntryListening(v=>v==="listening"?"idle":v)};
   intakeRef.current=rec;
   setEntryListening("listening");
   rec.start();
  }catch{intakeRef.current=null;setEntryListening("blocked")}
 };
 useEffect(()=>{
  if(!activated||!entryWords)return;
  const timer=window.setTimeout(()=>setEntryWords(""),3500);
  return()=>window.clearTimeout(timer);
 },[activated,entryWords]);
 const speak=()=>{
  // iPhone Safari requires a gesture for audio. This button primes the real
  // HudHud AI voice, starts the scene from its beginning, or stops it.
  if(voiceStatus==="speaking"){stopSpeech();setHudHudVoiceEnabled(false);setVoiceStatus("off");return}
  voicePlayer().prime();setHudHudVoiceEnabled(true);
  if(!activated){beginPresentation();return}
  if(interruptionPending.current)return;
  narrate(false);
 };
 const reset=()=>{
  micOptedIn.current=false;
  if(intakeRestart.current!==null){clearTimeout(intakeRestart.current);intakeRestart.current=null}
  if(interruptDelay.current!==null){clearTimeout(interruptDelay.current);interruptDelay.current=null}
  interruptionPending.current=false;resumedForRates.current=false;setInterruptedWords("");
  stopIntake();stopSpeech();
  activatedRef.current=false;
  narratedFirst.current=false;accountHelpIntent.current=false;setActivated(false);setEntryWords("");setEntryInput("");setAccountHelp(false);
  setNoThanks(0);setExtra(0);setOptionalPlan("none");setFeedback("");setSceneSearch("");
  setFrame(0);setPaused(false);setVoiceStatus("ready");setHoldSpeech(false);
  setPhase("intro");
  setRound(n=>n+1);
 };
 // When the visitor chooses free entry, bring both Qur'an reflections into view.
 // The Search Home pill remains sticky above them, including on small phones.
 useEffect(()=>{
  if(noThanks===0||(phase!=="reason"&&phase!=="unlocked"))return;
  const timer=window.setTimeout(()=>{
   root.current?.querySelector<HTMLElement>(".hsStagePerspectiveVerses")?.scrollIntoView({
    behavior:reduced.current?"auto":"smooth",block:"start"
   });
  },160);
  return()=>window.clearTimeout(timer);
 },[phase,noThanks]);
 const decline=()=>{
  const n=Math.min(3,noThanks+1);
  setNoThanks(n);
  if(n===3){setPhase("reason")}
 };
 const enter=()=>{stopSpeech();setPhase("unlocked");setVoiceStatus("ready")};
 const scene=getSceneCopy(phase);
 const unlocked=phase==="unlocked";
 // The two requested verses appear after declining, not as a payment ultimatum.
 const showRefusalVerses=noThanks>0&&(phase==="reason"||phase==="unlocked");
 const visibleFrame=phase==="intro"?FRAMES[0]:(phase==="interrupted"||phase==="warning")?FRAMES[frame===0?1:frame]:FRAMES[1];
 const lifetimeTotal=ONE_MUSLIM_LIFETIME_DOLLARS*(extra+1);
 const sponsorCount=12;
 const changeSponsors=(delta:number)=>setExtra(current=>Math.max(0,Math.min(1_000_000,current+delta)));
 const submitSceneSearch=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const value=sceneSearch.trim().slice(0,900);if(!value)return;stopSpeech();window.location.assign("/search?q="+encodeURIComponent(value))};
 return <div className={"hsDemo hs-"+SHADE[phase]+(paused?" hsVisualPaused":"")} data-intro-vibe={introVibe} ref={root} role="dialog" aria-modal="true" aria-label="HudHud welcome and membership information">
  <div className="hsBackdrop" aria-hidden="true"><span/><span/><span/><i/></div>
  <div className="hsBackdropCinematic" aria-hidden="true"><img key={visibleFrame.asset} src={visibleFrame.asset} alt="" decoding="async" loading="eager"/><i/></div>
  <div className="hsEmergency" aria-hidden="true"/>
  <div className="hsHead">
   <div className="hsBrand" aria-label="One Muslim"><span className="hsBrandMark">1</span><span>Muslim<span className="hsLive">.Live</span></span></div>
   <div className="hsPreviewFlag"><span className="hsPreviewDot"/> HUDHUD <span className="hsFlagSeparate">/ WELCOME</span></div>
   {weeklyReminder&&phase==="intro"&&<span className="hsWeeklyNotice" role="status">
    Friday check-in · No payment needed to continue
   </span>}
   <div className="hsHeadButtons">
    <button type="button" className="hsSmallButton" onClick={reset} aria-label="Replay entrance animation">↺ <span>Replay</span></button>
    <Link className="hsSmallButton" href="/search" onClick={event=>{if(onExit){event.preventDefault();onExit()}}} aria-label="Exit introduction and return to home">✕ <span>Exit</span></Link>
   </div>
  </div>

  <div className="hsCore">
   {/* Same working search query and HudHud icon as the actual Home, shown ABOVE Slide 3. */}
   {(phase==="offer"||phase==="reason"||phase==="unlocked")&&<form className="hsOriginalSearch" onSubmit={submitSceneSearch} role="search" aria-label="Original Search Home search bar">
      <span className="hsSearchMagnifier" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><circle cx="10.8" cy="10.8" r="6.2"/><path d="m15.5 15.5 5 5"/></svg></span>
      <input type="search" aria-label="Search 1Muslim with HudHud" autoComplete="off" placeholder={searchHint} value={sceneSearch} onChange={e=>setSceneSearch(e.target.value)} maxLength={900}/>
      {sceneSearch&&<button className="hsSearchClear" type="button" aria-label="Clear search" onClick={()=>setSceneSearch("")}>×</button>}
      <button className="hsSearchHudDock" type="button" aria-label="Open HudHud assistant" title="Open HudHud" onClick={()=>{stopSpeech();window.location.assign("/hudhud")}}><img src="/assets/hudhud-logo.PNG" alt="" aria-hidden="true"/></button>
      <button type="submit" disabled={!sceneSearch.trim()} aria-label="Search with HudHud">Search <span aria-hidden="true">↗</span></button>
     </form>}
   {!activated&&<div className="hsEntryIntake" aria-label="Start your HudHud introduction">
    <p>HudHud is ready. Tap to begin, or say a word after tapping Listen. Keyboard dictation works here, too.</p>
    <div className="hsEntryControls">
     <button type="button" className="hsEntryBegin" ref={initialFocus} onClick={()=>beginPresentation()}>
      ▶ Begin with HudHud
     </button>
     <button type="button" className="hsEntryListen" aria-pressed={entryListening==="listening"}
      onClick={()=>startIntake()}>{entryListening==="listening"?"■ Stop listening":"🎙 Listen"}</button>
    </div>
    <label className="hsEntryDictation">
     <span>Type or dictate your first words</span>
     <input autoComplete="off" value={entryInput} maxLength={96}
      placeholder="Hey, are you listening?"
      aria-label="Type or dictate a word to start HudHud"
      onChange={event=>{
       const words=event.currentTarget.value;
       setEntryInput(words);
       if(hasSpokenWord(words))beginPresentation(words);
      }}/>
    </label>
    {entryListening==="listening"&&<small role="status">Listening with your permission. Nothing is saved by 1Muslim.</small>}
    {entryListening==="blocked"&&<small role="status">Microphone unavailable or blocked. Tap Begin or type instead.</small>}
    {entryListening==="unsupported"&&<small role="status">Voice recognition is unavailable here. Use keyboard dictation or tap Begin.</small>}
   </div>}
   {activated&&entryWords&&<div className="hsEntryWordEcho" role="status" aria-label="First recognized words">{entryWords}</div>}
   <div className={"hsVoiceRail"+(voiceStatus==="speaking"?" hsVoiceRailSpeaking":"")}>
    <div className="hsWave" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
    <span>HUDHUD <span className="hsVoiceState">{voiceStatus==="speaking"?"SPEAKING":voiceStatus==="needs-tap"?"TAP FOR AUDIO":voiceStatus==="unavailable"?"AUDIO UNAVAILABLE":"NARRATION"}</span></span>
    <button type="button" className="hsSpeak" onClick={speak}
     aria-label={voiceStatus==="speaking"?"Stop HudHud narration":"Tap to hear HudHud from the beginning of this slide"}
     aria-pressed={voiceStatus==="speaking"}>
     {voiceStatus==="speaking"?"■ Stop audio":"▶ Tap to hear"}
    </button>
    {activated&&<button type="button" className="hsIntroMic" onClick={()=>startIntake()}
      aria-pressed={entryListening==="listening"}
      aria-label={entryListening==="listening"?"Stop listening for interruptions":"Listen for a question or interruption"}>
      {entryListening==="listening"?"■ Listening":"🎙 Listen"}
    </button>}
   </div>

   <div className="hsAccountHelpTrigger">
    <button type="button" onClick={()=>setAccountHelp(value=>!value)}
     aria-expanded={accountHelp} aria-controls="hsAccountHelp">
     Can't find your 1Muslim ID?
    </button>
   </div>
   {accountHelp&&<section id="hsAccountHelp" className="hsAccountHelp" aria-label="Recover your 1Muslim account">
    <strong>Let me help you find your account.</strong>
    <p>To recover access, I'll need your 1Muslim ID or registered email. I cannot identify you from a voice sample or Shahada alone.</p>
    <button type="button" className="hsHelpVoice" onClick={()=>{
     accountHelpIntent.current=true;
     if(!activated)beginPresentation();
     else{voicePlayer().prime();narrate(false,undefined,"I can help you recover your 1Muslim account. I need your 1Muslim ID or registered email. Please use secure recovery. Your Shahada is not a substitute for account ownership verification.")}
    }}>▶ Hear account recovery help</button>
    <div>
     <Link href="/search?auth=recover">Recover using my 1Muslim ID or email →</Link>
     <Link href="/support">Message the help team (sign-in required) →</Link>
    </div>
    <small>If you want to retake your Shahada, you can do that after signing in. Your declaration does not replace secure account verification. No account lookup or support message has been sent yet.</small>
   </section>}
   {interruptedWords&&<aside className="hsInterruptionCard" role="status" aria-live="polite">
    <span className="hsInterruptionKicker">HUDHUD IS LISTENING</span>
    <small>You said: “{interruptedWords}”</small>
    <strong>I hear you. Okay, but let me finish.</strong>
    <p>I have to explain the membership rates first. Then we can talk.</p>
   </aside>}
   <div className={"hsStage"+(phase==="offer"?" hsStageThree":"")} aria-live="off">
    {phase==="offer"?<div className="hsPriceTheater" role="img" aria-label="Floating three dimensional symbols for 1Muslim Lifetime, Unlocked HudHud, and 1Muslim Pro. No person is shown.">
      <div className="hsTheaterHalo" aria-hidden="true"/>
      <div className="hsTheaterRing hsTheaterRingOuter" aria-hidden="true"/>
      <div className="hsTheaterRing hsTheaterRingInner" aria-hidden="true"/>
      <div className="hsTheaterToken hsTheaterTokenShield" aria-hidden="true">
       <svg viewBox="0 0 100 110" fill="none" focusable="false"><path d="M50 6 91 22v33c0 25-17 42-41 50C26 97 9 80 9 55V22L50 6Z" fill="url(#hsShieldGrad)" stroke="#8acfae" strokeWidth="2"/><path d="M35 47v-8a15 15 0 0 1 30 0v8" stroke="#d7fbe4" strokeWidth="6" strokeLinecap="round"/><rect x="29" y="46" width="42" height="33" rx="8" fill="#e1fff0"/><circle cx="50" cy="60" r="5" fill="#12654a"/><path d="M50 63v6" stroke="#12654a" strokeWidth="4" strokeLinecap="round"/><defs><linearGradient id="hsShieldGrad" x1="10" y1="7" x2="88" y2="110"><stop stopColor="#a1eec6"/><stop offset="1" stopColor="#136448"/></linearGradient></defs></svg>
       <span>SECURITY</span>
      </div>
      <div className="hsTheaterToken hsTheaterTokenAI" aria-hidden="true"><div className="hsTheaterAIGlyph"><img src="/assets/hudhud-logo.PNG" alt="" aria-hidden="true"/><span className="hsTheaterLock" aria-hidden="true">🔒</span></div><span>HUDHUD</span></div>
      <div className="hsTheaterToken hsTheaterTokenPro" aria-hidden="true"><svg viewBox="0 0 100 100" fill="none" focusable="false"><path d="m50 5 10.5 29.5L91 36 67 55l8 31L50 69 25 86l8-31L9 36l30.5-1.5L50 5Z" fill="#e8c372" stroke="#fff7cf" strokeWidth="3"/><path d="m50 17 8 23 25 1-19 16 6 23-20-13-20 13 6-23-19-16 25-1 8-23Z" fill="#fff4bd"/></svg><span>PRO</span></div>
      <span className="hsTheaterBase" aria-hidden="true"/>
      <span className="hsTheaterBadge">1MUSLIM / HUDHUD</span>
     </div>:<div className={"hsStagePerspective"+(showRefusalVerses?" hsStagePerspectiveVerses":"")}>
     <div className="hsStageShadow" aria-hidden="true"/>
     <div className="hsPhoto" key={visibleFrame.asset} style={{"--hsImage":"url('"+visibleFrame.asset+"')"} as CSSProperties} aria-label={visibleFrame.name}>
      <div className="hsPhotoGlass"><span>{visibleFrame.tag}</span><strong>{visibleFrame.name}</strong><small>{visibleFrame.detail}</small></div>
     </div>
     {showRefusalVerses?<div className="hsRefusalVerses" aria-label="Two Qur’an verses for reflection after declining the optional payment">
      <article className="hsRefusalVerse" aria-label="Surah Al-Furqan 25:30">
       <span className="hsQuranKicker">THE QUR’AN • 25:30</span>
       <div className="hsQuranArabic" lang="ar" dir="rtl">وَقَالَ الرَّسُولُ يَا رَبِّ إِنَّ قَوْمِي اتَّخَذُوا هَٰذَا الْقُرْآنَ مَهْجُورًا</div>
       <p>“O my Lord, indeed my people have taken this Qur’an as [a thing] abandoned.”</p>
       <small>Sahih International · Al-Furqan 25:30</small>
      </article>
      <article className="hsRefusalVerse hsRefusalVerseEase" aria-label="Surah Ash-Sharh 94:5 to 6">
       <span className="hsQuranKicker">THE QUR’AN • 94:5–6</span>
       <div className="hsQuranArabic" lang="ar" dir="rtl">فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا</div>
       <p>“For indeed, with hardship [will be] ease. Indeed, with hardship [will be] ease.”</p>
       <small>Sahih International · Ash-Sharh 94:5–6</small>
      </article>
      <p className="hsRefusalClarifier">Shared for reflection, not as a judgment about payment. Choosing not to pay is not abandoning the Qur’an.</p>
     </div>:<div className="hsQuran" aria-label="Qur'an verse 25:30">
      <span className="hsQuranKicker">THE QUR’AN • 25:30</span>
      <div className="hsQuranArabic" lang="ar" dir="rtl">وَقَالَ الرَّسُولُ يَا رَبِّ إِنَّ قَوْمِي اتَّخَذُوا هَٰذَا الْقُرْآنَ مَهْجُورًا</div>
      <p>“O my Lord, indeed my people have taken this Qur’an as [a thing] abandoned.”</p>
      <small>Excerpt of Sahih International translation · Al-Furqan 25:30</small>
     </div>}
    </div>}

    <div className="hsScript">
     <div className="hsHeadlineKicker"><i/>{scene.eyebrow}</div>
     <h1 key={phase+"headline"} className="hsHeadline">{scene.headline}</h1>
     <p key={phase+"body"} className="hsScriptBody">{scene.body}</p>
     <div className="hsSaid" aria-live="polite"><span>HUDHUD SAYS</span><p key={phase+"spoken"}>{scene.spoken}</p></div>
    </div>
   </div>
   <div className="hsBottom">
    {phase==="intro"||phase==="interrupted"||phase==="warning"?<div className="hsLoading"><div><span/></div><p>Getting everything ready…</p><button type="button" onClick={()=>setPhase("offer")}>Skip introduction →</button></div>:null}
    {phase==="offer"&&<div className="hsOffer" role="group" aria-label="1Muslim Lifetime, Unlocked, and Pro membership options">
     <div className="hsSponsorFocus" aria-label="Lifetime sponsorship selector">
      <span className="hsSponsorGlow hsSponsorGlowOne" aria-hidden="true"/>
      <span className="hsSponsorGlow hsSponsorGlowTwo" aria-hidden="true"/>
      <div className="hsSponsorHeroHead">
       <span className="hsSponsorEyebrow"><i/> SHARE THE ACCESS</span>
       <span className="hsSponsorRate">$1 / PERSON · FOR LIFE</span>
      </div>
      <h2>How many Muslims would you like to sponsor <em>for life?</em></h2>
      <p>One dollar per person. One time. No complicated choices.</p>
      <div className="hsSponsorScene" aria-hidden="true">
       <div className="hsCommunityVisual">
        {Array.from({length:sponsorCount},(_,index)=><span key={index} className={"hsCommunityPerson"+(index<extra?" hsCommunityPersonActive":"")} style={{"--person-index":index} as CSSProperties}><i/><b/></span>)}
       </div>
       {extra>12&&<span className="hsCommunityOverflow">+{(extra-12).toLocaleString("en-US")} more</span>}
       {extra===0&&<span className="hsCommunityHint">One community. Every person counts.</span>}
      </div>
      <div className="hsSponsorControls">
       <div className="hsSponsorCounter" aria-live="polite" aria-atomic="true"><strong key={extra}>{extra.toLocaleString("en-US")}</strong><span>Muslims sponsored</span></div>
       <div className="hsSponsorActions" role="group" aria-label="Adjust Muslims sponsored">
        <button type="button" className="hsSponsorMinus" onClick={()=>changeSponsors(-1)} disabled={extra===0} aria-label="Sponsor one fewer person">−</button>
        <button type="button" className="hsSponsorAdd" onClick={()=>changeSponsors(1)} aria-label="Sponsor one more Muslim">+1</button>
        <button type="button" className="hsSponsorAdd" onClick={()=>changeSponsors(5)} aria-label="Sponsor five more Muslims">+5</button>
        <button type="button" className="hsSponsorAdd" onClick={()=>changeSponsors(10)} aria-label="Sponsor ten more Muslims">+10</button>
       </div>
      </div>
      <div className="hsSponsorBottom">
       <span><b>{price(extra)}</b> sponsorship · one-time</span>
       <button type="button" onClick={()=>setExtra(0)} disabled={extra===0}>Just me</button>
       <details className="hsSponsorMore"><summary>More amounts</summary><div>{EXTRAS.map(n=><button type="button" key={n} onClick={()=>setExtra(n)} aria-label={"Sponsor "+n.toLocaleString("en-US")+" Muslims"}>+{n.toLocaleString("en-US")}</button>)}</div></details>
      </div>
     </div>
     <div className="hsRateCards" role="group" aria-label="Three 1Muslim membership price cards">
      <button type="button" className={"hsRateCard hsRateLifetime"+(chosenTier==="security"?" hsHudHudPlanSelected":"")}
       onClick={()=>{setChosenTier("security");setOptionalPlan("none")}} aria-pressed={chosenTier==="security"}
       aria-label="Choose one dollar lifetime Security Access">
       <div className="hsRateHeading"><span className="hsRateGlyph hsRateGlyphLifetime" aria-hidden="true">♢</span><strong>1MUSLIM LIFETIME</strong><span className="hsRateBadge">BASE</span></div>
       <div className="hsRateAmount"><strong>{price(ONE_MUSLIM_LIFETIME_DOLLARS)}</strong><span>ONE TIME<br/>FOR LIFE</span></div>
       <p>Lifetime basic access</p>
       <small>Your membership · Optional sponsorship above</small>
      </button>
      <button type="button" className={"hsRateCard hsHudHudPlan hsRateUnlocked"+(optionalPlan==="unlocked"?" hsHudHudPlanSelected":"")} onClick={()=>{setOptionalPlan("unlocked");setChosenTier("unlocked")}} aria-pressed={chosenTier==="unlocked"} aria-label="Select optional 1Muslim Unlocked for $15.99 per month">
       <span className="hsRateHeading"><span className="hsRateGlyph hsHudHudPlanGlyphAI" aria-hidden="true">H</span><strong>1MUSLIM UNLOCKED</strong><span className="hsRateBadge hsRateCheck" aria-hidden="true">{optionalPlan==="unlocked"?"✓":"+"}</span></span>
       <span className="hsRateAmount"><strong>{price(UNLOCKED_MONTHLY_DOLLARS)}</strong><span>PER<br/>MONTH</span></span>
       <span className="hsRateDescription">Extra HudHud requests and submissions</span>
       <small>Optional monthly subscription</small>
      </button>
      <button type="button" className={"hsRateCard hsHudHudPlan hsProPlan hsRateBusiness"+(optionalPlan==="pro"?" hsHudHudPlanSelected":"")} onClick={()=>{setOptionalPlan("pro");setChosenTier("pro")}} aria-pressed={chosenTier==="pro"} aria-label="Select optional 1Muslim Pro for $100 per year">
       <span className="hsRateHeading"><span className="hsRateGlyph hsHudHudPlanGlyphPro" aria-hidden="true">✦</span><strong>1MUSLIM PRO</strong><span className="hsRateBadge hsRateCheck" aria-hidden="true">{optionalPlan==="pro"?"✓":"+"}</span></span>
       <span className="hsRateAmount"><strong>{price(PRO_ANNUAL_DOLLARS)}</strong><span>PER<br/>YEAR</span></span>
       <span className="hsRateDescription">Annual premium membership</span>
       <small>Optional yearly subscription</small>
      </button>
     </div>
     <div className="hsPriceSummary" aria-live="polite">
      <span>{extra?"You + "+extra.toLocaleString("en-US")+" sponsored":"Just you"} · lifetime</span>
      <strong>{price(lifetimeTotal)}</strong>
      <small>{optionalPlan==="unlocked"?"Plus "+price(UNLOCKED_MONTHLY_DOLLARS)+"/month for Unlocked":optionalPlan==="pro"?"Plus "+price(PRO_ANNUAL_DOLLARS)+"/year for 1Muslim Pro":"Optional plans billed separately"}</small>
      <small>No payment is collected on this screen</small>
     </div>
     <div className="hsMembershipGuidance" role="status">
       <strong>{chosenTier==="security"?"Security Access · $1 for life":
        chosenTier==="unlocked"?"Unlocked · $15.99 per month":"Pro · $100 per year"}</strong>
       <p>{memberStatus==="member"
        ?"You are signed in. If you already paid, you can continue without purchasing again."
        :"Already paid? Sign in to the account you used, and stay signed in. Your membership can be verified without paying twice."}</p>
       {memberStatus!=="member"&&<Link href="/search?auth=signin" className="hsMemberSignIn"
        onClick={()=>stopSpeech()}>Already paid? Sign in →</Link>}
       {memberStatus==="member"&&<button type="button" className="hsMemberSignIn" onClick={()=>onExit?.()}>
        Continue as signed-in member →</button>}
       <small>Choosing a rate does not charge you. Secure checkout for the new rates is not connected here yet.</small>
      </div>
      <div className="hsOfferActions">
      <button className="hsGreen" type="button" onClick={enter}><span className="hsCircle">↗</span> Continue to 1Muslim</button>
      <button className="hsDecline" type="button" onClick={decline}>No thanks <small>{noThanks}/3</small></button>
     </div>
     {noThanks>0&&<p className="hsDeclineNote" role="status">{noThanks<3?"You can continue without paying. Your choice is respected.":""}</p>}
     <p className="hsDisclaimer">Choose a membership, or sign in if you already paid. Selecting a card does not make a purchase.</p>
    </div>}
    {phase==="reason"&&<div className="hsReason">
     <label htmlFor="hsFeedback">Would you like to share why? <span>(optional)</span></label>
     <textarea id="hsFeedback" value={feedback} maxLength={240} onChange={e=>setFeedback(e.target.value)} placeholder="You can tell us, or continue without answering…" rows={2}/>
     <p>{feedback.trim().length?feedback.trim().length+" / 10 suggested characters":"Nothing entered"} · Your response is not submitted, saved, or attached to your profile.</p>
     <div><button type="button" className="hsGreen" onClick={enter}>Continue to One Muslim →</button><button type="button" className="hsDecline" onClick={enter}>Skip question</button></div>
    </div>}
    {unlocked&&<div className="hsUnlocked">
      <div className="hsUnlockedTick" aria-hidden="true">✓</div>
      <strong>Welcome to 1Muslim.Live.</strong>
      <p>Explore HudHud AI Search, Qur’an learning, or DeepWatch.</p>
      <div><Link className="hsGreen" href="/search" onClick={event=>{if(onExit){event.preventDefault();onExit()}}}>Open Search Home →</Link><Link className="hsDecline" href="/deepwatch">Explore DeepWatch →</Link></div>
      <p className="hsDisclaimer">Take your time. Your choice to continue is yours.</p>
     </div>}
   </div>
  </div>
  <div className="hsFooter"><span>1MUSLIM.LIVE · POWERED BY HUDHUD AI</span><div><button type="button" onClick={()=>setPaused(v=>!v)} aria-pressed={paused}>{paused?"Play background visuals":"Pause background visuals"}</button><span>NO PAYMENT COLLECTED HERE</span></div></div>
 </div>;
}
