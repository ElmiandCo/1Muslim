"use client";
import {useEffect,useRef,useState} from "react";
import styles from "./hudhud-creator-studio.module.css";
type SpeechResult={results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>};
type Recognition={lang:string;continuous:boolean;interimResults:boolean;onresult:((e:SpeechResult)=>void)|null;onerror:((e:{error:string})=>void)|null;onend:(()=>void)|null;start:()=>void;abort:()=>void;stop:()=>void};
type Host=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
export type StoriesMode="message"|"video"|"image"|"character";
export const modeCopy={character:{title:"Create a character",hint:"Describe their appearance, personality and world…",action:"Create portrait"},message:{title:"Write your message",hint:"Describe what you want to say…",action:"Draft message"},video:{title:"Direct your story",hint:"Describe what happens, or give a direction…",action:"Draft script"},image:{title:"Imagine an image",hint:"Describe the image you want…",action:"Create image"}} satisfies Record<StoriesMode,{title:string;hint:string;action:string}>;
/** Animate only the changed suffix. The accessible label and field stay stable. */
export function StoriesModeTitle({title}:{title:string}){
 const [visible,setVisible]=useState(title);
 const previous=useRef(title);
 useEffect(()=>{
  const old=previous.current;let current=old;
  if(old===title)return;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){previous.current=title;setVisible(title);return}
  let shared=0;while(shared<old.length&&shared<title.length&&old[shared]===title[shared])shared++;
  let timer:number;
  const tick=()=>{
   if(current.length>shared&&!title.startsWith(current))current=current.slice(0,-1);
   else if(current!==title)current=title.slice(0,current.length+1);
   previous.current=current;setVisible(current);
   if(current!==title)timer=window.setTimeout(tick,24);
  };
  tick();return()=>window.clearTimeout(timer);
 },[title]);
 return <strong className={styles.animatedTitle}><span aria-hidden="true">{visible}</span><span className={styles.srOnly}>{title}</span></strong>;
}
export function StoriesDirectorInput({mode,value,onChange,onCommand,onImprove,disabled=false,actionLabel,fieldLabel}:{mode:StoriesMode;value:string;onChange:(text:string)=>void;onCommand:(text:string)=>void;onImprove?:()=>void;disabled?:boolean;actionLabel?:string;fieldLabel?:string}){
 const [listening,setListening]=useState(false),[status,setStatus]=useState("");
 const ref=useRef<Recognition|null>(null),valueRef=useRef(value),changeRef=useRef(onChange);valueRef.current=value;changeRef.current=onChange;
 const max=mode==="character"?400:mode==="image"?600:1200;
 const stop=()=>{const current=ref.current;ref.current=null;if(current){current.onresult=null;current.onerror=null;current.onend=null;try{current.abort()}catch{}}setListening(false)};
 useEffect(()=>{setListening(false);setStatus("");return()=>{const current=ref.current;ref.current=null;if(current){current.onresult=null;current.onerror=null;current.onend=null;try{current.abort()}catch{}}}},[mode]);
 const start=()=>{
  if(disabled||ref.current)return;
  const host=window as Host,Voice=host.SpeechRecognition||host.webkitSpeechRecognition;
  if(!Voice){setStatus("Voice unavailable. Type instead.");return}
  const prefix=valueRef.current.trim();
  try{
   const instance=new Voice();ref.current=instance;instance.lang=navigator.language||"en-US";instance.continuous=false;instance.interimResults=true;
   instance.onresult=e=>{if(ref.current!==instance)return;let words="";for(let i=0;i<e.results.length;i++)words+=e.results[i][0].transcript+" ";changeRef.current([prefix,words.trim()].filter(Boolean).join(" ").slice(0,max))};
   instance.onerror=e=>{if(ref.current!==instance)return;setStatus(e.error==="not-allowed"?"Microphone permission denied.":"Voice ended. Try again.");stop()};
   instance.onend=()=>{if(ref.current===instance){ref.current=null;setListening(false);setStatus("")}};
   instance.start();setListening(true);setStatus("");
  }catch{stop();setStatus("Could not start microphone.")}
 };
 return <form className={styles.director} onSubmit={e=>{e.preventDefault();if(disabled||!value.trim())return;stop();onCommand(value.trim());setStatus("")}}>
  <textarea aria-label={fieldLabel||modeCopy[mode].title} value={value} rows={3} maxLength={max} onChange={e=>{if(listening)stop();onChange(e.target.value)}} placeholder={modeCopy[mode].hint}/>
  <div className={styles.directorBar}>
   <button className={styles.iconButton} type="button" aria-label={listening?"Stop microphone":"Start microphone"} aria-pressed={listening} disabled={disabled} onClick={listening?stop:start}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-3 0h6"/></svg></button>
   {onImprove&&<button className={styles.sparkleButton} type="button" aria-label="Improve with AI" title="Improve with AI" disabled={disabled||!value.trim()} onClick={()=>{stop();onImprove()}}><span aria-hidden="true">✦</span><span>Improve</span></button>}
   <button type="submit" className={styles.sendButton} disabled={disabled||!value.trim()}><StoriesModeTitle title={actionLabel||modeCopy[mode].action}/><span aria-hidden="true">↑</span></button>
  </div>
  {(listening||status)&&<small role="status" className={styles.micStatus}>{listening?"Microphone on":status}</small>}
 </form>;
}
