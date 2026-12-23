"use client";
import {useEffect,useRef,useState,type PointerEvent,type MouseEvent} from "react";
import {sponsorDragPose,sponsorReleaseTarget,stepSponsorSpring,isSponsorSpringResting} from "../../lib/sponsor-card-interaction.mjs";
type Props={availableLabel:string;available:number|null;claimed:number|null;enabled:boolean;refreshing:boolean;onRefresh:()=>void};
type Pose={yaw:number;pitch:number};
type Drag={pointer:number;x:number;y:number;lastX:number;lastAt:number;velocity:number;anchor:number;width:number;moved:boolean};
const normalize=(angle:number)=>((Math.round(angle/180)*180%360)+360)%360;
const reduced=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export default function SponsorBalanceCard({availableLabel,available,claimed,enabled,refreshing,onRefresh}:Props){
 const [pose,setPose]=useState<Pose>({yaw:0,pitch:0});
 const [back,setBack]=useState(false);
 const current=useRef<Pose>({yaw:0,pitch:0}),frame=useRef(0),drag=useRef<Drag|null>(null),suppressClick=useRef(false);
 const paint=(next:Pose)=>{current.current=next;setPose(next)};
 const stop=()=>{if(frame.current)cancelAnimationFrame(frame.current);frame.current=0};
 useEffect(()=>()=>{if(frame.current)cancelAnimationFrame(frame.current)},[]);
 const settle=(target:number,velocity=0)=>{
  stop();
  if(reduced()){paint({yaw:normalize(target),pitch:0});return}
  let yaw={position:current.current.yaw,velocity:Math.max(-850,Math.min(850,velocity))};
  let pitch={position:current.current.pitch,velocity:0};
  let started=0,last=0;
  const tick=(now:number)=>{
   if(!started)started=now;
   const dt=last?now-last:16;last=now;
   yaw=stepSponsorSpring(yaw,target,dt);pitch=stepSponsorSpring(pitch,0,dt);
   if(now-started>1800||(isSponsorSpringResting(yaw,target)&&isSponsorSpringResting(pitch,0))){
    frame.current=0;paint({yaw:normalize(target),pitch:0});return;
   }
   paint({yaw:yaw.position,pitch:pitch.position});
   frame.current=requestAnimationFrame(tick);
  };
  frame.current=requestAnimationFrame(tick);
 };
 const onPointerDown=(e:PointerEvent<HTMLButtonElement>)=>{
  if(!e.isPrimary||e.button!==0||reduced())return;
  stop();suppressClick.current=false;
  drag.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastAt:performance.now(),velocity:0,anchor:current.current.yaw,width:e.currentTarget.clientWidth,moved:false};
  e.currentTarget.setPointerCapture(e.pointerId);
 };
 const onPointerMove=(e:PointerEvent<HTMLButtonElement>)=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  const dx=e.clientX-d.x,dy=e.clientY-d.y,now=performance.now();
  const v=(e.clientX-d.lastX)/Math.max(8,now-d.lastAt);
  d.velocity=d.velocity*.3+v*.7;d.lastX=e.clientX;d.lastAt=now;
  if(Math.abs(dx)>7||Math.abs(dy)>7)d.moved=true;
  if(!d.moved)return;
  const tilt=sponsorDragPose(dx,dy,d.width);
  paint({yaw:d.anchor+tilt.yaw,pitch:tilt.pitch});
 };
 const endPointer=(e:PointerEvent<HTMLButtonElement>,cancel=false)=>{
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  drag.current=null;
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
  if(!d.moved&&!cancel)return;
  suppressClick.current=true;setBack(false);
  const dx=cancel?0:e.clientX-d.x;
  const v=cancel||performance.now()-d.lastAt>110?0:d.velocity;
  const target=cancel?Math.round(current.current.yaw/360)*360:sponsorReleaseTarget(d.anchor,dx,v,d.width);
  settle(target,v*140);
 };
 const flip=(e:MouseEvent<HTMLButtonElement>)=>{
  // A completed drag must not become a second tap; keyboard activation still works.
  if(e.detail!==0&&suppressClick.current){suppressClick.current=false;return}
  suppressClick.current=false;
  const next=!back;setBack(next);
  const front=Math.round(current.current.yaw/360)*360;
  settle(next?front+180:front);
 };
 const a=available===null?"Unavailable":available.toLocaleString("en-US");
 const b=claimed===null?"Unavailable":claimed.toLocaleString("en-US");
 const status=!enabled?"Sponsored access is temporarily unavailable.":available===null?"Balance unavailable.":available===0?"No places available right now.":"Confirmed, ready-to-claim places.";
 return <section className="mp-poolMotion" aria-label="Confirmed sponsorship balance">
  <div className="mp-poolScene">
   <button type="button" className="mp-poolInteractive" aria-label={"Sponsorship balance: "+a+" available, "+b+" redeemed. "+(back?"Show available credits":"Show redeemed places")+". "+status} aria-pressed={back} onClick={flip} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={e=>endPointer(e)} onPointerCancel={e=>endPointer(e,true)} onLostPointerCapture={e=>{if(drag.current?.pointer===e.pointerId)endPointer(e,true)}}>
    <span className="mp-poolRotor" style={{transform:"rotateX("+pose.pitch+"deg) rotateY("+pose.yaw+"deg)"}}>
     <span className="mp-poolFace" aria-hidden="true">
      <span className="mp-kicker">AVAILABLE SPONSORSHIP CREDITS</span>
      <span className="mp-poolNumber">{availableLabel}</span>
      <span className="mp-poolCaption">{a}{available===null?"":available===1?" place available":" places available"}</span>
      <span className="mp-poolMini"><b>{b}</b> redeemed</span>
      <span className="mp-poolStatus">{status}</span>
     </span>
     <span className="mp-poolFace mp-poolReverse" aria-hidden="true">
      <span className="mp-kicker">LIFETIME PLACES REDEEMED</span>
      <span className="mp-poolNumber">{b}</span>
      <span className="mp-poolCaption">Sponsored access places redeemed</span>
      <span className="mp-poolMini"><b>{availableLabel}</b> available</span>
      <span className="mp-poolStatus">{a}{available===null?"":available===1?" place available":" places available"}</span>
     </span>
    </span>
   </button>
   <button className="mp-poolRefresh" type="button" onClick={onRefresh} disabled={refreshing} aria-label="Refresh confirmed sponsorship balance" title="Refresh balance">
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={refreshing?"mp-poolRefreshing":undefined}><path d="M20 11a8 8 0 1 0-2.2 6M20 4v7h-7"/></svg>
   </button>
  </div>
  <p className="mp-poolGestureHint">Tap to flip · Drag to tilt</p>
 </section>;
}
