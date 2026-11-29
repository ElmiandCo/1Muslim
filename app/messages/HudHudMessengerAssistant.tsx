"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import {hudHudMessageRecipient,parseHudHudDictation,hudHudVoiceAffirmation} from "../lib/hudhud-messenger-intent";
import {hudHudVoiceEnabled} from "../lib/hudhud-voice-preference";
import {createHudHudAiVoicePlayer} from "../lib/hudhud-ai-voice-player";

type SpeechResult={isFinal:boolean;0:{transcript:string}};
type SpeechRecognitionLike={
 lang:string;continuous:boolean;interimResults:boolean;
 onresult:((event:{results:ArrayLike<SpeechResult>})=>void)|null;
 onerror:((event:{error:string})=>void)|null;
 onend:(()=>void)|null;
 start:()=>void;stop:()=>void;abort:()=>void;
};
type SpeechWindow=Window&{SpeechRecognition?:new()=>SpeechRecognitionLike;webkitSpeechRecognition?:new()=>SpeechRecognitionLike};

export default function HudHudMessengerAssistant({
 draft,onChange,onConfirmedSend,arrivedWithHudHud=false
}:{draft:string;onChange:(value:string)=>void;onConfirmedSend:()=>void;arrivedWithHudHud?:boolean}){
 const router=useRouter();
 const [search,setSearch]=useState("");
 const [listening,setListening]=useState(false);
 const [confirming,setConfirming]=useState(false);
 const [notice,setNotice]=useState(arrivedWithHudHud?"What would you like to say? Tap HudHud to dictate.":"");
 const recognition=useRef<SpeechRecognitionLike|null>(null);
 const pendingDraft=useRef(draft);pendingDraft.current=draft;
 const confirmingRef=useRef(confirming);confirmingRef.current=confirming;
 const alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;try{recognition.current?.abort()}catch{}}},[]);
 useEffect(()=>{if(arrivedWithHudHud)setNotice("What would you like to say? Tap HudHud to dictate.")},[arrivedWithHudHud]);
 const announce=(spoken:string)=>{
  if(!hudHudVoiceEnabled())return;
  try{
   const player=createHudHudAiVoicePlayer();
   player.prime();
   void player.play(spoken,()=>{}).catch(()=>false).finally(()=>player.dispose());
  }catch{}
 };
 const navigate=(value:string)=>{
  const q=value.trim().slice(0,100);
  if(!q)return;
  const recipient=hudHudMessageRecipient(q);
  if(recipient){router.push("/messages/new?q="+encodeURIComponent(recipient)+"&hudhud=1");return}
  router.push("/search?q="+encodeURIComponent(q));
 };
 const submitSearch=(event:FormEvent)=>{event.preventDefault();navigate(search)};
 const stop=()=>{const current=recognition.current;recognition.current=null;
  if(current){current.onend=null;current.onresult=null;current.onerror=null;try{current.abort()}catch{}}
  setListening(false);
 };
 const beginVoice=()=>{
  if(listening){stop();return}
  const browser=window as SpeechWindow;
  const Voice=browser.SpeechRecognition||browser.webkitSpeechRecognition;
  if(!Voice){setNotice("Voice dictation is unavailable in this browser. Use the message field.");return}
  const isConfirming=confirmingRef.current;
  const initial=pendingDraft.current;
  try{
   const current=new Voice();recognition.current=current;
   current.lang="en-US";current.continuous=false;current.interimResults=true;
   let heard="";
   current.onresult=event=>{
    if(recognition.current!==current)return;
    let sentence="",isFinal=false;
    for(let index=0;index<event.results.length;index++){
     sentence+=(event.results[index][0]?.transcript||"")+" ";
     if(event.results[index].isFinal)isFinal=true;
    }
    heard=sentence.trim();
    if(!isConfirming){
     const parsed=parseHudHudDictation(heard);
     // Interim transcript always appears inside the REAL native composer.
     if(parsed.text)onChange([initial,parsed.text].filter(Boolean).join(" ").slice(0,4000));
    }
    if(isFinal&&heard.length>1)try{current.stop()}catch{}
   };
   current.onerror=event=>{
    if(recognition.current!==current)return;
    recognition.current=null;setListening(false);
    if(event.error!=="aborted"&&event.error!=="no-speech")setNotice(event.error==="not-allowed"?"Allow microphone access to dictate.":"HudHud couldn't hear that. Tap to try again.");
   };
   current.onend=()=>{
    if(recognition.current!==current||!alive.current)return;
    recognition.current=null;setListening(false);
    if(!heard)return;
    if(isConfirming){
     const answer=hudHudVoiceAffirmation(heard);
     if(answer==="yes"){setConfirming(false);setNotice("Confirmed. Preparing your 10-second undo window.");onConfirmedSend();}
     else if(answer==="no"){setConfirming(false);setNotice("Not sent. You can keep editing.");}
     else{setNotice("Say 'yes, send it' or 'cancel', or use the confirmation buttons.");}
     return;
    }
    // HudHud can also switch conversations by voice from within Messenger.
    // Do not paste "message Ahmed" into the current recipient's draft.
    if(!initial.trim()&&hudHudMessageRecipient(heard)){
     onChange(initial);navigate(heard);return;
    }
    const parsed=parseHudHudDictation(heard);
    if(parsed.sendRequested){
     setConfirming(true);setNotice("Send this message? Say 'yes, send it' or tap Confirm.");
     announce("Ready to send? Say yes, send it, or tap confirm.");
    }else setNotice("Draft ready. Edit it, dictate more, or tap Send.");
   };
   current.start();setListening(true);setNotice(isConfirming?"Listening for yes or cancel…":"Listening. Your words are appearing in the message field…");
  }catch{setNotice("Tap HudHud again to dictate, or type your message.");setListening(false)}
 };
 return <div className="omHudMessengerBar" aria-label="HudHud assistant in Messenger">
  <form role="search" onSubmit={submitSearch} className="omHudMessengerSearch">
   <button type="button" className={"omHudMessengerOrb"+(listening?" isListening":"")} onClick={beginVoice}
    aria-label={listening?"Stop HudHud dictation":confirming?"Speak your send confirmation":"Dictate message with HudHud"} aria-pressed={listening}>
    <img src="/assets/hudhud-logo.PNG" alt=""/>
   </button>
   <input aria-label="Ask HudHud or find a person to message" value={search} type="search"
     onChange={e=>setSearch(e.target.value)} placeholder="Ask HudHud or message someone…" autoComplete="off"/>
   <button className="omHudMessengerGo" type="submit" aria-label="Search with HudHud">⌕</button>
  </form>
  {(notice||confirming)&&<div className="omHudMessengerNotice" role="status">
   <span>{notice}</span>
   {confirming&&<span className="omHudMessengerConfirmActions">
    <button type="button" onClick={()=>{setConfirming(false);setNotice("Not sent. Keep editing your message.")}}>Keep editing</button>
    <button type="button" onClick={()=>{setConfirming(false);setNotice("Confirmed. You can cancel during the pending countdown.");onConfirmedSend()}}>Confirm send</button>
   </span>}
  </div>}
 </div>;
}
