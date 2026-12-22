"use client";
import {useEffect,useState} from "react";
import {shahadaTranscriptWindow} from "../lib/shahada-live-transcript";

type Props={
 message:string;
 state:"checking"|"ready"|"permission"|"listening"|"recognized"|"saving"|"unavailable"|"complete"|"typing";
 seconds:number;
 heardSpeech:boolean;
 transcript:string;
 language:"ar"|"en";
};
function phrase(text:string,limit=240){
 return text.replace(/\s+/g," ").trim().slice(0,limit);
}

/** A presentation-only companion to the animated Search Home typewriter.
 * This is deliberately NOT an input: nobody can accidentally search instead
 * of completing Shahada, and the recording/verification remains separate.
 */
export default function HudHudShahadaGuide({message,state,seconds,heardSpeech,transcript,language}:Props){
 const [typed,setTyped]=useState("");
 const text=phrase(message||(
  state==="checking"?"As-salamu alaykum. I'm HudHud. Preparing your Shahada.":
  state==="permission"?"Allow microphone access so I can listen.":
  state==="listening"?(heardSpeech?"Words received. Continue your Shahada.":"Microphone open. Waiting for your first words."):
  state==="typing"?"Type your declaration, then personally affirm it below.":
  state==="recognized"?"MashaAllah. Your Shahada was recognized.":
  state==="saving"?"I'll save your Shahada securely.":
  state==="complete"?"As-salamu alaykum. Welcome to 1Muslim.":
  state==="unavailable"?"I'm here to help. Try again, or open Help.":
  "As-salamu alaykum. I'm HudHud. Ready when you are."
 ));
 useEffect(()=>{
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduced){setTyped(text);return;}
  setTyped("");
  let count=0;
  const id=window.setInterval(()=>{
   count=Math.min(text.length,count+1);
   setTyped(text.slice(0,count));
   if(count>=text.length)window.clearInterval(id);
  },Math.max(15,Math.min(36,2400/Math.max(1,text.length))));
  return()=>window.clearInterval(id);
 },[text]);
 const live=shahadaTranscriptWindow(transcript);
 const arabic=/[\u0600-\u06ff]/.test(transcript)||(language==="ar"&&!transcript);
 const confirmed=Boolean(transcript)&&(state==="recognized"||state==="saving"||state==="complete");
 const words=text.split(/\s+/).filter(Boolean).length;
 const scale=words<=4?"isShort":words<=12?"isMedium":"isLong";
 return <div className="hudV2GuideCard" aria-label="HudHud Shahada guidance">
  <div className="hudV2GuideTop"><span className="hudV2GuideBrand">HudHud</span>
   <span className="hudV2GuideMode" aria-label="This is guidance, not an interactive search">GUIDANCE</span>
  </div>
  <div className="hudV2LiveWords" data-confirmed={confirmed?"true":"false"} data-language={arabic?"ar":"en"}>
   <div className="hudV2LiveLabel">{state==="typing"?"YOUR TYPED WORDS":"YOUR SPOKEN WORDS"}{confirmed&&<span>✓ Full declaration detected</span>}</div>
   {transcript?<div className="hudV2LiveText" dir="auto" lang={arabic?"ar":"en"} aria-label={transcript}>
     {live.older&&<span className="hudV2OlderWords">{live.older} </span>}<span className="hudV2NewestWords">{live.newest}</span>
   </div>:<p className="hudV2LiveEmpty">{state==="typing"?"Your typing will appear here.":"Your actual words will appear here as you speak."}</p>}
   {live.hidden&&<details className="hudV2FullWords"><summary>Read all captured words</summary><p dir="auto" lang={arabic?"ar":"en"}>{transcript}</p></details>}
  </div>
  <div className={"hudV2GuideTypewriter "+scale} role="status" aria-live="polite" aria-atomic="true">
   <span className="hudV2ScreenReaderOnly">{text}</span>
   <span aria-hidden="true" dir="auto">{typed}<span className={"hudV2TypeCaret"+(typed.length>=text.length?" isDone":"")}/></span>
  </div>
  <div className="hudV2GuideFoot" aria-live="off">
   {state==="listening"?<span className="hudV2GuideRecording"><span className="hudV2LiveDot" aria-hidden="true"/>{heardSpeech?<span>Recording · {seconds}s</span>:<span>Waiting for words · {seconds}s</span>}</span>:
    state==="permission"?<span>Waiting for microphone permission</span>:
    state==="recognized"?<span>Speech recognized</span>:
    state==="complete"?<span>Shahada step complete</span>:
    state==="saving"?<span>Saving your Shahada step…</span>:
    <span>Shahada guidance</span>}
  </div>
 </div>;
}
