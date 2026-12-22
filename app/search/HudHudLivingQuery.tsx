"use client";
import {useLayoutEffect,useRef,useState} from "react";
import {queryProgress} from "../lib/hudhud-living-query";
import {hudHudLatestVoiceIntent} from "../lib/hudhud-smart-speech.mjs";

const split=(text:string)=>text.split(/\s+/u).filter(Boolean);
const key=(word:string)=>word.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");

/** Match from the end, so a repeated subject keeps its final occurrence.
 * Measure actual wrapped lines. The old and new text never overlap. */
export function WordChange({from,to}:{from:string;to:string}){
 const box=useRef<HTMLSpanElement>(null);
 const retained=useRef(new Map<number,DOMRect>());
 const [edited,setEdited]=useState(from===to);
 useLayoutEffect(()=>{
  const root=box.current;
  if(!root)return;
  if(matchMedia("(prefers-reduced-motion: reduce)").matches||!root.animate){
   setEdited(true);return;
  }
  const nodes=Array.from(root.children);
  const frames:Animation[]=[];
  let timer=0;
  if(!edited){
   const pool=nodes.map(el=>key(el.textContent||""));
   retained.current.clear();
   split(to).forEach((word,index)=>{
    const match=pool.lastIndexOf(key(word));
    if(match<0)return;
    retained.current.set(index,nodes[match].getBoundingClientRect());
    pool[match]="";
   });
   nodes.forEach((node,i)=>{
    if(pool[i])frames.push(node.animate([{opacity:1},{opacity:0,transform:"scale(.82)"}],
     {duration:150,easing:"ease-in",fill:"forwards"}));
   });
   timer=window.setTimeout(()=>setEdited(true),155);
  }else{
   nodes.forEach((node,index)=>{
    const old=retained.current.get(index),next=node.getBoundingClientRect();
    const start=old?{transform:"translate("+(old.x-next.x)+"px,"+(old.y-next.y)+"px)"}:
     {opacity:0,transform:"translateY(5px)"};
    frames.push(node.animate([start,{opacity:1,transform:"none"}],
     {duration:245,delay:old?0:65,easing:"cubic-bezier(.22,.75,.23,1)",fill:"backwards"}));
   });
  }
  return()=>{clearTimeout(timer);frames.forEach(frame=>frame.cancel())};
 },[from,to,edited]);
 return <span ref={box} className="hhWordChange" aria-hidden="true">
  {split(edited?to:from).map((word,i)=><span key={i}>{word}</span>)}
 </span>;
}

export default function HudHudLivingQuery({query,raw}:{query:string;raw:string}){
 const label=queryProgress(query);
 // A typed query or different turn must never replay the previous transcript.
 const previous=raw.length<=110&&queryProgress(raw)!=="Preparing your answer"&&
  hudHudLatestVoiceIntent(raw)===query?raw:query;
 const from=label==="Preparing your answer"?label:previous;
 return <div role="status" className="hhLivingQuery" dir="auto">
  <span className="shcIntentScreenReader">{label}. Thinking…</span>
  <div className="hhLivingQueryContent">
   <WordChange key={from+"|"+label} from={from} to={label}/>
   <span className="hhLivingQueryThinking" aria-hidden="true">Thinking…</span>
  </div>
 </div>;
}
