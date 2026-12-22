"use client";
import {useEffect,useLayoutEffect,useRef,useState,type TouchEvent} from "react";
import {hudHudConversationLines,hudHudConversationRole} from "../lib/hudhud-conversation-ribbon.mjs";

type Props={response:string;transcript:string;listening:boolean;speaking:boolean;preparing:boolean;permissionReady:boolean;micNotice?:string;voiceMode:boolean;onTalk:()=>void;onExpand:()=>void};
/** A display of the existing turn, never another recognizer or submit timer. */
export default function HudHudConversationRibbon({response,transcript,listening,speaking,preparing,permissionReady,micNotice="",voiceMode,onTalk,onExpand}:Props){
 const [retained,setRetained]=useState("");
 const scroll=useRef<HTMLDivElement>(null),follow=useRef(true);
 const gesture=useRef<{x:number;y:number;top:number;overflow:boolean}|null>(null);
 const ignoreClickUntil=useRef(0);
 useEffect(()=>{
  if(transcript){setRetained(transcript);return}
  if(!retained)return;
  const timer=window.setTimeout(()=>setRetained(""),matchMedia("(prefers-reduced-motion: reduce)").matches?0:1000);
  return()=>window.clearTimeout(timer);
 },[transcript,retained]);
 const userText=transcript||retained;
 const fading=Boolean(!transcript&&retained);
 const role=hudHudConversationRole({transcript:userText,preparing,listening,response});
 const text=role==="user"?userText:role==="thinking"?"Thinking…":role==="listening"?"I’m listening.":role==="answer"?response:permissionReady?"Tap to talk, or type below.":"Type below, or enable your microphone.";
 const lines=role==="user"?hudHudConversationLines(text):[];
 useLayoutEffect(()=>{if(follow.current&&scroll.current)scroll.current.scrollTop=role==="user"&&!micNotice?scroll.current.scrollHeight:0},[text,voiceMode,role,micNotice]);
 useLayoutEffect(()=>{if(micNotice&&scroll.current)scroll.current.scrollTop=0},[micNotice]);
 useEffect(()=>{if(!userText)follow.current=true},[userText]);
 const start=(event:TouchEvent<HTMLElement>)=>{
  const t=event.touches[0],el=scroll.current;
  if(t)gesture.current={x:t.clientX,y:t.clientY,top:el?.scrollTop||0,overflow:!!el&&el.scrollHeight-el.clientHeight>4};
 };
 const end=(event:TouchEvent<HTMLElement>)=>{
  const first=gesture.current,t=event.changedTouches[0];gesture.current=null;
  if(!first||!t)return;
  const dx=t.clientX-first.x,dy=t.clientY-first.y;
  if(dy< -54&&Math.abs(dy)>Math.abs(dx)*1.35&&(!first.overflow||first.top<=4&&role!=="user")){
   ignoreClickUntil.current=Date.now()+350;onExpand();
  }
 };
 return <section className="hhConversationRibbon" data-compact="true" data-voice-mode={voiceMode?"true":"false"}
  data-role={role} data-speaking={speaking?"true":"false"} data-fading={fading?"true":"false"}
  aria-label="HudHud conversation above the keyboard" onTouchStart={start} onTouchEnd={end} onTouchCancel={()=>{gesture.current=null}}>
  <header className="hhConversationHeader">
   <span className="hhConversationIdentity"><i aria-hidden="true"/>{role==="user"?"You":"HudHud"}</span>
  </header>
  <div className="hhConversationText" ref={scroll} role="region" aria-label={role==="user"?"Your live transcript":"HudHud current response"}
   tabIndex={0} onScroll={event=>{const el=event.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<12}}
   onClick={event=>{event.stopPropagation();if(Date.now()>=ignoreClickUntil.current)onTalk()}}>
   <div className="hhConversationMicNotice" role="status" aria-live="polite" aria-atomic="true" onClick={event=>{if(micNotice)event.stopPropagation()}}>{micNotice}</div>
   {role==="user"?<p aria-label={text} dir="auto">{lines.map((line,index)=><span key={index} className="hhConversationUserLine" style={{animationDelay:Math.min(index,7)*75+"ms"}} aria-hidden="true">{line}</span>)}</p>:
    <p dir="auto" className={role==="thinking"?"hhConversationThinkingCopy":undefined}>{role==="thinking"&&<span className="hhConversationThinking" aria-hidden="true"/>}{text}</p>}
  </div>
 </section>;
}
