"use client";
import {useRef,type CSSProperties} from "react";
import type {HudHudSpokenLine as CaptionLine} from "../lib/hudhud-messenger-spoken-lines.mjs";

/** Exactly one animated line for an actual TTS chunk. Its motion starts
 * once per line and never restarts when subsequent tokens are revealed.
 * All word slots exist from the first frame: zero horizontal text jumps.
 */
export default function HudHudSpokenLine({line}:{line:CaptionLine}){
 const initialAge=useRef(line.ageMs);
 return <span className="shcSpokenLine" dir="auto" data-line={line.index}
  style={{"--shc-line-delay":(-initialAge.current)+"ms"} as CSSProperties}
  aria-label={line.text}>
  {line.slots.map((slot,index)=><span
   key={slot.index} className="shcSpokenLineWord"
   data-spoken={slot.spoken?"true":"false"}
   aria-hidden={!slot.spoken}>{slot.text}{index+1<line.slots.length?" ":""}</span>)}
 </span>;
}
