"use client";

import {useEffect,useRef} from "react";
import {
 SPHERE_RINGS,orbitalQuaternionPaths,orbitPoint,projectSphere,
 rotateSphereQuaternion,sphereQuaternionFromPose
} from "../lib/hudhud-entry-sphere";

/**
 * Passive version of Home's orbit geometry for cinematic member profiles.
 * Shares Home's four rings, without mounting a second interactive orb.
 */
export default function ProfileHomeOrbitBackdrop(){
 const back=useRef<(SVGPathElement|null)[]>([]);
 const front=useRef<(SVGPathElement|null)[]>([]);
 const satellites=useRef<(SVGCircleElement|null)[]>([]);
 useEffect(()=>{
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  let raf=0,last=-Infinity;
  const draw=(seconds:number)=>{
   const pose=sphereQuaternionFromPose({
    yaw:Math.sin(seconds*.17)*.21,
    pitch:Math.sin(seconds*.14)*.16,
    roll:seconds*.09
   });
   SPHERE_RINGS.forEach((_,index)=>{
    const ring=orbitalQuaternionPaths(index,pose,seconds);
    back.current[index]?.setAttribute("d",ring.back);
    front.current[index]?.setAttribute("d",ring.front);
    const dot=projectSphere(rotateSphereQuaternion(orbitPoint(index,seconds*.35,seconds),pose));
    const satellite=satellites.current[index];
    if(satellite){
     satellite.setAttribute("cx",String(dot.x));
     satellite.setAttribute("cy",String(dot.y));
     satellite.style.opacity=String(dot.z<0?.32:.75);
    }
   });
  };
  const tick=(now:number)=>{
   if(!document.hidden&&!reduced.matches&&now-last>=50){
    last=now;draw(now/1000);
   }
   raf=requestAnimationFrame(tick);
  };
  draw(0);
  raf=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(raf);
 },[]);
 return <svg viewBox="0 0 400 400" focusable="false" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
  {SPHERE_RINGS.map((_,index)=><g key={index}>
   <path ref={node=>{back.current[index]=node}} className="profileOrbitBack" fill="none" strokeWidth="1.25"/>
   <path ref={node=>{front.current[index]=node}} className="profileOrbitFront" fill="none" strokeWidth="1.9"/>
   <circle ref={node=>{satellites.current[index]=node}} r="2.5" className="profileOrbitSatellite"/>
  </g>)}
 </svg>;
}
