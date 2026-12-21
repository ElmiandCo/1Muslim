"use client";
import {useEffect,useRef,useState,type RefObject} from "react";
import {createPortal} from "react-dom";
import {ENTRY_STAR_LAYERS,ENTRY_STAR_ORBIT_TURN,entryStarOffset,entryStarDrag,wrapEntryStarYaw,clampEntryStarPitch,entrySphereStars,projectEntryStar} from "../lib/hudhud-entry-stars";
import "./hudhud-entry-stars.css";

// Bounded canvas workload: 800 tiny points, three optical depths, no WebGL,
// no external resources, and no continuously running idle frame loop.
const shells=ENTRY_STAR_LAYERS.map((layer,index)=>({...layer,points:entrySphereStars([360,260,180][index],layer.seed)}));
const radians=Math.PI/180;
export default function HomeEntryStarfield({anchor}:{anchor:RefObject<HTMLDivElement|null>}){
 const [overlay,setOverlay]=useState<HTMLElement|null>(null);
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{setOverlay(anchor.current?.closest<HTMLElement>(".hhEntryOverlay")??null)},[anchor]);
 useEffect(()=>{
  const node=canvas.current,menu=anchor.current;if(!overlay||!node||!menu)return;
  const ctx=node.getContext("2d");if(!ctx)return;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame=0,width=0,height=0,dpr=1,yaw=0,pitch=0,hover={x:0,y:0};
  let velocity={yaw:0,pitch:0},lastFrame=0;
  let drag:{id:number;x:number;y:number;at:number}|null=null;
  const active=()=>!document.hidden&&overlay.dataset.state==="ready";
  const draw=(now:number)=>{
   frame=0;
   if(!active())return;
   const dt=lastFrame?Math.max(0,Math.min(32,now-lastFrame)):16;
   lastFrame=now;
   if(!drag&&!reduced.matches){
    yaw=wrapEntryStarYaw(yaw+velocity.yaw*dt);
    pitch=clampEntryStarPitch(pitch+velocity.pitch*dt);
    const friction=Math.pow(.85,dt/16);
    velocity.yaw*=friction;velocity.pitch*=friction;
   }
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
   const night=overlay.dataset.night==="true",focal=Math.min(width,height)*.75;
   const angleY=(reduced.matches?0:yaw)*radians,angleP=(reduced.matches?0:pitch)*radians;
   const cy=Math.cos(angleY),sy=Math.sin(angleY),cp=Math.cos(angleP),sp=Math.sin(angleP);
   for(const layer of shells){
    for(const star of layer.points){
     const p=projectEntryStar(star.x,star.y,star.z,cy,sy,cp,sp,focal);if(!p)continue;
     const x=width*.5+p.x+hover.x*layer.depth,y=height*.5+p.y+hover.y*layer.depth;
     if(x< -4||x>width+4||y< -4||y>height+4)continue;
     const size=Math.max(.42,star.size*(.65+layer.depth*.75));
     ctx.globalAlpha=star.brightness*(.56+layer.depth*.44);
     ctx.fillStyle=night?(star.gold?"#e8cd9a":"#e8eeff"):"#607498";
     ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fill();
     if(night&&layer.depth===1&&star.brightness>.85){
      ctx.globalAlpha=.12;ctx.beginPath();ctx.arc(x,y,size*2.6,0,Math.PI*2);ctx.fill();
     }
    }
   }
   ctx.globalAlpha=1;
   if(!drag&&!reduced.matches&&(Math.abs(velocity.yaw)+Math.abs(velocity.pitch)>.003))schedule();
   else if(!drag){velocity={yaw:0,pitch:0};lastFrame=0}
  };
  function schedule(){if(!frame&&active())frame=requestAnimationFrame(draw)}
  const resize=()=>{
   const box=overlay.getBoundingClientRect();width=Math.max(1,box.width);height=Math.max(1,box.height);
   dpr=Math.min(1.5,window.devicePixelRatio||1);
   node.width=Math.round(width*dpr);node.height=Math.round(height*dpr);schedule();
  };
  const reset=()=>{
   if(frame)cancelAnimationFrame(frame);frame=0;lastFrame=0;
   drag=null;hover={x:0,y:0};velocity={yaw:0,pitch:0};schedule();
  };
  const down=(event:PointerEvent)=>{
   if(!event.isPrimary||event.button!==0||reduced.matches||!active())return;
   // Only a free background drag changes the camera. Existing video,
   // compass, rim, links and buttons keep their original gestures.
   if(event.target instanceof Element&&event.target.closest("button,a,input,textarea,select,[role=button],.hhEntryOrbitMenu,.hhEntryGo,.hhEntryPhoto,.hhEntryPromoDock,.hhEntryQiblaOffer"))return;
   drag={id:event.pointerId,x:event.clientX,y:event.clientY,at:performance.now()};
   velocity={yaw:0,pitch:0};lastFrame=0;schedule();
  };
  const sample=(event:PointerEvent)=>{
   if(!event.isPrimary||reduced.matches||!active())return;
   if(drag&&event.pointerId===drag.id){
    const now=performance.now(),dt=Math.max(8,now-drag.at);
    const d=entryStarDrag(drag.x-event.clientX,event.clientY-drag.y,width,height);
    yaw=wrapEntryStarYaw(yaw+d.yaw);pitch=clampEntryStarPitch(pitch+d.pitch);
    velocity={yaw:Math.max(-.35,Math.min(.35,d.yaw/dt)),pitch:Math.max(-.22,Math.min(.22,d.pitch/dt))};
    drag={id:drag.id,x:event.clientX,y:event.clientY,at:now};
   }else if(event.pointerType==="mouse"){
    const box=overlay.getBoundingClientRect();hover=entryStarOffset(event.clientX,event.clientY,box.left,box.top,box.width,box.height);
   }
   schedule();
  };
  const release=(event:PointerEvent)=>{
   if(drag?.id!==event.pointerId)return;
   if(performance.now()-drag.at>100)velocity={yaw:0,pitch:0};
   drag=null;lastFrame=0;schedule();
  };
  const turn=(event:Event)=>{
   if(reduced.matches||!active())return;
   const delta=(event as CustomEvent<number>).detail;
   if(!Number.isFinite(delta))return;
   velocity={yaw:0,pitch:0};yaw=wrapEntryStarYaw(yaw+delta);schedule();
  };
  const visibility=()=>{reset()};
  const theme=new MutationObserver(()=>schedule());
  theme.observe(overlay,{attributes:true,attributeFilter:["data-night","data-state"]});
  const sizeObserver=typeof ResizeObserver==="function"?new ResizeObserver(resize):null;
  sizeObserver?.observe(overlay);
  window.addEventListener("resize",resize);
  const passive={passive:true,capture:true};
  overlay.addEventListener("pointerdown",down,passive);
  overlay.addEventListener("pointermove",sample,passive);
  window.addEventListener("pointerup",release,passive);
  window.addEventListener("pointercancel",reset,passive);
  overlay.addEventListener("pointerleave",reset);
  menu.addEventListener(ENTRY_STAR_ORBIT_TURN,turn);
  window.addEventListener("blur",reset);
  document.addEventListener("visibilitychange",visibility);
  reduced.addEventListener("change",reset);
  resize();
  return ()=>{
   if(frame)cancelAnimationFrame(frame);
   theme.disconnect();sizeObserver?.disconnect();window.removeEventListener("resize",resize);
   overlay.removeEventListener("pointerdown",down,true);
   overlay.removeEventListener("pointermove",sample,true);
   window.removeEventListener("pointerup",release,true);
   window.removeEventListener("pointercancel",reset,true);
   overlay.removeEventListener("pointerleave",reset);
   menu.removeEventListener(ENTRY_STAR_ORBIT_TURN,turn);
   window.removeEventListener("blur",reset);
   document.removeEventListener("visibilitychange",visibility);
   reduced.removeEventListener("change",reset);
  };
 },[overlay,anchor]);
 if(!overlay)return null;
 return createPortal(<div className="hhEntryStarfield" aria-hidden="true"><canvas ref={canvas}/></div>,overlay);
}
