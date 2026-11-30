"use client";

import {useCallback,useEffect,useRef,useState} from "react";
import {HUDHUD_VOICE_EVENT,hudHudVoiceEnabled} from "./hudhud-voice-preference";

export type HudHudPremiumVoiceState="idle"|"loading"|"speaking"|"needs-tap"|"unavailable"|"muted";

/**
 * Premium HudHud narration ONLY. Uses the existing server-side OpenAI speech
 * pipeline (/api/hudhud/speech). Never invokes system speechSynthesis / device
 * voices. iOS autoplay restrictions are handled with a visible Tap to Hear.
 */
export function useHudHudPremiumVoice(){
 const [state,setState]=useState<HudHudPremiumVoiceState>("idle");
 const audioRef=useRef<HTMLAudioElement|null>(null);
 const urlRef=useRef<string|null>(null);
 const controllerRef=useRef<AbortController|null>(null);
 const requestId=useRef(0);
 const textRef=useRef("");
 const stop=useCallback(()=>{
  requestId.current++;
  controllerRef.current?.abort();
  controllerRef.current=null;
  const audio=audioRef.current;
  if(audio){audio.pause();audio.onended=null;audio.onerror=null;audio.onplay=null;audio.src="";audioRef.current=null}
  if(urlRef.current){URL.revokeObjectURL(urlRef.current);urlRef.current=null}
  setState("idle");
 },[]);
 const play=useCallback(async(text:string,force=false)=>{
  const input=text.trim().slice(0,1750);
  if(!input)return;
  if(!hudHudVoiceEnabled()){stop();setState("muted");return}
  // Keep prepared premium audio for an iOS gesture; never downgrade to OS TTS.
  if(!force&&input===textRef.current&&audioRef.current){
   try{await audioRef.current.play();setState("speaking")}
   catch{setState("needs-tap")}
   return;
  }
  stop();
  textRef.current=input;
  const id=requestId.current;
  const abort=new AbortController();
  controllerRef.current=abort;
  setState("loading");
  try{
   const response=await fetch("/api/hudhud/speech",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({text:input}),cache:"no-store",
    credentials:"same-origin",signal:abort.signal
   });
   if(!response.ok)throw Error("Premium voice unavailable");
   const blob=await response.blob();
   if(abort.signal.aborted||id!==requestId.current)return;
   if(!blob.size||blob.type!=="audio/mpeg")throw Error("Invalid HudHud audio");
   const url=URL.createObjectURL(blob);
   urlRef.current=url;
   const audio=new Audio(url);
   audio.preload="auto";
   audioRef.current=audio;
   audio.onended=()=>{if(id===requestId.current)setState("idle")};
   audio.onerror=()=>{if(id===requestId.current)setState("unavailable")};
   audio.onplay=()=>{if(id===requestId.current)setState("speaking")};
   try{await audio.play();if(id===requestId.current)setState("speaking")}
   catch{if(id===requestId.current)setState("needs-tap")}
  }catch(error){
   if(!abort.signal.aborted&&id===requestId.current){
    setState("unavailable");
    console.warn("HudHud premium narration unavailable",error instanceof Error?error.message:"request failed");
   }
  }
 },[stop]);
 const toggle=useCallback((text:string)=>{
  if(state==="loading")return;
  if(state==="speaking"){stop();return}
  void play(text,state==="unavailable"||state==="idle");
 },[state,stop,play]);
 useEffect(()=>{
  const sync=()=>{if(!hudHudVoiceEnabled()){stop();setState("muted")}else setState(s=>s==="muted"?"idle":s)};
  window.addEventListener(HUDHUD_VOICE_EVENT,sync);
  return()=>{window.removeEventListener(HUDHUD_VOICE_EVENT,sync);
   requestId.current++;controllerRef.current?.abort();
   audioRef.current?.pause();if(urlRef.current)URL.revokeObjectURL(urlRef.current);
  };
 },[stop]);
 return {state,play,toggle,stop};
}
