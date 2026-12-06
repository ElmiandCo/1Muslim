"use client";

import {useEffect,useRef} from "react";
import type {PointerEvent as ReactPointerEvent} from "react";
import "./hudhud-nanotech-orb.css";
import HudHudNanoWebGL from "./HudHudNanoWebGL";
import {hudHudOrbMotionScene,hudHudOrbEase} from "../lib/hudhud-orb-motion.mjs";

type Particle={x:number;y:number;z:number;vx:number;vy:number;vz:number;ox:number;oy:number;oz:number;bx:number;by:number;bz:number;size:number;phase:number;layer:number};
export type HudHudOrbMotion={mode:"idle"|"user"|"hudhud"|"processing";user:number;hud:number;morph:number;processing:number};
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
 const stageRef=useRef<HTMLDivElement>(null);
 const userSoundActive=useRef(false);
 const userSoundAt=useRef(0);
 const motion=useRef<HudHudOrbMotion>({mode:"idle",user:0,hud:0,morph:0,processing:0});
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
  if(previous.transcript!==transcript||previous.userSpeaking!==userSpeaking){
   textChangedAt.current=now;
   if(userSoundActive.current&&transcript.trim())userSoundAt.current=now;
  }
  if(userSpeaking||speaking||processing||hasSearchText||
   previous.processing!==processing||previous.hasSearchText!==hasSearchText)wakeAt.current=now;
 },[listening,userSpeaking,transcript,soundLevel,speaking,processing,hasSearchText]);
 useEffect(()=>{
  // Web Speech supplies actual speech start/stop without a second microphone.
  // Browser engines that omit these events still get word-cadence animation.
  const begin=()=>{userSoundActive.current=true;userSoundAt.current=performance.now()};
  const finish=()=>{userSoundActive.current=false};
  window.addEventListener("1muslim:hudhud:user-sound-start",begin);
  window.addEventListener("1muslim:hudhud:user-sound-end",finish);
  return()=>{
   window.removeEventListener("1muslim:hudhud:user-sound-start",begin);
   window.removeEventListener("1muslim:hudhud:user-sound-end",finish);
  };
 },[]);
 useEffect(()=>{
  // One common motion clock drives the physical orb, glass, holographic bird
  // and external light ripples. Switching modes cannot remount the stage.
  let frame=0,last=performance.now(),lastMode="idle";
  const tick=(now:number)=>{
   const elapsed=Math.min(50,Math.max(0,now-last));last=now;
   const state=props.current;
   const next=hudHudOrbMotionScene({
    userSpeaking:state.userSpeaking,transcript:state.transcript,
    transcriptAgeMs:now-textChangedAt.current,
    speaking:state.speaking,soundLevel:state.soundLevel,processing:state.processing,
    soundActive:userSoundActive.current&&state.listening&&now-userSoundAt.current<4200
   });
   const value=motion.current;
   value.user=hudHudOrbEase(value.user,next.user,elapsed,85,310);
   value.hud=hudHudOrbEase(value.hud,next.hud,elapsed,110,350);
   value.processing=hudHudOrbEase(value.processing,next.processing,elapsed,180,220);
   value.morph=hudHudOrbEase(value.morph,next.bird,elapsed,220,260);
   value.mode=next.mode;
   const stage=stageRef.current,field=fieldRef.current;
   if(stage&&next.mode!==lastMode)stage.dataset.voiceMode=next.mode;
   lastMode=next.mode;
   if(field){
    field.style.setProperty("--hn-user",value.user.toFixed(3));
    field.style.setProperty("--hn-hudhud",value.hud.toFixed(3));
    field.style.setProperty("--hn-processing",value.processing.toFixed(3));
    field.style.setProperty("--hn-morph",value.morph.toFixed(3));
   }
   frame=requestAnimationFrame(tick);
  };
  frame=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(frame);
 },[]);
 useEffect(()=>{
  const canvas=canvasRef.current;
  const context=canvas?.getContext("2d",{alpha:true});
  if(!canvas||!context)return;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const particles=makeParticles(reduced?64:window.innerWidth<460?96:144);
  let alive=true,frame=0,last=performance.now();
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
   if(!alive||!context)return;
   if(gpuReadyRef.current){
    if(!reduced)frame=requestAnimationFrame(render);
    return;
   }
   const dt=Math.min(40,Math.max(0,now-last));last=now;
   const state=props.current;
   const activity=motion.current;
   // User utterances reshape into the holographic bird. HudHud's measured
   // voice instead excites the liquid glass and its outer acoustic aura.
   const mix=smooth(activity.morph);
   const userEnergy=activity.user;
   const hudEnergy=activity.hud;
   const voiceEnergy=bounded(hudEnergy+userEnergy*.57,0,1);
   if(fieldRef.current)fieldRef.current.style.setProperty("--hn-bird-morph",mix.toFixed(3));
   if(birdRef.current){
    birdRef.current.style.opacity=String(Math.max(0,(mix-.18)/.82));
    birdRef.current.style.transform=
     "translate3d(0,"+(Math.sin(now/950)*3)+"px,0) rotateY("+
     (Math.sin(now/1450)*8+field.current.x*9)+"deg) rotateZ("+
     Math.sin(now/1660)*2.4+"deg) scale("+(1+voiceEnergy*.05)+")";
   }
   const s=Math.min(width,height),energy=bounded(voiceEnergy,0,1);
   const radius=s*(.345+energy*.033),cx=width*.5,cy=height*.5+Math.sin(now/1330)*s*.013;
   context.clearRect(0,0,width,height);
   // User syllables elongate the pearl. HudHud's real output inflates it.
   context.save();
   context.translate(cx,cy);
   context.scale(1+hudEnergy*.06-userEnergy*.022,1+userEnergy*.095+hudEnergy*.045);
   context.translate(-cx,-cy);
   context.save();context.globalAlpha=1-mix*.88;
   // Out-of-focus iridescent aura. There are no wires, hard circular strokes,
   // dark centers, or bead wreaths in the requested liquid-glass reference.
   const aura=context.createRadialGradient(cx,cy,radius*.18,cx,cy,radius*1.42);
   aura.addColorStop(0,"rgba(255,255,255,0)");
   aura.addColorStop(.47,"rgba(169,242,250,.07)");
   aura.addColorStop(.71,"rgba(221,172,249,.12)");
   aura.addColorStop(1,"rgba(160,230,255,0)");
   context.fillStyle=aura;context.beginPath();context.arc(cx,cy,radius*1.42,0,Math.PI*2);context.fill();
   const coreR=radius*.92;
   const pearl=context.createRadialGradient(cx-coreR*.16,cy-coreR*.13,coreR*.035,cx,cy,coreR*1.12);
   pearl.addColorStop(0,"rgba(255,255,255,.99)");
   pearl.addColorStop(.29,"rgba(246,253,255,.99)");
   pearl.addColorStop(.52,"rgba(229,245,255,.94)");
   pearl.addColorStop(.73,"rgba(198,228,254,.88)");
   pearl.addColorStop(.90,"rgba(206,215,251,.68)");
   pearl.addColorStop(1,"rgba(224,240,255,.06)");
   context.fillStyle=pearl;context.beginPath();context.arc(cx,cy,coreR,0,Math.PI*2);context.fill();
   // Broad, diffused moving gradients create the glassy liquid swirl.
   context.save();context.beginPath();context.arc(cx,cy,coreR*.98,0,Math.PI*2);context.clip();
   const drift=Math.sin(now/4100),flow=Math.cos(now/5200);
   context.filter="blur("+Math.round(s*.026)+"px)";
   context.globalAlpha=.63;
   context.lineCap="round";
   context.lineWidth=coreR*.29;
   context.strokeStyle="rgba(32,215,238,.59)";
   context.beginPath();
   context.moveTo(cx+coreR*.67,cy-coreR*.78);
   context.bezierCurveTo(cx+coreR*(.79+flow*.07),cy-coreR*.31,
     cx+coreR*(.38+drift*.1),cy+coreR*.11,cx+coreR*.58,cy+coreR*.86);
   context.stroke();
   context.strokeStyle="rgba(227,85,225,.59)";
   context.lineWidth=coreR*.31;
   context.beginPath();
   context.moveTo(cx-coreR*.72,cy-coreR*.64);
   context.bezierCurveTo(cx-coreR*.34,cy-coreR*(.99+drift*.05),
     cx+coreR*(.21+flow*.11),cy-coreR*.80,cx+coreR*.55,cy-coreR*.45);
   context.stroke();
   context.strokeStyle="rgba(69,115,248,.52)";
   context.lineWidth=coreR*.22;
   context.beginPath();
   context.moveTo(cx-coreR*.9,cy+coreR*.27);
   context.bezierCurveTo(cx-coreR*(.8+drift*.09),cy-coreR*.18,
     cx-coreR*.38,cy-coreR*.61,cx+coreR*.19,cy-coreR*.72);
   context.stroke();
   context.strokeStyle="rgba(229,117,224,.48)";
   context.lineWidth=coreR*.29;
   context.beginPath();
   context.moveTo(cx-coreR*.55,cy+coreR*.76);
   context.bezierCurveTo(cx+coreR*.09,cy+coreR*(.98+flow*.06),
     cx+coreR*.56,cy+coreR*.52,cx+coreR*.75,cy+coreR*.16);
   context.stroke();
   context.restore();
   // A softly luminous center dissolves into the tinted ribbon layers.
   const milk=context.createRadialGradient(cx-coreR*.08,cy+coreR*.03,coreR*.05,
    cx,cy,coreR*.71);
   milk.addColorStop(0,"rgba(255,255,255,.94)");
   milk.addColorStop(.42,"rgba(255,255,255,.74)");
   milk.addColorStop(.85,"rgba(251,253,255,.09)");
   milk.addColorStop(1,"rgba(255,255,255,0)");
   context.fillStyle=milk;context.beginPath();context.arc(cx,cy,coreR*.79,0,Math.PI*2);context.fill();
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
    const glow=(.65+depth*.4)*(1+voiceEnergy*.24);
    context.beginPath();
    context.arc(px,py,p.size*glow,0,Math.PI*2);
    const alpha=bounded(.08+mix*.52+depth*.09,0,1);
    context.fillStyle=p.layer===0?"rgba(110,224,245,"+alpha+")":p.layer===1?
     "rgba(177,156,244,"+alpha+")":"rgba(251,240,253,"+alpha+")";
    context.shadowBlur=reduced?0:3+p.size*1.1;
    context.shadowColor=p.layer===1?"rgba(192,160,243,.32)":"rgba(118,220,244,.30)";
    context.fill();
   }
   context.shadowBlur=0;
   if(mix>.46){
    context.globalAlpha=(mix-.46)/.54*.12;
    context.fillStyle="rgba(254,255,255,.79)";
    context.beginPath();
    context.ellipse(cx-radius*.12,cy-radius*.15,radius*.32,radius*.27,-.2,0,Math.PI*2);
    context.fill();
    context.globalAlpha=1;
   }
   context.restore();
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
 return <div ref={stageRef} className={"hnOrbStage "+className}
  data-voice-mode="idle" data-listening={listening?"true":"false"}
  data-processing={processing?"true":"false"} data-speaking={speaking||userSpeaking?"true":"false"}
  onPointerMove={move} onPointerLeave={()=>{field.current={x:0,y:0}}}>
   <div className="hnOrbField" ref={fieldRef} style={{"--hn-sound":String(bounded(soundLevel,0,1))} as React.CSSProperties}>
    <div className="hnOrbReactions" aria-hidden="true">{reactions.slice(0,3).map((emoji,index)=>
     <span key={index} style={{"--hn-emoji-index":index} as React.CSSProperties}>{emoji}</span>)}</div>
    <div className="hnOrbVoiceRings" aria-hidden="true"><i/><i/><i/></div>
    <canvas ref={canvasRef} className="hnOrbCanvas" role="img" aria-label="HudHud magnetic light orb. While words arrive, its particles briefly form HudHud's recognizable bird, then return to an orb after half a second without new words."/>
    <HudHudNanoWebGL activity={props} motion={motion} textChangedAt={textChangedAt} magneticField={field}
     birdRef={birdRef} onReady={()=>{
      gpuReadyRef.current=true;
      if(canvasRef.current)canvasRef.current.style.opacity="0";
     }} onUnavailable={()=>{
      gpuReadyRef.current=false;
      if(canvasRef.current)canvasRef.current.style.opacity="1";
     }}/>
    <img ref={birdRef} className="hnOrbBird" src="/assets/hudhud-logo.PNG"
     alt="" aria-hidden="true" draggable={false}/>
   </div>
 </div>;
}
