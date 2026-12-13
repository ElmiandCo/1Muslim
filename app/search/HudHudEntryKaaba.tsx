"use client";
import {useState} from "react";
import {ENTRY_KAABA_WALLPAPER,ENTRY_KAABA_PHOTO} from "../lib/hudhud-entry-launch";
export default function HudHudEntryKaaba({onPlay,onClose,starting=false}:{onPlay:()=>void;onClose:()=>void;starting?:boolean}){
 const [ready,setReady]=useState(false),[failed,setFailed]=useState(false),[fallback,setFallback]=useState(false);
 const photo=fallback?ENTRY_KAABA_PHOTO:ENTRY_KAABA_WALLPAPER;
 return <section className="hhEntryKaabaPreview" aria-label="Kaaba presentation ready to play" data-ready={ready}>
  <div className="hhEntryKaabaFallback"><span aria-hidden="true">🕋</span><small>{failed?"Photo unavailable":"Preparing photograph"}</small></div>
  {!failed&&<img key={photo.imageUrl} src={photo.imageUrl} alt={photo.title} referrerPolicy="no-referrer" onLoad={()=>setReady(true)} onError={()=>{setReady(false);if(!fallback)setFallback(true);else setFailed(true)}}/>}
  <button type="button" className="hhEntryKaabaClose" onClick={onClose} aria-label="Close Kaaba preview">×</button>
  <div className="hhEntryKaabaTitle"><div><strong>The Kaaba</strong><small>Makkah · First discovery</small></div>
   <button type="button" className="hhEntryKaabaPlay" onClick={onPlay} disabled={starting} aria-label={starting?"Opening explanation":"Play HudHud’s explanation of the Kaaba"}>{starting?"…":"▶"}</button>
  </div>
  <div className="hhEntryKaabaCredit"><a href={photo.pageUrl} target="_blank" rel="noopener noreferrer">{photo.attribution} · Wikimedia Commons</a> · <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a></div>
 </section>;
}
