"use client";
import {correctWakeWord,wakeConfidence} from "../lib/hudhud-living-query";
import {hudHudLatestVoiceIntent as finalIntent} from "../lib/hudhud-smart-speech.mjs";
import {echoSegments} from "./hudhud-playback-echo";
import {useEffect,useRef,useState} from "react";
import {normalizeSpokenHudHudQuestion} from "./hudhud-speech";
import {hudHudQuietInterrupt,hudHudVoiceSlideStep} from "./hudhud-voice-turn";
import {hudHudRecognitionLang} from "./hudhud-language-preference";
import {fusionIntent} from "./hudhud-fusion";
import {hudHudMeaningfulInterim} from "./hudhud-listening-yield";
import {hudHudChoiceReply} from "./hudhud-offered-followup.mjs";
import {createWritingSpeechRouter} from "./hudhud-writing-draft";

type Result={isFinal:boolean;0:{transcript:string;confidence?:number}};
type RecognitionEvent={results:ArrayLike<Result>};
type Recognizer={
 lang:string;interimResults:boolean;continuous:boolean;
 onstart:(()=>void)|null;
 onspeechstart?:(()=>void)|null;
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
 // Cloud/native TTS may leak a tiny "Uh-huh" back into Web Speech.
 // Suppress it ONLY when it is the EXACT current assistant cue, not when
 // the person gives an unrelated short reply of their own.
 if(actual===output&&/^(?:uh huh|mm hmm|mmm|oh|okay)$/.test(actual))return true;
 if(output.includes(actual)&&actual.length>=7)return true;
 const h=new Set(actual.split(" ").filter(w=>w.length>2));
 const s=new Set(output.split(" ").filter(w=>w.length>2));
 if(h.size<3)return false;
 let matched=0;
 for(const term of h)if(s.has(term))matched++;
 return matched/h.size>=.75;
}
const commands=/^(?:hud\s?hud[,.:! ]+)?(?:wait|stop|hold on|pause|actually|no|also|but|one more|add|correct|what about)\b/i;
export function hudHudValidBargeIn(heard:string,spoken:string,acceptShortReply=false):boolean{
 const text=normalizeSpokenHudHudQuestion(heard.trim()).slice(0,1300);
 if(hudHudSoundsLikeOwnVoice(text,spoken))return false;
 // Only a genuine, current HudHud offer authorizes a one-word reply mid-TTS.
 if(acceptShortReply&&hudHudChoiceReply(text))return true;
 if(fusionIntent(text)||hudHudQuietInterrupt(text)||hudHudVoiceSlideStep(text)!==null)return true;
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
export function useHudHudBargeIn({enabled,spokenText,onUtterance,onInterim,onCamera,rawTranscript,acceptShortReply=false,isConversation,onDraftCaptured,isWritingCanvasOpen}:{
 enabled:boolean;spokenText:string;isConversation?:(text:string)=>boolean;acceptShortReply?:boolean;onUtterance:(text:string)=>void;
 rawTranscript?:{current:string};
 onInterim?:(text:string)=>void;onCamera?:(text:string)=>boolean;
 onDraftCaptured?:()=>void;
 isWritingCanvasOpen?:()=>boolean;
}):boolean{
 const camera=useRef(onCamera);camera.current=onCamera;
 const callback=useRef(onUtterance);callback.current=onUtterance;
 const partialCallback=useRef(onInterim);partialCallback.current=onInterim;
 const draftCallback=useRef(onDraftCaptured);draftCallback.current=onDraftCaptured;
 const writingCanvasOpen=useRef(isWritingCanvasOpen);writingCanvasOpen.current=isWritingCanvasOpen;
 const output=useRef(spokenText);output.current=spokenText;
 // No recorder restart when a spoken offer is created/consumed.
 const contextual=useRef(isConversation);contextual.current=isConversation;
 const shortReply=useRef(acceptShortReply);shortReply.current=acceptShortReply;
 const [active,setActive]=useState(false);
 useEffect(()=>{
  if(!enabled){setActive(false);return}
  const host=window as VoiceWindow;
  const Voice=host.SpeechRecognition||host.webkitSpeechRecognition;
  if(!Voice){setActive(false);return}
  let closed=false,rec:Recognizer|null=null,heard="",finished=false,attempts=0,restarts=0;
  let silence:ReturnType<typeof setTimeout>|null=null,retry:ReturnType<typeof setTimeout>|null=null;
  const cleanTimers=()=>{if(silence)clearTimeout(silence);silence=null;if(retry)clearTimeout(retry);retry=null};
  // Repeated Safari idle chunks must not open/close the iPhone audio route
  // every 650ms. A real recognized phrase resets this bounded backoff.
  const restartDelay=()=>Math.min(3800,650+(restarts++*550));
  const deliver=()=>{
   if(closed||finished)return;
   const text=normalizeSpokenHudHudQuestion(heard.trim()).slice(0,1300);
   if(!hudHudValidBargeIn(text,output.current,shortReply.current)&&
      (!contextual.current?.(text)||hudHudSoundsLikeOwnVoice(text,output.current)))return;
   finished=true;setActive(false);cleanTimers();
   const previous=rec;rec=null;
   if(previous){previous.onresult=null;previous.onspeechstart=null;previous.onerror=null;previous.onend=null;try{previous.abort()}catch{}}
   callback.current(text);
  };
  const start=()=>{
   if(closed||finished||document.hidden)return;
   try{
    const next=new Voice();rec=next;heard="";
    next.lang=hudHudRecognitionLang();next.interimResults=true;next.continuous=true;
    const isEcho=echoSegments();
    const routeWritingSpeech=createWritingSpeechRouter();
    let consumed=0;
    next.onstart=()=>{if(!closed&&!finished&&rec===next)setActive(true)};
    next.onspeechstart=()=>{
     if(closed||finished||rec!==next||!draftCallback.current)return;
     if(routeWritingSpeech.begin(writingCanvasOpen.current?.()===true)){
      heard="";if(rawTranscript)rawTranscript.current="";
      if(silence)clearTimeout(silence);silence=null;
      draftCallback.current();
     }
    };
    next.onresult=event=>{
     if(closed||finished||rec!==next)return;
     const segments:{text:string;confidence?:number}[]=[];
     let phrase="",gotFinal=event.results.length>0;
     for(let i=consumed;i<event.results.length;i++){
      if(isEcho(i,event.results[i][0]?.transcript||"",event.results[i].isFinal))continue;
      segments.push({text:event.results[i][0].transcript,confidence:event.results[i][0].confidence});
      phrase+=(event.results[i][0]?.transcript||"")+" ";
      gotFinal=gotFinal&&event.results[i].isFinal;
     }
     if(!phrase.trim()){heard="";if(silence)clearTimeout(silence);return}
     const raw=phrase.trim();
     heard=normalizeSpokenHudHudQuestion(finalIntent(correctWakeWord(raw,wakeConfidence(segments,raw)))).slice(0,1300);
     if(hudHudSoundsLikeOwnVoice(raw,output.current)||hudHudSoundsLikeOwnVoice(heard,output.current)){
      if(gotFinal)consumed=event.results.length;
      heard="";if(silence)clearTimeout(silence);return;
     }
     // Draft-owned turns must never reach camera commands, the silence timer,
     // the live transcript, or normal barge-in submission, even after close.
     if(draftCallback.current&&routeWritingSpeech(raw,gotFinal,writingCanvasOpen.current?.()===true)){
      if(gotFinal)consumed=event.results.length;
      heard="";if(rawTranscript)rawTranscript.current="";
      if(silence)clearTimeout(silence);silence=null;attempts=0;restarts=0;
      draftCallback.current();return;
     }
     if(rawTranscript)rawTranscript.current=raw.slice(0,1300);
     // A completed local camera instruction keeps the same consented
     // recognition session and playback clock for the next command.
     if(gotFinal&&!hudHudSoundsLikeOwnVoice(heard,output.current)&&camera.current?.(heard)){
      consumed=event.results.length;heard="";cleanTimers();return;
     }
     attempts=0;restarts=0; // Real words mean the current audio session recovered.
     // Show what was really heard immediately; never wait until after TTS.
     if(hudHudMeaningfulInterim(heard)&&!hudHudSoundsLikeOwnVoice(heard,output.current))partialCallback.current?.(heard);
     if(silence)clearTimeout(silence);
     // Longer gap for an unfinished conjunction keeps a continuing question
     // intact instead of chopping it after "and", "but" or "because".
     const incomplete=/\b(?:and|but|because|also|so|if|then|what if)\s*$/i.test(heard);
     // Single/double/triple "wait" and "HudHud" immediately stop TTS;
     // no long acknowledgment or 900ms silence penalty. An unambiguous
     // "go back"/"next slide" also moves without opening an AI turn.
     if(hudHudQuietInterrupt(heard)||(gotFinal&&hudHudVoiceSlideStep(heard)!==null)){deliver();return}
     if(!gotFinal||incomplete){heard="";return}
     silence=setTimeout(deliver,incomplete?1450:gotFinal?900:1120);
     if(heard.length>=1250)deliver();
    };
    next.onerror=event=>{
     if(closed||rec!==next)return;
     rec=null;setActive(false);
     if(event.error==="not-allowed"||event.error==="service-not-allowed"||event.error==="audio-capture"){closed=true;setActive(false);return}
     // Safari may briefly close SpeechRecognition while audio is playing.
     // A recoverable no-speech end must NOT permanently drop the user's
     // already-consented listening session between presentation slides.
     if(!finished&&(event.error==="no-speech"||event.error==="aborted")){
      retry=setTimeout(start,restartDelay());return;
     }
     if(!finished&&attempts++<3)retry=setTimeout(start,restartDelay());
     else {closed=true;setActive(false);}
    };
    next.onend=()=>{
     if(closed||rec!==next)return;
     rec=null;setActive(false);
     if(heard){deliver();if(finished)return}
     // Browsers frequently end an otherwise healthy microphone recognition
     // chunk. Restart ONLY while the explicit session remains enabled and
     // visible; hard permission failures still close it immediately.
     if(!finished)retry=setTimeout(start,restartDelay());
    };
    next.start();
   }catch{setActive(false);closed=true}
  };
  start();
  const hidden=()=>{if(document.hidden){closed=true;setActive(false);rec?.abort()}};
  document.addEventListener("visibilitychange",hidden);
  return()=>{
   closed=true;setActive(false);cleanTimers();
   document.removeEventListener("visibilitychange",hidden);
   if(rec){rec.onresult=null;rec.onspeechstart=null;rec.onerror=null;rec.onend=null;try{rec.abort()}catch{}}
  };
 },[enabled]);
 return enabled&&active;
}
