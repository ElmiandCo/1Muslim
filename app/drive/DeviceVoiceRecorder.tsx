"use client";
import {useEffect,useRef,useState} from "react";
import {createDeviceVoiceRecorder,VOICE_MAX_MS,type DeviceVoiceController,type VoiceRecorderState} from "./device-voice-recorder.mjs";
import styles from "./FilesWorkspace.module.css";
import {DEVICE_FILES_REVOKED_EVENT} from "./device-files-owner.mjs";

function makeRecorder(stream:MediaStream){
 const candidates=["audio/mp4","audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus"];
 const preferred=candidates.find(type=>typeof MediaRecorder.isTypeSupported==="function"&&MediaRecorder.isTypeSupported(type));
 if(preferred){try{return new MediaRecorder(stream,{mimeType:preferred})}catch{}}
 return new MediaRecorder(stream);
}
const clock=(seconds:number)=>Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
const idle:VoiceRecorderState={phase:"idle",seconds:0,error:""};
/** Explicit device recording only. An accepted take is a File in the existing
 * session gallery. Navigation never stores or transmits the raw audio. */
export default function DeviceVoiceRecorder({onAdd}:{onAdd:(file:File)=>boolean}){
 const control=useRef<DeviceVoiceController|null>(null),objectUrl=useRef("");
 const [state,setState]=useState<VoiceRecorderState>(idle),[supported,setSupported]=useState(false);
 const [take,setTake]=useState<{file:File;url:string}|null>(null);
 const [notice,setNotice]=useState("");
 const releasePreview=()=>{if(objectUrl.current){URL.revokeObjectURL(objectUrl.current);objectUrl.current=""}};
 const discard=()=>{control.current?.cancel();releasePreview();setTake(null);setNotice("")};
 useEffect(()=>{
  setSupported(typeof navigator.mediaDevices?.getUserMedia==="function"&&typeof MediaRecorder!=="undefined");
  const c=createDeviceVoiceRecorder({
   requestStream:()=>navigator.mediaDevices.getUserMedia({audio:true}),
   makeRecorder,onState:setState,onTake:result=>{
    try{
     releasePreview();
     const file=new File([result.blob],"Voice-"+Date.now()+"."+result.extension,{type:result.blob.type});
     objectUrl.current=URL.createObjectURL(file);setTake({file,url:objectUrl.current});
     setNotice("Recording ready. Play it, download a copy, or add it to this session.");
    }catch{c.cancel();setNotice("Could not prepare a local audio file.")}
   }
  });
  control.current=c;
  const hide=()=>{c.cancel();releasePreview();setTake(null);setNotice("")};
  const visibility=()=>{if(document.hidden)hide()};
  window.addEventListener("pagehide",hide);
  window.addEventListener(DEVICE_FILES_REVOKED_EVENT,hide);
  document.addEventListener("visibilitychange",visibility);
  return()=>{window.removeEventListener("pagehide",hide);window.removeEventListener(DEVICE_FILES_REVOKED_EVENT,hide);document.removeEventListener("visibilitychange",visibility);c.dispose();control.current=null;releasePreview()};
 },[]);
 const {phase,seconds,error}=state;
 const recording=phase==="recording"||phase==="paused";
 const status={idle:"Ready to record",requesting:"Waiting for microphone permission",recording:"Recording on this device",paused:"Recording paused",finishing:"Preparing your audio file",ready:"Recording ready",error:"Recording unavailable"}[phase];
 const begin=()=>{setNotice("");void control.current?.start()};
 return <section aria-label="Voice recorder" className={styles.editor}>
  <div className={styles.sectionTitle}><h2>Voice recorder</h2><span>Device only</span></div>
  <p className={styles.scope}>Record up to two minutes per take. The microphone opens only after you choose Record. Leaving this tool or hiding the page stops and discards any unkept take.</p>
  <div className={styles.recordingStatus} data-recording={phase==="recording"}><span className={styles.recordingDot} aria-hidden="true"/><strong role="status">{status}</strong><span aria-label="Elapsed recording session time">{clock(seconds)} / {clock(VOICE_MAX_MS/1000)}</span></div>
  {!supported&&<p role="status">Microphone recording is not supported by this browser.</p>}
  {error&&<p role="alert">{error}</p>}
  <div className={styles.actions}>
   {(phase==="idle"||phase==="error")&&<button type="button" disabled={!supported} onClick={begin}>Record</button>}
   {phase==="requesting"&&<button type="button" onClick={discard}>Cancel microphone request</button>}
   {recording&&<><button type="button" onClick={()=>control.current?.stop()}>Stop &amp; keep take</button><button type="button" onClick={()=>phase==="paused"?control.current?.resume():control.current?.pause()}>{phase==="paused"?"Resume":"Pause"}</button><button type="button" onClick={discard}>Discard recording</button></>}
   {phase==="finishing"&&<button type="button" onClick={discard}>Cancel</button>}
  </div>
  {take&&<div className={styles.recordingTake}><audio src={take.url} controls preload="metadata" aria-label="Play your recording"/><div className={styles.actions}><button type="button" onClick={()=>{if(!onAdd(take.file))setNotice("Session gallery is full. Download your recording or remove a file first.")}}>Add recording to session</button><a href={take.url} download={take.file.name}>Download recording</a><button type="button" onClick={discard}>Discard take</button></div></div>}
  {notice&&<p className={styles.scope} role="status">{notice}</p>}
  <p className={styles.scope}>Nothing is uploaded or sent to HudHud. Downloaded copies stay on your device; session files disappear when you leave Files.</p>
 </section>;
}
