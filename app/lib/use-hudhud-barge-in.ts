"use client";
import {useEffect,useRef,useState} from "react";
import {normalizeSpokenHudHudQuestion} from "./hudhud-speech";
import {hudHudBargeInMustStop,hudHudBargeInRetryDelay} from "./hudhud-barge-in-retry";

type Result={isFinal:boolean;0:{transcript:string}};
type RecognitionEvent={results:ArrayLike<Result>};
type Recognizer={
 lang:string;interimResults:boolean;continuous:boolean;
 onresult:((event:RecognitionEvent)=>void)|null;
 onerror:((event:{error:string})=>void)|null;
 onend:(()=>void)|null;
 start:()=>void;stop:()=>void;abort:()=>void;
};
type VoiceWindow=Window&{SpeechRecognition?:new()=>Recognizer;webkitSpeechRecognition?:new()=>Recognizer};
const tidy=(text:string)=>text.toLocaleLowerCase().replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim();

/** An assistant's speech captured by the microphone must NEVER be sent as a
 * new member instruction. AEC and browser recognition can vary by device. */
export function hudHudSoundsLikeOwnVoice(heard:string,spoken:string):boolean{
 const actual=tidy(heard),output=tidy(spoken);
 if(!actual||!output)return false;
 if(output.includes(actual)&&actual.length>=7)return true;
 const h=new Set(actual.split(" ").filter(w=>w.length>2));
 const s=new Set(output.split(" ").filter(w=>w.length>2));
 if(h.size<3)return false;
 let matched=0;
 for(const term of h)if(s.has(term))matched++;
 return matched/h.size>=.75;
}
const commands=/^(?:hud\s?hud[,.:! ]+)?(?:wait|stop|hold on|pause|actually|no|also|but|one more|add|correct|what about)\b/i;
export function hudHudValidBargeIn(heard:string,spoken:string):boolean{
 const text=normalizeSpokenHudHudQuestion(heard.trim()).slice(0,1300);
 if(hudHudSoundsLikeOwnVoice(text,spoken))return false;
 const words=text.match(/\S+/gu)?.length||0;
 if(commands.test(text))return words>=1;
 return words>=4&&text.length>=18;
}
/**
 * Hands-free speech barge-in while HudHud is narrating. Browsers supporting
 * Web Speech Recognition can supply a transcript; on iOS it may refuse a
 * simultaneous recognizer, in which case the visible manual stop remains.
 * Only transcript, not raw audio, is retained briefly in memory. The existing
 * microphone permission and off switch ALWAYS control enabled.
 */
export function useHudHudBargeIn({enabled,spokenText,onUtterance,onInterim}:{
 enabled:boolean;spokenText:string;onUtterance:(text:string)=>void;
 onInterim?:(text:string)=>void;
}):boolean{
 const callback=useRef(onUtterance);callback.current=onUtterance;
 const partialCallback=useRef(onInterim);partialCallback.current=onInterim;
 const output=useRef(spokenText);output.current=spokenText;
 const [active,setActive]=useState(false);
 useEffect(()=>{
  if(!enabled){setActive(false);return}
  const host=window as VoiceWindow;
  const Voice=host.SpeechRecognition||host.webkitSpeechRecognition;
  if(!Voice){setActive(false);return}
  let closed=false,rec:Recognizer|null=null,heard="",finished=false,attempts=0;
  let silence:ReturnType<typeof setTimeout>|null=null,retry:ReturnType<typeof setTimeout>|null=null;
  const cleanTimers=()=>{if(silence)clearTimeout(silence);silence=null;if(retry)clearTimeout(retry);retry=null};
  const deliver=()=>{
   if(closed||finished)return;
   const text=normalizeSpokenHudHudQuestion(heard.trim()).slice(0,1300);
   if(!hudHudValidBargeIn(text,output.current))return;
   finished=true;setActive(false);cleanTimers();
   const previous=rec;rec=null;
   if(previous){previous.onresult=null;previous.onerror=null;previous.onend=null;try{previous.abort()}catch{}}
   callback.current(text);
  };
  const scheduleRetry=(source:"end"|"error")=>{
   // A narration can outlast the browser's recognition window. Keep trying
   // while this foreground, user-enabled session remains active, but back off
   // between restarts. No new microphone permission is requested here.
   if(closed||finished||document.hidden)return;
   if(retry)clearTimeout(retry);
   retry=setTimeout(()=>{retry=null;start()},hudHudBargeInRetryDelay(++attempts,source));
  };
  const start=()=>{
   if(closed||finished||document.hidden)return;
   try{
    heard=""; // Never replay stale words from a previous ended session.
    const next=new Voice();rec=next;
    next.lang="en-US";next.interimResults=true;next.continuous=true;
    next.onresult=event=>{
     if(closed||finished||rec!==next)return;
     let phrase="",gotFinal=false;
     for(let i=0;i<event.results.length;i++){
      phrase+=(event.results[i][0]?.transcript||"")+" ";
      gotFinal=gotFinal||event.results[i].isFinal;
     }
     if(!phrase.trim())return;
     heard=normalizeSpokenHudHudQuestion(phrase.trim()).slice(0,1300);
     // Show what was really heard immediately; never wait until after TTS.
     if(!hudHudSoundsLikeOwnVoice(heard,output.current)){
      attempts=0; // Actual user speech, not our own narration, resets backoff.
      partialCallback.current?.(heard);
     }
     if(silence)clearTimeout(silence);
     // Longer gap for an unfinished conjunction keeps a continuing question
     // intact instead of chopping it after "and", "but" or "because".
     const incomplete=/\b(?:and|but|because|also|so|if|then|what if)\s*$/i.test(heard);
     silence=setTimeout(deliver,incomplete?1450:gotFinal?900:1120);
     if(heard.length>=1250)deliver();
    };
    next.onerror=event=>{
     if(closed||rec!==next)return;
     rec=null;setActive(false);
     if(silence){clearTimeout(silence);silence=null}
     heard="";
     // Browser permission, device capture and unsupported-language failures
     // are terminal. Never keep polling or falsely report "listening".
     if(hudHudBargeInMustStop(event.error)){closed=true;return}
     scheduleRetry("error");
    };
    next.onend=()=>{
     if(closed||rec!==next)return;
     rec=null;setActive(false);
     if(heard&&hudHudValidBargeIn(heard,output.current)){deliver();return}
     if(silence){clearTimeout(silence);silence=null}
     heard="";
     scheduleRetry("end");
    };
    next.start();setActive(true);
   }catch{setActive(false);closed=true}
  };
  start();
  const hidden=()=>{if(document.hidden){closed=true;setActive(false);cleanTimers();rec?.abort()}};
  document.addEventListener("visibilitychange",hidden);
  return()=>{
   closed=true;setActive(false);cleanTimers();
   document.removeEventListener("visibilitychange",hidden);
   if(rec){rec.onresult=null;rec.onerror=null;rec.onend=null;try{rec.abort()}catch{}}
  };
 },[enabled]);
 return active;
}
