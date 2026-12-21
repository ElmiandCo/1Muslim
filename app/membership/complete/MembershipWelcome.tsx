"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {createHudHudAiVoicePlayer} from "../../lib/hudhud-ai-voice-player";
import {HUDHUD_VOICE_EVENT,hudHudVoiceEnabled,hudHudSpeakerOptedIn} from "../../lib/hudhud-voice-preference";

type State="ready"|"loading"|"playing"|"finished"|"blocked";
export default function MembershipWelcome({speech,sessionId}:{speech:string;sessionId:string}){
 const player=useRef<ReturnType<typeof createHudHudAiVoicePlayer>|null>(null);
 const turn=useRef(0);
 const [state,setState]=useState<State>("ready");
 const heard=useRef(false);
 const autoAttempted=useRef(false);
 const stop=useCallback(()=>{
  turn.current++;player.current?.stop();setState("ready");
 },[]);
 const play=useCallback(async(manual:boolean)=>{
  if(document.hidden||(!manual&&(!hudHudVoiceEnabled()||!hudHudSpeakerOptedIn())))return;
  const current=++turn.current;
  const voice=player.current??=createHudHudAiVoicePlayer({allowNativeFallback:false});
  if(manual)voice.prime();
  setState("loading");
  const ok=await voice.play(speech,undefined,{onOutput:()=>{
   if(turn.current!==current)return;
   heard.current=true;
   try{sessionStorage.setItem("1muslim:membership-welcome:"+sessionId,"heard")}catch{}
   setState("playing");
  }});
  if(turn.current===current)setState(ok?"finished":"blocked");
 },[speech,sessionId]);
 useEffect(()=>{
  // A verified receipt may be re-opened without repeating its greeting.
  // Autoplay is best-effort; an explicit saved speaker opt-in is required.
  let played=false;
  try{played=sessionStorage.getItem("1muslim:membership-welcome:"+sessionId)==="heard"}catch{}
  const auto=()=>{
   if(!played&&!heard.current&&!autoAttempted.current&&!document.hidden&&hudHudVoiceEnabled()&&hudHudSpeakerOptedIn()){
    autoAttempted.current=true;void play(false);
   }
  };
  const timer=window.setTimeout(auto,250);
  const visibility=()=>{if(document.hidden)stop();else auto()};
  const preference=()=>{if(!hudHudVoiceEnabled())stop()};
  window.addEventListener("pagehide",stop);
  window.addEventListener(HUDHUD_VOICE_EVENT,preference);
  window.addEventListener("storage",preference);
  document.addEventListener("visibilitychange",visibility);
  return()=>{window.clearTimeout(timer);window.removeEventListener("pagehide",stop);window.removeEventListener(HUDHUD_VOICE_EVENT,preference);window.removeEventListener("storage",preference);document.removeEventListener("visibilitychange",visibility);turn.current++;player.current?.dispose();player.current=null};
 },[play,sessionId,stop]);
 const busy=state==="loading"||state==="playing";
 return <section className="membershipWelcome" aria-label="A welcome from HudHud">
  <div className="membershipWelcomeHeader">
   <span className="membershipWelcomeOrb" data-playing={state==="playing"} aria-hidden="true"><i/><i/><i/><i/><i/></span>
   <div><strong>HudHud</strong><small>A personal welcome</small></div>
   <button type="button" className="membershipWelcomeButton" onClick={()=>busy?stop():void play(true)} aria-label={busy?"Stop HudHud welcome":"Listen to HudHud welcome"}>{busy?"■ Stop":state==="finished"?"↻ Replay":"▶ Listen"}</button>
  </div>
  <p className="membershipWelcomeSpeech">{speech}</p>
  <small className="membershipWelcomeStatus" role="status">{state==="loading"?"Preparing HudHud's voice…":state==="playing"?"HudHud is speaking":state==="blocked"?"Sound unavailable or blocked. Tap Listen to try again.":state==="finished"?"Welcome to the community.":"Listen to your welcome from HudHud."}</small>
 </section>;
}
