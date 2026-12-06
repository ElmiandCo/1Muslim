"use client";

import {useEffect,useRef} from "react";
import type {PointerEvent as ReactPointerEvent} from "react";
import "./hudhud-nanotech-orb.css";
import HudHudNanoWebGL from "./HudHudNanoWebGL";

type Particle={x:number;y:number;z:number;vx:number;vy:number;vz:number;ox:number;oy:number;oz:number;bx:number;by:number;bz:number;size:number;phase:number;layer:number};
export type HudHudNanoOrbProps={
 listening?:boolean;
 userSpeaking?:boolean;
 transcript?:string;
 soundLevel?:number;
 speaking?:boolean;
 processing?:boolean;
 hasSearchText?:boolean;
 reactions?:string[];
 className?:string;
};
const bounded=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
const smooth=(value:number)=>value*value*(3-2*value);
const fractional=(n:number)=>n-Math.floor(n);
const noise=(n:number)=>fractional(Math.sin(n*78.233+14.821)*43758.5453);

/** Particle targets are a translucent hoopoe/HudHud head, not a remote image or AI-generated face. */
function birdPoint(i:number):[number,number,number]{
 const a=noise(i*5+1)*Math.PI*2,r=Math.sqrt(noise(i*5+2));
 if(i%20<11)return[-.12+Math.cos(a)*r*.48,-.14+Math.sin(a)*r*.43,(noise(i*5+3)-.5)*.38];
 if(i%20<15){
  const f=noise(i*5+4),k=(i%7)/6;
  return[-.52+k*.66+Math.cos(a)*.065,-.42-f*(.45+Math.sin(k*Math.PI)*.35),(noise(i*5+3)-.5)*.25];
 }
 if(i%20<18){
  const f=noise(i*5+4);
  return[.23+f*.92,-.19+f*.09+(noise(i*5+2)-.5)*.09,(noise(i*5+3)-.5)*.12];
 }
 return[-.27+noise(i*5+4)*.4,.23+noise(i*5+2)*.6,(noise(i*5+3)-.5)*.23];
}
function makeParticles(count:number):Particle[]{
 return Array.from({length:count},(_,i)=>{
  const y=1-2*(i+.5)/count,a=i*2.39996323,rad=Math.sqrt(1-y*y),layer=i%3;
  const x=Math.cos(a)*rad,z=Math.sin(a)*rad;
  const [bx,by,bz]=birdPoint(i);
  return{x,y,z,vx:0,vy:0,vz:0,ox:x,oy:y,oz:z,bx,by,bz,
   size:1.15+noise(i+13)*2.2,phase:noise(i+71)*Math.PI*2,layer};
 });
}
export default function HudHudNanoOrb({
 listening=false,userSpeaking=false,transcript="",soundLevel=0,speaking=false,processing=false,
 hasSearchText=false,reactions=[],className=""
}:HudHudNanoOrbProps){
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const gpuReadyRef=useRef(false);
 const birdRef=useRef<HTMLImageElement>(null);
 const fieldRef=useRef<HTMLDivElement>(null);
 const props=useRef({listening,userSpeaking,transcript,soundLevel,speaking,processing,hasSearchText});
 const wakeAt=useRef(0);
 const textChangedAt=useRef(0);
 const field=useRef({x:0,y:0});
 // Boolean only: never record a search draft, but respond the moment typing begins.
 const liveSearchDraft=useRef(false);
 useEffect(()=>{
  const check=(event?:Event)=>{
   if(event?.target instanceof Element&&!event.target.closest(".smhSearchForm"))return;
   const field=document.querySelector<HTMLInputElement|HTMLTextAreaElement>(".smhSearchForm textarea,.smhSearchForm input[type='search']");
   const active=Boolean(field?.value.trim());
   if(active!==liveSearchDraft.current)wakeAt.current=performance.now();
   liveSearchDraft.current=active;
  };
  check();
  document.addEventListener("input",check,true);
  return()=>document.removeEventListener("input",check,true);
 },[]);
 useEffect(()=>{
  const previous=props.current;
  const now=performance.now();
  props.current={listening,userSpeaking,transcript,soundLevel,speaking,processing,hasSearchText};
  if(previous.transcript!==transcript||previous.userSpeaking!==userSpeaking)textChangedAt.current=now;
  if(userSpeaking||speaking||processing||hasSearchText||
   previous.processing!==processing||previous.hasSearchText!==hasSearchText)wakeAt.current=now;
 },[listening,userSpeaking,transcript,soundLevel,speaking,processing,hasSearchText]);
 useEffect(()=>{
  const canvas=canvasRef.current;
  const context=canvas?.getContext("2d",{alpha:true});
  if(!canvas||!context)return;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const particles=makeParticles(reduced?86:Math.min(620,window.innerWidth<460?340:520));
  let alive=true,frame=0,last=performance.now(),morph=0;
  wakeAt.current=performance.now();
  let width=320,height=320,dpr=1;
  function resize(){
   if(!canvas)return;
   dpr=Math.min(window.devicePixelRatio||1,2);
   width=Math.max(1,canvas.clientWidth);height=Math.max(1,canvas.clientHeight);
   canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
   context!.setTransform(dpr,0,0,dpr,0,0);
  }
  const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;
  observer?.observe(canvas);resize();
  const render=(now:number)=>{
   if(!alive||!context||gpuReadyRef.current)return;
   const dt=Math.min(40,Math.max(0,now-last));last=now;
   const state=props.current;
   const freshWords=state.userSpeaking&&
    (state.transcript.trim()?now-textChangedAt.current<500:true);
   // A paused transcript is no longer a speaking turn after 500 ms.
   // This visual clock NEVER delays the search request or speech playback.
   const bird=freshWords&&!state.processing;
   morph=bounded(morph+(bird?dt/1700:-dt/700),0,1);
   const mix=smooth(morph);
   const voiceEnergy=bounded(state.soundLevel,0,1);
   if(fieldRef.current)fieldRef.current.style.setProperty("--hn-bird-morph",mix.toFixed(3));
   if(birdRef.current){
    birdRef.current.style.opacity=String(Math.max(0,(mix-.18)/.82));
    birdRef.current.style.transform=
     "translate3d(0,"+(Math.sin(now/950)*3)+"px,0) rotateY("+
     (Math.sin(now/1450)*8+field.current.x*9)+"deg) rotateZ("+
     Math.sin(now/1660)*2.4+"deg) scale("+(1+voiceEnergy*.05)+")";
   }
   const s=Math.min(width,height),radius=s*(.302+voiceEnergy*.027),cx=width/2,
    cy=height/2+Math.sin(now/1350)*s*.018;
   context.clearRect(0,0,width,height);
   const coreOpacity=1-mix*.79;
   context.save();
   context.globalAlpha=coreOpacity;
   const halo=context.createRadialGradient(cx,cy,s*.01,cx,cy,radius*1.7);
   halo.addColorStop(0,"rgba(136,207,255,.14)");
   halo.addColorStop(.35,"rgba(141,150,245,.12)");
   halo.addColorStop(1,"rgba(144,163,255,0)");
   context.fillStyle=halo;context.beginPath();context.arc(cx,cy,radius*1.7,0,Math.PI*2);context.fill();
   const globe=context.createRadialGradient(cx-radius*.36,cy-radius*.44,radius*.04,cx,cy,radius*1.05);
   globe.addColorStop(0,"rgba(247,254,255,.98)");
   globe.addColorStop(.24,"rgba(174,224,255,.88)");
   globe.addColorStop(.49,"rgba(117,110,230,.9)");
   globe.addColorStop(.76,"rgba(41,34,123,.96)");
   globe.addColorStop(1,"rgba(19,20,72,.97)");
   context.fillStyle=globe;context.beginPath();context.arc(cx,cy,radius*.79,0,Math.PI*2);context.fill();
   context.lineWidth=1.15;
   for(let i=0;i<4;i++){
    const angle=now/(5200+i*1600)+(i*Math.PI/4);
    context.save();context.translate(cx,cy);context.rotate(angle);
    context.scale(.66+(i%2)*.2,1);
    context.strokeStyle=i%2?"rgba(190,242,255,.6)":"rgba(151,148,255,.55)";
    context.beginPath();context.ellipse(0,0,radius*(.91+i*.07),radius*.32,0,0,Math.PI*2);context.stroke();
    context.restore();
   }
   context.restore();
   const spin=now/6900,c=Math.cos(spin),sin=Math.sin(spin);
   const mx=field.current.x*.13,my=field.current.y*.12;
   for(const p of particles){
    const lag=1+p.layer*.14;
    const rx=p.ox*c-p.oz*sin,rz=p.ox*sin+p.oz*c;
    const organic=Math.sin(now/(870+p.layer*270)+p.phase)*.025;
    const tx=(rx*(1-mix)+p.bx*mix)*lag+mx*.42;
    const ty=(p.oy*(1-mix)+p.by*mix)+my*.42+organic+(p.layer*.018*Math.sin(now/720+p.phase));
    const tz=(rz*(1-mix)+p.bz*mix);
    // A damped magnetic spring with gravity-like breathing, including velocity.
    const spring=reduced?.38:.052,drag=reduced?.45:.78;
    p.vx=(p.vx+(tx-p.x)*spring)*drag;
    p.vy=(p.vy+(ty-p.y)*spring)*drag;
    p.vz=(p.vz+(tz-p.z)*spring)*drag;
    p.x+=p.vx;p.y+=p.vy;p.z+=p.vz;
   }
   particles.sort((a,b)=>a.z-b.z);
   for(const p of particles){
    const depth=(p.z+1)*.5;
    const px=cx+p.x*radius*.9,py=cy+p.y*radius*.98;
    const glow=(1+depth*.72)*(state.userSpeaking?1.12:1)*(1+voiceEnergy*.32);
    context.beginPath();
    context.arc(px,py,p.size*glow,0,Math.PI*2);
    const alpha=bounded(.4+depth*.48,0,1);
    context.fillStyle=p.layer===0?"rgba(115,218,255,"+alpha+")":p.layer===1?
     "rgba(164,132,255,"+alpha+")":"rgba(255,238,197,"+alpha+")";
    context.shadowBlur=reduced?0:7+p.size*2;
    context.shadowColor=p.layer===1?"rgba(99,61,221,.7)":"rgba(69,172,250,.7)";
    context.fill();
   }
   context.shadowBlur=0;
   if(mix>.46){
    context.globalAlpha=(mix-.46)/.54*.3;
    context.fillStyle="rgba(236,246,255,.75)";
    context.beginPath();
    context.ellipse(cx-radius*.12,cy-radius*.15,radius*.32,radius*.27,-.2,0,Math.PI*2);
    context.fill();
    context.globalAlpha=1;
   }
   if(!reduced)frame=requestAnimationFrame(render);
  };
  frame=requestAnimationFrame(render);
  const visibility=()=>{if(!document.hidden){last=performance.now();if(reduced)render(last)}};
  document.addEventListener("visibilitychange",visibility);
  return()=>{alive=false;cancelAnimationFrame(frame);observer?.disconnect();document.removeEventListener("visibilitychange",visibility)};
 },[]);
 const move=(event:ReactPointerEvent<HTMLDivElement>)=>{
  const rect=event.currentTarget.getBoundingClientRect();
  field.current={x:bounded((event.clientX-(rect.left+rect.width/2))/(rect.width/2),-1,1),
   y:bounded((event.clientY-(rect.top+rect.height/2))/(rect.height/2),-1,1)};
 };
 return <div className={"hnOrbStage "+className} data-listening={listening?"true":"false"}
  data-processing={processing?"true":"false"} data-speaking={speaking||userSpeaking?"true":"false"}
  onPointerMove={move} onPointerLeave={()=>{field.current={x:0,y:0}}}>
   <div className="hnOrbField" ref={fieldRef} style={{"--hn-sound":String(bounded(soundLevel,0,1))} as React.CSSProperties}>
    <div className="hnOrbReactions" aria-hidden="true">{reactions.slice(0,3).map((emoji,index)=>
     <span key={index} style={{"--hn-emoji-index":index} as React.CSSProperties}>{emoji}</span>)}</div>
    <canvas ref={canvasRef} className="hnOrbCanvas" role="img" aria-label="HudHud magnetic light orb. While words arrive, its particles briefly form HudHud's recognizable bird, then return to an orb after half a second without new words."/>
    <HudHudNanoWebGL activity={props} textChangedAt={textChangedAt} magneticField={field}
     birdRef={birdRef} onReady={()=>{
      gpuReadyRef.current=true;
      if(canvasRef.current)canvasRef.current.style.opacity="0";
     }}/>
    <img ref={birdRef} className="hnOrbBird" src="/assets/hudhud-logo.PNG"
     alt="" aria-hidden="true" draggable={false}/>
   </div>
 </div>;
}
