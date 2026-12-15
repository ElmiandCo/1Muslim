"use client";
import {useEffect,useRef,useState} from "react";
import "./hudhud-canvas-mic-cue.css";

/** A transient, non-intercepting hint. Recognition belongs to Home's real
 * microphone handler; never announce listening until it reports onstart. */
export default function HudHudCanvasMicCue({available,listening}:{available:boolean;listening:boolean}){
 const shown=useRef(false),deadline=useRef<number|null>(null);
 const [visible,setVisible]=useState(false);
 useEffect(()=>{
  if(!available||listening){if(deadline.current!==null)shown.current=true;setVisible(false);return}
  if(shown.current)return;
  deadline.current??=Date.now()+4000;
  const remaining=Math.max(0,deadline.current-Date.now());
  const dismiss=()=>{shown.current=true;setVisible(false)};
  if(!remaining){dismiss();return}
  setVisible(true);
  const timer=window.setTimeout(dismiss,remaining);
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
