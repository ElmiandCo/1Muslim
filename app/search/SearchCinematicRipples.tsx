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

 // The owner removed all persistent geometric blue lines from Search Home.
 // Keep ONLY the existing brief, user-triggered touch ripple; the white
 // canvas stays clean and no shapes run behind photos, prices or HudHud.
 return <div ref={layerRef} className="smhCinematicBackdrop" aria-hidden="true"/>;
}
