"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import type {HudHudShopProduct} from "../lib/hudhud-shopping-intent";
import {shopProductNarration,type HudHudShopVoice} from "../lib/hudhud-shop-presentation";

type VoiceState="idle"|"preparing"|"speaking"|"played"|"needs-tap";
export function useHudHudShopNarration(product:HudHudShopProduct|undefined,speakerOn:boolean,
 narrate:HudHudShopVoice|undefined,userInputActive:boolean){
 const [state,setState]=useState<VoiceState>("idle");
 const current=useRef({product,speakerOn,narrate,userInputActive});
 current.current={product,speakerOn,narrate,userInputActive};
 const pending=useRef<AbortController|null>(null);
 const sequence=useRef(0);
 const autoTimer=useRef<number|null>(null);
 const previousSpeaker=useRef(speakerOn);
 const stop=useCallback(()=>{
  if(autoTimer.current!==null)window.clearTimeout(autoTimer.current);
  autoTimer.current=null;
  sequence.current++;
  pending.current?.abort();pending.current=null;
 },[]);
 const cancel=useCallback(()=>{
  stop();setState(current.current.product?"needs-tap":"idle");
 },[stop]);
 const hear=useCallback((gesture=false)=>{
  stop();
  const {product,speakerOn,narrate,userInputActive}=current.current;
  if(!product)return;
  if(document.hidden||userInputActive){setState("needs-tap");return}
  if(!narrate||(!speakerOn&&!gesture)){setState("needs-tap");return}
  const controller=new AbortController();pending.current=controller;
  const run=sequence.current;
  setState("preparing");
  // Synchronous invocation keeps the explicit Hear tap's iOS audio activation.
  void narrate(shopProductNarration(product),{gesture,signal:controller.signal,onStart:()=>{
   if(!controller.signal.aborted&&sequence.current===run)setState("speaking");
  }}).then(result=>{
   if(controller.signal.aborted||sequence.current!==run)return;
   pending.current=null;setState(result==="played"?"played":"needs-tap");
  },()=>{if(!controller.signal.aborted&&sequence.current===run){pending.current=null;setState("needs-tap")}});
 },[stop]);
 useEffect(()=>{
  stop();
  if(!product){setState("idle");return}
  setState("needs-tap");
  if(current.current.speakerOn&&!current.current.userInputActive){
   // Coalesce rapid selection without delaying the image or product details.
   autoTimer.current=window.setTimeout(()=>{autoTimer.current=null;hear()},180);
  }
  return stop;
 },[product?.productUrl,hear,stop]);
 useEffect(()=>{
  const enabledNow=speakerOn&&!previousSpeaker.current;
  previousSpeaker.current=speakerOn;
  if(!speakerOn||userInputActive){stop();if(product)setState("needs-tap")}
  else if(enabledNow&&product&&!pending.current&&autoTimer.current===null)hear();
 },[speakerOn,userInputActive,stop,hear,product?.productUrl]);
 useEffect(()=>{
  const interrupt=()=>{stop();if(current.current.product)setState("needs-tap")};
  // Raw speechstart can be HudHud's speaker echo. Only cancel a queued start;
  // active speech yields through the parent's echo-filtered userInputActive.
  const userSound=()=>{if(autoTimer.current!==null)interrupt()};
  const visibility=()=>{if(document.hidden)interrupt()};
  window.addEventListener("1muslim:hudhud:user-sound-start",userSound);
  document.addEventListener("visibilitychange",visibility);
  return()=>{
   stop();window.removeEventListener("1muslim:hudhud:user-sound-start",userSound);
   document.removeEventListener("visibilitychange",visibility);
  };
 },[stop]);
 return {state,hear,cancel};
}
