"use client";

import {useEffect} from "react";

/** One premium, non-blocking arrival: 350ms hold, 1000ms scroll and one
 * gentle lock-in bounce in the final quarter. Never bounce draggable cards. */
export const HOME_TOP_ENTRY_DELAY_MS=350;
export const HOME_TOP_ENTRY_SCROLL_MS=1000;
export const HOME_TOP_ENTRY_BOUNCE_START=.74;
export function homeTopEntryEasing(progress:number):number{
 const t=Math.min(1,Math.max(0,Number.isFinite(progress)?progress:0));
 return 1-Math.pow(1-t,3);
}
export function homeTopEntryScrollY(initial:number,progress:number):number{
 const y=Math.max(0,Number.isFinite(initial)?initial:0);
 return Math.max(0,Math.round(y*(1-homeTopEntryEasing(progress))));
}

const typingOrDialog=()=>{
 const active=document.activeElement;
 return Boolean(active&&(
  active.matches("input,textarea,select,[contenteditable='true']")||
  active.closest("[role='dialog'],[aria-modal='true'],dialog")
 ));
};

/** Mounts only with signed-in Home's draggable name. It does not change
 * that name/card's transform, pointer handling, persistence or voice state. */
export function useSearchHomeTopEntry(enabled:boolean){
 useEffect(()=>{
  if(!enabled)return;
  const root=document.querySelector<HTMLElement>(".smhPage.dsHomeMode");
  if(!root||document.hidden||window.location.hash||
   window.matchMedia("(prefers-reduced-motion: reduce)").matches||typingOrDialog())return;
  let timer=0,frame=0,finished=false,bounced=false;
  const unsubscribe=()=>{
   document.removeEventListener("pointerdown",cancel,true);
   document.removeEventListener("touchstart",cancel);
   document.removeEventListener("wheel",cancel);
   document.removeEventListener("keydown",cancel,true);
   document.removeEventListener("visibilitychange",onVisibility);
  };
  const cancel=()=>{
   if(finished)return;
   finished=true;
   window.clearTimeout(timer);
   window.cancelAnimationFrame(frame);
   root.removeAttribute("data-home-top-settle");
   unsubscribe();
  };
  const onVisibility=()=>{if(document.hidden)cancel()};
  document.addEventListener("pointerdown",cancel,{capture:true,passive:true});
  document.addEventListener("touchstart",cancel,{passive:true});
  document.addEventListener("wheel",cancel,{passive:true});
  document.addEventListener("keydown",cancel,{capture:true});
  document.addEventListener("visibilitychange",onVisibility);
  timer=window.setTimeout(()=>{
   if(finished||!root.isConnected||document.hidden||typingOrDialog()){cancel();return}
   const from=Math.max(0,window.scrollY||document.documentElement.scrollTop);
   const start=performance.now();
   const step=(time:number)=>{
    if(finished||!root.isConnected||document.hidden){cancel();return}
    const progress=Math.min(1,Math.max(0,(time-start)/HOME_TOP_ENTRY_SCROLL_MS));
    if(from>1)window.scrollTo(0,homeTopEntryScrollY(from,progress));
    if(!bounced&&progress>=HOME_TOP_ENTRY_BOUNCE_START){
     bounced=true;
     root.setAttribute("data-home-top-settle","true");
    }
    if(progress<1){frame=window.requestAnimationFrame(step);return}
    if(from>1)window.scrollTo(0,0);
    cancel();
   };
   frame=window.requestAnimationFrame(step);
  },HOME_TOP_ENTRY_DELAY_MS);
  return cancel;
 },[enabled]);
}
