"use client";
import {useState} from "react";
import {SALAH_ILLUSTRATIONS,type HudHudSalahVisual,type SalahPose} from "../lib/hudhud-salah-guide";
import "./hudhud-salah-stage.css";
const poses=Object.keys(SALAH_ILLUSTRATIONS) as SalahPose[];
/** All six known local frames stay mounted and warm. No remote image director
 * can substitute a different posture. The existing narration scene owns the pose. */
export default function HudHudSalahStage({step}:{step:HudHudSalahVisual}){
 const [failed,setFailed]=useState<Partial<Record<SalahPose,boolean>>>({});
 const [ready,setReady]=useState<Partial<Record<SalahPose,boolean>>>({});
 return <div className="hhSalahStage" data-step={step.id} aria-label={step.title+" — "+step.term}>
  <div className="hhSalahArt" aria-label={SALAH_ILLUSTRATIONS[step.pose].alt}>
   {poses.map(pose=><img key={pose} data-active={pose===step.pose&&!failed[pose]} data-home-photo={pose===step.pose&&ready[pose]?"":undefined}
    src={SALAH_ILLUSTRATIONS[pose].src} alt={pose===step.pose?SALAH_ILLUSTRATIONS[pose].alt:""} aria-hidden={pose!==step.pose}
    loading="eager" decoding="async" fetchPriority={pose===step.pose?"high":"low"}
    onLoad={event=>{const img=event.currentTarget;void (img.decode?img.decode():Promise.resolve()).then(()=>{if(img.isConnected)setReady(old=>({...old,[pose]:true}))},()=>{if(img.isConnected)setFailed(old=>({...old,[pose]:true}))})}}
    onError={()=>setFailed(old=>({...old,[pose]:true}))}/>)}
   {failed[step.pose]&&<p className="hhSalahFallback">Follow the illustrated prayer guide below.</p>}
  </div>
  <div className="hhSalahCaption"><small>ṢALĀH STUDIO · {step.index} / {step.count}</small>
   <strong>{step.title} · {step.term}</strong>
   {step.representative&&<span>Representative posture; hand placement may differ.</span>}
   <div><a href="/widget-tools/prayer/learn">Full prayer guide ↗</a>{step.source&&<a href={step.source} target="_blank" rel="noopener noreferrer">Step source ↗</a>}</div>
  </div>
 </div>;
}
