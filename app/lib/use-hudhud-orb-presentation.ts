"use client";
import {useRef,useState} from "react";

type Mode="free"|"docked"|"listening";

/** Leave scene, caption and audio clocks mounted. Only resume a pause we own
 * and only for the answer that was actually suspended. */
export function useHudHudOrbPresentation(answer:unknown,playing:boolean,paused:boolean,
 toggle:(()=>void)|undefined,listen:(()=>void)|undefined,release?:(()=>void),canResume=true){
 const [mode,setMode]=useState<Mode>("free");
 const bookmark=useRef<{answer:unknown;resume:boolean}|null>(null);
 const current=mode==="listening"&&bookmark.current?.answer!==answer?"free":mode;
 if(current!==mode)setMode(current);
 function suspend(){
  if(current!=="listening"){
   const resume=playing&&!paused;
   bookmark.current={answer,resume:resume&&canResume};
   if(resume)toggle?.();
   setMode("listening");
   listen?.();
  }
 }
 function tap(){
  if(current==="free"){setMode("docked");return}
  if(current==="docked"){suspend();return}
  release?.();
  if(bookmark.current?.resume&&paused)toggle?.();
  bookmark.current=null;
  setMode("docked");
 }
 // Releasing visual docking is not permission to change playback or mic.
 function releaseFlight(directed=false){
  if(current==="docked"||directed&&current==="listening"){
   // A requested position exits the visual focus only. It never resumes
   // suspended audio or changes the existing microphone permission.
   bookmark.current=null;setMode("free");
  }
 }
 return {mode:current,tap,suspend,releaseFlight};
}

type Narration={explanation?:{status:string}|null;key:string|null;playing:boolean;frame?:{narration:{phase:string}};
 arabic:{playing:boolean};pause:()=>void;play:()=>void};

/** Never let the retained storyboard take ownership of the English reader.
 * Arabic playback keeps its independent reciter and native playback controls. */
export function useHomeOrbTransport(answer:unknown,playing:boolean,paused:boolean,
 toggle:(()=>void)|undefined,listen:(()=>void)|undefined,release:(()=>void)|undefined,
 session:string,reader:Narration){
 // Explanation and recitation cancel on interruption. They must never resume
 // a previously paused English bookmark or silently repeat an explanation.
 const cancelOnly=reader.arabic.playing||reader.explanation?.status==="loading"||reader.explanation?.status==="speaking";
 const english=Boolean(reader.key&&!cancelOnly&&
  (reader.playing||reader.frame?.narration.phase==="paused"));
 const owner=reader.key?JSON.stringify([session,reader.key]):answer;
 return useHudHudOrbPresentation(owner,reader.key?(cancelOnly||english&&reader.playing):playing,
  reader.key?english&&reader.frame?.narration.phase==="paused":paused,
  reader.key?(cancelOnly?reader.pause:english?(reader.playing?reader.pause:reader.play):undefined):toggle,listen,release,!cancelOnly);
}
