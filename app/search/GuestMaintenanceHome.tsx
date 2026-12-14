"use client";

import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import AnimatedMuslimBrand from "../components/AnimatedMuslimBrand";
import {showMaintenanceAccountNotice} from "../lib/guest-maintenance";
import {createHudHudAiVoicePlayer} from "../lib/hudhud-ai-voice-player";
import {buildHudHudStoryboard,type HudHudStoryScene} from "../lib/hudhud-storyboard";
import type {HudHudLine} from "../hudhud/HudHudFocusStage";
import {hudHudVoiceEnabled,setHudHudVoiceEnabled} from "../lib/hudhud-voice-preference";
import "./guest-maintenance-home.css";

type Slide=Extract<HudHudStoryScene,{kind:"verse"|"answer"|"passage"}>;
type Turn={role:"user"|"assistant";content:string};
type Recognition={
 lang:string;continuous:boolean;interimResults:boolean;
 onresult:((event:{results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>})=>void)|null;
 onerror:((event:unknown)=>void)|null;onend:(()=>void)|null;
 start:()=>void;abort:()=>void;
};
type SpeechWindow=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
const suggestions=[
 {title:"The Qur’an",subtitle:"Read and reflect",question:"Read Quran 1:1"},
 {title:"The natural world",subtitle:"Discover something new",question:"How do elephants communicate?"},
 {title:"Space",subtitle:"Explore the universe",question:"Explain how stars are formed."},
 {title:"Everyday learning",subtitle:"Ask a question",question:"Why is sleep important for health?"}
];

/** During the database outage, no entrance curtain, membership rail,
 * absolute-positioned media panes or auth-dependent initialization may
 * obscure the only working public presentation experience.
 * All normal-mode components are left intact. */
export default function GuestMaintenanceHome(){
 const [draft,setDraft]=useState("");
 const [question,setQuestion]=useState("");
 const [slides,setSlides]=useState<Slide[]>([]);
 const [index,setIndex]=useState(0);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [voice,setVoice]=useState(true);
 const [playing,setPlaying]=useState(false);
 const [listening,setListening]=useState(false);
 const [micError,setMicError]=useState("");
 const input=useRef<HTMLTextAreaElement>(null);
 const stage=useRef<HTMLElement>(null);
 const recognition=useRef<Recognition|null>(null);
 const player=useRef<ReturnType<typeof createHudHudAiVoicePlayer>|null>(null);
 const request=useRef<AbortController|null>(null);
 const epoch=useRef(0);
 const history=useRef<Turn[]>([]);
 const current=slides[index];
 const stop=useCallback(()=>{
  epoch.current++;player.current?.stop();setPlaying(false);
 },[]);
 useEffect(()=>{
  setVoice(hudHudVoiceEnabled());
  const url=new URL(window.location.href);
  const q=url.searchParams.get("q");
  if(q)setDraft(q.slice(0,1800));
  return()=>{epoch.current++;request.current?.abort();recognition.current?.abort();player.current?.dispose()};
 },[]);
 const audio=()=>player.current??=createHudHudAiVoicePlayer({allowNativeFallback:true});
 const prime=()=>{if(voice)audio().prime()};
 const playFrom=async(items:Slide[],start:number)=>{
  const token=++epoch.current;
  setPlaying(true);
  for(let i=start;i<items.length&&token===epoch.current;i++){
   setIndex(i);
   const played=await audio().play(items[i].narration);
   if(token!==epoch.current)return;
   if(!played)break;
  }
  if(token===epoch.current)setPlaying(false);
 };
 const submit=async(raw:string)=>{
  const clean=raw.trim().slice(0,1800);
  if(!clean)return;
  recognition.current?.abort();recognition.current=null;setListening(false);
  stop();request.current?.abort();
  const controller=new AbortController();request.current=controller;
  setDraft("");setQuestion(clean);setError("");setBusy(true);
  try{
   const res=await fetch("/api/discover/ask",{
    method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",signal:controller.signal,
    body:JSON.stringify({message:clean,history:history.current.slice(-10),responseLanguage:"auto"})
   });
   const data=await res.json();
   if(controller.signal.aborted)return;
   if(!res.ok||typeof data.reply!=="string"||!data.reply.trim())throw Error(typeof data.error==="string"?data.error:"HudHud is temporarily unavailable. Please try again.");
   const line:HudHudLine={role:"assistant",content:data.reply,images:[],matches:[],presentation:data.presentation,verses:Array.isArray(data.verses)?data.verses:undefined};
   const planned=buildHudHudStoryboard(line).filter((part):part is Slide=>part.kind==="verse"||part.kind==="answer"||part.kind==="passage");
   const verified=planned.filter((part):part is Extract<Slide,{kind:"verse"}>=>part.kind==="verse");
   const next:Slide[]=verified.length?verified:planned.length?planned:[{kind:"answer",text:data.reply,narration:data.reply}];
   history.current=[...history.current,{role:"user",content:clean},{role:"assistant",content:data.reply}].slice(-10) as Turn[];
   setSlides(next);setIndex(0);setBusy(false);
   if(voice)void playFrom(next,0);
  }catch(err){
   if(controller.signal.aborted)return;
   setError(err instanceof Error?err.message:"HudHud is temporarily unavailable. Please try again.");
  }finally{if(!controller.signal.aborted)setBusy(false)}
 };
 const send=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();prime();void submit(draft)};
 const toggleVoice=()=>{
  const next=!voice;setVoice(next);setHudHudVoiceEnabled(next);
  if(!next)stop();else audio().prime();
 };
 const select=(next:number)=>{
  stop();setIndex(Math.min(Math.max(next,0),slides.length-1));
 };
 const listen=()=>{
  if(listening){recognition.current?.abort();recognition.current=null;setListening(false);return}
  const w=window as SpeechWindow;
  const Recognizer=w.SpeechRecognition||w.webkitSpeechRecognition;
  if(!Recognizer){setMicError("Voice input is not supported in this browser. You can still type your question.");input.current?.focus();return}
  stop();prime();setMicError("");
  try{
   const mic=new Recognizer();recognition.current=mic;
   mic.lang=navigator.language||"en-US";mic.continuous=false;mic.interimResults=false;
   mic.onresult=event=>{
    if(recognition.current!==mic)return;
    const words=Array.from(event.results).filter(r=>r.isFinal).map(r=>r[0].transcript).join(" ").trim();
    if(words)void submit(words);
   };
   mic.onerror=()=>{if(recognition.current===mic){setMicError("Microphone unavailable. You can still type your question.");setListening(false)}};
   mic.onend=()=>{if(recognition.current===mic){recognition.current=null;setListening(false)}};
   mic.start();setListening(true);
  }catch{setListening(false);setMicError("Microphone unavailable. You can still type your question.")}
 };
 const newTopic=(text:string)=>{prime();stage.current?.scrollIntoView({block:"nearest",behavior:"smooth"});void submit(text)};
 return <main className="gmHome" data-maintenance-home="visible" aria-label="1Muslim Search Home — guest">
  <header className="gmHeader">
   <a className="gmBrand" href="/search" aria-label="1Muslim.Live home"><AnimatedMuslimBrand/><span>.Live</span></a>
   <div className="gmHeaderActions">
    <button type="button" className="gmIcon" aria-label={voice?"Mute HudHud":"Enable HudHud voice"} aria-pressed={voice} onClick={toggleVoice}>
     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4"/>{voice?<><path d="M16 9a4 4 0 0 1 0 6"/><path d="M19 6a8 8 0 0 1 0 12"/></>:<path d="m17 9 5 6m0-6-5 6"/>}</svg>
    </button>
    <button className="gmAccount" type="button" onClick={showMaintenanceAccountNotice}>Sign in</button>
   </div>
  </header>
  <form className="gmSearch" role="search" onSubmit={send}>
   <svg className="gmSearchIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>
   <textarea ref={input} rows={1} value={draft} maxLength={1800} aria-label="Search 1Muslim with HudHud" placeholder="Search 1Muslim.Live" onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(draft.trim()){prime();void submit(draft)}}}}/>
   <button className="gmIcon gmMic" type="button" aria-label={listening?"Stop listening":"Tap to speak"} aria-pressed={listening} onClick={listen}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-3 0h6"/></svg></button>
   <button className="gmSend" type="submit" aria-label="Ask HudHud" disabled={!draft.trim()}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 18 18 6M8 6h10v10"/></svg></button>
  </form>
  {micError&&<p className="gmMessage" role="status">{micError}</p>}
  <section ref={stage} className="gmStage" aria-label="HudHud presentation" aria-busy={busy}>
   <div className="gmVisual" data-active={busy||playing||listening}>
    <button className="gmOrbButton" type="button" onClick={listen} aria-label={listening?"Stop listening":"Talk to HudHud"}>
     <span className="gmOrbRing" aria-hidden="true"/><span className="gmOrb" aria-hidden="true"/>
    </button>
    <span className="gmOrbLabel" role="status">{busy?"Preparing your presentation…":listening?"Listening…":playing?"HudHud is speaking":current?"HudHud": "HudHud · Ready to explore"}</span>
   </div>
   <div className="gmResponse">
    {question&&<p className="gmQuestion">{question}</p>}
    {error&&<p className="gmError" role="alert">{error}</p>}
    {busy?<div className="gmBusy" role="status"><span/><span/><span/> Finding your answer</div>:current?<>
      <article className="gmSlide" aria-label={"Presentation "+(index+1)+" of "+slides.length}>
       {current.kind==="verse"?<><small>QUR’AN · {current.verse.key}</small><p className="gmArabic" lang="ar" dir="rtl">{current.verse.arabic}</p><p>{current.verse.english}</p><small>{current.verse.translation}</small></>:<p>{current.narration}</p>}
      </article>
      <div className="gmSlideControls">
       <button type="button" aria-label="Previous slide" disabled={index===0} onClick={()=>select(index-1)}>‹</button>
       <span>{index+1} / {slides.length}</span>
       <button type="button" aria-label={playing?"Stop narration":"Play presentation"} onClick={()=>{if(playing){stop();return}audio().prime();void playFrom(slides,index)}}>{playing?"Stop":"Play"}</button>
       <button type="button" aria-label="Next slide" disabled={index>=slides.length-1} onClick={()=>select(index+1)}>›</button>
      </div>
     </>:!error?<><h1>As-salāmu ʿalaykum.</h1><p>Ask HudHud anything. Start a presentation by typing or speaking.</p><button type="button" className="gmTalk" onClick={listen}>{listening?"Stop listening":"Tap to speak"}</button></>:<button className="gmTalk" type="button" onClick={()=>{prime();void submit(question)}}>Try again</button>}
   </div>
  </section>
  <section className="gmExplore" aria-label="Explore 1Muslim">
   <h2>Explore 1Muslim</h2>
   <div className="gmTopics">{suggestions.map(item=><button type="button" key={item.title} onClick={()=>newTopic(item.question)}><strong>{item.title}</strong><small>{item.subtitle}</small><span aria-hidden="true">↗</span></button>)}</div>
  </section>
  <footer className="gmFooter"><button type="button" onClick={showMaintenanceAccountNotice}>Join 1Muslim</button><span>One Muslim · One Ummah</span></footer>
 </main>;
}
