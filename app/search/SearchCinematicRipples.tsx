"use client";

import {useEffect,useRef} from "react";
import "./hudhud-conversation-heartbeat.css";

/**
 * A decorative, compositor-only touch response for Search Home.
 * The ripple neither intercepts gestures nor changes HudHud's voice,
 * image selection, navigation, or the user's scroll position.
 */
export default function SearchCinematicRipples(){
 const layerRef=useRef<HTMLDivElement>(null);

 useEffect(()=>{
  const layer=layerRef.current;
  const host=layer?.parentElement;
  if(!layer||!host)return;
  const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
  let pulseTimer=0,pulseFrame=0;
  const onPointerDown=(event:PointerEvent)=>{
   if(reducedMotion.matches||!event.isPrimary||
     (event.pointerType==="mouse"&&event.button!==0))return;
   const target=event.target;
   // Controls retain normal tap, focus and scrolling behavior. Ripples are
   // purely on the surrounding canvas, not on narration/media controls.
   if(target instanceof Element&&target.closest(
    "button,a,input,textarea,select,[role='button'],[contenteditable='true']"
   ))return;
   const ripple=document.createElement("span");
   ripple.className="smhCinematicRipple";
   ripple.style.left=event.clientX+"px";
   ripple.style.top=event.clientY+"px";
   ripple.addEventListener("animationend",()=>ripple.remove(),{once:true});
   if(layer.childElementCount>=4)layer.firstElementChild?.remove();
   layer.appendChild(ripple);
   // One real input, two purely visual heartbeats. Never synthesize a click.
   if(pulseTimer)window.clearTimeout(pulseTimer);
   if(pulseFrame)cancelAnimationFrame(pulseFrame);
   delete layer.dataset.heartbeat;
   pulseFrame=requestAnimationFrame(()=>{
    pulseFrame=0;layer.dataset.heartbeat="true";
    pulseTimer=window.setTimeout(()=>{delete layer.dataset.heartbeat;pulseTimer=0},2400);
   });
  };
  let frame=0;
  const onScroll=()=>{if(frame||reducedMotion.matches)return;
   frame=requestAnimationFrame(()=>{frame=0;layer.style.setProperty("--hh-scroll-depth",Math.min(30,window.scrollY*.024)+"px")});
  };
  onScroll();
  host.addEventListener("pointerdown",onPointerDown,{passive:true});
  window.addEventListener("scroll",onScroll,{passive:true});
  return()=>{
   host.removeEventListener("pointerdown",onPointerDown);
   window.removeEventListener("scroll",onScroll);
   if(frame)cancelAnimationFrame(frame);
   if(pulseFrame)cancelAnimationFrame(pulseFrame);
   if(pulseTimer)window.clearTimeout(pulseTimer);
   delete layer.dataset.heartbeat;
   layer.replaceChildren();
  };
 },[]);

 return <div ref={layerRef} className="smhCinematicBackdrop" aria-hidden="true">
  {/* Subtle shapes are separate compositor layers. The original light trails
      are still the resting design, and each abstract scene holds 10 seconds. */}
  <svg className="smhCinematicForm smhFormHelix" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice" focusable="false">
   <path d="M210 0 C590 90 590 210 210 300 S210 510 590 600 S590 810 210 900 S210 1110 590 1200"/>
   <path d="M590 0 C210 90 210 210 590 300 S590 510 210 600 S210 810 590 900 S590 1110 210 1200"/>
   <path className="smhHelixRungs" d="M210 0 L590 0 M300 80 L500 80 M400 150 L400 150 M305 230 L495 230 M210 300 L590 300 M300 380 L500 380 M305 530 L495 530 M210 600 L590 600 M305 680 L495 680 M300 830 L500 830 M210 900 L590 900 M305 980 L495 980 M300 1130 L500 1130 M210 1200 L590 1200"/>
  </svg>
  {/* The double helix stays; no alternating abstract symbols. */}
  <span className="smhCinematicDepthOrb smhDepthOrbNear" aria-hidden="true"/>
  <span className="smhCinematicDepthOrb smhDepthOrbMiddle" aria-hidden="true"/>
  <span className="smhCinematicDepthOrb smhDepthOrbFar" aria-hidden="true"/>
 </div>;
}
