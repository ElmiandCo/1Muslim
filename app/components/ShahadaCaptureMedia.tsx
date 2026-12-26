"use client";
import {useEffect,useState,type RefObject} from "react";
import {shahadaVoiceLevel,shahadaClock} from "../lib/shahada-capture-media";

// Messenger-style measured rolling bars. The existing recorder owns the mic.
export function ShahadaRecordingWave({active,stream,seconds}:{active:boolean;stream:MediaStream|null;seconds:number}){
 const [levels,setLevels]=useState<number[]>(()=>Array(32).fill(0));
 const [available,setAvailable]=useState(false);
 useEffect(()=>{
  setAvailable(false);setLevels(Array(32).fill(0));
  if(!active||!stream)return;
  let closed=false,frame=0,last=0;
  let context:AudioContext|null=null,source:MediaStreamAudioSourceNode|null=null,analyser:AnalyserNode|null=null;
  const dispose=()=>{
   closed=true;cancelAnimationFrame(frame);
   try{source?.disconnect();analyser?.disconnect()}catch{}
   if(context&&context.state!=="closed")void context.close().catch(()=>{});
  };
  try{
   context=new AudioContext();
   source=context.createMediaStreamSource(stream);analyser=context.createAnalyser();
   analyser.fftSize=256;source.connect(analyser);
   const samples=new Uint8Array(analyser.fftSize);
   const tick=(now:number)=>{
    if(closed)return;
    if(now-last>=70){
     last=now;
     if(context?.state==="running"&&analyser&&stream.getAudioTracks().some(track=>track.readyState==="live"&&track.enabled&&!track.muted)){
      analyser.getByteTimeDomainData(samples);
      const level=shahadaVoiceLevel(samples);
      setAvailable(true);setLevels(previous=>[...previous.slice(1),level]);
     }else{setAvailable(false);setLevels(previous=>previous.some(Boolean)?Array(32).fill(0):previous)}
    }
    frame=requestAnimationFrame(tick);
   };
   void context.resume().catch(()=>{});
   frame=requestAnimationFrame(tick);
  }catch{dispose();setAvailable(false)}
  return dispose;
 },[active,stream]);
 return <div className="hudV2CaptureCollapse" data-active={active?"true":"false"} aria-hidden={!active}>
  <div className="hudV2CaptureInner">
   <div className="hudV2CaptureMeter">
    <span className="hudV2CaptureClock"><i aria-hidden="true"/>Recording <span>{shahadaClock(seconds)}</span></span>
    <div className="hudV2CaptureBars" aria-hidden="true">{levels.map((level,index)=><i key={index} style={{height:3+level*29}}/>)}</div>
    {active&&!available&&<small>Waveform unavailable or waiting for microphone signal.</small>}
   </div>
  </div>
 </div>;
}

export function ShahadaPlayback({url,audioRef}:{url:string;audioRef:RefObject<HTMLAudioElement|null>}){
 const [playing,setPlaying]=useState(false);
 const [position,setPosition]=useState(0);
 const [duration,setDuration]=useState(0);
 const [error,setError]=useState(false);
 useEffect(()=>{
  const audio=audioRef.current;
  // Restore the local source on a development StrictMode effect replay.
  if(audio&&audio.getAttribute("src")!==url)audio.src=url;
  return()=>{if(audio){try{audio.pause();audio.removeAttribute("src");audio.load()}catch{}}};
 },[url,audioRef]);
 const play=async(restart=false)=>{
  const audio=audioRef.current;if(!audio||document.hidden)return;
  try{
   setError(false);
   if(restart)audio.currentTime=0;
   if(!restart&&!audio.paused){audio.pause();return}
   await audio.play();
  }catch{setError(true)}
 };
 return <div className="hudV2Playback" role="group" aria-label="Your saved Shahada recording">
  <audio ref={audioRef} src={url} preload="metadata"
   onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)}
   onTimeUpdate={event=>setPosition(event.currentTarget.currentTime)}
   onLoadedMetadata={event=>setDuration(Number.isFinite(event.currentTarget.duration)?event.currentTarget.duration:0)}
   onError={()=>{setError(true);setPlaying(false)}}/>
  <button type="button" className="hudV2MediaButton" onClick={()=>void play()}>{playing?"Pause":"Play"}</button>
  <button type="button" className="hudV2MediaButton" onClick={()=>void play(true)}>Replay</button>
  <span className="hudV2PlaybackTime" aria-label="Playback time">{shahadaClock(position)}{duration>0?" / "+shahadaClock(duration):""}</span>
  {error&&<small role="status">Playback unavailable. Your recording was already saved privately.</small>}
 </div>;
}
