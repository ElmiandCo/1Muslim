"use client";
import type {ReactNode} from "react";
import "../components/hudhud-orb.css";
import type {HudHudSpokenListCue} from "../lib/hudhud-spoken-list-cue.mjs";

/** Passive version of HudHud's existing layered emerald 3D orb.
 * It stays mounted across media transitions and never steals a mic or tap.
 */
export function HudHudPresentationOrb({visible}:{visible:boolean}){
 return <div className="shcPresentationOrb" data-visible={visible?"true":"false"}
  aria-hidden="true">
  <div className="hudV2Orb hudV2OrbCompact isQuiet">
   <span className="hudV2MagneticField"/>
   <span className="hudV2Sphere"><i className="hudV2Layer hudV2LayerA"/><i className="hudV2Layer hudV2LayerB"/><i className="hudV2Layer hudV2LayerC"/><i className="hudV2Core"/><i className="hudV2Highlight"/><i className="hudV2Noise"/></span>
   <span className="hudV2OrbitSwarm"><i className="hudV2OrbitNear"/><i className="hudV2OrbitFar"/><i className="hudV2Satellite hudV2SatelliteA"/><i className="hudV2Satellite hudV2SatelliteB"/><i className="hudV2Satellite hudV2SatelliteC"/></span>
   <span className="hudV2Particles">{Array.from({length:9},(_,i)=><i key={i} style={{"--i":i} as React.CSSProperties}/>)}</span>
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
