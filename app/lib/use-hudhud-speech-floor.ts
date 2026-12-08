"use client";
import {useEffect,useRef} from "react";

/** Native speech activity wins over timers, including the gap between a
 * resumed voice and the browser delivering its next corrected transcript. */
export function useHudHudSpeechFloor(interrupt:()=>void){
 const active=useRef(false),latest=useRef(interrupt);
 latest.current=interrupt;
 useEffect(()=>{
  const start=()=>{active.current=true;latest.current()};
  const end=()=>{active.current=false};
  window.addEventListener("1muslim:hudhud:user-sound-start",start);
  window.addEventListener("1muslim:hudhud:user-sound-end",end);
  return()=>{
   window.removeEventListener("1muslim:hudhud:user-sound-start",start);
   window.removeEventListener("1muslim:hudhud:user-sound-end",end);
  };
 },[]);
 return active;
}
