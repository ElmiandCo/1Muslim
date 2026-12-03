"use client";

import {useEffect,useRef,useState} from "react";
import type {HudHudExpressionCue} from "../lib/hudhud-expression-cues";
import {shouldShowHudHudExpressionCue} from "../lib/hudhud-expression-cues";
import "./hudhud-expression-overlay.css";

/** Optional, tiny overlay for an already-existing HudHud image presentation.
 *
 * This does not replace the verified subject photo, add a slide, speak,
 * listen, infer the user's emotions or cover the article/verse transcript.
 * Intentionally unmounted until the active storyboard owner reconciles
 * their in-flight visual presentation PRs.
 */
export default function HudHudExpressionOverlay({
 cue,sceneKey,active=true,paused=false,userInteracting=false
}:{
 cue:HudHudExpressionCue|null;
 sceneKey:string|number;
 active?:boolean;
 paused?:boolean;
 userInteracting?:boolean;
}){
 const [visible,setVisible]=useState(false);
 const lastShown=useRef(-100000000);
 useEffect(()=>{
  let timeout:ReturnType<typeof setTimeout>|null=null;
  const hide=()=>setVisible(false);
  if(!cue||!active||paused||userInteracting||document.hidden){
   hide();return;
  }
  const now=Date.now();
  if(!shouldShowHudHudExpressionCue(cue,now,lastShown.current)){
   hide();return;
  }
  lastShown.current=now;
  setVisible(true);
  timeout=setTimeout(hide,cue.durationMs);
  const onVisibility=()=>{if(document.hidden)hide()};
  document.addEventListener("visibilitychange",onVisibility);
  return()=>{
   if(timeout)clearTimeout(timeout);
   document.removeEventListener("visibilitychange",onVisibility);
   hide();
  };
 },[cue?.kind,cue?.durationMs,sceneKey,active,paused,userInteracting]);
 if(!cue)return null;
 return <span className="hudExpressionCue" data-kind={cue.kind}
  data-visible={visible?"true":"false"} aria-hidden="true" role="presentation">
   <span className="hudExpressionSymbol">{cue.symbol}</span>
 </span>;
}
