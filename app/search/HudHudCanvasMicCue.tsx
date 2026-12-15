"use client";
import {useEffect,useRef,useState} from "react";
import "./hudhud-canvas-mic-cue.css";

/** A transient, non-intercepting hint. Recognition belongs to Home's real
 * microphone handler; never announce listening until it reports onstart. */
export default function HudHudCanvasMicCue({available,listening}:{available:boolean;listening:boolean}){
 const shown=useRef(false);
 const [visible,setVisible]=useState(false);
 useEffect(()=>{
  if(!available||listening){setVisible(false);return}
  if(shown.current)return;
  shown.current=true;
  setVisible(true);
  const dismiss=()=>setVisible(false);
  const timer=window.setTimeout(dismiss,4000);
  document.addEventListener("pointerdown",dismiss,{passive:true});
  document.addEventListener("keydown",dismiss);
  return()=>{window.clearTimeout(timer);document.removeEventListener("pointerdown",dismiss);document.removeEventListener("keydown",dismiss)};
 },[available,listening]);
 const display=listening||available&&visible;
 return <span className="hhMicGuide hhCanvasMicCue" data-visible={display} data-listening={listening}
   role={listening?"status":undefined} aria-hidden={!display||undefined}>
   <span aria-hidden="true"><i/><i/><i/><i/><i/></span>
   {listening?"Listening…":"Tap anywhere to speak"}
  </span>;
}
