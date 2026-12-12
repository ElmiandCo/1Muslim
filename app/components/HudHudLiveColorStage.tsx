"use client";
import {useEffect,useState,type CSSProperties} from "react";
import type {HudHudColorCue,HudHudNamedColor} from "../lib/hudhud-live-color-intent";
import "./hudhud-live-color-stage.css";

type Props={
 /** Previewed color from existing foreground consented speech recognizer. */
 cue:HudHudColorCue|null;
 /** A deliberate tap asks HudHud for factual context about this color. */
 onExplore:(name:HudHudNamedColor)=>void;
};

/** Optional one-owner color stage — it cannot start a slideshow.
 * It intentionally holds the last chosen color until the user changes
 * the request or taps the stage to learn more. Speech remains ephemeral.
 */
export default function HudHudLiveColorStage({cue,onExplore}:Props){
 const [shown,setShown]=useState<HudHudColorCue|null>(cue);
 const [previous,setPrevious]=useState<HudHudColorCue|null>(null);
 useEffect(()=>{
  if(!cue){setShown(null);setPrevious(null);return;}
  setShown(now=>{
   if(now?.hex===cue.hex)return now;
   setPrevious(now);return cue;
  });
  const timer=window.setTimeout(()=>setPrevious(null),300);
  return()=>window.clearTimeout(timer);
 },[cue?.hex]);
 if(!shown)return null;
 // Inline containment is a second safety boundary if Safari retains a
 // stale pre-fix full-screen stylesheet during an in-page voice session.
 const style={"--hud-live-color":shown.hex,
  "--hud-live-previous":previous?.hex||"transparent",
  position:"absolute",inset:0,width:"100%",height:"100%",
  maxWidth:"100%",maxHeight:"100%",borderRadius:"inherit"} as CSSProperties;
 return <button type="button"
  className="hudLiveColorStage"
  style={style}
  title={"Learn more about "+shown.name}
  aria-label={"Tap to explore the color "+shown.name}
  onClick={()=>{const color=shown.name;setShown(null);setPrevious(null);onExplore(color)}}>
  {previous&&previous.hex!==shown.hex&&<span className="hudLiveColorPrevious" aria-hidden="true"/>}
  <span key={shown.hex} className="hudLiveColorSurface" aria-hidden="true"/>
 </button>;
}
