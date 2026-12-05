"use client";
import {useEffect,useRef,useState} from "react";
import {useHudHudPublicMotion} from "../search/useHudHudPublicMotion";
import "./hudhud-motion-overlay.css";

type Props={subject:string|null;enabled:boolean};
/** The ONE moving surface lives inside an existing media frame.
 * Never changes the Home background, card size, voice, or slide timing.
 * Still photos remain visible until the actual video begins playing. */
export default function HudHudMotionOverlay({subject,enabled}:Props){
 const [quiet,setQuiet]=useState(false);
 const motion=useHudHudPublicMotion(subject,enabled&&!quiet);
 const video=useRef<HTMLVideoElement|null>(null);
 const [started,setStarted]=useState("");
 const [failed,setFailed]=useState("");
 useEffect(()=>{
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  const update=()=>setQuiet(reduced.matches||Boolean(
   (navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData));
  update();reduced.addEventListener("change",update);
  return()=>reduced.removeEventListener("change",update);
 },[]);
 useEffect(()=>{
  const node=video.current;
  if(!node)return;
  const sync=()=>{if(document.hidden)node.pause();else void node.play().catch(()=>{})};
  document.addEventListener("visibilitychange",sync);
  return()=>document.removeEventListener("visibilitychange",sync);
 },[motion?.src]);
 if(!motion||!enabled||quiet||failed===motion.src)return null;
 return <div className="hudMotionOverlay" data-active={started===motion.src?"true":"false"}
  data-provider={motion.source} aria-label={"Moving "+motion.title}>
  <video key={motion.src} ref={video} src={motion.src} poster={motion.poster}
   muted playsInline autoPlay loop preload="metadata" disablePictureInPicture
   onPlaying={()=>setStarted(motion.src)}
   onError={()=>setFailed(motion.src)}
   onStalled={()=>setStarted("")}
   onPause={()=>setStarted("")}
   aria-label={motion.title}/>
  {started===motion.src&&<span className="hudMotionCredit">
   <a href={motion.sourceUrl} target="_blank" rel="noopener noreferrer"
    aria-label={motion.source+" motion source and credit"}>
    {motion.kind==="gif"?"GIF":"VIDEO"} · {motion.source}
   </a>
   <span aria-hidden="true"> · {motion.credit}</span>
   {motion.licenseUrl&&<a href={motion.licenseUrl} target="_blank"
    rel="noopener noreferrer" aria-label={"Media license "+(motion.license||"")}>
    {motion.license}
   </a>}
  </span>}
 </div>;
}
