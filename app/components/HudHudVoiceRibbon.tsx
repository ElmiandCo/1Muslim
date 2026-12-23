"use client";
import {useId,useLayoutEffect,useRef,useState} from "react";
import type {HudHudAudioBands} from "./HudHudSpectralWaves";
import {RIBBON_STRANDS,followEnergy,HUDHUD_OUTPUT_ENERGY,measuredOutput,progressAfter,soundEnergy,strandPath} from "../lib/hudhud-ribbon";
import "./hudhud-voice-ribbon.css";
import {VISUALIZERS,VISUALIZER_CHANGE,readVisualizer,visualizerIndex,visualizerTransform} from "./hudhud-visualizer-preference";

type Props={bands:HudHudAudioBands;speaking:boolean;listening:boolean;paused:boolean};
/** Web Speech owns the listening permission and turn. This transient meter
 * never records or sends samples and has no connection to a speaker. */
export default function HudHudVoiceRibbon({speaking,listening,paused}:Props){
 const id=useId().replace(/:/g,"");
 const [style,setStyle]=useState(0);
 useLayoutEffect(()=>{setStyle(readVisualizer());const change=(event:Event)=>setStyle(visualizerIndex((event as CustomEvent<number>).detail));window.addEventListener(VISUALIZER_CHANGE,change);return()=>window.removeEventListener(VISUALIZER_CHANGE,change)},[]);
 const root=useRef<HTMLDivElement>(null);
 const state=useRef({progress:0,level:0,phase:0});
 const output=useRef({value:0,at:0});
 useLayoutEffect(()=>{
  const meter=(event:Event)=>{
   output.current={value:(event as CustomEvent<number>).detail,at:performance.now()};
  };
  window.addEventListener(HUDHUD_OUTPUT_ENERGY,meter);
  return()=>window.removeEventListener(HUDHUD_OUTPUT_ENERGY,meter);
 },[]);

 useLayoutEffect(()=>{
  const el=root.current;
  if(!el)return;
  const panes=el.closest<HTMLElement>(".hhPanes");
  let lastSpeech=-Infinity;
  const paintSound=(energy:number,present:boolean)=>{
   if(!panes)return;
   const value=energy.toFixed(3);
   if(panes.style.getPropertyValue("--hh-amplitude")!==value)panes.style.setProperty("--hh-amplitude",value);
   if(panes.dataset.voicePresent!==String(present))panes.dataset.voicePresent=String(present);
  };
  const paths=el.querySelectorAll("path");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const motion=state.current;
  let ended=false,frame=0,previous=performance.now(),painted=-Infinity;
  let stream:MediaStream|null=null,context:AudioContext|null=null;
  let source:MediaStreamAudioSourceNode|null=null,analyser:AnalyserNode|null=null;
  const samples=new Float32Array(512);
  const release=()=>{
   source?.disconnect();source=null;analyser?.disconnect();analyser=null;
   stream?.getTracks().forEach(track=>track.stop());stream=null;
   if(context&&context.state!=="closed")void context.close().catch(()=>{});
   context=null;samples.fill(0);
  };
  const close=()=>{
   ended=true;cancelAnimationFrame(frame);release();paintSound(0,false);
   document.removeEventListener("visibilitychange",hide);
  };
  const hide=()=>{if(document.hidden){close();motion.progress=motion.level=0;el.dataset.active="false"}};
  if(document.hidden){hide();return}
  document.addEventListener("visibilitychange",hide);
  const monitor=async()=>{
   const Audio=window.AudioContext||(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
   if(!Audio||!navigator.mediaDevices?.getUserMedia)return;
   try{
    const input=await navigator.mediaDevices.getUserMedia({audio:{
     echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    if(ended||document.hidden){input.getTracks().forEach(track=>track.stop());return}
    stream=input;
    context=new Audio();
    source=context.createMediaStreamSource(input);analyser=context.createAnalyser();
    analyser.fftSize=samples.length;source.connect(analyser);
    input.getAudioTracks()[0]?.addEventListener("ended",release,{once:true});
    if(context.state==="suspended")await context.resume();
   }catch{release()} // Denial leaves a quiet indicator, never simulated speech.
  };
  if(listening&&!speaking)void monitor();
  const tick=(now:number)=>{
   if(ended)return;
   const elapsed=Math.max(0,now-previous);previous=now;
   motion.progress=progressAfter(motion.progress,listening,elapsed,reduced.matches);
   const narrating=speaking&&!paused&&!listening;
   // Stop work entirely while off. No speechStart/word-count fallback:
   // old speech events and unmeasured TTS cannot create waveform energy.
   if(!listening&&!motion.progress&&!narrating&&motion.level<.008){
    paintSound(0,false);motion.level=0;el.style.setProperty("--hvr-energy","0.000");el.dataset.active="false";return;
   }
   if(analyser)analyser.getFloatTimeDomainData(samples);
   const target=listening&&analyser?soundEnergy(samples):
    narrating?measuredOutput(output.current.value,performance.now()-output.current.at):0;
   motion.level=followEnergy(motion.level,target,elapsed);
   const energy=motion.level<.008?0:motion.level;
   // One binary gate for all ring strokes, one continuous envelope for the border.
   if(target>.015)lastSpeech=now;
   paintSound(energy,now-lastSpeech<42);
   const outputWave=!listening&&(motion.progress===0||target>0);
   const visible=energy>0||motion.progress>0;
   el.dataset.active=String(visible);
   el.dataset.output=String(outputWave);
   if(!energy)el.style.setProperty("--hvr-energy","0.000");
   if(visible&&(now-painted>=(reduced.matches?80:energy||motion.progress<1?0:32))){
    painted=now;
    if(!reduced.matches)motion.phase+=Math.min(elapsed,50)*(.0015+.005*energy);
    el.style.setProperty("--hvr-energy",energy.toFixed(3));
    const visibleFraction=outputWave?1:motion.progress;
    paths.forEach((path,i)=>path.setAttribute("d",strandPath(i,visibleFraction,
     reduced.matches?0:energy,reduced.matches?0:motion.phase,samples,outputWave)));
   }
   frame=requestAnimationFrame(tick);
  };
  tick(previous);
  return close;
 },[listening,speaking,paused]);
 return <div ref={root} className="hvrRoot" data-listening={listening} aria-hidden="true">
  <svg viewBox="0 0 600 120" preserveAspectRatio="none">
   <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2="600">
    {VISUALIZERS[style].colors.map((color,index)=><stop key={index} offset={[0,.44,.72,1][index]} stopColor={color}/>)}
   </linearGradient></defs>
   {Array.from({length:RIBBON_STRANDS},(_,i)=><path key={i} transform={visualizerTransform(style,i)} fill="none" stroke={`url(#${id})`}
    strokeLinecap="round" vectorEffect="non-scaling-stroke" strokeWidth={i%2 ? .8 : 1.35} opacity={i<4 ? .85 : .55}/>)}
  </svg>
 </div>;
}
