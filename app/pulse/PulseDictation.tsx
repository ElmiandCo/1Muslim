"use client";
import {useEffect,useRef,useState} from "react";
import styles from "./pulse.module.css";
import PulseIcon from "./PulseIcon";
type RecognitionEvent={resultIndex:number;results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>};
type Recognition={lang:string;continuous:boolean;interimResults:boolean;onresult:((e:RecognitionEvent)=>void)|null;onerror:((e:unknown)=>void)|null;onend:(()=>void)|null;start:()=>void;stop:()=>void;abort:()=>void};
type Browser=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
export default function PulseDictation({onText,disabled=false}:{onText:(text:string)=>void;disabled?:boolean}){
 const active=useRef<Recognition|null>(null),onTextRef=useRef(onText),[listening,setListening]=useState(false),[hint,setHint]=useState("");onTextRef.current=onText;
 const stop=()=>{try{active.current?.stop()}catch{}setListening(false)};
 useEffect(()=>()=>{try{active.current?.abort()}catch{}active.current=null},[]);
 useEffect(()=>{if(disabled)stop()},[disabled]);
 const start=()=>{if(listening){stop();return}const browser=window as Browser,Ctor=browser.SpeechRecognition||browser.webkitSpeechRecognition;if(!Ctor){setHint("Use your keyboard microphone to dictate on this device.");return}setHint("");try{const recognition=new Ctor();active.current=recognition;recognition.lang=document.documentElement.lang||"en-US";recognition.continuous=true;recognition.interimResults=false;recognition.onresult=e=>{let text="";for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)text+=(text?" ":"")+e.results[i][0].transcript.trim();if(text)onTextRef.current(text)};recognition.onerror=()=>{setListening(false);setHint("Microphone unavailable. You can still type or use keyboard dictation.")};recognition.onend=()=>{setListening(false);active.current=null};recognition.start();setListening(true)}catch{setHint("Microphone unavailable. You can still type.")}};
 return <><button type="button" className={styles.dictation} aria-pressed={listening} disabled={disabled} onClick={start}><PulseIcon name={listening?"stop":"mic"}/> {listening?"Stop dictation":"Dictate to HudHud"}</button>{hint&&<p className={styles.voiceHint} role="status">{hint}</p>}</>
}
