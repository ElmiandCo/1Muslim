"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {hudHudSoundsLikeOwnVoice} from "./use-hudhud-barge-in";
import {normalizeSpokenHudHudQuestion} from "./hudhud-speech";
import {hudHudQuietInterrupt,hudHudVoiceSlideStep,hudHudVoiceSearchQuery} from "./hudhud-voice-turn";
import {hudHudResolveSpokenFollowup} from "./hudhud-live-followup";
import {hudHudSpeechDecision} from "./hudhud-speech-decision";
import {hudHudGuestCleanCaption,hudHudGuestCanSubmit,
 hudHudGuestPureStop,hudHudGuestWaitCount} from "./hudhud-guest-voice-caption";

type SpeechResult={isFinal:boolean;0:{transcript:string}};
type SpeechEvent={results:ArrayLike<SpeechResult>};
type Recognizer={
 lang:string;continuous:boolean;interimResults:boolean;
 onresult:((event:SpeechEvent)=>void)|null;
 onstart:(()=>void)|null;
 onerror:((event:{error:string})=>void)|null;
 onend:(()=>void)|null;
 start:()=>void;abort:()=>void;
};
type VoiceWindow=Window&{SpeechRecognition?:new()=>Recognizer;webkitSpeechRecognition?:new()=>Recognizer};
type Caption={text:string;secondWait:boolean;visible:boolean};
type Options={onQuestion:(text:string,kind?:"search"|"chat")=>void;onStop:()=>void;onEnd?:()=>void;onSlide?:(step:-1|1)=>void;spokenText:string;priorQuestion?:string};
const repeatWait=/^(?:(?:hey\s+)?hud\s?hud[\s,.!]+)?wait(?:[.,!?\s]+wait)+(?:[.,!?\s]+)?$/i;

/**
 * Explicitly activated, guest-safe speech transcription.
 * Raw audio never leaves this component or enters application storage; the
 * browser/OS recognition service may process microphone input itself.
 * Only final text deliberately recognized as a question is sent to HudHud.
 */
export function useHudHudGuestVoiceCaption({onQuestion,onStop,onEnd,onSlide,spokenText,priorQuestion=""}:Options){
 const context=useRef(priorQuestion);context.current=priorQuestion;
 const callbacks=useRef({onQuestion,onStop,onEnd,onSlide});
 callbacks.current={onQuestion,onStop,onEnd,onSlide};
 const spoken=useRef(spokenText);
 spoken.current=spokenText;
 const [active,setActive]=useState(false);
 const [available,setAvailable]=useState(false);
 const [permissionResolved,setPermissionResolved]=useState(false);
 const [status,setStatus]=useState("");
 const [caption,setCaption]=useState<Caption>({text:"",secondWait:false,visible:false});
 const recognizer=useRef<Recognizer|null>(null);
 const wanted=useRef(false);
 const waitingSince=useRef(0);
 const lastFinalSignature=useRef("");
 const submitted=useRef("");
 const lastQuiet=useRef<{text:string;at:number}>({text:"",at:0});
 const hide=useRef<ReturnType<typeof setTimeout>|null>(null);
 const submit=useRef<ReturnType<typeof setTimeout>|null>(null);
 const retry=useRef<ReturnType<typeof setTimeout>|null>(null);
 const failures=useRef(0);
 const clearSubmit=()=>{if(submit.current)clearTimeout(submit.current);submit.current=null};
 const showCaption=(text:string,secondWait=false)=>{
  if(hide.current)clearTimeout(hide.current);
  setCaption({text:hudHudGuestCleanCaption(text),secondWait,visible:true});
  // 3.9 seconds visible + 1.1s CSS disappearance = within 5 seconds.
  hide.current=setTimeout(()=>setCaption(old=>({...old,visible:false})),3900);
 };
 const stopListening=useCallback(()=>{
  wanted.current=false;
  if(retry.current)clearTimeout(retry.current);
  retry.current=null;
  clearSubmit();
  const old=recognizer.current;
  recognizer.current=null;
  if(old){old.onstart=null;old.onend=null;old.onerror=null;old.onresult=null;try{old.abort()}catch{}}
  setActive(false);
 },[]);
 const startRecognition=useCallback(function start(){
  if(!wanted.current||document.hidden)return;
  const host=window as VoiceWindow;
  const Voice=host.SpeechRecognition||host.webkitSpeechRecognition;
  if(!Voice){wanted.current=false;setAvailable(false);setStatus("Microphone transcription unavailable on this browser.");return}
  try{
   const rec=new Voice();
   recognizer.current=rec;
   rec.lang="en-US";rec.continuous=true;rec.interimResults=true;
   // The browser fires start after its microphone permission decision.
   rec.onstart=()=>setPermissionResolved(true);
   lastFinalSignature.current="";
   let consumed="";
   let dispatchedAt=0;
   rec.onresult=event=>{
    if(!wanted.current||recognizer.current!==rec||document.hidden)return;
    const parts:string[]=[],finals:string[]=[];
    for(let i=0;i<event.results.length;i++){
     const part=event.results[i]?.[0]?.transcript?.trim();
     if(!part)continue;
     parts.push(part);
     if(event.results[i].isFinal)finals.push(part);
    }
    const raw=parts.join(" ").trim();
    if(!raw)return;
    // Web Speech sends a CUMULATIVE result list. Keep the same recognizer
    // alive across questions while ignoring already submitted segments.
    if(consumed&&raw===consumed)return;
    const fresh=raw.startsWith(consumed)?raw.slice(consumed.length).trim():raw;
    if(!fresh||hudHudSoundsLikeOwnVoice(fresh,spoken.current))return;
    failures.current=0;
    showCaption(fresh);
    clearSubmit();
    const now=Date.now();
    const decision=hudHudSpeechDecision(hudHudResolveSpokenFollowup(fresh,context.current));
    if(decision.kind==="end"){
     consumed=raw;submitted.current="";callbacks.current.onEnd?.();return;
    }
    if(decision.kind==="pause"){
     if(fresh!==lastQuiet.current.text||now-lastQuiet.current.at>450){
      lastQuiet.current={text:fresh,at:now};
      callbacks.current.onStop();
     }
     consumed=raw;return;
    }
    if(decision.kind==="slide"){
     consumed=raw;callbacks.current.onSlide?.(decision.step);return;
    }
    if(decision.kind==="idle")return;
    const finalRaw=finals.join(" ").trim();
    const stable=finalRaw===raw;
    const snapshot=raw;
    submit.current=setTimeout(()=>{
     if(!wanted.current||document.hidden||recognizer.current!==rec||consumed===snapshot)return;
     if(Date.now()-dispatchedAt<500)return;
     consumed=snapshot;submitted.current=decision.query;dispatchedAt=Date.now();
     setCaption(old=>({...old,visible:false}));
     callbacks.current.onQuestion(decision.query,decision.kind);
    },stable?1100:1600);
   };
   rec.onerror=error=>{
    if(recognizer.current!==rec)return;
    recognizer.current=null;setActive(false);
    if(["not-allowed","service-not-allowed","audio-capture"].includes(error.error)){
     setPermissionResolved(true); // Native Cancel / denial also unlocks the intro.
     wanted.current=false;
     setStatus("Microphone unavailable. Use the Search field above.");
    }else if(failures.current++<2){
     retry.current=setTimeout(start,800);
    }else{
     wanted.current=false;setStatus("Voice recognition stopped. Tap to retry.");
    }
   };
   rec.onend=()=>{
    if(recognizer.current!==rec)return;
    recognizer.current=null;setActive(false);
    if(!wanted.current||document.hidden)return;
    // Browser recognition chunks may end on idle; keep the consented
    // listening intention alive, with a short backoff and explicit mic-off.
    retry.current=setTimeout(start,650);
   };
   rec.start();setActive(true);setStatus("");
  }catch{
   setPermissionResolved(true); // A rejected microphone attempt has settled.
   wanted.current=false;recognizer.current=null;setActive(false);
   setStatus("Tap the microphone again or type your question.");
  }
 },[]);
 const toggle=useCallback(()=>{
  if(wanted.current){stopListening();return}
  wanted.current=true;submitted.current="";waitingSince.current=0;
  failures.current=0;
  startRecognition(); // Must run synchronously from the user's click.
 },[startRecognition,stopListening]);
 useEffect(()=>{
  // Returning guests with an already decided microphone choice do not
  // receive a new OS prompt; allow their intro without requesting access.
  let live=true;
  let permission:PermissionStatus|null=null;
  const read=()=>{if(live&&permission&&permission.state!=="prompt")setPermissionResolved(true)};
  if(navigator.permissions?.query){
   void navigator.permissions.query({name:"microphone" as PermissionName}).then(result=>{
    if(!live)return;
    permission=result;
    permission.addEventListener("change",read);
    read();
    // Existing permission: rearm on app entry, no new prompt and no
    // manual tap. A first-time visitor still chooses Allow explicitly.
    if(result.state==="granted"&&!wanted.current&&!document.hidden){
     wanted.current=true;failures.current=0;startRecognition();
    }
   }).catch(()=>{/* Some Safari versions lack this permission query. */});
  }
  return()=>{live=false;permission?.removeEventListener("change",read)};
 },[startRecognition]);
 useEffect(()=>{
  const host=window as VoiceWindow;
  setAvailable(Boolean(host.SpeechRecognition||host.webkitSpeechRecognition));
  const onVisibility=()=>{if(document.hidden)stopListening()};
  document.addEventListener("visibilitychange",onVisibility);
  return()=>{
   document.removeEventListener("visibilitychange",onVisibility);
   stopListening();
   if(hide.current)clearTimeout(hide.current);
  };
 },[stopListening]);
 return {caption,active,available,status,toggle,permissionResolved};
}
