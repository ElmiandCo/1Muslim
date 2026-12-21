"use client";
import {useEffect,useRef,useState} from "react";
type SpeechResult={results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>};
type Recognition={lang:string;continuous:boolean;interimResults:boolean;onresult:((e:SpeechResult)=>void)|null;onerror:((e:{error:string})=>void)|null;onend:(()=>void)|null;start:()=>void;abort:()=>void;stop:()=>void};
type Host=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
export function StoriesDirectorInput({onCommand,disabled=false}:{onCommand:(text:string)=>void;disabled?:boolean}){
 const [text,setText]=useState("");
 const [listening,setListening]=useState(false);
 const [status,setStatus]=useState("");
 const ref=useRef<Recognition|null>(null);
 const stop=()=>{const current=ref.current;ref.current=null;if(current){current.onresult=null;current.onerror=null;current.onend=null;try{current.abort()}catch{}}setListening(false)};
 useEffect(()=>()=>{const current=ref.current;ref.current=null;if(current){current.onresult=null;current.onerror=null;current.onend=null;try{current.abort()}catch{}}},[]);
 const start=()=>{
  if(disabled||ref.current)return;
  const host=window as Host;const Voice=host.SpeechRecognition||host.webkitSpeechRecognition;
  if(!Voice){setStatus("Voice input is unavailable on this browser. You can type a command.");return}
  try{
   const instance=new Voice();ref.current=instance;
   instance.lang=navigator.language||"en-US";instance.continuous=false;instance.interimResults=true;
   instance.onresult=e=>{if(ref.current!==instance)return;let words="";for(let i=0;i<e.results.length;i++)words+=e.results[i][0].transcript+" ";setText(words.trim().slice(0,1600))};
   instance.onerror=e=>{if(ref.current!==instance)return;setStatus(e.error==="not-allowed"?"Microphone permission denied. Type your command instead.":"Voice input ended. Try again or type.");stop()};
   instance.onend=()=>{if(ref.current===instance){ref.current=null;setListening(false);setStatus("Review your command, then send it to HudHud.")}};
   instance.start();setListening(true);setStatus("Listening. Your words will appear below before you send.");
  }catch{stop();setStatus("Could not start voice input. Type your command instead.")}
 };
 return <form onSubmit={e=>{e.preventDefault();if(disabled||!text.trim())return;stop();onCommand(text.trim());setText("");setStatus("")}}>
  <label>Direct with HudHud<textarea value={text} rows={2} maxLength={1600} onChange={e=>setText(e.target.value)} placeholder="Show my character Amara, make it 45 seconds, or add a scene…"/></label>
  <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}}>
   <button type="button" aria-pressed={listening} disabled={disabled} onClick={listening?stop:start}>{listening?"Stop microphone":"Speak to HudHud"}</button>
   <button type="submit" disabled={disabled||!text.trim()}>Send direction</button>
  </div>
  <small role="status">{status||"Voice is only activated when you tap the microphone. Review commands before sending."}</small>
 </form>;
}
