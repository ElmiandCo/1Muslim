"use client";
import "./hudhud-presentation-loader.css";
import type {HudHudSpokenListCue} from "../lib/hudhud-spoken-list-cue.mjs";

/** Passive presentation placeholder for a pending source image.
 * Separate from the voice-reactive HudHud Nano orb; it never takes input.
 */
export function HudHudPresentationOrb({visible}:{visible:boolean}){
 return <div className="shcPresentationOrb" data-visible={visible?"true":"false"}
  aria-hidden="true">
  <div className="hplLoader">
   <span className="hplHalo"/>
   <span className="hplGimbal">
    <i className="hplRing hplRingOuter"/>
    <i className="hplRing hplRingMiddle"/>
    <i className="hplRing hplRingInner"/>
    <i className="hplPearl"/>
   </span>
  </div>
 </div>;
}
/** One count or bullet in each real narrated passage. The current sourced
 * photo remains visible above the advancing diagonal white surface.
 * The title rides with its number, never replacing the actual narration.
 */
export default function HudHudNumberedBeat({cue,hasPhoto}:{cue:HudHudSpokenListCue;hasPhoto:boolean}){
 return <div className="shcNumberedBeat" data-has-photo={hasPhoto?"true":"false"}
  role="img" aria-label={"Presentation point "+cue.order+": "+cue.title}>
  <div className="shcNumberedBeatWhite" aria-hidden="true"/>
  <div className="shcNumberedBeatWords">
   <span className="shcNumberedBeatDigit">{cue.order}</span>
   <span className="shcNumberedBeatTitle">{cue.title}</span>
  </div>
 </div>;
}
