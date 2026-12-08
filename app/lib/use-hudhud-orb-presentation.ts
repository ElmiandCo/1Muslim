"use client";
import {useRef,useState} from "react";

type Mode="free"|"docked"|"listening";

/** Leave scene, caption and audio clocks mounted. Only resume a pause we own
 * and only for the answer that was actually suspended. */
export function useHudHudOrbPresentation(answer:unknown,playing:boolean,paused:boolean,
 toggle:(()=>void)|undefined,listen:(()=>void)|undefined,release?:(()=>void)){
 const [mode,setMode]=useState<Mode>("free");
 const bookmark=useRef<{answer:unknown;resume:boolean}|null>(null);
 const current=mode==="listening"&&bookmark.current?.answer!==answer?"free":mode;
 if(current!==mode)setMode(current);
 function suspend(){
  if(current!=="listening"){
   const resume=playing&&!paused;
   bookmark.current={answer,resume};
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
 return {mode:current,tap,suspend};
}

type Narration={key:string|null;playing:boolean;frame?:{narration:{phase:string}};
 arabic:{playing:boolean};pause:()=>void;play:()=>void};

/** Never let the retained storyboard take ownership of the English reader.
 * Arabic playback keeps its independent reciter and native playback controls. */
export function useHomeOrbTransport(answer:unknown,playing:boolean,paused:boolean,
 toggle:(()=>void)|undefined,listen:(()=>void)|undefined,release:(()=>void)|undefined,
 session:string,reader:Narration){
 const english=Boolean(reader.key&&!reader.arabic.playing&&
  (reader.playing||reader.frame?.narration.phase==="paused"));
 const owner=reader.key?JSON.stringify([session,reader.key,english]):answer;
 return useHudHudOrbPresentation(owner,reader.key?english&&reader.playing:playing,
  reader.key?english&&reader.frame?.narration.phase==="paused":paused,
  reader.key?(english?(reader.playing?reader.pause:reader.play):undefined):toggle,listen,release);
}
