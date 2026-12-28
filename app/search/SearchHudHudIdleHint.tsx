"use client";
import {useEffect,useState} from "react";
import {HUDHUD_VOICE_INPUT_EVENT} from "../lib/hudhud-photo-dismiss";
import "./search-hudhud-idle-hint.css";
// Mount the signed-in Home safety rules without touching HudHud presentation owners.
import "./hudhud-command-safe-motion.css";

/** Silent Shahada-style typing nudge. Never suggests the mic is listening
 * unless its parent confirms a live recognition session. */
export default function SearchHudHudIdleHint({active,message}:{active:boolean;message:string}){
 const [visible,setVisible]=useState(false);
 const [cycle,setCycle]=useState(0);
 useEffect(()=>{
  setVisible(false);
  if(!active)return;
  let next:number|undefined,hide:number|undefined;
  const tick=()=>{
   setCycle(count=>count+1);setVisible(true);
   hide=window.setTimeout(()=>setVisible(false),1900);
   next=window.setTimeout(tick,8000);
  };
  const restart=()=>{
   window.clearTimeout(next);window.clearTimeout(hide);
   setVisible(false);
   next=window.setTimeout(tick,8000);
  };
  document.addEventListener("pointerdown",restart,{passive:true});
  document.addEventListener("keydown",restart);
  document.addEventListener("input",restart,true);
  window.addEventListener(HUDHUD_VOICE_INPUT_EVENT,restart);
  next=window.setTimeout(tick,8000);
  return()=>{
   window.clearTimeout(next);window.clearTimeout(hide);
   document.removeEventListener("pointerdown",restart);
   document.removeEventListener("keydown",restart);
   document.removeEventListener("input",restart,true);
   window.removeEventListener(HUDHUD_VOICE_INPUT_EVENT,restart);
  };
 },[active]);
 return <span className={"dsHudHudIdleHint"+(visible&&active?" isVisible":"")} aria-hidden="true">
  {visible&&active&&<span key={cycle} className="dsHudHudIdleTyping">{message}</span>}
 </span>;
}
