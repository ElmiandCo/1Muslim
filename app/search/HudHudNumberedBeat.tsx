"use client";
import HudHudNanoOrb from "../components/HudHudNanoOrb";
import type {HudHudSpokenListCue} from "../lib/hudhud-spoken-list-cue.mjs";

/** Passive tech orb for presentation routes without a verified image. */
export function HudHudPresentationOrb({visible,speaking=false}:{visible:boolean;speaking?:boolean}){
 return <div className="shcPresentationOrb" data-visible={visible?"true":"false"}
  aria-hidden="true">
  {visible&&<HudHudNanoOrb speaking={speaking}/>}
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
