"use client";

import {useEffect,useRef} from "react";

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
  };
  host.addEventListener("pointerdown",onPointerDown,{passive:true});
  return()=>{
   host.removeEventListener("pointerdown",onPointerDown);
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
  <svg className="smhCinematicForm smhFormInfinity" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice" focusable="false">
   <path d="M400 600 C140 160 -80 520 145 685 C325 825 475 360 650 505 C860 680 630 1010 400 600 Z"/>
   <path d="M400 600 C110 870 -40 500 170 440 C370 380 500 900 685 730 C885 550 590 230 400 600 Z"/>
  </svg>
  <svg className="smhCinematicForm smhFormFlower" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice" focusable="false">
   <path d="M400 600 C190 300 160 230 400 330 C640 230 610 300 400 600 C640 900 610 970 400 870 C160 970 190 900 400 600 Z"/>
   <path d="M400 600 C100 560 50 390 275 435 C230 210 400 260 400 600 C400 260 570 210 525 435 C750 390 700 560 400 600 C700 640 750 810 525 765 C570 990 400 940 400 600 C400 940 230 990 275 765 C50 810 100 640 400 600 Z"/>
  </svg>
  <svg className="smhCinematicForm smhFormOrbit" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice" focusable="false">
   <ellipse cx="400" cy="600" rx="310" ry="150" transform="rotate(-32 400 600)"/>
   <ellipse cx="400" cy="600" rx="250" ry="300" transform="rotate(24 400 600)"/>
   <ellipse cx="400" cy="600" rx="330" ry="105" transform="rotate(50 400 600)"/>
   <circle cx="400" cy="600" r="24"/>
  </svg>
 </div>;
}
