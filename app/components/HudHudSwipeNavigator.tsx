"use client";
import {useEffect,useRef} from "react";
import {useRouter} from "next/navigation";
import {hudHudSwipeDestination} from "../lib/hudhud-swipe-navigation.mjs";

type Props={mode:"search"|"analytics"|"hudhud"};
type Origin={x:number;y:number;at:number;target:EventTarget|null};
const BLOCKED="button,a,input,textarea,select,summary,[contenteditable=true],video,audio,canvas,[role=dialog],[data-no-page-swipe],.shcPhotoFloat,.shcStoryOverlay,.shcSpeechShelf,.hudGestureSurface,.hudFocusSurface,.smhSearchForm";
export default function HudHudSwipeNavigator({mode}:Props){
 const router=useRouter();
 const origin=useRef<Origin|null>(null);
 const navigating=useRef(false);
 useEffect(()=>{
  const start=(event:TouchEvent)=>{
   if(event.touches.length!==1||navigating.current)return;
   const point=event.touches[0];
   const target=event.target;
   if(target instanceof Element&&target.closest(BLOCKED)){origin.current=null;return}
   origin.current={x:point.clientX,y:point.clientY,at:performance.now(),target};
  };
  const end=(event:TouchEvent)=>{
   const previous=origin.current;origin.current=null;
   if(!previous||navigating.current||event.changedTouches.length!==1)return;
   const point=event.changedTouches[0];
   const dest=hudHudSwipeDestination(mode,point.clientX-previous.x,
    point.clientY-previous.y,performance.now()-previous.at,previous.x,window.innerWidth);
   if(!dest)return;
   if(event.cancelable)event.preventDefault();
   event.stopPropagation();
   navigating.current=true;
   router.push(dest,{scroll:false});
  };
  const cancel=()=>{origin.current=null};
  document.addEventListener("touchstart",start,{capture:true,passive:true});
  document.addEventListener("touchend",end,{capture:true,passive:false});
  document.addEventListener("touchcancel",cancel,true);
  return()=>{
   document.removeEventListener("touchstart",start,true);
   document.removeEventListener("touchend",end,true);
   document.removeEventListener("touchcancel",cancel,true);
  };
 },[mode,router]);
 return null; // Keep the approved Home completely unchanged.
}
