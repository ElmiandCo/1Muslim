"use client";
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties} from "react";
import {hudHudVoiceIntentPlan} from "../lib/hudhud-user-intent-typography.mjs";
import {
 hudHudEditorialRows,hudHudEditorialTempo,hudHudEditorialFadeMs
} from "../lib/hudhud-editorial-speech-layout.mjs";

type Props={text:string;active:boolean};
const visibleWordCount=(value:string)=>value.trim().split(/\s+/u).filter(Boolean).length;
const plain=(value:string)=>value.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,"");
const quietMotion=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function HudHudUserIntentCanvas({text,active}:Props){
 const plan=useMemo(()=>hudHudVoiceIntentPlan(text),[text]);
 const canvasRef=useRef<HTMLElement|null>(null);
 const stageRef=useRef<HTMLDivElement|null>(null);
 const wordNodes=useRef(new Map<string,HTMLSpanElement>());
 const priorRects=useRef(new Map<string,DOMRect>());
 const snapshot=useRef<{pageKey:string;node:HTMLDivElement}|null>(null);
 const lastRecognition=useRef({at:0,count:0,text:""});
 const [tempo,setTempo]=useState<"slow"|"medium"|"fast">("slow");
 const [rowsPerPage,setRowsPerPage]=useState(5);
 const layout=useMemo(()=>hudHudEditorialRows(plan.tokens,rowsPerPage),[plan.signature,rowsPerPage]);
 const pageKey=layout.rows[0]?.key?layout.page+":"+layout.rows[0].key:"empty";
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
  const stage=stageRef.current;
  if(!stage||!active||!text.trim()){
   snapshot.current=null;priorRects.current.clear();return;
  }
  const reduced=quietMotion();
  const old=snapshot.current;
  const isNewPage=Boolean(old&&old.pageKey!==pageKey);
  // An entire completed page gently dissolves while the next sequence
  // starts at the top. Fast dictation shortens the dissolve.
  if(isNewPage&&old&&!reduced){
   const ghost=old.node.cloneNode(true) as HTMLDivElement;
   ghost.className="shcEditorialPrevious";
   ghost.setAttribute("aria-hidden","true");
   stage.appendChild(ghost);
   const motion=ghost.animate([
    {opacity:.88,filter:"blur(0px)",transform:"translate3d(0,0,0)"},
    {opacity:.72,filter:"blur(.4px)",transform:"translate3d(0,-24px,0)",offset:.45},
    {opacity:0,filter:"blur(2px)",transform:"translate3d(0,-76px,0)"}
   ],{duration:fadeMs,easing:"cubic-bezier(.22,.72,.23,1)",fill:"forwards"});
   motion.onfinish=()=>ghost.remove();
   motion.oncancel=()=>ghost.remove();
  }
  const nextRects=new Map<string,DOMRect>();
  const currentIds=new Set(layout.rows.flatMap(row=>row.words.map(word=>word.id)));
  for(const [id,node] of wordNodes.current){
   if(!currentIds.has(id)||!node.isConnected)continue;
   const rect=node.getBoundingClientRect();
   nextRects.set(id,rect);
   if(reduced)continue;
   // An unchanged word keeps its exact place. If recognition revised a
   // prior line, FLIP moves it smoothly rather than snapping the layout.
   const previous=isNewPage?undefined:priorRects.current.get(id);
   if(previous){
    const dx=previous.left-rect.left,dy=previous.top-rect.top;
    if(Math.abs(dx)+Math.abs(dy)>2){
     node.getAnimations().forEach(animation=>animation.cancel());
     node.animate([
      {transform:`translate3d(${dx}px,${dy}px,0)`},
      {transform:"translate3d(0,0,0)"}
     ],{duration:tempo==="fast"?190:320,easing:"cubic-bezier(.22,1,.36,1)"});
    }
   }else{
    node.animate([
     {opacity:0,transform:"translate3d(0,11px,0) scale(.965)",filter:"blur(1px)"},
     {opacity:1,transform:"translate3d(0,0,0) scale(1)",filter:"blur(0px)"}
    ],{duration:tempo==="fast"?180:360,easing:"cubic-bezier(.18,.85,.24,1)"});
   }
  }
  priorRects.current=nextRects;
  const copy=stage.cloneNode(true) as HTMLDivElement;
  copy.querySelectorAll(".shcEditorialPrevious").forEach(node=>node.remove());
  snapshot.current={pageKey,node:copy};
 },[active,text,layout,tempo,pageKey,fadeMs]);

 useEffect(()=>()=>{snapshot.current=null;wordNodes.current.clear();priorRects.current.clear()},[]);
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
       {word.text}
      </span>;
     })}
    </div>;
   })}
  </div>
 </section>;
}
