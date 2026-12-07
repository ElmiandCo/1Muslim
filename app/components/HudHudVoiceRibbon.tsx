"use client";
import {useEffect,useState,type CSSProperties} from "react";
import type {HudHudAudioBands} from "./HudHudSpectralWaves";
import "./hudhud-voice-ribbon.css";

const silent:HudHudAudioBands={bass:0,mid:0,treble:0,peak:0};
function ribbon(index:number,level:number,bands:HudHudAudioBands){
 return Array.from({length:81},(_,point)=>{
  const x=point*7.5,envelope=Math.pow(Math.max(0,1-Math.abs(x-300)/310),2);
  const texture=Math.sin(x/(19+index*3)+index*.6)*.68+
   Math.sin(x/(38-index*2)-index*.8)*.32;
  const frequency=index===0?bands.bass:index===1?bands.mid:bands.treble;
  const y=60+(index-1)*4+texture*envelope*(3+level*65+frequency*24);
  return (point?"L":"M")+x.toFixed(1)+" "+y.toFixed(1);
 }).join(" ");
}

/** One continuous spectrum tied to narrator PCM and a local, transient mic
 * meter while the existing speech recognizer is listening. No audio is saved
 * or transmitted by this visualizer; its track closes when listening stops.
 */
export default function HudHudVoiceRibbon({bands,speaking,listening,userWords,paused}:{
 bands:HudHudAudioBands;speaking:boolean;listening:boolean;userWords:string;paused:boolean;
}){
 const [soundActive,setSoundActive]=useState(false);
 const [measured,setMeasured]=useState(false);
 const [wordPulse,setWordPulse]=useState(false);
 const [micBands,setMicBands]=useState<HudHudAudioBands>(silent);
 useEffect(()=>{
  const start=()=>setSoundActive(true),end=()=>setSoundActive(false);
  const onBands=()=>setMeasured(true);
  window.addEventListener("1muslim:hudhud:user-sound-start",start);
  window.addEventListener("1muslim:hudhud:user-sound-end",end);
  window.addEventListener("1muslim:hudhud:audio-bands",onBands);
  return()=>{
   window.removeEventListener("1muslim:hudhud:user-sound-start",start);
   window.removeEventListener("1muslim:hudhud:user-sound-end",end);
   window.removeEventListener("1muslim:hudhud:audio-bands",onBands);
  };
 },[]);
 useEffect(()=>{
  if(!listening||!navigator.mediaDevices?.getUserMedia)return;
  let disposed=false,frame=0,last=0,stream:MediaStream|null=null;
  let context:AudioContext|null=null,source:MediaStreamAudioSourceNode|null=null,mute:GainNode|null=null;
  const stop=()=>{
   if(frame)cancelAnimationFrame(frame);
   try{source?.disconnect()}catch{}
   try{mute?.disconnect()}catch{}
   stream?.getTracks().forEach(track=>track.stop());
   if(context)void context.close().catch(()=>{});
   setMicBands(silent);
  };
  const onHide=()=>{if(document.hidden){disposed=true;stop()}};
  document.addEventListener("visibilitychange",onHide);
  const start=async()=>{
   try{
    // Recognition is already active and permission has been resolved before
    // this meter opens. A denied/unavailable second track is a silent fallback.
    const acquired=await navigator.mediaDevices.getUserMedia({audio:{
     echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    if(disposed||document.hidden){acquired.getTracks().forEach(track=>track.stop());return}
    stream=acquired;
    const Audio=window.AudioContext||(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!Audio){stream.getTracks().forEach(track=>track.stop());stream=null;return}
    context=new Audio();source=context.createMediaStreamSource(stream);
    const analyser=context.createAnalyser();analyser.fftSize=512;analyser.smoothingTimeConstant=.38;
    mute=context.createGain();mute.gain.value=0;
    source.connect(analyser);analyser.connect(mute);mute.connect(context.destination);
    void context.resume().catch(()=>{});
    const samples=new Uint8Array(analyser.fftSize);
    const frequencies=new Uint8Array(analyser.frequencyBinCount);
    const tick=(now:number)=>{
     if(disposed||document.hidden)return;
     if(now-last>=38){
      last=now;analyser.getByteTimeDomainData(samples);
      let power=0;for(const value of samples){const delta=(value-128)/128;power+=delta*delta}
      const peak=Math.min(1,Math.max(0,(Math.sqrt(power/samples.length)-.012)*19));
      analyser.getByteFrequencyData(frequencies);
      const band=(lo:number,hi:number)=>{
       const scale=context!.sampleRate/analyser.fftSize;
       const first=Math.max(0,Math.floor(lo/scale)),end=Math.min(frequencies.length,Math.ceil(hi/scale));
       let sum=0;for(let i=first;i<end;i++)sum+=frequencies[i];
       return Math.min(1,sum/Math.max(1,end-first)/95);
      };
      setMicBands({bass:band(80,300),mid:band(300,2100),treble:band(2100,6000),peak});
     }
     frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
   }catch{setMicBands(silent)}
  };
  void start();
  return()=>{disposed=true;document.removeEventListener("visibilitychange",onHide);stop()};
 },[listening]);
 useEffect(()=>{
  if(!userWords.trim())return;
  setWordPulse(true);
  const timer=window.setTimeout(()=>setWordPulse(false),200);
  return()=>window.clearTimeout(timer);
 },[userWords]);
 const userActive=listening&&(soundActive||wordPulse||(!speaking&&micBands.peak>.045));
 const active=!paused&&(userActive||speaking&&(!measured||bands.peak>.04));
 const sourceBands=userActive?micBands:bands;
 const level=active?(userActive?Math.max(micBands.peak,soundActive ? .34 : 0,wordPulse ? .62 : 0):
  Math.max(.13,bands.peak)):0;
 return <div className="hvrRoot" data-active={active?"true":"false"}
  style={{"--hvr-energy":level} as CSSProperties} aria-hidden="true">
  <svg viewBox="0 0 600 120" preserveAspectRatio="none">
   <defs><linearGradient id="hvrSpectrum"><stop offset="0%" stopColor="#48d9f0" stopOpacity="0"/>
    <stop offset="17%" stopColor="#54dced"/><stop offset="48%" stopColor="#6b79ed"/>
    <stop offset="75%" stopColor="#b868ed"/><stop offset="100%" stopColor="#b868ed" stopOpacity="0"/></linearGradient></defs>
   {Array.from({length:9},(_,i)=><path key={i}
    d={ribbon(i%3,level*(.78+Math.floor(i/3)*.15),sourceBands)}
    fill="none" stroke="url(#hvrSpectrum)" strokeWidth={i%3===1?1.1:.7}
    opacity={.2+Math.floor(i/3)*.16} transform={"translate(0 "+(i-4)*2.3+")"}/>)}
  </svg>
 </div>;
}
