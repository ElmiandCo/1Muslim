"use client";
import {useEffect,useRef,useState} from "react";
import {BASIC_WATCH_SECONDS} from "./deepwatch-access-policy";
import "./deepwatch-access-preview.css";
type SpeechResult={results:ArrayLike<{0:{transcript:string}}>;};
type Recognition={
 lang:string;interimResults:boolean;onresult:((event:SpeechResult)=>void)|null;
 onend:(()=>void)|null;onerror:(()=>void)|null;
 start:()=>void;stop:()=>void;abort:()=>void;
};
type SpeechHost=Window&{webkitSpeechRecognition?:new()=>Recognition;SpeechRecognition?:new()=>Recognition};
type Props={secondsUsed:number;onResume:()=>void;onExit:()=>void};
const prompt="You've enjoyed thirty minutes of DeepWatch. You can continue for free, or look at optional membership plans. No proof of faith or payment is required to continue this preview.";
export default function DeepWatchAccessPreview({secondsUsed,onResume,onExit}:Props){
 const [plansOpen,setPlansOpen]=useState(false);
 const [step,setStep]=useState(0);
 const [freeEntry,setFreeEntry]=useState(false);
 const [reason,setReason]=useState("");
 const [listening,setListening]=useState(false);
 const [voiceSupported,setVoiceSupported]=useState(false);
 const recognition=useRef<Recognition|null>(null);
 useEffect(()=>{
  const host=window as SpeechHost;
  setVoiceSupported(Boolean(host.SpeechRecognition||host.webkitSpeechRecognition));
  return()=>{recognition.current?.abort();recognition.current=null;
   if("speechSynthesis" in window)window.speechSynthesis.cancel()};
 },[]);
 const next=()=>{
  if(step>=2){setStep(3);setFreeEntry(true)}else setStep(v=>v+1);
 };
 const speak=()=>{
  if(!("speechSynthesis" in window))return;
  window.speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(prompt);
  utterance.rate=.94;utterance.volume=.85;
  window.speechSynthesis.speak(utterance);
 };
 const recordReason=()=>{
  if(listening){recognition.current?.stop();return}
  const host=window as SpeechHost;
  const Engine=host.SpeechRecognition||host.webkitSpeechRecognition;
  if(!Engine)return;
  try{
   const rec=new Engine();recognition.current=rec;rec.lang="en-US";rec.interimResults=false;
   rec.onresult=event=>{
    const spoken=Array.from(event.results).map(result=>result[0]?.transcript||"").join(" ").trim().slice(0,360);
    if(spoken)setReason(spoken);
   };
   rec.onend=()=>{if(recognition.current===rec)recognition.current=null;setListening(false)};
   rec.onerror=()=>{if(recognition.current===rec)recognition.current=null;setListening(false)};
   rec.start();setListening(true);
  }catch{setListening(false)}
 };
 const continueFree=()=>{recognition.current?.abort();recognition.current=null;setReason("");onResume()};
 return <div className="dwAccessBackdrop" role="presentation">
   <section className="dwAccessModal" role="dialog" aria-modal="true" aria-labelledby="dwAccessTitle"
     aria-describedby="dwAccessDescription" data-step={step} data-free={freeEntry}>
    <div className="dwAccessGlow" aria-hidden="true"/>
    <div className="dwAccessTop"><span>HudHud · DeepWatch</span><span className="dwAccessPreviewLabel">DEMO · NOT LIVE BILLING</span></div>
    {plansOpen?<>
      <h2 id="dwAccessTitle">Membership options · planned</h2>
      <p id="dwAccessDescription">This is a preview of proposed benefits, not a checkout page. Current live Stripe billing has not yet been updated to these amounts.</p>
      <div className="dwAccessPlans"><article><strong>Basic</strong><span>$1 once · planned</span><small>Movies, Shows and Kids with breaks</small></article><article><strong>Unlocked</strong><span>$15.99/month · planned</span><small>All DeepWatch categories without timed breaks</small></article><article><strong>Pro</strong><span>$100/year · planned</span><small>Full premium access</small></article></div>
      <button className="dwAccessPrimary" onClick={()=>{setPlansOpen(false);setFreeEntry(true)}}>Enter for free instead</button>
      <button className="dwAccessSecondary" onClick={()=>setPlansOpen(false)}>Back to DeepWatch options</button>
    </>:!freeEntry?<>
     <div className="dwAccessVisual" aria-hidden="true">
      <span className="dwAccessRing"><span>{Math.floor(secondsUsed/60)}<small>min</small></span></span>
      <span className="dwAccessPip"/><span className="dwAccessPip"/><span className="dwAccessPip"/>
     </div>
     <h2 id="dwAccessTitle">A little pause. Then more to explore.</h2>
     <p id="dwAccessDescription">You have reached the {BASIC_WATCH_SECONDS/60}-minute preview break. You can continue watching for free, or explore optional membership options.</p>
     <div className="dwAccessActions">
       <button type="button" className="dwAccessPrimary" onClick={()=>setPlansOpen(true)}>See membership options</button>
       <button type="button" className="dwAccessSecondary" onClick={next}>
         {step===0?"Not right now":step===1?"Still not right now":step===2?"Continue without paying":"Enter for free"}
       </button>
       <button type="button" className="dwAccessFreeLink" onClick={()=>setFreeEntry(true)}>Enter for free instead</button>
       <button type="button" className="dwAccessSpeak" onClick={speak}>▶ Hear HudHud explain</button>
     </div>
     <small className="dwAccessFoot">Your faith is not inferred from a payment or voice recording. The three-step color animation is a preview only.</small>
    </>:<>
      <span className="dwAccessFreeMark" aria-hidden="true">✓</span>
      <h2 id="dwAccessTitle">Alhamdulillah. Welcome back.</h2>
      <p id="dwAccessDescription">You can watch another thirty-minute session with Movies, Shows and Kids. This free-entry option is available again whenever you need it.</p>
      <label className="dwAccessReason" htmlFor="dw-access-reason">Would you like to tell HudHud why you chose free entry? <em>Optional</em></label>
      <textarea id="dw-access-reason" maxLength={360} rows={2} value={reason}
        onChange={e=>setReason(e.target.value)} placeholder="You can leave this blank."/>
      {voiceSupported&&<button className="dwAccessSpeak" type="button" onClick={recordReason}>
        {listening?"Stop speaking":"🎙 Speak instead"}
      </button>}
      <small className="dwAccessFoot">This demo does not store the explanation or audio, verify religious identity, or enroll you in a plan. Voice transcription may use your browser's speech service.</small>
      <button type="button" className="dwAccessPrimary" onClick={continueFree}>Enter for free · Keep watching</button>
    </>}
    <button type="button" className="dwAccessExit" onClick={onExit}>Return to Search Home</button>
   </section>
 </div>;
}
