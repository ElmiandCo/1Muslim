"use client";
import {useEffect,useId,useLayoutEffect,useRef,useState,type TouchEvent} from "react";
import {VISUALIZERS,readVisualizer,saveVisualizer,visualizerTransform} from "../components/hudhud-visualizer-preference";
import {strandPath,RIBBON_STRANDS} from "../lib/hudhud-ribbon";
import {hudHudConversationLines,hudHudConversationRole} from "../lib/hudhud-conversation-ribbon.mjs";

type Props={response:string;transcript:string;listening:boolean;speaking:boolean;preparing:boolean;permissionReady:boolean;micNotice?:string;voiceMode:boolean;draft?:string;draftActive?:boolean;talkIntent?:boolean;onTalk:()=>void;onExpand:()=>void;onNavigate?:(direction:1|-1)=>void;presentationActive?:boolean};
/** A display of the existing turn, never another recognizer or submit timer. */
export default function HudHudConversationRibbon({response,transcript,listening,speaking,preparing,permissionReady,micNotice="",voiceMode,draft="",draftActive=false,talkIntent=false,onTalk,onExpand,onNavigate,presentationActive=false}:Props){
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
 const text=role==="user"?userText:role==="thinking"?"Thinking…":role==="listening"?"I’m listening.":role==="answer"?response:"";
 const previewId=useId().replace(/:/g,"");
 const [preview,setPreview]=useState<number|null>(null),[previewDirection,setPreviewDirection]=useState<1|-1>(1);
 const idleAllowed=role==="idle"&&!draftActive&&!draft&&!talkIntent&&!speaking&&!micNotice&&!presentationActive;
 useEffect(()=>{if(!idleAllowed)setPreview(null)},[idleAllowed]);
 const showIdle=role==="idle"&&!draftActive&&!draft&&!talkIntent&&!speaking&&!micNotice&&preview===null;
 const stepPreview=(direction:1|-1)=>{setPreviewDirection(direction);setPreview(old=>((old??readVisualizer())+direction+VISUALIZERS.length)%VISUALIZERS.length)};
 const [idleMounted,setIdleMounted]=useState(showIdle);
 useLayoutEffect(()=>{
  if(showIdle){setIdleMounted(true);return}
  if(!idleMounted)return;
  if(matchMedia("(prefers-reduced-motion: reduce)").matches){setIdleMounted(false);return}
  const timer=window.setTimeout(()=>setIdleMounted(false),300);
  return()=>window.clearTimeout(timer);
 },[showIdle,idleMounted]);
 const erasing=idleMounted&&!showIdle;
 const visibleDraft=draftActive||Boolean(draft);
 const lines=role==="user"?hudHudConversationLines(text):[];
 useLayoutEffect(()=>{if(follow.current&&scroll.current)scroll.current.scrollTop=role==="user"&&!micNotice?scroll.current.scrollHeight:0},[text,voiceMode,role,micNotice,draft]);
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
  if(Math.abs(dx)>46&&Math.abs(dx)>Math.abs(dy)*1.3){
   const direction=dx<0?1:-1;ignoreClickUntil.current=Date.now()+350;
   if(idleAllowed)stepPreview(direction);else onNavigate?.(direction);return
  }
  if(dy< -54&&Math.abs(dy)>Math.abs(dx)*1.35&&(!first.overflow||first.top<=4&&role!=="user")){
   ignoreClickUntil.current=Date.now()+350;onExpand();
  }
 };
 return <section className="hhConversationRibbon" data-compact="true" data-voice-mode={voiceMode?"true":"false"}
  data-role={role} data-speaking={speaking?"true":"false"} data-fading={fading?"true":"false"} data-idle={showIdle?"true":"false"} data-erasing={erasing?"true":"false"} data-draft={visibleDraft?"true":"false"}
  aria-label="HudHud conversation above the keyboard" onTouchStart={start} onTouchEnd={end} onTouchCancel={()=>{gesture.current=null}}>
  {onNavigate&&<div className="hhConversationNav"><button type="button" aria-label="Previous screen" onClick={event=>{event.stopPropagation();onNavigate(-1)}}>‹</button><button type="button" aria-label="Next screen" onClick={event=>{event.stopPropagation();onNavigate(1)}}>›</button></div>}
  <div className="hhConversationText" ref={scroll} role="region" aria-label={role==="user"?"Your live transcript":"HudHud current response"}
   tabIndex={0} onScroll={event=>{const el=event.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<12}}
   onClick={event=>{event.stopPropagation();if(!visibleDraft&&preview===null&&Date.now()>=ignoreClickUntil.current)onTalk()}}>
   <div className="hhConversationMicNotice" role="status" aria-live="polite" aria-atomic="true" onClick={event=>{if(micNotice)event.stopPropagation()}}>{micNotice}</div>
   {visibleDraft?<p className="hhConversationDraft" dir="auto">{draft}</p>:role==="user"?<p aria-label={text} dir="auto">{lines.map((line,index)=><span key={index} className="hhConversationUserLine" style={{animationDelay:Math.min(index,7)*75+"ms"}} aria-hidden="true">{line}</span>)}</p>:
    <p dir="auto" className={role==="thinking"?"hhConversationThinkingCopy":undefined}>{role==="thinking"&&<span className="hhConversationThinking" aria-hidden="true"/>}{text}</p>}
  </div>
  {idleAllowed&&preview!==null&&<button key={preview+":"+previewDirection} type="button" className="hhVisualizerPreview" data-direction={previewDirection} aria-label={"Select "+VISUALIZERS[preview].name+" voice visualizer"} onClick={event=>{event.stopPropagation();if(Date.now()<ignoreClickUntil.current)return;saveVisualizer(preview);setPreview(null)}}>
   <svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id={previewId}>{VISUALIZERS[preview].colors.map((color,index)=><stop key={index} offset={[0,.44,.72,1][index]} stopColor={color}/>)}</linearGradient></defs>{Array.from({length:RIBBON_STRANDS},(_,i)=><path key={i} d={strandPath(i,1,.18,.6,new Float32Array(1),false)} transform={visualizerTransform(preview,i)} fill="none" stroke={"url(#"+previewId+")"} strokeWidth={i%2?1:2} strokeLinecap="round"/>)}</svg>
   <span>{VISUALIZERS[preview].name} · Preview</span>
  </button>}
  {idleMounted&&<div className="hhIdleTypography" aria-hidden={!showIdle} data-erasing={erasing?"true":"false"}><span aria-label={permissionReady?"Tap to talk, or Type below.":"Tap to talk, or Type below. Microphone permission may be required."}><span>Tap to talk,</span>{" "}<span>or Type below.</span></span></div>}
 </section>;
}
