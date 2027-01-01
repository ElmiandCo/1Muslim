"use client";
import {useEffect,useId,useRef,useState,type PointerEvent as ReactPointerEvent,type KeyboardEvent as ReactKeyboardEvent} from "react";
import HudHudVoiceRibbon from "../components/HudHudVoiceRibbon";
import {hudHudMiddleLiveCaption,hudHudUniquePresentationLinks} from "../lib/hudhud-live-middle-caption.mjs";
import "./hudhud-home-owner-polish.css";
import type {HudHudAudioBands} from "../components/HudHudSpectralWaves";
import {VISUALIZERS,VISUALIZER_CHANGE,readVisualizer,saveVisualizer,visualizerIndex,visualizerTransform} from "../components/hudhud-visualizer-preference";
import {RIBBON_STRANDS,strandPath} from "../lib/hudhud-ribbon";

/** The existing recognizer, not this component, owns the microphone.
 * The static strands are decorative. Actual audio intensity comes only from
 * HudHudVoiceRibbon's measured mic/output data and is never faked.
 */
type Props={
 listening:boolean;speaking:boolean;preparing:boolean;paused:boolean;
 transcript:string;heardText:string;answer:string;onTalk?:()=>void;
 presenting?:boolean;currentSpeech?:string;speechChar?:number;onControlHost?:(node:HTMLDivElement|null)=>void;
 bands:HudHudAudioBands;
 links?:{title:string;url:string}[];
};
export default function HudHudHomeVisualizer({listening,speaking,preparing,paused,transcript,heardText,answer,onTalk,presenting=false,currentSpeech="",speechChar=0,onControlHost,bands,links=[]}:Props){
 const [preset,setPreset]=useState(0);
 const [lastSwipe,setLastSwipe]=useState<"left"|"right"|null>(null);
 const [pending,setPending]=useState<number|null>(null),[confirmation,setConfirmation]=useState(false);
 const confirmTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const uid=useId().replace(/:/g,"");
 const origin=useRef<{x:number;y:number;id:number}|null>(null);
 const swipeTimeout=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>{
  setPreset(readVisualizer());
  const change=(event:Event)=>{setPreset(visualizerIndex((event as CustomEvent<number>).detail));setPending(null)};
  window.addEventListener(VISUALIZER_CHANGE,change);
  return()=>{window.removeEventListener(VISUALIZER_CHANGE,change);if(swipeTimeout.current)clearTimeout(swipeTimeout.current);if(confirmTimer.current)clearTimeout(confirmTimer.current)};
 },[]);
 const choose=(direction:-1|1)=>{
  const next=((pending??preset)+direction+VISUALIZERS.length)%VISUALIZERS.length;
  setPending(next);setConfirmation(false);setLastSwipe(direction===1?"left":"right");
  if(swipeTimeout.current)clearTimeout(swipeTimeout.current);
  swipeTimeout.current=setTimeout(()=>setLastSwipe(null),610);
 };
 const tap=()=>{
  if(pending!==null){
   saveVisualizer(pending);setPreset(pending);setPending(null);setConfirmation(true);
   if(confirmTimer.current)clearTimeout(confirmTimer.current);
   confirmTimer.current=setTimeout(()=>setConfirmation(false),1550);
  }else onTalk?.();
 };
 const onDown=(event:ReactPointerEvent<HTMLElement>)=>{
  if(event.target instanceof Element&&event.target.closest("button,a,input,textarea,select"))return;
  origin.current={x:event.clientX,y:event.clientY,id:event.pointerId};
 };
 const onUp=(event:ReactPointerEvent<HTMLElement>)=>{
  const start=origin.current;origin.current=null;
  if(!start||start.id!==event.pointerId)return;
  if(event.target instanceof Element&&event.target.closest("button,a,input,textarea,select"))return;
  const dx=event.clientX-start.x,dy=event.clientY-start.y;
  if(Math.abs(dx)>=44&&Math.abs(dx)>Math.abs(dy)*1.2){choose(dx<0?1:-1);return}
  if(Math.hypot(dx,dy)<15)tap();
 };
 const onKey=(event:ReactKeyboardEvent<HTMLElement>)=>{
  if(event.target!==event.currentTarget)return;
  if(event.key==="ArrowLeft"||event.key==="ArrowRight"){event.preventDefault();choose(event.key==="ArrowRight"?1:-1)}
  if(event.key==="Enter"||event.key===" "){event.preventDefault();tap()}
 };
 const userText=transcript.trim();
 const currentCaption=presenting&&speaking&&!paused?hudHudMiddleLiveCaption(currentSpeech||answer,speechChar):"";
 const text=userText||currentCaption||!presenting&&speaking&&answer.trim().slice(-150)||preparing&&"Thinking…"
  ||!listening&&heardText.trim()||"";
 const identity=userText||!speaking&&!preparing&&heardText.trim()?"You":speaking?"HudHud":preparing?"HudHud":"";
 const preview=pending??preset;
 const shownLinks=presenting?hudHudUniquePresentationLinks(links):[];
 return <section className="hhMiddleVisualizer" aria-label="Speech visualizer. Tap to speak, swipe left or right to change colors."
  role="group" tabIndex={0} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={()=>origin.current=null}
  onKeyDown={onKey} data-visualizer={preview} data-swipe={lastSwipe||"none"} data-pending={pending!==null?"true":"false"}
  data-listening={listening?"true":"false"} data-speaking={speaking?"true":"false"} data-presenting={presenting?"true":"false"}>
  <div className="hhMiddleAmbient" aria-hidden="true">
   <svg className="hhMiddleStaticWaves" viewBox="0 0 600 120" preserveAspectRatio="none">
    <defs><linearGradient id={"mid-"+uid} x1="0%" y1="0%" x2="100%" y2="0%">{VISUALIZERS[preview].colors.map((color,index)=>
     <stop key={color} offset={[0,.38,.71,1][index]} stopColor={color}/>)}</linearGradient></defs>
    {Array.from({length:RIBBON_STRANDS},(_,index)=>
     <path key={index} d={strandPath(index,1,.12,.3,new Float32Array(1),false)}
      transform={visualizerTransform(preview,index)} stroke={"url(#mid-"+uid+")"}
      strokeWidth={index%2?1.1:1.65} fill="none" strokeLinecap="round" opacity={index%2?.68:.82}/>)}
   </svg>
   <HudHudVoiceRibbon bands={bands} listening={listening} speaking={speaking} paused={paused}/>
  </div>
  {shownLinks.length>0&&<aside className="hhMiddleRelated" aria-label="Related links">
   {shownLinks.map((link:{title:string;url:string})=><a key={link.url} href={link.url} target={link.url.startsWith("http")?"_blank":undefined} rel={link.url.startsWith("http")?"noopener noreferrer":undefined} title={link.title} aria-label={"Open source: "+link.title}><span className="hhMiddleLinkDomain">{new URL(link.url,"https://1muslim.live").hostname.replace(/^www\./,"")}</span><span aria-hidden="true">↗</span></a>)}
  </aside>}
  {text&&<div className="hhMiddleSpoken" data-speaker={identity} aria-live="polite">
   {identity&&<span className="hhMiddleSpeaker">{identity}</span>}
   <p dir="auto" key={identity+":"+(presenting?Math.floor(speechChar/80):"idle")}>{text.slice(0,180)}</p>
  </div>}
  <div className="hhMiddlePresentationControls" ref={onControlHost}
   data-active={presenting?"true":"false"} aria-label="Presentation playback and timer"/>
  <div className="hhMiddleVisualizerBottom" aria-hidden="true">
   <span className="hhMiddlePreset" key={preview}>{VISUALIZERS[preview].name}</span>
   <span className="hhMiddlePrompt" key={pending===null?"default":pending} aria-live="polite">{confirmation?"Got it":pending!==null?"Tap to select":listening?"Listening":speaking?"Speaking":preparing?"Responding":"Swipe colors · Tap to speak"}</span>
  </div>
 </section>;
}
