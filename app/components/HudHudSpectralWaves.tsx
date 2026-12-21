"use client";
import {useEffect,useState,type CSSProperties} from "react";
import "./hudhud-spectral-waves.css";

export type HudHudAudioBands={bass:number;mid:number;treble:number;peak:number};
const silent:HudHudAudioBands={bass:0,mid:0,treble:0,peak:0};
const clamp=(n:number)=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;
/** Passive visual-only listener: the existing PCM TTS graph supplies numbers.
 * No microphone request, no speech interception, no stored audio and no recorder.
 */
export function useHudHudAudioBands():HudHudAudioBands{
 const [bands,setBands]=useState<HudHudAudioBands>(silent);
 useEffect(()=>{
  const onBands=(event:Event)=>{
   const incoming=(event as CustomEvent<Partial<HudHudAudioBands>>).detail;
   if(!incoming)return;
   setBands({bass:clamp(incoming.bass||0),mid:clamp(incoming.mid||0),
    treble:clamp(incoming.treble||0),peak:clamp(incoming.peak||0)});
  };
  const hide=()=>{if(document.hidden)setBands(silent)};
  window.addEventListener("1muslim:hudhud:audio-bands",onBands);
  document.addEventListener("visibilitychange",hide);
  return()=>{window.removeEventListener("1muslim:hudhud:audio-bands",onBands);
   document.removeEventListener("visibilitychange",hide)};
 },[]);
 return bands;
}
export default function HudHudSpectralWaves({bands,hasText,wordCount=0}:{
 bands:HudHudAudioBands;hasText:boolean;wordCount?:number;
}){
 // The on-screen real narrator words and a genuinely strong PCM signal are
 // both mandatory. Ambient idle waves would misrepresent mic/listening state.
 const loud=hasText&&bands.peak>.28;
 // Rise follows actual PCM energy. A long sentence cannot create idle motion.
 const rise=loud?Math.min(46,Math.round(bands.peak*35+Math.min(wordCount,12))):0;
 return <div className="hswRoot" data-loud={loud?"true":"false"}
  style={{"--hsw-rise":rise+"px","--hsw-energy":loud?bands.peak:0} as CSSProperties} aria-hidden="true">
  {(["bass","mid","treble"] as const).map((frequency,i)=>
   <div className={"hswBand hswBand-"+frequency} key={frequency}
    style={{"--hsw-level":loud?bands[frequency]:0,"--hsw-index":i} as CSSProperties}>
    {Array.from({length:9},(_,n)=><i key={n}
      style={{"--hsw-n":n,"--hsw-height":Math.round(9+110*(loud?bands[frequency]:0)*(1-Math.abs(n-4)*.12))+"px"} as CSSProperties}/>)}
   </div>)}
 </div>;
}
