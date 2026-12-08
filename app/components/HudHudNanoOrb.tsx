"use client";

import {useEffect,useRef} from "react";
import type {PointerEvent as ReactPointerEvent} from "react";
import "./hudhud-nanotech-orb.css";
import HudHudNanoWebGL from "./HudHudNanoWebGL";
import {hudHudOrbMotionScene,hudHudOrbEase} from "../lib/hudhud-orb-motion.mjs";

type Particle={x:number;y:number;z:number;vx:number;vy:number;vz:number;ox:number;oy:number;oz:number;size:number;phase:number;layer:number};
export type HudHudOrbMotion={mode:"idle"|"user"|"hudhud"|"processing";user:number;hud:number;processing:number};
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
 onActivate?:()=>void;
};
const bounded=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
const fractional=(n:number)=>n-Math.floor(n);
const noise=(n:number)=>fractional(Math.sin(n*78.233+14.821)*43758.5453);
// Wide light filaments stay behind the transparent pearl and fade at the
// canvas edges. No extra bitmap or opaque rectangle is painted on Home.
const horizonPaths=Array.from({length:17},(_,line)=>{
 const points=Array.from({length:49},(_,step)=>{
  const x=step*800/48;
  const envelope=Math.pow(Math.max(0,1-Math.abs(x-400)/410),1.3);
  const y=130+(line-8)*2.15+envelope*(Math.sin(x/91+line*.19)*22+Math.sin(x/41-line*.12)*5);
  return (step?"L":"M")+x.toFixed(1)+" "+y.toFixed(1);
 });
 return points.join(" ");
});

function makeParticles(count:number):Particle[]{
 return Array.from({length:count},(_,i)=>{
  const y=1-2*(i+.5)/count,a=i*2.39996323,rad=Math.sqrt(1-y*y),layer=i%3;
  const x=Math.cos(a)*rad,z=Math.sin(a)*rad;
  return{x,y,z,vx:0,vy:0,vz:0,ox:x,oy:y,oz:z,
   size:1.15+noise(i+13)*2.2,phase:noise(i+71)*Math.PI*2,layer};
 });
}
export default function HudHudNanoOrb({
 listening=false,userSpeaking=false,transcript="",soundLevel=0,speaking=false,processing=false,
 hasSearchText=false,reactions=[],className="",onActivate
}:HudHudNanoOrbProps){
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const gpuReadyRef=useRef(false);
 const fieldRef=useRef<HTMLDivElement>(null);
 const stageRef=useRef<HTMLDivElement>(null);
 const userSoundActive=useRef(false);
 const userSoundAt=useRef(0);
 const motion=useRef<HudHudOrbMotion>({mode:"idle",user:0,hud:0,processing:0});
 const props=useRef({listening,userSpeaking,transcript,soundLevel,speaking,processing,hasSearchText});
 const textChangedAt=useRef(0);
 const field=useRef({x:0,y:0});
 useEffect(()=>{
  const previous=props.current;
  const now=performance.now();
  props.current={listening,userSpeaking,transcript,soundLevel,speaking,processing,hasSearchText};
  if(previous.transcript!==transcript||previous.userSpeaking!==userSpeaking){
   textChangedAt.current=now;
   if(userSoundActive.current&&transcript.trim())userSoundAt.current=now;
  }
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
  // One motion clock drives the always-spherical pearl and acoustic rings.
  let frame=0,last=performance.now(),lastMode="idle";
  const flight=stageRef.current?.closest<HTMLElement>(".hhFlight .shcNanoIdleLayer");
  const wide=matchMedia("(orientation: landscape)"),reduce=matchMedia("(prefers-reduced-motion: reduce)");
  let phase=0,energy=0,size=.56;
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
   value.user=hudHudOrbEase(value.user,next.user,elapsed,60,75);
   value.hud=hudHudOrbEase(value.hud,next.hud,elapsed,65,80);
   value.processing=hudHudOrbEase(value.processing,next.processing,elapsed,180,220);
   value.mode=next.mode;
   const stage=stageRef.current,field=fieldRef.current;
   if(stage){
    if(next.mode!==lastMode)stage.dataset.voiceMode=next.mode;
    stage.style.setProperty("--hn-user",value.user.toFixed(3));
    stage.style.setProperty("--hn-hudhud",value.hud.toFixed(3));
   }
   if(flight){
    // Integrate the same smoothed mic and playback envelope as the GPU.
    // Rotation changes the projection, never the clock or audio owner.
    energy=hudHudOrbEase(energy,Math.max(value.user,value.hud),elapsed,95,390);
    const small=flight.dataset.orbOnly!=="true";
    phase+=elapsed*(.00026+.00042*energy);
    const along=reduce.matches?-.235:-.235*Math.cos(phase);
    const across=reduce.matches?0:Math.sin(phase*1.51)*.105+Math.sin(phase*.77)*.045;
    const lower=along>0;
    const target=small ? .23 : lower ? .34 : .61;
    size=hudHudOrbEase(size,target+energy*.08,elapsed,420,490);
    const x=wide.matches?along:across,y=wide.matches?across:along;
    flight.style.transform="translate3d("+x*100+"%,"+y*100+"%,0) scale("+size+")";
   }
   lastMode=next.mode;
   if(field){
    field.style.setProperty("--hn-user",value.user.toFixed(3));
    field.style.setProperty("--hn-hudhud",value.hud.toFixed(3));
    field.style.setProperty("--hn-processing",value.processing.toFixed(3));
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
  const tile=document.createElement("canvas");
  tile.width=tile.height=8;
  const weave=tile.getContext("2d");
  if(weave){
   weave.fillStyle="rgba(78,91,157,.095)";
   weave.fillRect(0,0,4,4);weave.fillRect(4,4,4,4);
  }
  const twill=context.createPattern(tile,"repeat");
  const particles=makeParticles(reduced?64:window.innerWidth<460?96:144);
  let alive=true,frame=0,last=performance.now();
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
   // Both speakers illuminate the same permanent spectral sphere.
   const userEnergy=activity.user;
   const hudEnergy=activity.hud;
   const voiceEnergy=bounded(hudEnergy+userEnergy*.57,0,1);
   const s=Math.min(width,height),energy=bounded(voiceEnergy,0,1);
   const radius=s*(.345+energy*.014),cx=width*.5,cy=height*.5+Math.sin(now/1800)*s*.009-energy*s*.014;
   context.clearRect(0,0,width,height);
   // Small, damped deformations preserve the sphere's silhouette while speaking.
   context.save();
   context.translate(cx,cy);
   context.scale(1+hudEnergy*.038+userEnergy*.027,1+userEnergy*.042+hudEnergy*.034);
   context.translate(-cx,-cy);
   context.save();context.globalAlpha=1;
   // Light escapes the rim; the canvas and page behind it stay transparent.
   const aura=context.createRadialGradient(cx,cy,radius*.18,cx,cy,radius*1.42);
   aura.addColorStop(0,"rgba(255,255,255,0)");
   aura.addColorStop(.48,"rgba(93,69,239,.02)");
   aura.addColorStop(.68,"rgba(104,209,248,.14)");
   aura.addColorStop(1,"rgba(143,121,248,0)");
   context.fillStyle=aura;context.beginPath();context.arc(cx,cy,radius*1.42,0,Math.PI*2);context.fill();
   const coreR=radius*.92;
   const glass=context.createRadialGradient(cx-coreR*.25,cy-coreR*.32,coreR*.02,cx,cy,coreR);
   glass.addColorStop(0,"#ffffff");
   glass.addColorStop(.27,"#f6faff");
   glass.addColorStop(.72,"#e2e8fa");
   glass.addColorStop(1,"#aebade");
   context.fillStyle=glass;context.beginPath();context.arc(cx,cy,coreR,0,Math.PI*2);context.fill();
   context.save();context.beginPath();context.arc(cx,cy,coreR*.99,0,Math.PI*2);context.clip();
   if(twill){
    context.save();context.translate(cx,cy);context.rotate(Math.PI/4);
    context.fillStyle=twill;context.fillRect(-coreR,-coreR,2*coreR,2*coreR);context.restore();
   }
   const t=reduced?0:now*.0004;
   const filament=context.createLinearGradient(cx-coreR,cy-coreR*.4,cx+coreR,cy+coreR*.5);
   filament.addColorStop(0,"rgba(97,248,250,.83)");
   filament.addColorStop(.37,"rgba(86,157,246,.35)");
   filament.addColorStop(.72,"rgba(185,75,248,.48)");
   filament.addColorStop(1,"rgba(255,119,211,.8)");
   context.strokeStyle=filament;context.lineWidth=Math.max(.8,s*.0024);
   // Parallel curved filaments travel around the sphere at a slow, steady pace.
   for(let i=0;i<43;i++){
    const y=cy+coreR*(-.89+i*.041);
    context.globalAlpha=.18+.55*Math.max(0,1-Math.abs(y-cy)/coreR);
    context.beginPath();
    for(let j=0;j<=28;j++){
     const x=cx+coreR*(-1+j/14);
     const wave=Math.sin(x/coreR*5+t+i*.12)*coreR*.065+
      Math.sin(x/coreR*10-t*.7+i*.08)*coreR*.024;
     if(j===0)context.moveTo(x,y+wave);else context.lineTo(x,y+wave);
    }
    context.stroke();
   }
   context.globalAlpha=1;
   context.lineWidth=coreR*.085;
   context.shadowBlur=reduced?0:coreR*.12;
   context.shadowColor="rgba(83,234,255,.7)";
   context.strokeStyle="rgba(82,239,255,.46)";
   context.beginPath();context.moveTo(cx-coreR*.79,cy-coreR*.79);
   context.bezierCurveTo(cx-coreR*.97,cy-coreR*.37,cx-coreR*.75,cy+coreR*.12,
    cx-coreR*.68,cy+coreR*.55);context.stroke();
   context.shadowColor="rgba(247,89,223,.65)";
   context.strokeStyle="rgba(244,101,221,.4)";
   context.beginPath();context.moveTo(cx-coreR*.4,cy+coreR*.84);
   context.bezierCurveTo(cx+coreR*.04,cy+coreR*.95,cx+coreR*.58,cy+coreR*.8,
    cx+coreR*.79,cy+coreR*.28);context.stroke();
   context.shadowBlur=0;
   const gleam=context.createLinearGradient(cx-coreR,cy-coreR,cx+coreR,cy+coreR);
   gleam.addColorStop(0,"rgba(77,243,255,.29)");
   gleam.addColorStop(.46,"rgba(113,114,255,0)");
   gleam.addColorStop(1,"rgba(248,93,223,.27)");
   context.fillStyle=gleam;context.fillRect(cx-coreR,cy-coreR,coreR*2,coreR*2);
   context.restore();
   const rim=context.createLinearGradient(cx-coreR,cy-coreR,cx+coreR,cy+coreR);
   rim.addColorStop(0,"#8efaff");rim.addColorStop(.36,"#8d73ff");
   rim.addColorStop(.7,"#f65adc");rim.addColorStop(1,"#79eeff");
   context.strokeStyle=rim;context.lineWidth=Math.max(1.5,s*.005);
   context.shadowBlur=reduced?0:s*.025;context.shadowColor="rgba(134,121,255,.78)";
   context.beginPath();context.arc(cx,cy,coreR,0,Math.PI*2);context.stroke();
   context.shadowBlur=0;
   context.restore();
   const spin=now/6900,c=Math.cos(spin),sin=Math.sin(spin);
   const mx=field.current.x*.13,my=field.current.y*.12;
   for(const p of particles){
    const lag=1+p.layer*.14;
    const rx=p.ox*c-p.oz*sin,rz=p.ox*sin+p.oz*c;
    const organic=Math.sin(now/(870+p.layer*270)+p.phase)*.025;
    const tx=rx*lag+mx*.42;
    const ty=p.oy+my*.42+organic+(p.layer*.018*Math.sin(now/720+p.phase));
    const tz=rz;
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
    const alpha=bounded(.06+voiceEnergy*.3+depth*.09,0,1);
    context.fillStyle=p.layer===0?"rgba(110,224,245,"+alpha+")":p.layer===1?
     "rgba(177,156,244,"+alpha+")":"rgba(251,240,253,"+alpha+")";
    context.shadowBlur=reduced?0:3+p.size*1.1;
    context.shadowColor=p.layer===1?"rgba(192,160,243,.32)":"rgba(118,220,244,.30)";
    context.fill();
   }
   context.shadowBlur=0;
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
  role={onActivate?"button":undefined} tabIndex={onActivate?0:undefined}
  aria-label={onActivate?"Tap HudHud orb to activate the microphone":"HudHud voice-reactive liquid-glass orb"}
  onClick={onActivate}
  onKeyDown={event=>{if(onActivate&&(event.key==="Enter"||event.key===" ")){event.preventDefault();onActivate()}}}
  data-voice-mode="idle" data-listening={listening?"true":"false"}
  data-processing={processing?"true":"false"} data-speaking={speaking||userSpeaking?"true":"false"}
  onPointerMove={move} onPointerLeave={()=>{field.current={x:0,y:0}}}>
   <svg className="hnOrbHorizon" viewBox="0 0 800 260" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="hnOrbHorizonSpectrum"><stop offset="0%" stopColor="#67edfa" stopOpacity="0"/>
     <stop offset="21%" stopColor="#68dcfa"/><stop offset="48%" stopColor="#786bf5"/>
     <stop offset="76%" stopColor="#b970f2"/><stop offset="100%" stopColor="#e88aee" stopOpacity="0"/></linearGradient></defs>
    {horizonPaths.map((path,i)=><path key={i} d={path} stroke="url(#hnOrbHorizonSpectrum)" strokeWidth=".75" fill="none" opacity={.15+(1-Math.abs(i-8)/9)*.25}/>)}
   </svg>
   <div className="hnOrbField" ref={fieldRef} style={{"--hn-sound":String(bounded(soundLevel,0,1))} as React.CSSProperties}>
    <div className="hnOrbReactions" aria-hidden="true">{reactions.slice(0,3).map((emoji,index)=>
     <span key={index} style={{"--hn-emoji-index":index} as React.CSSProperties}>{emoji}</span>)}</div>
    <div className="hnOrbVoiceRings" aria-hidden="true"><i/><i/><i/></div>
    <div className="hnOrbSideParticles" style={{containerType:"inline-size"}} aria-hidden="true">{Array.from({length:24},(_,i)=><i key={i} style={{"--particle-y":(28+noise(i+4)*44)+"%","--particle-delay":(-i*.117)+"s","--particle-travel":(i%2?1:-1)*55+"cqw"} as React.CSSProperties}/>)}</div>
    <canvas ref={canvasRef} className="hnOrbCanvas" role="img" aria-label="Liquid-glass AI orb that continuously floats and responds to your speaking activity and HudHud voice."/>
    <HudHudNanoWebGL motion={motion} magneticField={field} onReady={()=>{
      gpuReadyRef.current=true;
      if(canvasRef.current)canvasRef.current.style.opacity="0";
     }} onUnavailable={()=>{
      gpuReadyRef.current=false;
      if(canvasRef.current)canvasRef.current.style.opacity="1";
     }}/>
   </div>
 </div>;
}
