"use client";
import {useState} from "react";
import {ENTRY_KAABA_PHOTO as photo} from "../lib/hudhud-entry-launch";
export default function HudHudEntryKaaba({onPlay,onClose,starting=false}:{onPlay:()=>void;onClose:()=>void;starting?:boolean}){
 const [ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 return <section className="hhEntryKaabaPreview" aria-label="Kaaba presentation ready to play" data-ready={ready}>
  <div className="hhEntryKaabaFallback"><span aria-hidden="true">🕋</span><small>{failed?"Photo unavailable":"Preparing photograph"}</small></div>
  {!failed&&<img src={photo.imageUrl} alt={photo.title} referrerPolicy="no-referrer" onLoad={()=>setReady(true)} onError={()=>setFailed(true)}/>}
  <button type="button" className="hhEntryKaabaClose" onClick={onClose} aria-label="Close Kaaba preview">×</button>
  <div className="hhEntryKaabaTitle"><div><strong>The Kaaba</strong><small>Makkah · First discovery</small></div>
   <button type="button" className="hhEntryKaabaPlay" onClick={onPlay} disabled={starting} aria-label={starting?"Opening explanation":"Play HudHud’s explanation of the Kaaba"}>{starting?"…":"▶"}</button>
  </div>
  <div className="hhEntryKaabaCredit"><a href={photo.pageUrl} target="_blank" rel="noopener noreferrer">Benjamin Richter · Wikimedia Commons</a> · <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></div>
 </section>;
}
