"use client";
import {useRef,useState} from "react";

type Mode="free"|"docked"|"listening";

/** Leave scene, caption and audio clocks mounted. Only resume a pause we own
 * and only for the answer that was actually suspended. */
export function useHudHudOrbPresentation(answer:unknown,playing:boolean,paused:boolean,
 toggle:(()=>void)|undefined,listen:(()=>void)|undefined){
 const [mode,setMode]=useState<Mode>("free");
 const bookmark=useRef<{answer:unknown;resume:boolean}|null>(null);
 const current=mode==="listening"&&bookmark.current?.answer!==answer?"free":mode;
 if(current!==mode)setMode(current);
 function tap(){
  if(current==="free"){setMode("docked");return}
  if(current==="docked"){
   const resume=playing&&!paused;
   bookmark.current={answer,resume};
   if(resume)toggle?.();
   setMode("listening");
   listen?.();
   return;
  }
  if(bookmark.current?.resume&&paused)toggle?.();
  bookmark.current=null;
  setMode("docked");
 }
 return {mode:current,tap};
}
