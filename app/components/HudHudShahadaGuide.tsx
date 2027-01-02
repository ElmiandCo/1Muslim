"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {SHAHADA_ARABIC} from "../lib/shahada-recognition";
import {likelyShahadaSpeech,shahadaTranscriptWindow} from "../lib/shahada-live-transcript";

type Props={
 message:string;
 state:"checking"|"ready"|"permission"|"listening"|"recognized"|"saving"|"unavailable"|"complete"|"typing";
 seconds:number;
 heardSpeech:boolean;
 transcript:string;
 language:"ar"|"en";
 typedSource:boolean;
 typedMatch:boolean;
 recording?:ReactNode;
 playback?:ReactNode;
};
function phrase(text:string,limit=240){
 return text.replace(/\s+/g," ").trim().slice(0,limit);
}

/** A presentation-only companion to the animated Search Home typewriter.
 * This is deliberately NOT an input: nobody can accidentally search instead
 * of completing Shahada, and the recording/verification remains separate.
 */
export default function HudHudShahadaGuide({message,state,heardSpeech,transcript,language,typedSource,typedMatch,recording,playback}:Props){
 const [typed,setTyped]=useState("");
 const wordsRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{const el=wordsRef.current;if(el)el.scrollTop=el.scrollHeight;},[transcript]);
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
 const immediate=Boolean(message)||state==="typing"||state==="permission"||state==="recognized"||state==="saving"||state==="complete"||state==="unavailable";
 useEffect(()=>{
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduced||immediate){setTyped(text);return;}
  setTyped("");
  let count=0;
  const id=window.setInterval(()=>{
   count=Math.min(text.length,count+1);
   setTyped(text.slice(0,count));
   if(count>=text.length)window.clearInterval(id);
  },Math.max(15,Math.min(36,2400/Math.max(1,text.length))));
  return()=>window.clearInterval(id);
 },[text,immediate]);
 const displayed=immediate?text:typed;
 const live=shahadaTranscriptWindow(transcript);
 const arabic=/[\u0600-\u06ff]/.test(transcript)||(language==="ar"&&!transcript);
 const confirmed=Boolean(transcript)&&(typedSource?typedMatch:state==="recognized"||state==="saving"||state==="complete");
 const signal=confirmed?"confirmed":!typedSource&&state==="listening"&&likelyShahadaSpeech(transcript)?"partial":"none";
 const words=text.split(/\s+/).filter(Boolean).length;
 const scale=words<=4?"isShort":words<=12?"isMedium":"isLong";
 return <div className="hudV2GuideCard" aria-label="HudHud Shahada guidance">
  <div className="hudV2GuideTop"><span className="hudV2GuideBrand">HudHud</span>
   <span className="hudV2GuideMode" aria-label="This is guidance, not an interactive search">GUIDANCE</span>
  </div>
  {recording}
  <div className="hudV2LiveWords" data-confirmed={confirmed?"true":"false"} data-shahada-signal={signal} data-language={arabic?"ar":"en"}>
   <div className="hudV2LiveLabel">{typedSource?"YOUR TYPED WORDS":"YOUR SPOKEN WORDS"}{signal!=="none"&&<span className="hudV2DeclarationSignal"><i aria-hidden="true"/>{confirmed?(typedSource?"✓ Both clauses detected":"✓ Full declaration detected"):"Declaration words detected"}</span>}</div>
   {transcript?<div ref={wordsRef} className="hudV2LiveText" role="region" tabIndex={0} dir="auto" lang={arabic?"ar":"en"} aria-label={transcript}>
     {live.older&&<span className="hudV2OlderWords">{live.older} </span>}<span className="hudV2NewestWords">{live.newest}</span>
   </div>:<p className="hudV2LiveEmpty">{typedSource?"Your typing will appear here.":"Your actual words will appear here as you speak."}</p>}
   {live.hidden&&<details className="hudV2FullWords"><summary>Read all captured words</summary><p dir="auto" lang={arabic?"ar":"en"}>{transcript}</p></details>}
  </div>
  {!typedSource&&confirmed&&!arabic&&<div className="hudV2ArabicReference"><small>Shahada · Arabic</small><p lang="ar" dir="rtl">{SHAHADA_ARABIC}</p></div>}
  {playback}
  <div className="hudV2GuideFoot" aria-live="off">
   {state==="listening"?<span className="hudV2GuideRecording"><span className="hudV2LiveDot" aria-hidden="true"/>{heardSpeech?<span>Recording</span>:<span>Waiting for words</span>}</span>:
    state==="permission"?<span>Waiting for microphone permission</span>:
    state==="recognized"?<span>Speech recognized</span>:
    state==="complete"?<span>Shahada step complete</span>:
    state==="saving"?<span>Saving your Shahada step…</span>:
    <span>Shahada guidance</span>}
  </div>
  <div className={"hudV2GuideTypewriter "+scale} role="status" aria-live="polite" aria-atomic="true">
   <span className="hudV2ScreenReaderOnly">{text}</span>
   <span aria-hidden="true" dir="auto">{displayed}<span className={"hudV2TypeCaret"+(displayed.length>=text.length?" isDone":"")}/></span>
  </div>
 </div>;
}
