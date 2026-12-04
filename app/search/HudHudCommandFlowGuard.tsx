"use client";

import {useEffect} from "react";
import {hudHudCommandFlowSpace,hudHudSpeechFollowShift} from "../lib/hudhud-command-flow-space";

/**
 * Search Home-only layout guard. It adjusts the existing empty flow spacer,
 * not HudHud's draggable positioning or React-owned spacer height. No screen
 * images, user text, mic/audio, or private profile fields are inspected.
 */
export default function HudHudCommandFlowGuard(){
 useEffect(()=>{
  type Tracked={resize:ResizeObserver|null;mutation:MutationObserver;card:HTMLElement|null;speech:HTMLElement|null};
  const tracked=new Map<HTMLElement,Tracked>();
  let frame=0;
  const roots=()=>Array.from(document.querySelectorAll<HTMLElement>(".shcStableRoot"));
  const measure=()=>{
   frame=0;
   for(const root of roots()){
    const spacer=root.parentElement?.querySelector<HTMLElement>(".shcBelowCardReserve");
    if(!spacer)continue;
    // The existing keyboard lock intentionally freezes stage geometry.
    if(root.dataset.keyboardLocked==="true")continue;
    const stack=root.querySelector<HTMLElement>(".shcStack[data-command-center='true']");
    const surface=stack?.querySelector<HTMLElement>(".shcVoiceEntrance");
    const glass=stack?.querySelector<HTMLElement>(".shcVoiceFloat");
    let required=0;
    if(stack&&surface&&glass&&getComputedStyle(stack).visibility!=="hidden"){
     // The speech bubble is a sibling of the stable photo/pricing stage.
     // Its growth must glide the ORIGINAL Command Center downward, without
     // moving the photo, pricing cards, or the saved draggable transform.
     const bubble=root.parentElement?.querySelector<HTMLElement>(".shcSpeechTetherBubble");
     const visibleBubble=bubble&&bubble.getClientRects().length?bubble:null;
     const renderedY=Number.parseFloat(getComputedStyle(surface).translate.split(" ")[1]||"0")||0;
     const naturalCardTop=surface.getBoundingClientRect().top-renderedY;
     const requestedY=visibleBubble
      ?hudHudSpeechFollowShift(visibleBubble.getBoundingClientRect().bottom,naturalCardTop,16):0;
     const dragging=surface.dataset.cardDragging==="true";
     const finalY=dragging?renderedY:requestedY;
     if(!dragging){
      const value=finalY+"px";
      if(surface.style.getPropertyValue("--hudhud-speech-follow-y")!==value)
       surface.style.setProperty("--hudhud-speech-follow-y",value);
     }
     // Reserve the intended final position, not an intermediate animation frame.
     const cardBottom=Math.max(surface.getBoundingClientRect().bottom,glass.getBoundingClientRect().bottom)+(finalY-renderedY);
     const spacerBox=spacer.getBoundingClientRect();
     // The next section may already have normal margins/spacing. Measure its
     // would-be top *without* the current spacer; otherwise reserving against
     // spacer.top can create a needlessly large blank area under the card.
     const following=spacer.nextElementSibling;
     const naturalNextTop=following&&following.getClientRects().length
      ?following.getBoundingClientRect().top-spacerBox.height
      :spacerBox.top;
     required=hudHudCommandFlowSpace(cardBottom,naturalNextTop,18);
    }
    // The spacer's existing inline height still controls manual text drags;
    // CSS min-height only supplies the additional natural answer clearance.
    const target=required+"px";
    if(spacer.style.minHeight!==target)spacer.style.minHeight=target;
   }
  };
  const schedule=()=>{
   // Coalesce frequent narration/React updates into one read per frame.
   // Never cancel a pending frame: rapid speech updates must not starve layout.
   if(!frame)frame=requestAnimationFrame(measure);
  };
  const scan=()=>{
   const found=roots();
   for(const [root,entry] of tracked){
    if(!root.isConnected||!found.includes(root)){
     entry.resize?.disconnect();entry.mutation.disconnect();tracked.delete(root);
    }
   }
   for(const root of found){
    let entry=tracked.get(root);
    if(!entry){
     const resize=typeof ResizeObserver==="undefined"?null:new ResizeObserver(schedule);
     const mutation=new MutationObserver(schedule);
     resize?.observe(root);
     // Only layout-state attributes; never read or retain answer contents.
     mutation.observe(root,{attributes:true,subtree:true,
      attributeFilter:["style","data-presenting","data-command-center","data-card-landing","data-keyboard-locked"]});
     entry={resize,mutation,card:null,speech:null};tracked.set(root,entry);
    }
    const card=root.querySelector<HTMLElement>(".shcVoiceFloat");
    if(entry.card!==card){
     if(entry.card)entry.resize?.unobserve(entry.card);
     if(card)entry.resize?.observe(card);
     entry.card=card;
    }
    const bubble=root.parentElement?.querySelector<HTMLElement>(".shcSpeechTetherBubble")??null;
    if(entry.speech!==bubble){
     if(entry.speech)entry.resize?.unobserve(entry.speech);
     if(bubble)entry.resize?.observe(bubble);
     entry.speech=bubble;
    }
   }
   schedule();
  };
  // Guest/member switch can mount a new Home stage without changing route.
  const global=new MutationObserver(scan);
  global.observe(document.body,{childList:true,subtree:true});
  const onResize=()=>schedule();
  window.addEventListener("resize",onResize,{passive:true});
  window.visualViewport?.addEventListener("resize",onResize);
  scan();
  return()=>{
   if(frame)cancelAnimationFrame(frame);
   global.disconnect();
   for(const [root,entry] of tracked){
    entry.resize?.disconnect();entry.mutation.disconnect();
    const spacer=root.parentElement?.querySelector<HTMLElement>(".shcBelowCardReserve");
    if(spacer)spacer.style.removeProperty("min-height");
   }
   tracked.clear();
   window.removeEventListener("resize",onResize);
   window.visualViewport?.removeEventListener("resize",onResize);
  };
 },[]);
 return null;
}
