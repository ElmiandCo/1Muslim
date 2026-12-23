"use client";
import {useEffect,useRef} from "react";
import type {createHudHudAiVoicePlayer} from "../lib/hudhud-ai-voice-player";
import {hudHudResponseLanguage} from "../lib/hudhud-language-preference";

type Reply={answer?:string;request?:{message:string;context:string}};
export function useHudHudInPlaceReply(options:{enabled:boolean;voice:()=>ReturnType<typeof createHudHudAiVoicePlayer>;
 setText:(text:string)=>void;setChar:(char:number)=>void}){
 const latest=useRef(options);latest.current=options;
 const state=useRef({active:false,sequence:0,request:null as AbortController|null,voice:null as ReturnType<typeof createHudHudAiVoicePlayer>|null});
 const cancel=()=>{
  const s=state.current;s.sequence++;s.request?.abort();s.request=null;s.voice?.stop();s.voice=null;
  if(s.active){s.active=false;latest.current.setText("");latest.current.setChar(-1);}
 };
 useEffect(()=>{
  const hidden=()=>{if(document.hidden)cancel()};
  document.addEventListener("visibilitychange",hidden);
  return()=>{document.removeEventListener("visibilitychange",hidden);cancel()};
 },[]);
 useEffect(()=>{if(!options.enabled){state.current.voice?.stop();state.current.voice=null;}},[options.enabled]);
 const reply=({answer,request}:Reply)=>{
  cancel();const s=state.current,run=s.sequence;s.active=true;
  // A typed submit retains its native audio activation before asynchronous work.
  if(latest.current.enabled){s.voice=latest.current.voice();s.voice.prime()}
  const display=(text:string)=>{
   if(run!==s.sequence||document.hidden)return;
   latest.current.setText(text);latest.current.setChar(-2); // Static answer, not a narration position.
   if(!latest.current.enabled)return;
   const voice=latest.current.voice();s.voice=voice;
   void voice.play(text).finally(()=>{if(run===s.sequence)s.voice=null});
  };
  if(answer){display(answer);return}
  if(!request)return;
  const controller=new AbortController();s.request=controller;
  latest.current.setText("Let me explain that while we keep this slide here.");latest.current.setChar(-2);
  void fetch("/api/discover/ask",{method:"POST",headers:{"Content-Type":"application/json"},signal:controller.signal,
   body:JSON.stringify({message:request.message,query:"",chat:true,responseLanguage:hudHudResponseLanguage(),
    history:[{role:"assistant",content:request.context}]})})
   .then(async response=>{const data=await response.json();if(!response.ok)throw Error("Answer unavailable");
    const text=typeof data.reply==="string"?data.reply:typeof data.answer==="string"?data.answer:typeof data.response==="string"?data.response:typeof data.content==="string"?data.content:"";
    if(!text.trim())throw Error("Answer unavailable");display(text.trim().slice(0,2400));})
   .catch(()=>{if(!controller.signal.aborted)display("I could not retrieve that explanation. Your presentation is still paused here.")})
   .finally(()=>{if(run===s.sequence)s.request=null});
 };
 return {cancel,reply};
}
