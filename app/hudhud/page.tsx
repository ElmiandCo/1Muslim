"use client";
import {hudHudLiveColorCue} from "../lib/hudhud-live-color-intent";
import HudHudLiveColorStage from "../components/HudHudLiveColorStage";
import "./hudhud.css";
import "./hudhud-voice-cascade.css";
import "./hudhud-immersive.css";
import AnimatedMuslimBrand from "../components/AnimatedMuslimBrand";
import HudHudFocusStage,{type HudHudLine,type HudHudStoryboardPlayback} from "./HudHudFocusStage";
import {readAccountHistory,HUDHUD_HISTORY_NOTICE} from "../lib/hudhud-account-history";
import HudHudImageStudio,{HudHudCreatedImageCard,type HudHudCreatedImage} from "../components/HudHudImageStudio";
import HudHudHeardReview,{useHudHudHeardReview} from "../components/HudHudHeardReview";
import {hudHudExplicitImageRequest} from "../lib/hudhud-image-creation";
import HomeHudHudAccessGate from "../search/HomeHudHudAccessGate";
import {buildHudHudStoryboard,storySceneHoldMs,approximateStoryWordChar,requestedIllustratedVerseKey} from "../lib/hudhud-storyboard";
import {parseHudHudPointCommand,hudHudReviewSceneIndex} from "../lib/hudhud-presenter-plan";
import {HUDHUD_VOICE_INPUT_EVENT} from "../lib/hudhud-photo-dismiss";
import {normalizeSpokenHudHudQuestion} from "../lib/hudhud-speech";
import {hudHudQuietInterrupt,hudHudVoiceSlideStep,hudHudVoiceSearchQuery} from "../lib/hudhud-voice-turn";
import {HUDHUD_MAX_INPUT_CHARS,HUDHUD_MAX_INPUT_WORDS,HUDHUD_ACK_DELAY_MS,hudHudWordCount,limitHudHudInput,chooseHudHudThinkingAck,hudHudComposerHeight} from "../lib/hudhud-conversation-flow";
import {createHudHudAiVoicePlayer} from "../lib/hudhud-ai-voice-player";
import {HUDHUD_VOICE_SPEEDS} from "../lib/hudhud-voice-speed";
import {useHudHudVoiceSpeed} from "../lib/use-hudhud-voice-speed";
import {isHudHudDirectTypingKey} from "../lib/hudhud-desktop-typing";
import {announceHudHudAnswerMoment} from "../lib/hudhud-answer-moment";
import {hudHudRevisionIntent,hudHudExplicitStyle,hudHudBackchannelCue} from "../lib/hudhud-interaction-intelligence";
import {useHudHudBargeIn} from "../lib/use-hudhud-barge-in";
import {hudHudVoiceEnabled,setHudHudVoiceEnabled,firstHudHudMuteNotice} from "../lib/hudhud-voice-preference";
import {getHudHudTopWebResult} from "../lib/hudhud-top-web";
import {createClient} from "../../utils/supabase/client";
import {parseHudHudLocalAction} from "../lib/hudhud-member-actions";
import {pulseCommand,stagePulseHandoff} from "../lib/pulse";
import {parseHudHudDirectorDirective} from "../lib/hudhud-director-commands";
import {loadHudHudOwnAvatar} from "../lib/hudhud-own-avatar-client";
import {readHudHudTabHistory,writeHudHudTabHistory,clearHudHudTabHistory,isHudHudOpenSelectedWebsiteCommand,isSafeHudHudWebsiteUrl} from "../lib/hudhud-tab-history";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {hudHudSafeExitHref,rememberHudHudExit,HUDHUD_EXIT_HOME} from "../lib/hudhud-safe-exit";
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type FormEvent} from "react";

type Line=HudHudLine;
type Session={id:string;title:string;lines:Line[]};
type RecognitionEvent={results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>} ;
type Recognition={lang:string;interimResults:boolean;continuous:boolean;onresult:((event:RecognitionEvent)=>void)|null;onerror:((event:{error:string})=>void)|null;onend:(()=>void)|null;start:()=>void;stop:()=>void;abort:()=>void};
type RecognitionWindow=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
const destinations=[
 {href:"/search",label:"Search 1Muslim",symbol:"⌕"},
 {href:"/quran-library",label:"Qur’an Library",symbol:"۞"},
 {href:"/widget-tools/prayer",label:"Prayer",symbol:"◷"},
 {href:"/profile",label:"My Profile",symbol:"◉"}
];

/** Three independent compositing planes: ambient CSS particles and light
 * behind the response, actual source-backed images in HudHudFocusStage, and
 * readable narration/controls on top. There is no network/RAF dependency. */
const HUDHUD_PARTICLE_POINTS=[
 [9,18,2,0],[25,36,3,1],[76,19,2,2],[91,42,4,3],
 [17,67,2,4],[81,70,3,5],[42,12,2,6],[60,31,3,7],
 [35,75,2,8],[69,83,2,9],[52,55,4,10],[12,88,2,11],
 [88,12,3,12],[29,53,2,13],[73,51,3,14],[50,90,2,15],
] as const;
function HudHudPresentationAtmosphere(){
 return <div className="hudPresentationAtmosphere" aria-hidden="true">
  <span className="hudPresentationAura"/>
  <span className="hudPresentationOrbit"/>
  <span className="hudPresentationWave hudPresentationWaveFar"/>
  <span className="hudPresentationWave hudPresentationWaveNear"/>
  <span className="hudPresentationParticles">
   {HUDHUD_PARTICLE_POINTS.map(([left,top,size,index])=><i key={index} style={{
    left:left+"%",top:top+"%",width:size+"px",height:size+"px",
    animationDelay:"-"+(index*1.4)+"s",
    animationDuration:(7+index%5)+"s",
   }} />)}
  </span>
 </div>;
}

/** The welcome presents typography only. Ambient particles and waves live
 * in a separate background plane; real answers draw above them. */
function HudHudWelcome(){
 return <div className="hudWelcome" aria-label="HudHud — your intelligent assistant">
  <img className="hudWelcomeBird" src="/assets/hudhud-logo.PNG" alt="HudHud white and purple bird" loading="eager"/>
  <h1>HudHud</h1>
  <p>YOUR INTELLIGENT ASSISTANT</p>
  <span className="hudWelcomePulse" aria-hidden="true"/>

 </div>;
}

function Glyph({name}:{name:"menu"|"settings"|"mic"|"plus"|"close"|"send"|"new"|"back"}){
 const paths={
  menu:<><path d="M5 7h14M5 15h9"/></>,
  settings:<><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="#fff"/><circle cx="16" cy="17" r="3" fill="#fff"/></>,
  mic:<><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/></>,
  plus:<path d="M12 4v16M4 12h16"/>,
  close:<path d="M5 5l14 14M19 5 5 19"/>,
  send:<path d="M12 19V5m-6 6 6-6 6 6"/>,
  new:<><path d="M5 17V5h12M9 19h10V9"/><path d="M14 4h6v6"/></>,
  back:<path d="m15 5-7 7 7 7"/>
 };
 return <svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function HudHudPageInner(){
 const router=useRouter();
 // Even Safari's native Back gesture should return to a usable Search Home,
 // not re-trigger the mandatory intro that sent the visitor here.
 useEffect(()=>{try{sessionStorage.setItem("1muslim:hudhud:exit-bypass","1")}catch{}},[]);
 const [sessions,setSessions]=useState<Session[]>([{id:"first",title:"New chat",lines:[]}]);
 const [activeId,setActiveId]=useState("first");
 const [draft,setDraft]=useState("");
 const {liveTranscript,setLiveTranscript,heardTurns,rememberHeard}=useHudHudHeardReview();
 const [thinkingText,setThinkingText]=useState("");
 const [busy,setBusy]=useState(false);
 const [revisionPending,setRevisionPending]=useState(false);
 const [imageStudioPrompt,setImageStudioPrompt]=useState<string|null>(null);
 const [createdImage,setCreatedImage]=useState<HudHudCreatedImage|null>(null);
 const studioMicPausedBefore=useRef(false);
 const [hudhudAuthority,setHudhudAuthority]=useState<{mode:string|null;isOwner:boolean}>({mode:null,isOwner:false});
 useEffect(()=>{
  let live=true;
  const controller=new AbortController();
  void fetch("/api/admin/hudhud-director",{cache:"no-store",signal:controller.signal})
   .then(async response=>response.ok?await response.json() as {mode:string|null;isOwner:boolean}:null)
   .then(data=>{if(live&&data)setHudhudAuthority({mode:data.mode,isOwner:data.isOwner})})
   .catch(()=>{});
  return()=>{live=false;controller.abort()}
 },[]);
 const [error,setError]=useState("");
 useEffect(()=>{
  if(!error.startsWith("HudHud voice muted.")&&!error.startsWith("Microphone interrupted.")&&!error.startsWith("HudHud audio unavailable."))return;
  const timer=window.setTimeout(()=>setError(""),2000);
  return()=>window.clearTimeout(timer);
 },[error]);
 const [remaining,setRemaining]=useState<number|null>(null);
 const [unlocked,setUnlocked]=useState(false);
 const [listening,setListening]=useState(false);
 // Listening starts after microphone permission, as in the Shahada flow.
 // It can be paused at any time; mic audio is never stored by this page.
 const [autoListening,setAutoListening]=useState(true);
 useEffect(()=>{
  const read=()=>{try{const enabled=localStorage.getItem("1muslim:hudhud:auto-listen")!=="off";setAutoListening(enabled);if(!enabled)setMicPaused(true)}catch{}};
  read();window.addEventListener("1muslim:hudhud-mic-preference",read);window.addEventListener("storage",read);
  return()=>{window.removeEventListener("1muslim:hudhud-mic-preference",read);window.removeEventListener("storage",read)};
 },[]);
 const [micPaused,setMicPaused]=useState(false);
 const [speechPending,setSpeechPending]=useState(false);
 const [audioCooldown,setAudioCooldown]=useState(false);
 const [pageVisible,setPageVisible]=useState(true);
 const [micAccess,setMicAccess]=useState<"checking"|"granted"|"denied"|"needs-tap"|"unavailable">("checking");
 const firstConsentGreeting=useRef(false);
 const [menuOpen,setMenuOpen]=useState(false);
 const [settingsOpen,setSettingsOpen]=useState(false);
 const [actionsOpen,setActionsOpen]=useState(false);
 const [readAloud,setReadAloud]=useState(true);
 const [voiceSpeed,setVoiceSpeed]=useHudHudVoiceSpeed();
 const voicePlayer=useRef<ReturnType<typeof createHudHudAiVoicePlayer>|null>(null);
 const thinkingTimer=useRef<number|null>(null);
 const thinkingRun=useRef(0);
 const thinkingSpeech=useRef(false);
 const thinkingTurn=useRef(0);
 const clearThinkingAck=()=>{
  thinkingRun.current++;
  if(thinkingTimer.current!==null){window.clearTimeout(thinkingTimer.current);thinkingTimer.current=null}
  if(thinkingSpeech.current){voicePlayer.current?.stop();thinkingSpeech.current=false}
  setThinkingText("");
 };
 const beginThinkingAck=(message:string)=>{
  clearThinkingAck();
  const run=++thinkingRun.current;
  const text=chooseHudHudThinkingAck(message,thinkingTurn.current++);
  thinkingTimer.current=window.setTimeout(()=>{
   thinkingTimer.current=null;
   if(run!==thinkingRun.current||document.hidden)return;
   setThinkingText(text);
   // A fast response always wins. Muted users see a quiet thinking cue only.
   if(!readAloud||!hudHudVoiceEnabled())return;
   const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer());
   thinkingSpeech.current=true;
   void player.play(text,undefined,{rate:voiceSpeed}).finally(()=>{
    if(thinkingRun.current===run)thinkingSpeech.current=false;
   });
  },HUDHUD_ACK_DELAY_MS);
 };
 useEffect(()=>{
  const onHidden=()=>{if(document.hidden)clearThinkingAck()};
  document.addEventListener("visibilitychange",onHidden);
  return()=>{document.removeEventListener("visibilitychange",onHidden);clearThinkingAck()};
 // The callbacks only read refs and state setters, not captured chat messages.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 const lastVoiceReply=useRef<{text:string;sessionId:string;index:number}|null>(null);
 const [voiceNeedsTap,setVoiceNeedsTap]=useState(false);
 useEffect(()=>{
  const prime=()=>{if(hudHudVoiceEnabled()){const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer());player.prime()}};
  document.addEventListener("pointerdown",prime,{capture:true,passive:true});document.addEventListener("keydown",prime,{capture:true});
  return()=>{document.removeEventListener("pointerdown",prime,true);document.removeEventListener("keydown",prime,true);voicePlayer.current?.dispose();voicePlayer.current=null};
 },[]);
 const voiceEpoch=useRef(0);
 const audioCooldownTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>{
  const read=()=>setReadAloud(hudHudVoiceEnabled());
  read();window.addEventListener("1muslim:hudhud-voice-preference",read);
  window.addEventListener("storage",read);
  return()=>{window.removeEventListener("1muslim:hudhud-voice-preference",read);window.removeEventListener("storage",read)};
 },[]);
 const saveVoice= (next:boolean)=>{
  setReadAloud(next);
  setHudHudVoiceEnabled(next);
  if(!next&&firstHudHudMuteNotice())setError("HudHud voice muted. Tap the speaker to enable.");
  if(next)setError("");
  if(!next){clearThinkingAck();voiceEpoch.current++;voicePlayer.current?.stop();setSpeaking(false);setSpeakingAt(null);setSpeechPending(false);setVoiceNeedsTap(false)}
 };
 const [memoryEnabled,setMemoryEnabled]=useState(false);
 const [memorySignedIn,setMemorySignedIn]=useState(false);
 const [memoryPending,setMemoryPending]=useState(false);
 const [memoryNotice,setMemoryNotice]=useState("");
 const [speaking,setSpeaking]=useState(false);
 const [speakingAt,setSpeakingAt]=useState<{sessionId:string;index:number}|null>(null);
 const [speechChar,setSpeechChar]=useState(0);
 const [storyboard,setStoryboard]=useState<HudHudStoryboardPlayback|null>(null);
 const storyRun=useRef(0);
 const finishStoryWait=useRef<(()=>void)|null>(null);
 const [narrationPaused,setNarrationPaused]=useState(false);
 const narrationPausedRef=useRef(false);
 const narrationResumeGate=useRef<(()=>void)|null>(null);
 const [voiceBeat,setVoiceBeat]=useState(false);
 const voiceBeatTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [exiting,setExiting]=useState(false);
 const [touchStart,setTouchStart]=useState<{x:number;y:number}|null>(null);
 const immersiveGesture=useRef<{id:number;x:number;y:number;moved:boolean}|null>(null);
 const [focused,setFocused]=useState(false);
 const [queryContext,setQueryContext]=useState("");
 const [viewport,setViewport]=useState<{height:number;keyboardLift:number}|null>(null);
 const recognizer=useRef<Recognition|null>(null);
 const dictationSilence=useRef<ReturnType<typeof setTimeout>|null>(null);
 const micPermissionRequest=useRef(0);
 const input=useRef<HTMLTextAreaElement>(null);
 // Physical keyboard entry never needs an extra click or starts the microphone.
 useEffect(()=>{
  const desktop=()=>window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches;
  const frame=window.requestAnimationFrame(()=>{
   if(desktop()&&(document.activeElement===document.body||document.activeElement===document.documentElement))
    input.current?.focus({preventScroll:true});
  });
  const type=(event:KeyboardEvent)=>{
   if(!desktop()||document.hidden||!isHudHudDirectTypingKey(event))return;
   const target=event.target instanceof Element?event.target:null;
   if(target?.closest('input,textarea,select,button,a,[contenteditable],[role="dialog"]'))return;
   if(document.querySelector('[aria-modal="true"],.hudSettings[role="dialog"],.hudDrawerCover'))return;
   const composer=input.current;
   if(!composer||!composer.isConnected||!composer.getClientRects().length)return;
   event.preventDefault();
   setDraft(old=>limitHudHudInput(old+event.key));
   composer.focus({preventScroll:true});
  };
  document.addEventListener("keydown",type);
  return()=>{window.cancelAnimationFrame(frame);document.removeEventListener("keydown",type)};
 },[]);
 const [composerExpanded,setComposerExpanded]=useState(false);
 // Expand typed, pasted and live speech transcripts smoothly upward. Measure
 // after text changes, and again when the iPhone keyboard changes the usable
 // viewport. When the soft cap is reached, scroll inside the text field only.
 useLayoutEffect(()=>{
  const node=input.current;if(!node)return;
  node.style.height="auto";
  const contentHeight=node.scrollHeight;
  const height=hudHudComposerHeight(contentHeight,
   window.visualViewport?.height||window.innerHeight);
  node.style.height=height+"px";
  node.style.overflowY=contentHeight>height?"auto":"hidden";
  setComposerExpanded(height>62);
  // Preserve editing earlier paragraphs; auto-follow only while appending.
  if(contentHeight>height&&node.selectionStart===node.value.length)
   node.scrollTop=node.scrollHeight;
 },[draft,viewport?.keyboardLift,viewport?.height]);
 const voiceTranscript=useRef("");
 const askRef=useRef<(message:string)=>void>(()=>{});
 const originRef=useRef("/search");
 const safeReturn=hudHudSafeExitHref;
 const current=sessions.find(x=>x.id===activeId)||sessions[0];
 const lines=current.lines;
 const exhausted=remaining===0;
 const [tabHistoryReady,setTabHistoryReady]=useState(false);
 const tabOwnerRef=useRef("");
 // Per-tab return history is separate from opt-in, server-backed account memory.
 // Wait for verified auth identity before reading/writing so another account
 // (or a guest) cannot inherit somebody else's conversation.
 useEffect(()=>{
  let mounted=true;
  const client=createClient();
  const restore=(owner:string)=>{
   if(!mounted)return;
   tabOwnerRef.current=owner;
   const saved=readHudHudTabHistory(window.sessionStorage,owner);
   const explicitSession=new URLSearchParams(window.location.search).has("session");
   if(saved&&!explicitSession){setSessions(saved.sessions);setActiveId(saved.activeId)}
   setTabHistoryReady(true);
  };
  void client.auth.getUser().then(({data:{user}})=>restore(user?.id||"guest"))
   .catch(()=>restore("guest"));
  const {data:{subscription}}=client.auth.onAuthStateChange((event,session)=>{
   if(!mounted||!tabOwnerRef.current)return;
   if(event==="SIGNED_OUT"){
    clearHudHudTabHistory(window.sessionStorage);
    tabOwnerRef.current="guest";
    setSessions([{id:"first",title:"New chat",lines:[]}]);setActiveId("first");
   }else if(event==="SIGNED_IN"&&session?.user?.id&&session.user.id!==tabOwnerRef.current){
    clearHudHudTabHistory(window.sessionStorage);
    tabOwnerRef.current=session.user.id;
    setSessions([{id:"first",title:"New chat",lines:[]}]);setActiveId("first");
   }
  });
  return()=>{mounted=false;subscription.unsubscribe()};
 },[]);
 const saveTabNow=()=>{
  if(tabHistoryReady&&tabOwnerRef.current)
   writeHudHudTabHistory(window.sessionStorage,tabOwnerRef.current,{sessions,activeId});
 };
 useEffect(()=>{
  if(!tabHistoryReady)return;
  const timer=window.setTimeout(()=>{
   if(tabOwnerRef.current)writeHudHudTabHistory(window.sessionStorage,tabOwnerRef.current,{sessions,activeId});
  },80);
  return()=>window.clearTimeout(timer);
 },[sessions,activeId,tabHistoryReady]);

 const memorySave=useCallback(async(session:Session)=>{
  const owner=tabOwnerRef.current;if(!owner||owner==="guest")return;
  const response=await fetch("/api/hudhud/memory",{method:"POST",headers:{"Content-Type":"application/json","x-hudhud-owner":owner},
   body:JSON.stringify({action:"save",id:session.id,title:session.title,lines:session.lines.slice(-40)})});
  if(!response.ok)throw Error("Could not save this conversation");
 },[]);
 useEffect(()=>{
  const controller=new AbortController();
  void readAccountHistory(controller.signal)
   .then(data=>{
     if(controller.signal.aborted)return;
     setMemorySignedIn(data.signedIn===true);
     setMemoryEnabled(data.enabled===true);
     const selectedSession=new URLSearchParams(window.location.search).get("session");
     if(Array.isArray(data.sessions)&&data.sessions.length>0&&(data.enabled===true||Boolean(selectedSession))){
       const saved:Session[]=data.sessions.filter((row:unknown):row is Session=>{
         if(!row||typeof row!=="object")return false;
         const r=row as Partial<Session>;
         return typeof r.id==="string"&&typeof r.title==="string"&&Array.isArray(r.lines);
       });
       const selected=saved.find(item=>item.id===selectedSession);
       if(saved.length&&(data.enabled===true||selected)){
         setSessions(old=>old.length===1&&old[0].lines.length===0?saved:old);
         setActiveId(old=>old==="first"?(selected?.id||saved[0].id):old);
       }
     }
   }).catch(()=>{if(!controller.signal.aborted)setMemoryNotice("Account memory is temporarily unavailable.")});
  return()=>controller.abort();
 },[]);
 const updateMemory=async(enabled:boolean)=>{
  if(!memorySignedIn){setMemoryNotice("Sign in to save your conversations.");return}
  setMemoryPending(true);setMemoryNotice("");
  try{
   const response=await fetch("/api/hudhud/memory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"preference",enabled})});
   if(!response.ok)throw Error("Could not change memory preference");
   setMemoryEnabled(enabled);window.dispatchEvent(new Event("1muslim:hudhud:history-preference"));
   if(enabled){
     setMemoryNotice("Your account will remember conversations.");
   }else setMemoryNotice("Memory paused. Saved chats remain until cleared.");
  }catch{setMemoryNotice("Could not update memory. Please try again.")}
  finally{setMemoryPending(false)}
 };
 const clearMemory=async()=>{
  if(!window.confirm("Delete all saved HudHud chats? This cannot be undone."))return;
  setMemoryPending(true);setMemoryNotice("");
  try{
   const response=await fetch("/api/hudhud/memory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"clear"})});
   if(!response.ok)throw Error("Could not delete saved history");
   setMemoryEnabled(false);window.dispatchEvent(new Event("1muslim:hudhud:history-preference"));
   clearHudHudTabHistory(window.sessionStorage);
   const id="chat-"+Date.now();setSessions([{id,title:"New chat",lines:[]}]);setActiveId(id);
   setMemoryNotice("Saved conversations deleted. Memory is off.");
  }catch{setMemoryNotice("Could not delete saved chats. Please try again.")}
  finally{setMemoryPending(false)}
 };
 const requestMicrophonePermission=useCallback(async()=>{
  // Ask for microphone permission on entry, just like Shahada. Recognition
  // starts only after browser permission; no raw microphone audio is saved.
  // On restrictive iOS browsers the user can use the mic button.
  const request=++micPermissionRequest.current;
  if(!navigator.mediaDevices?.getUserMedia){setMicAccess("unavailable");return}
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:true});
   stream.getTracks().forEach(track=>track.stop());
   if(request===micPermissionRequest.current)setMicAccess("granted");
  }catch(caught){
   if(request!==micPermissionRequest.current)return;
   const name=caught instanceof Error?caught.name:"";
   setMicAccess(name==="NotAllowedError"||name==="PermissionDeniedError"?"denied":"needs-tap");
  }
 },[]);
 useEffect(()=>{
  if(localStorage.getItem("1muslim:hudhud:auto-listen")!=="off")void requestMicrophonePermission();
  return()=>{micPermissionRequest.current+=1};
 },[requestMicrophonePermission]);
 // One short, permission-aware greeting. Never request speech audio before
 // the visitor authorizes the mic, and never replay it on recognition reconnects.
 useEffect(()=>{
  if(firstConsentGreeting.current||micAccess!=="granted"||!autoListening||micPaused||!pageVisible)return;
  firstConsentGreeting.current=true;
  if(!readAloud||!hudHudVoiceEnabled())return;
  setSpeechPending(true);
  const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer());
  void player.play("Assalamu alaikum.").catch(()=>false).finally(()=>{
   setSpeechPending(false);
  });
 },[micAccess,autoListening,micPaused,pageVisible,readAloud]);
 const stopVoice=useCallback((abort=false)=>{
  if(dictationSilence.current){clearTimeout(dictationSilence.current);dictationSilence.current=null}
  const rec=recognizer.current;
  recognizer.current=null;
  if(rec){rec.onend=null;rec.onerror=null;rec.onresult=null;try{if(abort)rec.abort();else rec.stop()}catch{}}
  setListening(false);
 },[]);
 const cancelStoryboard=(resumeMic=false)=>{
  storyRun.current++;
  narrationPausedRef.current=false;setNarrationPaused(false);
  narrationResumeGate.current?.();narrationResumeGate.current=null;
  finishStoryWait.current?.();finishStoryWait.current=null;
  voiceEpoch.current++;voicePlayer.current?.stop();
  setSpeaking(false);setSpeakingAt(null);setSpeechPending(false);setVoiceBeat(false);
  setStoryboard(current=>current?{...current,activeChar:-1,playing:false}:current);
  if(resumeMic){
   setMicPaused(false);setAudioCooldown(true);
   if(audioCooldownTimer.current)clearTimeout(audioCooldownTimer.current);
   audioCooldownTimer.current=setTimeout(()=>setAudioCooldown(false),1400);
  }
 };
 const untilResumed=()=>narrationPausedRef.current?new Promise<void>(resolve=>{narrationResumeGate.current=resolve}):Promise.resolve();
 const waitForStory=async(ms:number)=>{
  let remaining=ms;
  while(remaining>0){
   await untilResumed();
   const start=performance.now(),slice=Math.min(remaining,160);
   await new Promise<void>(resolve=>{
    const timer=window.setTimeout(()=>{finishStoryWait.current=null;resolve()},slice);
    finishStoryWait.current=()=>{clearTimeout(timer);finishStoryWait.current=null;resolve()};
   });
   remaining-=Math.max(0,performance.now()-start);
  }
 };
 /** One scene per spoken clip. The next scene appears only after the current
  * audio really ends; muted/blocked playback uses deliberate reading holds. */
 const playHudHudStoryboard=async(line:Line,target:{sessionId:string;index:number},voiceOn:boolean,startAt=0)=>{
  cancelStoryboard();
  const scenes=buildHudHudStoryboard(line);
  if(!scenes.length)return;
  const first=Math.max(0,Math.min(scenes.length-1,startAt));
  const run=++storyRun.current;
  setStoryboard({...target,sceneIndex:first,activeChar:-1,playing:true});
  setVoiceNeedsTap(false);
  let audible=voiceOn&&hudHudVoiceEnabled();
  if(audible){stopVoice(true);setSpeechPending(true);setSpeaking(false)}
  for(let index=first;index<scenes.length;index++){
   await untilResumed();
   if(storyRun.current!==run||document.hidden)return;
   const scene=scenes[index];
   if(audible)setSpeechPending(true);
   setStoryboard({...target,sceneIndex:index,activeChar:-1,playing:true});
   // Photo expansion can be intentionally quiet, without an empty TTS
   // request, failure warning, or unnecessary transition sound.
   if(!scene.narration.trim()){
    setSpeechPending(false);
    await waitForStory(storySceneHoldMs(scene));
    continue;
   }
   // Silent transitions keep the presentation moving without masking speech.
   if(audible){
    // Hold the mic gate between scenes while the next clip is generated.
    setSpeechPending(true);
    const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer());
    let sawNativeBoundary=false;
    let started=false;
    const played=await player.play(scene.narration,()=>{
     if(storyRun.current!==run)return;
     started=true;setSpeechPending(false);setSpeaking(true);setSpeakingAt(target);
    },{
     rate:voiceSpeed,
     onBoundary:char=>{
      if(storyRun.current!==run||narrationPausedRef.current)return;
      sawNativeBoundary=true;
      setStoryboard({...target,sceneIndex:index,activeChar:char,playing:true});
     },
     onProgress:(elapsed,duration)=>{
      if(storyRun.current!==run||sawNativeBoundary||narrationPausedRef.current)return;
      setStoryboard({...target,sceneIndex:index,
       activeChar:approximateStoryWordChar(scene.narration,elapsed,duration),playing:true});
     }
    });
    if(storyRun.current!==run)return;
    await untilResumed();
    if(storyRun.current!==run)return;
    if(played){
     setStoryboard({...target,sceneIndex:index,activeChar:scene.narration.length,playing:true});
     await waitForStory(220);
     if(storyRun.current!==run)return;
    }
    setSpeaking(false);setSpeakingAt(null);
    if(!played){
     audible=false;
     setSpeechPending(false);
     if(hudHudVoiceEnabled()){
      setVoiceNeedsTap(true);
      setError(started?"Audio was interrupted. Tap to replay HudHud.":"Tap to hear HudHud. Check iPhone media volume.");
     }
    }
   }
   // Each visual scene remains readable with sound off, unavailable,
   // interrupted or without word-boundary events (notably iOS).
   if(!audible){
    setSpeechPending(false);setSpeaking(false);
    await waitForStory(storySceneHoldMs(scene));
   }
  }
  if(storyRun.current!==run)return;
  await untilResumed();
  if(storyRun.current!==run)return;
  finishStoryWait.current=null;
  setStoryboard({...target,sceneIndex:scenes.length-1,activeChar:-1,playing:false});
  setSpeaking(false);setSpeakingAt(null);setSpeechPending(false);setVoiceBeat(false);
  if(voiceOn){
   setAudioCooldown(true);
   if(audioCooldownTimer.current)clearTimeout(audioCooldownTimer.current);
   audioCooldownTimer.current=setTimeout(()=>setAudioCooldown(false),1400);
  }
 };
 const toggleNarration=()=>{
  if(!storyboard)return;
  if(narrationPausedRef.current){
   narrationPausedRef.current=false;setNarrationPaused(false);
   const wake=narrationResumeGate.current;narrationResumeGate.current=null;wake?.();
   void voicePlayer.current?.resume();
   setStoryboard(current=>current?{...current,playing:true}:current);
   setSpeaking(true);setSpeakingAt({sessionId:storyboard.sessionId,index:storyboard.index});
   return;
  }
  if(storyboard.playing){
   narrationPausedRef.current=true;setNarrationPaused(true);
   voicePlayer.current?.pause();
   setSpeaking(false);setSpeakingAt(null);
   setStoryboard(current=>current?{...current,playing:false}:current);
   return;
  }
  const line=lines[storyboard.index];
  if(line?.role==="assistant")void playHudHudStoryboard(line,{sessionId:storyboard.sessionId,index:storyboard.index},readAloud,storyboard.sceneIndex);
 };
 useEffect(()=>{
  const controller=new AbortController();
  const params=new URLSearchParams(window.location.search);
  const incomingQuestion=limitHudHudInput((params.get("q")||"").trim());
  setQueryContext(incomingQuestion.slice(0,90));
  if(incomingQuestion)setDraft(incomingQuestion);
  if(params.get("settings")==="1")setSettingsOpen(true);
  let referring="/search";
  try{const url=new URL(document.referrer);if(url.origin===window.location.origin)referring=url.pathname+url.search}catch{}
  let remembered="";
  try{remembered=sessionStorage.getItem("1muslim:hudhud:return")||""}catch{}
  const source=params.get("from")||remembered||referring;
  originRef.current=safeReturn(source);
  void fetch("/api/discover/ask",{cache:"no-store",signal:controller.signal})
   .then(async res=>{const data=await res.json();if(!res.ok)throw Error(data.error||"HudHud is unavailable");return data})
   .then(data=>{if(!controller.signal.aborted){setRemaining(typeof data.remaining==="number"?data.remaining:null);setUnlocked(Boolean(data.unlocked))}})
   .catch(()=>{if(!controller.signal.aborted)setError("Could not check HudHud availability. You can try again.")});
  return()=>controller.abort();
 },[]);
 useEffect(()=>{
  // On iPhone Safari the keyboard shrinks visualViewport. Preserve the
  // full presentation layout and lift only the composer above the keyboard.
  const visual=window.visualViewport;
  let layoutHeight=window.innerHeight;
  let orientationTimer:number|null=null;
  const sync=()=>{
   const editing=document.activeElement===input.current;
   const occluded=visual?Math.max(0,Math.round(layoutHeight-visual.offsetTop-visual.height)):0;
   setViewport({height:layoutHeight,keyboardLift:editing&&occluded>=110?occluded:0});
  };
  const orient=()=>{
   if(orientationTimer!==null)window.clearTimeout(orientationTimer);
   orientationTimer=window.setTimeout(()=>{layoutHeight=window.innerHeight;sync()},260);
  };
  const focusChange=()=>window.requestAnimationFrame(sync);
  sync();
  visual?.addEventListener("resize",sync);
  visual?.addEventListener("scroll",sync);
  window.addEventListener("resize",sync);
  window.addEventListener("orientationchange",orient);
  document.addEventListener("focusin",focusChange);
  document.addEventListener("focusout",focusChange);
  return()=>{
   if(orientationTimer!==null)window.clearTimeout(orientationTimer);
   visual?.removeEventListener("resize",sync);
   visual?.removeEventListener("scroll",sync);
   window.removeEventListener("resize",sync);
   window.removeEventListener("orientationchange",orient);
   document.removeEventListener("focusin",focusChange);
   document.removeEventListener("focusout",focusChange);
  };
 },[]);
 useEffect(()=>{
  const onHidden=()=>{
   setPageVisible(!document.hidden);
   if(document.hidden){stopVoice(true);cancelStoryboard();}
  };
  const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape"){setMenuOpen(false);setSettingsOpen(false);setActionsOpen(false);stopVoice(true)}};
  document.addEventListener("visibilitychange",onHidden);window.addEventListener("keydown",onKey);
  return()=>{document.removeEventListener("visibilitychange",onHidden);window.removeEventListener("keydown",onKey);stopVoice(true);voiceEpoch.current++;voicePlayer.current?.stop();if(voiceBeatTimer.current)clearTimeout(voiceBeatTimer.current);if(audioCooldownTimer.current)clearTimeout(audioCooldownTimer.current)};
 },[stopVoice]);

 const newChat=()=>{
  if(busy)return;
  stopVoice(true);clearThinkingAck();cancelStoryboard();
  const id="chat-"+Date.now();
  setSessions(old=>[{id,title:"New chat",lines:[]},...old]);
  setActiveId(id);setDraft("");setError("");setMenuOpen(false);setActionsOpen(false);
  input.current?.focus();
 };
 const [colorCue,setColorCue]=useState<ReturnType<typeof hudHudLiveColorCue>>(null);
 const presentColor=(words:string)=>{
  const cue=hudHudLiveColorCue(words);
  if(!cue)return false;
  setColorCue(cue);setDraft("");setLiveTranscript("");return true;
 };
 const ask=async(event?:FormEvent,spokenMessage?:string)=>{
  event?.preventDefault();
  const message=limitHudHudInput((spokenMessage||draft).trim());if(!message||presentColor(message)||busy)return;
  setColorCue(null);
  const globalDirective=hudhudAuthority.mode==="director"?parseHudHudDirectorDirective(message):null;
  if(globalDirective){
   stopVoice(true);cancelStoryboard();setDraft("");
   router.push("/admin/hudhud-director?draft="+encodeURIComponent(globalDirective));return;
  }
  const requestedStyle=hudHudExplicitStyle(message);
  if(requestedStyle){
   stopVoice(true);cancelStoryboard();setDraft("");setError("");setBusy(true);
   try{
    const res=await fetch("/api/hudhud/context",{method:"POST",
     headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"set-style",style:requestedStyle})});
    const saved=await res.json();
    if(!res.ok||!saved.saved)throw Error(saved.error||"Could not save style");
    const answer="Got it. I'll use a "+requestedStyle+" style with you. You can change or clear that preference in HudHud Settings.";
    const line:Line={role:"assistant",content:answer};
    const target={sessionId:activeId,index:lines.length+1};
    setSessions(old=>old.map(s=>s.id===activeId?{...s,
     lines:[...s.lines,{role:"user",content:message} as Line,line].slice(-40)}:s));
    lastVoiceReply.current={text:answer,...target};
    void playHudHudStoryboard(line,target,readAloud);
   }catch(e){setError(e instanceof Error?e.message:"Could not save preference");setDraft(message)}
   finally{setBusy(false)}
   return;
  }
  const imageRequest=pulseCommand(message)==="/pulse?compose=1"?null:hudHudExplicitImageRequest(message);
  if(imageRequest){
   studioMicPausedBefore.current=micPaused;
   setMicPaused(true);clearThinkingAck();stopVoice(true);cancelStoryboard();
   setDraft("");setError("");setActionsOpen(false);setCreatedImage(null);
   setImageStudioPrompt(imageRequest.prompt);
   return;
  }
  setCreatedImage(null);
  const action=parseHudHudLocalAction(message);
  // Navigation is a deterministic first-party action, not a model response
  // and never an invented URL. Next's router avoids a full browser reload.
  if(action?.kind==="navigate"){
   stopVoice(true);cancelStoryboard();setMicPaused(true);
   saveTabNow();setDraft("");setError("");setActionsOpen(false);
   if(action.href==="/pulse?compose=1"&&stagePulseHandoff(message,true)){
    const before=micPaused;window.addEventListener("1muslim:pulse-closed",()=>setMicPaused(before),{once:true});return;
   }
   router.push(action.href);
   return;
  }
  if(action?.kind==="my-avatar"){
   stopVoice(true);cancelStoryboard();
   setDraft("");setError("");setBusy(true);
   try{
    const avatar=await loadHudHudOwnAvatar();
    if(!avatar){setError("Sign in to see your own profile photo.");return}
    const assistantLine:Line={role:"assistant",
     content:"This is your profile photo. Tap it to edit your avatar.",
     profileAvatar:avatar};
    const target={sessionId:activeId,index:lines.length+1};
    setSessions(old=>old.map(session=>session.id===activeId?{
     ...session,title:session.lines.length?session.title:message.slice(0,40),
     lines:[...session.lines,({role:"user",content:message} satisfies Line),assistantLine].slice(-40)
    }:session));
    lastVoiceReply.current={text:assistantLine.content,...target};
    // Render the real account avatar instantly; no web search, no AI turns.
    void playHudHudStoryboard(assistantLine,target,readAloud);
   }catch{setError("Could not retrieve your avatar right now. Please try again.")}
   finally{setBusy(false)}
   return;
  }
  // Revisit a prior spoken point using the original sourced text, without
  // spending another AI turn. The existing typed and microphone input agree.
  const pointCommand=parseHudHudPointCommand(message);
  if(pointCommand){
   const priorIndex=lines.reduce((last,line,index)=>line.role==="assistant"?index:last,-1);
   const prior=priorIndex>=0?lines[priorIndex]:null;
   if(prior){
    const scenes=buildHudHudStoryboard(prior);
    const index=hudHudReviewSceneIndex(scenes,storyboard?.sceneIndex??0,pointCommand);
    if(index!==null){
     clearThinkingAck();stopVoice(true);setDraft("");setError("");
     void playHudHudStoryboard(prior,{sessionId:activeId,index:priorIndex},readAloud,index);
     return;
    }
   }
  }
  if(exhausted){setError("HudHud requests are unavailable for now. You can still type navigation commands or leave HudHud for Search Home.");return;}
  // A follow-up voice or typed command can open only the most recent real
  // provider result, never a URL proposed by an AI response or old chat.
  if(isHudHudOpenSelectedWebsiteCommand(message)){
   const latestAnswer=[...lines].reverse().find(line=>line.role==="assistant");
   const selected=latestAnswer?.webResult?.url;
   if(!isSafeHudHudWebsiteUrl(selected)){
    setError("Ask HudHud to find a website first, then say ‘open that website’.");
    return;
   }
   setMicPaused(true);stopVoice(true);voiceEpoch.current++;voicePlayer.current?.stop();
   setSpeaking(false);setSpeakingAt(null);setSpeechPending(false);
   saveTabNow();
   window.location.assign(selected);
   return;
  }
  const revising=hudHudRevisionIntent(message)&&lines.some(line=>line.role==="assistant");
  setRevisionPending(revising);
  stopVoice(true);cancelStoryboard();
  const conversationId=activeId;
  const history=lines.slice(-6).map(x=>({role:x.role,content:x.content}));
  setSessions(old=>old.map(s=>s.id===conversationId?{...s,title:s.lines.length?s.title:message.slice(0,40),lines:[...s.lines,{role:"user",content:message}]}:s));
  setDraft("");setError("");setBusy(true);setActionsOpen(false);
  beginThinkingAck(message);
  // Explicit combined image/Qur'an questions fetch a second verified source
  // concurrently with the assistant, never a guessed thematic verse.
  const illustratedKey=requestedIllustratedVerseKey(message);
  const illustratedVerse=illustratedKey?fetch("/api/hudhud/verse?key="+encodeURIComponent(illustratedKey),{
   cache:"no-store",signal:AbortSignal.timeout(5500)
  }).then(async result=>{
   if(!result.ok)return null;
   const data=await result.json() as Record<string,unknown>;
   if(data.key!==illustratedKey||typeof data.arabic!=="string"||!data.arabic.trim()
     ||typeof data.english!=="string"||!data.english.trim()
     ||typeof data.translation!=="string"||!data.translation.trim())return null;
   return {key:illustratedKey,arabic:data.arabic,english:data.english,translation:data.translation,
    source:typeof data.source==="string"?data.source:"Verified Qur'an source"};
  }).catch(()=>null):Promise.resolve(null);
  try{
   const response=await fetch("/api/discover/ask",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:queryContext,message,history})});
   const data=await response.json();
   if(typeof data.remaining==="number")setRemaining(data.remaining);
   if(data.unlocked)setUnlocked(true);
   if(!response.ok)throw Error(data.error||"HudHud could not reply.");
   const reply=String(data.reply||"").trim();
   if(!reply)throw Error("HudHud sent an empty reply.");
   announceHudHudAnswerMoment(data,message);
   const verifiedIllustrationVerse=await illustratedVerse;
   const assistantLine:Line={role:"assistant",content:reply,matches:Array.isArray(data.matches)?data.matches:[],
    presentation:data.presentation,verses:Array.isArray(data.verses)?data.verses:[],
    images:Array.isArray(data.images)?data.images.slice(0,15):[]};
   if(data.presentation?.kind==="image"&&assistantLine.images?.length
     &&!assistantLine.verses?.length&&verifiedIllustrationVerse){
    assistantLine.verses=[verifiedIllustrationVerse];
   }
   const savedSession:Session={id:conversationId,title:current.lines.length?current.title:message.slice(0,40),lines:[...lines,({role:"user",content:message} satisfies Line),assistantLine].slice(-40)};
   setSessions(old=>old.map(s=>s.id===conversationId?savedSession:s));
   if(memoryEnabled&&memorySignedIn)void memorySave(savedSession).catch(()=>setMemoryNotice("Could not save this reply. Try again later."));
   // A useful independent website can join the current answer without
   // delaying HudHud's response, audio, or the existing smooth animation.
   // Never append irrelevant search links to a verse, photo or greeting.
   const isDirectPresentation=data.presentation?.kind==="verse"||data.presentation?.kind==="image";
   const isGreeting=/^(hi|hello|hey|salaam|salam|thanks|thank you)[!.,? ]*$/i.test(message);
   if(!isDirectPresentation&&!isGreeting&&message.length>=4){
    void getHudHudTopWebResult(message).then(webResult=>{
      if(!webResult)return;
      setSessions(old=>old.map(session=>session.id!==conversationId?session:{
       ...session,lines:session.lines.map((line,index)=>index===lines.length+1&&line.role==="assistant"
        &&line.content===reply?{...line,webResult}:line)
      }));
    }).catch(()=>{});
   }
   const target={sessionId:conversationId,index:lines.length+1};
   lastVoiceReply.current={text:reply,...target};
   // End the brief thinking voice before the sourced answer takes the audio channel.
   clearThinkingAck();
   // The storyboard handles both audible clips and timed muted fallbacks.
   void playHudHudStoryboard(assistantLine,target,readAloud);

  }catch(caught){
   setSpeechPending(false);
   setSessions(old=>old.map(s=>s.id===conversationId?{...s,lines:s.lines.slice(0,-1)}:s));
   setDraft(message);
   setError(caught instanceof Error?caught.message:"HudHud is unavailable. Please try again.");
  }finally{clearThinkingAck();setBusy(false);setRevisionPending(false)}
 };
 const retryLastVoice=()=>{
  if(!readAloud||!lastVoiceReply.current)return;
  const saved=lastVoiceReply.current;
  const line=sessions.find(session=>session.id===saved.sessionId)?.lines[saved.index];
  if(!line||line.role!=="assistant")return;
  const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer());player.prime();
  setVoiceNeedsTap(false);setError("");
  void playHudHudStoryboard(line,{sessionId:saved.sessionId,index:saved.index},true);
 };
 askRef.current=(message:string)=>{void ask(undefined,message)};
 // Permission-bound, echo-filtered interruption during a spoken scene.
 // Web Speech cannot run on every Safari configuration; manual stop remains.
 const bargeInActive=useHudHudBargeIn({
  enabled:readAloud&&autoListening&&!micPaused&&micAccess==="granted"&&pageVisible&&speaking
   &&!busy&&!exiting&&!menuOpen&&!settingsOpen&&!exhausted,
  spokenText:lastVoiceReply.current?.text||"",
  onCamera:presentColor,
  onInterim:(words)=>{setLiveTranscript(words)},
  onUtterance:(words)=>{
   if(presentColor(words))return;
   rememberHeard(words,"interruption");setLiveTranscript("");
   clearThinkingAck();cancelStoryboard(true);
   if(hudHudQuietInterrupt(words)){setDraft("");return} // Silent, immediate floor handoff.
   const step=hudHudVoiceSlideStep(words);
   if(step!==null){
    const current=storyboard;
    const spoken=lines[current?.index??-1];
    const count=spoken?.role==="assistant"?buildHudHudStoryboard(spoken).length:0;
    if(count)setStoryboard(old=>old?{...old,
     sceneIndex:Math.max(0,Math.min(count-1,old.sceneIndex+step)),
     playing:false,activeChar:-1
    }:old);
    setDraft("");return;
   }
   const query=hudHudVoiceSearchQuery(words);
   if(!query){setDraft("");return}
   setDraft(query);askRef.current(query);
  }
 });
 // An Explore photo is a deliberate one-tap quick question. Unlike a normal
 // ?q= deep link (which only fills the composer), ?submit=1 sends it exactly
 // once after this tab's account/history identity has initialized. Preserve
 // all ordinary HudHud rate limits, access rules, and user exit controls.
 const quickPhotoSent=useRef(false);
 useEffect(()=>{
  if(!tabHistoryReady||quickPhotoSent.current)return;
  const params=new URLSearchParams(window.location.search);
  if(params.get("submit")!=="1")return;
  const question=limitHudHudInput((params.get("q")||"").trim());
  if(!question)return;
  quickPhotoSent.current=true;
  try{
   const url=new URL(window.location.href);
   url.searchParams.delete("submit");
   window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);
  }catch{}
  askRef.current(question);
 },[tabHistoryReady]);
 const startVoice=useCallback((mode:"auto"|"manual"="manual")=>{
  // Manual mic button toggles a real pause. Automatic listening only starts
  // with permission, while the page is visible and no voice reply is active.
  if(recognizer.current){if(mode==="manual"){setMicPaused(true);stopVoice(true)}return}
  if(mode==="manual")setMicPaused(false);
  if(busy||exhausted||speaking||speechPending||audioCooldown||document.hidden)return;
  const host=window as RecognitionWindow;
  const Voice=host.SpeechRecognition||host.webkitSpeechRecognition;
  if(!Voice){
   setMicAccess("unavailable");
   if(mode==="manual")setError("Voice recognition is not supported in this browser. You can type your question.");
   return;
  }
  try{
   const rec=new Voice();
   const prefix=draft.trim();
   voiceTranscript.current="";setLiveTranscript("");
   rec.lang="en-US";rec.interimResults=true;rec.continuous=true;
   let consumed="",lastTotal="";
   const deliver=(utterance:string)=>{
    const raw=limitHudHudInput(normalizeSpokenHudHudQuestion(utterance.trim()));
    if(!raw)return;
    rememberHeard(raw,"voice");
    if(hudHudQuietInterrupt(raw)){setDraft("");return}
    const step=hudHudVoiceSlideStep(raw);
    if(step!==null){
     const current=storyboard,spoken=lines[current?.index??-1];
     const count=spoken?.role==="assistant"?buildHudHudStoryboard(spoken).length:0;
     if(count)setStoryboard(old=>old?{...old,sceneIndex:Math.max(0,Math.min(count-1,old.sceneIndex+step)),activeChar:-1,playing:false}:old);
     setDraft("");return;
    }
    const query=/^(?:yes|no)$/i.test(raw)?raw:hudHudVoiceSearchQuery(raw);
    setDraft(query);
    if(query)window.setTimeout(()=>askRef.current(query),100);
   };
   rec.onresult=event=>{
    if(recognizer.current!==rec)return;
    let total="",hasFinal=true;
    for(let i=0;i<event.results.length;i++){
     total+=(event.results[i][0]?.transcript||"")+" ";
     if(!event.results[i].isFinal)hasFinal=false;
    }
    total=total.trim();lastTotal=total;
    const fresh=total.startsWith(consumed)?total.slice(consumed.length).trim():total;
    if(!fresh)return;
    const normalized=limitHudHudInput(normalizeSpokenHudHudQuestion((prefix?prefix+" ":"")+fresh));
    if(hasFinal&&presentColor(normalized)){
     if(dictationSilence.current)clearTimeout(dictationSilence.current);
     consumed=total;voiceTranscript.current="";return;
    }
    voiceTranscript.current=normalized;
    // Keep the real typed composer synchronized with browser-corrected interim
    // recognition, not an empty shell until SpeechRecognition finally ends.
    setDraft(hudHudVoiceSearchQuery(normalized));
    setLiveTranscript(fresh);
    window.dispatchEvent(new CustomEvent(HUDHUD_VOICE_INPUT_EVENT,{detail:{text:normalized,source:"full-hudhud"}}));
    if(dictationSilence.current)clearTimeout(dictationSilence.current);
    if(!hasFinal){voiceTranscript.current="";return}
    if(normalized.length>2){
     const snapshot=total,completedWords=normalized;
     dictationSilence.current=setTimeout(()=>{
      if(recognizer.current!==rec||snapshot===consumed)return;
      consumed=snapshot;
      // Finalizing a phrase must NOT stop/recreate the microphone. WebKit and
      // Chromium manage continuous-session endings; the page quietly recovers.
      deliver(completedWords);
     },hudHudWordCount(normalized)>=HUDHUD_MAX_INPUT_WORDS?80:hasFinal?1250:1800);
    }
   };
   rec.onerror=event=>{
    if(recognizer.current!==rec)return;
    recognizer.current=null;setListening(false);setLiveTranscript("");
    if(dictationSilence.current){clearTimeout(dictationSilence.current);dictationSilence.current=null}
    if(event.error==="aborted"||event.error==="no-speech")return;
    // Avoid infinite permission loops when Safari requires another tap.
    if(event.error==="not-allowed"||event.error==="service-not-allowed"){
     setMicAccess("needs-tap");setMicPaused(true);
     setError("Speech recognition needs microphone permission. Tap the mic to try again.");
    }else if(event.error==="audio-capture"){
     setMicAccess("denied");setMicPaused(true);
     setError("The microphone is unavailable. Check browser settings or type your question.");
    }else{
     setMicPaused(true);
     setError("Microphone interrupted. Tap to try again.");
    }
   };
   rec.onend=()=>{
    if(recognizer.current!==rec)return;
    recognizer.current=null;setListening(false);setLiveTranscript("");
    if(dictationSilence.current){clearTimeout(dictationSilence.current);dictationSilence.current=null}
    const raw=normalizeSpokenHudHudQuestion(voiceTranscript.current.trim());
    if(raw&&raw!==prefix&&lastTotal!==consumed)deliver(raw);
    // Browser-ended capture reconnects after permission/state checks; no
    // per-utterance rec.stop() or animated reconnect in the normal path.
   };
   rec.start();recognizer.current=rec;setListening(true);setError("");
  }catch{
   setListening(false);
   // iOS may reject programmatic SpeechRecognition.start without a gesture.
   // Keep typed questions usable and provide a manual start instead of looping.
   setMicPaused(true);setMicAccess("needs-tap");
   setError("Tap the microphone to enable speech recognition, or type your question.");
  }
 },[busy,exhausted,focused,speaking,speechPending,audioCooldown,draft,stopVoice,rememberHeard,setLiveTranscript]);
 useEffect(()=>{
  if(!autoListening||micPaused||micAccess!=="granted"||audioCooldown||!pageVisible||
     listening||busy||speaking||speechPending||exhausted||exiting||
     menuOpen||settingsOpen||recognizer.current)return;
  const timer=setTimeout(()=>startVoice("auto"),350);
  return()=>clearTimeout(timer);
 },[autoListening,micPaused,micAccess,audioCooldown,pageVisible,listening,busy,speaking,speechPending,
    exhausted,focused,exiting,menuOpen,settingsOpen,draft,startVoice]);
 /** Gesture-first, no-button HudHud welcome. Direct style updates avoid rerendering
  * audio/search components on every pointer frame. The water and particles
  * move within bounded parallax, then glide back on release. */
 const gestureReset=(surface:HTMLElement)=>{
  immersiveGesture.current=null;
  surface.dataset.hudDragging="false";
  const scene=surface.parentElement;
  if(scene){scene.style.setProperty("--hud-pan-x","0px");scene.style.setProperty("--hud-pan-y","0px")}
 };
 const gestureSpeak=()=>{
  if(micAccess==="denied"||micAccess==="needs-tap"){void requestMicrophonePermission();return}
  startVoice("manual");
 };
 const gestureDown=(event:import("react").PointerEvent<HTMLDivElement>)=>{
  if(event.button!==0||busy||lines.length||createdImage)return;
  immersiveGesture.current={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
  try{event.currentTarget.setPointerCapture(event.pointerId)}catch{}
  const rect=event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--hud-touch-x",((event.clientX-rect.left)/rect.width*100).toFixed(2)+"%");
  event.currentTarget.style.setProperty("--hud-touch-y",((event.clientY-rect.top)/rect.height*100).toFixed(2)+"%");
 };
 const gestureMove=(event:import("react").PointerEvent<HTMLDivElement>)=>{
  const start=immersiveGesture.current;
  if(!start||start.id!==event.pointerId)return;
  const dx=event.clientX-start.x,dy=event.clientY-start.y;
  if(Math.hypot(dx,dy)>11)start.moved=true;
  const surface=event.currentTarget;
  const scene=surface.parentElement;
  if(!scene)return;
  const bound=(n:number)=>Math.max(-54,Math.min(54,n));
  surface.dataset.hudDragging=start.moved?"true":"false";
  scene.style.setProperty("--hud-pan-x",bound(dx*.39).toFixed(1)+"px");
  scene.style.setProperty("--hud-pan-y",bound(dy*.27).toFixed(1)+"px");
  const rect=surface.getBoundingClientRect();
  surface.style.setProperty("--hud-touch-x",((event.clientX-rect.left)/rect.width*100).toFixed(2)+"%");
  surface.style.setProperty("--hud-touch-y",((event.clientY-rect.top)/rect.height*100).toFixed(2)+"%");
 };
 const gestureUp=(event:import("react").PointerEvent<HTMLDivElement>)=>{
  const gesture=immersiveGesture.current;
  if(!gesture||gesture.id!==event.pointerId)return;
  const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
  const drag=gesture.moved||Math.hypot(dx,dy)>(window.matchMedia("(hover: hover) and (pointer: fine)").matches?7:11);
  const surface=event.currentTarget;
  gestureReset(surface);
  try{surface.releasePointerCapture(event.pointerId)}catch{}
  // Deliberate edge swipe remains a way out when visible buttons are absent.
  if(drag){if(gesture.x<window.innerWidth*.13&&dx< -145&&Math.abs(dy)<65)close();return}
  surface.dataset.hudRipple="true";
  window.setTimeout(()=>{if(surface.isConnected)delete surface.dataset.hudRipple},850);
  gestureSpeak();
 };

 const close=()=>{
  if(exiting)return;
  // A hard replacement on iPhone avoids getting stuck inside a fixed
  // fullscreen HudHud scene and removes this page from browser Back.
  saveTabNow();setMicPaused(true);micPermissionRequest.current+=1;
  stopVoice(true);clearThinkingAck();cancelStoryboard();setExiting(true);
  rememberHudHudExit(Date.now(),tabOwnerRef.current);
  const next=safeReturn(originRef.current);
  window.location.replace(next);
 };

 return <main onTouchStart={event=>{
    const t=event.target as HTMLElement;
    if(t.closest("input,textarea,button,.hudGestureSurface,.hudFocusSurface,.hudHistoryOverlay,.hudMatches,.hudDrawer,.hudActionPop"))return;
    setTouchStart({x:event.touches[0]?.clientX||0,y:event.touches[0]?.clientY||0});
   }} onTouchEnd={event=>{
    if(!touchStart)return;
    const dx=(event.changedTouches[0]?.clientX||0)-touchStart.x;
    const dy=(event.changedTouches[0]?.clientY||0)-touchStart.y;
    setTouchStart(null);if(dx< -100&&Math.abs(dy)<65)close();
   }} className={"hudPage hudImmersive"+(exiting?" hudExiting":"")+(speaking?" hudSpeaking":"")+(voiceBeat?" hudVoiceBeat":"")+(focused?" hudTyping":"")+(listening?" hudListening":"")+(busy?" hudThinking":"")+(viewport?.keyboardLift?" hudKeyboardOpen":"")} style={viewport?{height:viewport.height,top:0,"--hudKeyboardLift":viewport.keyboardLift+"px"} as CSSProperties:undefined} aria-label="HudHud chat">
  <header className="hudHeader">
   <div className="hudBrandSlot">
    <button className="hudBackBrand" type="button" aria-label="Return to previous page" onClick={close}><AnimatedMuslimBrand/><span className="hudBrandSuffix">.Live</span></button>
   </div>
   <div className="hudTitle" aria-label="HudHud — 1Muslim voice assistant">HudHud</div>
   <div className="hudHeaderActions">
    {(hudhudAuthority.mode==="director"||hudhudAuthority.isOwner)&&
     <Link className="hudCircle" href="/admin/hudhud-director" title="HudHud Director" aria-label="Open HudHud Director">D</Link>}
    <button className="hudCircle" type="button" aria-label={readAloud?"Mute HudHud voice":"Enable HudHud voice"} aria-pressed={readAloud} onClick={()=>saveVoice(!readAloud)}>
    <svg viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" fill="none" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4"/>{readAloud?<path d="M16 8q4 4 0 8M18 5q7 7 0 14"/>:<path d="m16 9 5 6m0-6-5 6"/>}</svg>
   </button><button className="hudCircle" type="button" aria-label="HudHud menu" aria-expanded={menuOpen} onClick={()=>{setMenuOpen(true);setSettingsOpen(false)}}><Glyph name="menu"/></button><button className="hudCircle" type="button" aria-label="HudHud settings" aria-expanded={settingsOpen} onClick={()=>{setSettingsOpen(!settingsOpen);setMenuOpen(false)}}><Glyph name="settings"/></button></div>
  </header>
  <a className="hudAlwaysExit" href={HUDHUD_EXIT_HOME}
    onClick={()=>rememberHudHudExit(Date.now(),tabOwnerRef.current)}
    aria-label="Leave HudHud and return to Search Home without another introduction">
    Exit to Search ↗
  </a>

  <section className={"hudMain"+(lines.length?" hudHasChat":"")} aria-label="Conversation">
   <HudHudPresentationAtmosphere/>
   <HudHudLiveColorStage cue={colorCue} onExplore={name=>void ask(undefined,"Tell me about the color "+name)}/>
   {!lines.length&&!busy&&!createdImage&&<div className="hudGestureSurface" tabIndex={0}
     role="button" aria-label="Tap to speak with HudHud. Drag to move the water and particles. Swipe from the left edge to return to Search."
     data-hud-dragging="false" onPointerDown={gestureDown} onPointerMove={gestureMove}
     onPointerUp={gestureUp} onPointerCancel={event=>gestureReset(event.currentTarget)}
     onKeyDown={event=>{
      if(event.key==="Enter"||event.key===" "){event.preventDefault();gestureSpeak()}
      if(event.key==="Escape"){event.preventDefault();close()}
     }}/>}
   {!lines.length&&!busy&&!createdImage&&<span className="hudImmersiveHint" aria-hidden="true">TAP TO SPEAK <span>·</span> DRAG TO EXPLORE</span>}
   {!createdImage&&<HudHudWelcome/>}
   {createdImage&&<HudHudCreatedImageCard image={createdImage} onRefine={()=>{
    studioMicPausedBefore.current=micPaused;setMicPaused(true);setImageStudioPrompt(createdImage.prompt);
   }}/>}
   {!createdImage&&<HudHudFocusStage lines={lines} welcomeStyleCards sessionId={activeId} busy={busy&&!revisionPending} speakingAt={speakingAt} speechChar={speechChar}
     storyboard={storyboard} playbackPaused={narrationPaused} onStoryboardToggle={toggleNarration} onStoryboardInterrupt={()=>cancelStoryboard(true)}
     onDescribeMedia={description=>{
      cancelStoryboard(true);
      const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer());
      player.prime();void player.play(description.slice(0,700),undefined,{rate:voiceSpeed});
     }}
     onStoryboardPlayFrom={sceneIndex=>{
      const last=[...lines].reverse().find(line=>line.role==="assistant");
      if(!last)return;
      saveVoice(true);
      const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer());player.prime();
      void playHudHudStoryboard(last,{sessionId:activeId,index:lines.lastIndexOf(last)},true,sceneIndex);
     }}
     onStoryboardReplay={()=>{const last=[...lines].reverse().find(line=>line.role==="assistant");
      if(last){const index=lines.lastIndexOf(last);void playHudHudStoryboard(last,{sessionId:activeId,index},readAloud)}
     }}/>}
  </section>

  {imageStudioPrompt&&<HudHudImageStudio key={imageStudioPrompt} request={imageStudioPrompt}
   onClose={()=>{setImageStudioPrompt(null);setMicPaused(studioMicPausedBefore.current)}}
   onCreated={item=>{setCreatedImage(item);setBusy(false);}}/>}

  {!voiceNeedsTap&&readAloud&&lastVoiceReply.current&&<button type="button" className="hudVoiceReplay" aria-label="Replay last HudHud response" title="Replay last HudHud response" onClick={retryLastVoice}><span aria-hidden="true">↻</span></button>}
  {voiceNeedsTap&&readAloud&&<button type="button" className="hudVoiceReplay" aria-label="Hear HudHud's reply" title="Hear HudHud's reply" onClick={retryLastVoice}><span aria-hidden="true">▶</span></button>}
  {error&&!exhausted&&!voiceNeedsTap&&!((micAccess==="denied"||micAccess==="needs-tap"||micAccess==="unavailable")&&/microphone|speech recognition|voice recognition/i.test(error))&&<p className={"hudError"+(!error.startsWith("HudHud voice muted.")?" hudErrorNeutral":"")} role="status">{error}</p>}
  <div className="hudComposerArea">
   {exhausted&&<div className="hudRequestNotice" role="status">HudHud replies are currently unavailable. Navigation still works.</div>}
   {listening&&<span className="hudListeningStatus" role="status" aria-label="Microphone listening"><i aria-hidden="true"/></span>}
   {bargeInActive&&<span className="hudListeningStatus" role="status" aria-label="Listening for interruptions while HudHud speaks"><i aria-hidden="true"/></span>}
   {busy&&revisionPending&&<span className="hudThinkingAck" role="status">Adding that factor to our research…</span>}
   {busy&&thinkingText&&<span className="hudThinkingAck" role="status" aria-live="polite">{thinkingText}</span>}
   {queryContext&&<span className="hudComposerContextSr">Searching for: {queryContext}</span>}
   <HudHudHeardReview listening={listening||bargeInActive} liveTranscript={liveTranscript} heardTurns={heardTurns}
     state={speaking?"speaking":busy?"thinking":listening?"listening":micPaused?"paused":
      micAccess==="unavailable"?"unsupported":micAccess!=="granted"?"permission":"ready"}
     interruptionReady={bargeInActive} voiceOn={readAloud}
     onToggleMic={()=>{if(bargeInActive&&!listening){setMicPaused(true);stopVoice(true);return}startVoice("manual")}}
     onToggleVoice={()=>saveVoice(!readAloud)} onStopSpeaking={()=>cancelStoryboard(true)}/>
   <form className="hudComposer" onSubmit={ask}>
    {(listening||Boolean(liveTranscript.trim()))&&<span className="hudSpeechCascade hudCascadeAbove" aria-hidden="true">I'm listening <span>{liveTranscript.trim().split(/\s+/).slice(-6).join(" ")}</span></span>}
    <div className={"hudInputPill"+(composerExpanded?" hudInputExpanded":"")}>
     <button className="hudPlus" type="button" aria-label="More HudHud actions" aria-expanded={actionsOpen} onClick={()=>setActionsOpen(!actionsOpen)}><Glyph name="plus"/></button>
     <textarea ref={input} rows={1} inputMode="text" enterKeyHint="send" value={draft} maxLength={HUDHUD_MAX_INPUT_CHARS} autoComplete="off" aria-label="Ask HudHud" placeholder={exhausted?"Type a navigation command or exit":"Ask HudHud"} onFocus={()=>{setFocused(true);if(autoListening&&!micPaused&&micAccess==="granted"){if(!window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches)window.setTimeout(()=>startVoice("auto"),0)}}} onBlur={()=>setFocused(false)} onChange={event=>setDraft(limitHudHudInput(event.target.value))}
      onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();void ask()}}}
      aria-busy={busy}/>
    </div>
    {draft.trim()?<button className="hudMic hudSend" aria-label={exhausted?"Submit typed navigation command":"Send question"} type="submit" disabled={busy}><Glyph name="send"/></button>:<button className={"hudMic"+(listening?" isActive":"")} type="button" aria-label={listening?"Pause HudHud listening":micPaused?"Resume HudHud listening":"Start listening"} aria-pressed={listening} onClick={()=>startVoice("manual")} disabled={busy||exhausted}><Glyph name="mic"/></button>}
    <button className="hudEnd" type="button" aria-label="Exit HudHud to Search Home without reopening introduction" title="Exit HudHud" onClick={close}><Glyph name="close"/></button>
    {(listening||Boolean(liveTranscript.trim()))&&<span className="hudSpeechCascade hudCascadeBelow" aria-hidden="true"><span>{liveTranscript.trim().split(/\s+/).slice(-4).join(" ")}</span> · I can hear you</span>}
   </form>
   {hudHudWordCount(draft)>=175&&<span className="hudInputWordCount" role="status" aria-live="polite">{hudHudWordCount(draft)}/{HUDHUD_MAX_INPUT_WORDS} words</span>}
   {(micAccess==="denied"||micAccess==="needs-tap"||micAccess==="unavailable")&&<div className="hudMicAccessHint" role="status">
    <span className="hudMicAccessGlyph" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg></span>
    <span className="hudMicAccessCopy">{micAccess==="unavailable"?"Microphone unavailable. You can still type.":"Microphone access is off. You can still type."}</span>
    {micAccess!=="unavailable"&&<button type="button" onClick={()=>void requestMicrophonePermission()}>Enable mic</button>}
   </div>}
  </div>

  {actionsOpen&&<div className="hudActionPop" role="menu" aria-label="HudHud shortcuts">
    {destinations.map(item=><Link key={item.href} href={item.href} role="menuitem"><span aria-hidden="true">{item.symbol}</span>{item.label}</Link>)}
   </div>}
  {settingsOpen&&<div className="hudSettings" role="dialog" aria-label="HudHud settings">
    <h2>HudHud settings</h2>

    <label className="hudVoiceSpeedSetting"><span>AI voice playback speed</span><select aria-label="HudHud AI voice speed" value={voiceSpeed} onChange={event=>setVoiceSpeed(Number(event.target.value) as typeof voiceSpeed)}>{HUDHUD_VOICE_SPEEDS.map(rate=><option key={rate} value={rate}>{rate}×</option>)}</select></label>
    <div className="hudMicSettings"><span>Microphone access<small>{micAccess==="granted"?(autoListening&&!micPaused?"Allowed · auto-listening is on":"Allowed · tap microphone to speak"):micAccess==="checking"?"Checking browser permission…":"Not enabled · you can still type"}</small></span><button type="button" onClick={()=>void requestMicrophonePermission()}>Enable mic</button></div>
    {memorySignedIn?<><label><span>Remember conversations<small>{HUDHUD_HISTORY_NOTICE}</small></span><input type="checkbox" checked={memoryEnabled} disabled={memoryPending} onChange={e=>void updateMemory(e.target.checked)}/></label>
      <button type="button" disabled={memoryPending} onClick={()=>void clearMemory()}>Clear saved conversations</button></>
      :<p>Sign in to enable private conversation memory. Guest chats are temporary.</p>}
    <Link href="/settings#hudhud-ai" className="hudSettingsControlLink">Open HudHud AI Control Center ↗</Link>
    <p>With auto-listen enabled, HudHud can listen on this page after permission. Browser speech recognition does not guarantee persistent listening across other pages.</p>
    {memoryNotice&&<p role="status">{memoryNotice}</p>}
    <button type="button" onClick={()=>setSettingsOpen(false)}>Close settings</button>
   </div>}
  {menuOpen&&<div className="hudDrawerCover" onMouseDown={e=>{if(e.target===e.currentTarget)setMenuOpen(false)}}>
    <aside className="hudDrawer" role="dialog" aria-modal="true" aria-label="HudHud menu">
     <div className="hudDrawerTop"><strong>HudHud</strong><button type="button" aria-label="Close menu" onClick={()=>setMenuOpen(false)}><Glyph name="close"/></button></div>
     <button className="hudNewChat" type="button" onClick={newChat} disabled={busy}><Glyph name="new"/> New chat</button>
      <button className="hudNewChat" type="button" disabled={!lines.length} onClick={()=>{setMenuOpen(false);window.dispatchEvent(new Event("1muslim:hudhud-show-history"))}}>↓ Previous answers</button>
     <nav aria-label="1Muslim destinations">{destinations.map(item=><Link href={item.href} key={item.href}><span aria-hidden="true">{item.symbol}</span>{item.label}</Link>)}</nav>
     <h2>{memoryEnabled?"Your conversations":"This visit"}</h2>
     <div className="hudSessionList">{sessions.map(s=><button type="button" key={s.id} className={s.id===activeId?"isActive":""} onClick={()=>{setActiveId(s.id);setMenuOpen(false)}}><span>{s.title}</span></button>)}</div>
     <p>{memoryEnabled?"Saved privately to your account. Clear them in settings.":"New chats are temporary while saving is paused."}</p>
    </aside>
   </div>}
 </main>;
}

/** Gate only the full HudHud route until the unpaid visitor answers Yes/No.
 * Do not mount the speech/microphone engine behind the choice screen. This
 * shares the same session decision as Search Home, and never modifies quotas. */
export default function HudHudPage(){
 const router=useRouter();
 const [choice,setChoice]=useState<"checking"|"show"|"done">("checking");
 const [choiceKey,setChoiceKey]=useState("");
 useEffect(()=>{
  let active=true;
  const controller=new AbortController();
  const timer=window.setTimeout(()=>controller.abort(),6000);
  void (async()=>{
   try{
    const {data:{user}}=await createClient().auth.getUser();
    const identity=user?"member:"+user.id+":"+(user.last_sign_in_at||"session"):"guest";
    const key="1muslim:home-access-choice:v1:"+identity;
    if(!active)return;
    setChoiceKey(key);
    try{if(sessionStorage.getItem(key)==="answered"){setChoice("done");return}}catch{}
    if(user){
     // On server entitlement check failures, allow access rather than
     // showing an incorrect payment prompt to a possibly paid member.
     try{
      const response=await fetch("/api/stripe/status",{signal:controller.signal,cache:"no-store"});
      if(!response.ok){if(active)setChoice("done");return}
      const data=await response.json() as {unlocked?:boolean;securityAccess?:boolean};
      if(data.unlocked===true||data.securityAccess===true){if(active)setChoice("done");return}
     }catch{if(active)setChoice("done");return}
    }
    if(active)setChoice("show");
   }catch{if(active)setChoice("done")}
  })().finally(()=>window.clearTimeout(timer));
  return()=>{active=false;controller.abort();window.clearTimeout(timer)};
 },[]);
 const answer=(pay:boolean)=>{
  try{if(choiceKey)sessionStorage.setItem(choiceKey,"answered")}catch{}
  if(pay){router.push("/membership?plan=security");return}
  setChoice("done");
 };
 if(choice==="checking")return <main className="hgeChecking" role="status" aria-label="Checking HudHud access"><span>1Muslim<small>.Live</small></span><p>Preparing HudHud…</p></main>;
 if(choice==="show")return <HomeHudHudAccessGate onYes={()=>answer(true)} onNo={()=>answer(false)}/>;
 return <HudHudPageInner/>;
}
