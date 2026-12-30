"use client";
import {useEffect,useId,useRef,useState,type PointerEvent as ReactPointerEvent,type KeyboardEvent as ReactKeyboardEvent} from "react";
import HudHudVoiceRibbon from "../components/HudHudVoiceRibbon";
import type {HudHudAudioBands} from "../components/HudHudSpectralWaves";
import {VISUALIZERS,VISUALIZER_CHANGE,readVisualizer,saveVisualizer,visualizerIndex,visualizerTransform} from "../components/hudhud-visualizer-preference";
import {RIBBON_STRANDS,strandPath} from "../lib/hudhud-ribbon";

/** The existing recognizer, not this component, owns the microphone.
 * The static strands are decorative. Actual audio intensity comes only from
 * HudHudVoiceRibbon's measured mic/output data and is never faked.
 */
type Props={
 listening:boolean;speaking:boolean;preparing:boolean;paused:boolean;
 transcript:string;heardText:string;answer:string;night:boolean;onTalk?:()=>void;
 bands:HudHudAudioBands;
};
export default function HudHudHomeVisualizer({listening,speaking,preparing,paused,transcript,heardText,answer,night,onTalk,bands}:Props){
 const [preset,setPreset]=useState(0);
 // Begin with a clean day/night canvas; horizontal swipes reveal living ribbons.
 const [revealed,setRevealed]=useState(false);
 const [lastSwipe,setLastSwipe]=useState<"left"|"right"|null>(null);
 const uid=useId().replace(/:/g,"");
 const origin=useRef<{x:number;y:number;id:number}|null>(null);
 const swipeTimeout=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>{
  setPreset(readVisualizer());
  const change=(event:Event)=>setPreset(visualizerIndex((event as CustomEvent<number>).detail));
  window.addEventListener(VISUALIZER_CHANGE,change);
  return()=>{window.removeEventListener(VISUALIZER_CHANGE,change);if(swipeTimeout.current)clearTimeout(swipeTimeout.current)};
 },[]);
 const choose=(direction:-1|1)=>{
  const next=(preset+direction+VISUALIZERS.length)%VISUALIZERS.length;
  saveVisualizer(next);
  setPreset(next);setRevealed(true);setLastSwipe(direction===1?"left":"right");
  if(swipeTimeout.current)clearTimeout(swipeTimeout.current);
  swipeTimeout.current=setTimeout(()=>setLastSwipe(null),610);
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
  if(Math.hypot(dx,dy)<15){setRevealed(false);onTalk?.()}
 };
 const onKey=(event:ReactKeyboardEvent<HTMLElement>)=>{
  if(event.target!==event.currentTarget)return;
  if(event.key==="ArrowLeft"||event.key==="ArrowRight"){event.preventDefault();choose(event.key==="ArrowRight"?1:-1)}
  if(event.key==="Enter"||event.key===" "){event.preventDefault();setRevealed(false);onTalk?.()}
 };
 const userText=transcript.trim();
 const text=userText||speaking&&answer.trim()||preparing&&"Thinking…"
  ||!listening&&heardText.trim()||"";
 const identity=userText||!speaking&&!preparing&&heardText.trim()?"You":speaking?"HudHud":preparing?"HudHud":"";
 return <section className="hhMiddleVisualizer" aria-label="Speech visualizer. Tap to speak, swipe left or right to change colors."
  role="button" tabIndex={0} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={()=>origin.current=null}
  onKeyDown={onKey} data-visualizer={preset} data-swipe={lastSwipe||"none"} data-revealed={revealed?"true":"false"} data-night={night?"true":"false"}
  data-listening={listening?"true":"false"} data-speaking={speaking?"true":"false"}>
  <div className="hhMiddleAmbient" aria-hidden="true">
   <svg className="hhMiddleStaticWaves" viewBox="0 0 600 120" preserveAspectRatio="none">
    <defs><linearGradient id={"mid-"+uid} x1="0%" y1="0%" x2="100%" y2="0%">{VISUALIZERS[preset].colors.map((color,index)=>
     <stop key={color} offset={[0,.38,.71,1][index]} stopColor={color}/>)}</linearGradient></defs>
    {Array.from({length:RIBBON_STRANDS},(_,index)=>
     <path key={index} d={strandPath(index,1,.12,.3,new Float32Array(1),false)}
      transform={visualizerTransform(preset,index)} stroke={"url(#mid-"+uid+")"}
      strokeWidth={index%2?1.1:1.65} fill="none" strokeLinecap="round" opacity={index%2?.68:.82}/>)}
   </svg>
   <HudHudVoiceRibbon bands={bands} listening={listening} speaking={speaking} paused={paused}/>
  </div>
  {text&&<div className="hhMiddleSpoken" data-speaker={identity} aria-live="polite">
   {identity&&<span className="hhMiddleSpeaker">{identity}</span>}
   <p dir="auto" key={identity}>{text.slice(0,360)}</p>
  </div>}
  <div className="hhMiddleVisualizerBottom" aria-hidden="true">
   <span className="hhMiddlePreset" key={preset}>{VISUALIZERS[preset].name}</span>
   <span>{listening?"Listening":speaking?"Speaking":preparing?"Responding":"Swipe or tap to speak"}</span>
  </div>
 </section>;
}
