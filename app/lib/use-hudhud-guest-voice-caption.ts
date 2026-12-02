"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {hudHudSoundsLikeOwnVoice} from "./use-hudhud-barge-in";
import {normalizeSpokenHudHudQuestion} from "./hudhud-speech";
import {hudHudGuestCleanCaption,hudHudGuestPureStop,hudHudGuestWaitCount} from "./hudhud-guest-voice-caption";
import {HUDHUD_QUERY_SILENCE_MS,hudHudResolveVoiceQuery,hudHudVoiceYes,hudHudVoiceNo} from "./hudhud-voice-query-intent";

type SpeechResult={isFinal:boolean;0:{transcript:string}};
type SpeechEvent={results:ArrayLike<SpeechResult>};
type Recognizer={
 lang:string;continuous:boolean;interimResults:boolean;
 onresult:((event:SpeechEvent)=>void)|null;
 onerror:((event:{error:string})=>void)|null;
 onend:(()=>void)|null;
 start:()=>void;abort:()=>void;
};
type VoiceWindow=Window&{SpeechRecognition?:new()=>Recognizer;webkitSpeechRecognition?:new()=>Recognizer};
type Caption={text:string;secondWait:boolean;visible:boolean};
type Options={
 onQuestion:(text:string)=>void;onDraft:(text:string)=>void;onStop:()=>void;
 spokenText:string;previousQuery:string;
};
const repeatWait=/^(?:(?:hey\s+)?hud\s?hud[\s,.!]+)?wait(?:[.,!?\s]+wait)+(?:[.,!?\s]+)?$/i;

/** In-memory, permission-gated ASR. Only a finalized *query intent* reaches
 * the keyboard/search backend; interim words stay in ephemeral caption state.
 * The separate AI classifier has a quota and never performs the search.
 */
export function useHudHudGuestVoiceCaption({onQuestion,onDraft,onStop,spokenText,previousQuery}:Options){
 const callbacks=useRef({onQuestion,onDraft,onStop,previousQuery});
 callbacks.current={onQuestion,onDraft,onStop,previousQuery};
 const spoken=useRef(spokenText);spoken.current=spokenText;
 const [active,setActive]=useState(false);
 const [available,setAvailable]=useState(false);
 const [status,setStatus]=useState("");
 const [caption,setCaption]=useState<Caption>({text:"",secondWait:false,visible:false});
 const recognizer=useRef<Recognizer|null>(null),wanted=useRef(false);
 const waitingSince=useRef(0),lastSeen=useRef(""),lastHandled=useRef(""),lastQuery=useRef("");
 const pendingApproval=useRef(""),epoch=useRef(0);
 const hide=useRef<ReturnType<typeof setTimeout>|null>(null);
 const submit=useRef<ReturnType<typeof setTimeout>|null>(null);
 const retry=useRef<ReturnType<typeof setTimeout>|null>(null);
 const intentController=useRef<AbortController|null>(null);
 const failures=useRef(0);
 const clearPending=()=>{
  if(submit.current)clearTimeout(submit.current);submit.current=null;
  intentController.current?.abort();intentController.current=null;
  epoch.current++;
 };
 const showCaption=(text:string,secondWait=false)=>{
  if(hide.current)clearTimeout(hide.current);
  setCaption({text:hudHudGuestCleanCaption(text),secondWait,visible:true});
  hide.current=setTimeout(()=>setCaption(old=>({...old,visible:false})),3900);
 };
 const stopListening=useCallback(()=>{
  wanted.current=false;
  if(retry.current)clearTimeout(retry.current);
  retry.current=null;clearPending();pendingApproval.current="";
  const old=recognizer.current;recognizer.current=null;
  if(old){old.onend=null;old.onerror=null;old.onresult=null;try{old.abort()}catch{}}
  setActive(false);
 },[]);
 const startRecognition=useCallback(function start(){
  if(!wanted.current||document.hidden)return;
  const host=window as VoiceWindow,Voice=host.SpeechRecognition||host.webkitSpeechRecognition;
  if(!Voice){wanted.current=false;setAvailable(false);setStatus("Microphone transcription unavailable on this browser.");return}
  try{
   const rec=new Voice();recognizer.current=rec;
   rec.lang="en-US";rec.continuous=true;rec.interimResults=true;
   lastSeen.current="";
   rec.onresult=event=>{
    if(!wanted.current||recognizer.current!==rec||document.hidden)return;
    const all:string[]=[];
    for(let i=0;i<event.results.length;i++){
     const value=event.results[i]?.[0]?.transcript?.trim();if(value)all.push(value);
    }
    const raw=all.join(" ").trim();
    if(!raw||hudHudSoundsLikeOwnVoice(raw,spoken.current))return;
    failures.current=0;
    const visible=hudHudGuestCleanCaption(raw);
    showCaption(visible);
    if(raw===lastSeen.current)return;
    // Every *changed* interim/final result resets the one-second silence window.
    clearPending();
    lastSeen.current=raw;
    const newSpeech=raw.startsWith(lastHandled.current)?raw.slice(lastHandled.current.length).trim():raw;
    const utterance=normalizeSpokenHudHudQuestion(newSpeech||raw).slice(0,1100);
    const now=Date.now();
    const singleWait=/^(?:(?:hey\s+)?hud\s?hud[\s,.!]+)?wait[.!?,\s]*$/i.test(utterance);
    const secondWait=repeatWait.test(utterance)||
     (singleWait&&waitingSince.current>0&&now-waitingSince.current<=5000);
    if(secondWait){
     waitingSince.current=0;pendingApproval.current="";
     showCaption(hudHudGuestWaitCount(utterance)>=2?utterance:"wait wait",true);
     callbacks.current.onStop();return;
    }
    if(singleWait){waitingSince.current=now;return}
    waitingSince.current=0;
    if(hudHudGuestPureStop(utterance)){
     pendingApproval.current="";showCaption(utterance,true);
     callbacks.current.onStop();return;
    }
    // Only a plain confirmation of an ambiguous pending proposal can approve it.
    if(pendingApproval.current&&hudHudVoiceYes(utterance)){
     const proposed=pendingApproval.current;pendingApproval.current="";
     lastQuery.current=proposed;lastHandled.current=raw;
     callbacks.current.onDraft(proposed);callbacks.current.onQuestion(proposed);
     setStatus("Searching for your confirmed question.");return;
    }
    if(pendingApproval.current&&hudHudVoiceNo(utterance)){
     pendingApproval.current="";lastHandled.current=raw;
     callbacks.current.onDraft("");setStatus("Okay. Tell me what to search.");return;
    }
    const token=epoch.current;
    submit.current=setTimeout(()=>{
     if(!wanted.current||document.hidden||token!==epoch.current)return;
     const prior=lastQuery.current||callbacks.current.previousQuery;
     const controller=new AbortController();intentController.current=controller;
     void hudHudResolveVoiceQuery(utterance,prior,controller.signal).then(decision=>{
      if(!wanted.current||document.hidden||token!==epoch.current||controller.signal.aborted)return;
      if(decision.action==="clear"){
       pendingApproval.current="";lastQuery.current="";lastHandled.current=raw;
       callbacks.current.onDraft("");setStatus("Search cleared.");return;
      }
      if(decision.action==="hold"){callbacks.current.onDraft("");setStatus("Listening. I won't search yet.");return}
      if(decision.action==="none"){callbacks.current.onDraft("");setStatus("");return}
      if(decision.action==="review"){
       lastHandled.current=raw;
       pendingApproval.current=decision.query;
       // Never place an unapproved guess in the actual search field.
       callbacks.current.onDraft("");
       setStatus("Did you mean: "+decision.query+"? Say yes to search, or correct it.");return;
      }
      if(decision.query===lastQuery.current&&raw===lastHandled.current)return;
      pendingApproval.current="";lastQuery.current=decision.query;lastHandled.current=raw;
      callbacks.current.onDraft(decision.query);
      callbacks.current.onQuestion(decision.query);
      setStatus("");
     }).catch(()=>{});
    },HUDHUD_QUERY_SILENCE_MS);
   };
   rec.onerror=error=>{
    if(recognizer.current!==rec)return;
    recognizer.current=null;setActive(false);clearPending();
    if(["not-allowed","service-not-allowed","audio-capture"].includes(error.error)){
     wanted.current=false;setStatus("Microphone unavailable. Use the Search field above.");
    }else if(failures.current++<2)retry.current=setTimeout(start,800);
    else{wanted.current=false;setStatus("Voice recognition stopped. Tap to retry.")}
   };
   rec.onend=()=>{
    if(recognizer.current!==rec)return;
    recognizer.current=null;setActive(false);
    if(!wanted.current||document.hidden)return;
    if(failures.current++<3)retry.current=setTimeout(start,550);
    else{wanted.current=false;setStatus("Tap microphone to resume listening.")}
   };
   rec.start();setActive(true);setStatus("");
  }catch{
   wanted.current=false;recognizer.current=null;setActive(false);
   setStatus("Tap the microphone again or type your question.");
  }
 },[]);
 const toggle=useCallback(()=>{
  if(wanted.current){stopListening();return}
  wanted.current=true;lastHandled.current="";lastSeen.current="";
  lastQuery.current="";pendingApproval.current="";waitingSince.current=0;
  failures.current=0;startRecognition();
 },[startRecognition,stopListening]);
 useEffect(()=>{
  const host=window as VoiceWindow;
  setAvailable(Boolean(host.SpeechRecognition||host.webkitSpeechRecognition));
  const onVisibility=()=>{if(document.hidden)stopListening()};
  document.addEventListener("visibilitychange",onVisibility);
  return()=>{
   document.removeEventListener("visibilitychange",onVisibility);stopListening();
   if(hide.current)clearTimeout(hide.current);
  };
 },[stopListening]);
 return {caption,active,available,status,toggle};
}
