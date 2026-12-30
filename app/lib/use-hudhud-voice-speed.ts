"use client";
import {useCallback,useEffect,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {HUDHUD_VOICE_SPEED_EVENT,readHudHudVoiceSpeed,saveHudHudVoiceSpeed,setHudHudVoiceAccount,type HudHudVoiceSpeed} from "./hudhud-voice-speed";

/** Keep HudHud's playback rate isolated to each signed-in account on this device. */
export function useHudHudVoiceSpeed():readonly[HudHudVoiceSpeed,(rate:HudHudVoiceSpeed)=>void]{
 const [userId,setUserId]=useState<string|null>(null);
 const [speed,setSpeed]=useState<HudHudVoiceSpeed>(1);
 useEffect(()=>{setHudHudVoiceAccount(userId)},[userId]);
 useEffect(()=>{
  // Missing/unfinished environment configuration must not break the composer.
  let client:ReturnType<typeof createClient>;
  try{client=createClient()}catch{return}
  let active=true;
  void client.auth.getUser().then(({data})=>{if(active)setUserId(data.user?.id??null)}).catch(()=>{});
  const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{
   if(active)setUserId(session?.user?.id??null);
  });
  return()=>{active=false;subscription.unsubscribe()};
 },[]);
 useEffect(()=>{
  const sync=()=>setSpeed(readHudHudVoiceSpeed(userId));
  const onCustom=(event:Event)=>{
   const detail=(event as CustomEvent<{userId:string|null}>).detail;
   if(detail?.userId===userId)sync();
  };
  sync();
  window.addEventListener("storage",sync);
  window.addEventListener(HUDHUD_VOICE_SPEED_EVENT,onCustom);
  return()=>{window.removeEventListener("storage",sync);window.removeEventListener(HUDHUD_VOICE_SPEED_EVENT,onCustom)};
 },[userId]);
 const change=useCallback((rate:HudHudVoiceSpeed)=>{
  setSpeed(saveHudHudVoiceSpeed(rate,userId));
 },[userId]);
 return [speed,change] as const;
}
