"use client";
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties} from "react";
import {WordChange} from "./HudHudLivingQuery";
import {useCaptionRows} from "./useCaptionRows";
import {hudHudVoiceIntentPlan} from "../lib/hudhud-user-intent-typography.mjs";
import {
 hudHudEditorialRows,hudHudEditorialTempo,hudHudEditorialFadeMs
} from "../lib/hudhud-editorial-speech-layout.mjs";

type Props={text:string;active:boolean;raw?:string};
const visibleWordCount=(value:string)=>value.trim().split(/\s+/u).filter(Boolean).length;
const plain=(value:string)=>value.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,"");
const quietMotion=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function HudHudUserIntentCanvas({text,active,raw=""}:Props){
 const wake=raw.match(/^(?:(?:hey|hello|okay|ok)[,\s]+)?(?:head[ -]head|hood[ -]hood|heart)\b/i)?.[0];
 const plan=useMemo(()=>hudHudVoiceIntentPlan(text),[text]);
 const canvasRef=useRef<HTMLElement|null>(null);

 const wordNodes=useRef(new Map<string,HTMLSpanElement>());
 const previousWords=useRef(new Set<string>());

 const lastRecognition=useRef({at:0,count:0,text:""});
 const [tempo,setTempo]=useState<"slow"|"medium"|"fast">("slow");
 const [rowsPerPage,setRowsPerPage]=useState(5);
 const stageRef=useCaptionRows(active?plan.signature+"|"+rowsPerPage:"");
 const layout=useMemo(()=>hudHudEditorialRows(plan.tokens,rowsPerPage),[plan.signature,rowsPerPage]);

 const fadeMs=hudHudEditorialFadeMs(tempo);

 useEffect(()=>{
  const now=performance.now();
  const previous=lastRecognition.current;
  const count=visibleWordCount(text);
  if(!text.trim()||!active||count<previous.count&&count<=2){
   lastRecognition.current={at:now,count,text};
   setTempo("slow");
   return;
  }
  if(count>previous.count&&previous.at){
   const next=hudHudEditorialTempo(count-previous.count,now-previous.at);
   setTempo(next);
  }
  lastRecognition.current={at:now,count,text};
 },[text,active]);

 // The live card grows with the existing Command Center, not a floating
 // second panel. A small device gets fewer complete lines, never collisions.
 useLayoutEffect(()=>{
  const el=canvasRef.current;
  if(!el||typeof ResizeObserver==="undefined")return;
  const observer=new ResizeObserver(entries=>{
   const height=entries[0]?.contentRect.height||0;
   const next=height<195?3:height<255?4:5;
   setRowsPerPage(previous=>previous===next?previous:next);
  });
  observer.observe(el);
  return()=>observer.disconnect();
 },[active]);

 useLayoutEffect(()=>{
  // Never paint an outgoing clone over a corrected transcript. Old and new
  // words get real line boxes, and only added words fade inside those boxes.
  const keys=new Set<string>();
  for(const [id,node] of wordNodes.current){
   keys.add(id);
   if(!previousWords.current.has(id)&&!quietMotion()&&typeof node.animate==="function"){
    node.animate([{opacity:0},{opacity:1}],{
     duration:Math.min(fadeMs,220),easing:"ease-out"
    });
   }
  }
  previousWords.current=keys;
 },[active,layout,fadeMs]);
 if(!active||!text.trim()||!plan.tokens.length)return null;

 return <section className="shcIntentCanvas" ref={canvasRef}
  data-tempo={tempo} aria-label="Your live speech, set in readable editorial typography"
  style={{"--shc-editorial-fade":fadeMs+"ms"} as CSSProperties}>
  <span className="shcIntentScreenReader" aria-live="off">{text}</span>
  <div className="shcIntentEditorial" ref={stageRef} aria-hidden="true" dir="auto">
   {layout.rows.map((row,rowIndex)=>{
    const single=row.words.length===1;
    return <div className="shcEditorialLine" key={row.key} data-line={rowIndex}
      data-single={single?"true":"false"} dir="auto">
     {row.words.map((word,index)=>{
      const value=plain(word.text);
      const long=[...value].length>=7;
      const hero=long&&word.importance>0;
      const initial=value.length===1&&index===0;
      const tier=hero?(single?"hero":"feature"):initial?"initial":
       word.importance>=2?"strong":value.length<=3?"small":"regular";
      return <span className="shcEditorialWord" key={word.id}
       data-tier={tier}
       data-chroma={(rowIndex+index)%4===0?"violet":(rowIndex+index)%2===0?"blue":"original"}
       data-long={value.length>=13?"true":"false"}
       data-italic={hero&&rowIndex%2===1?"true":"false"}
       ref={node=>{if(node)wordNodes.current.set(word.id,node);else wordNodes.current.delete(word.id)}}>
       {wake&&rowIndex===0&&index===0&&/^hudhud$/i.test(value)?
        <WordChange from={wake} to={word.text}/>:word.text}{index+1<row.words.length?" ":""}
      </span>;
     })}
    </div>;
   })}
  </div>
 </section>;
}
