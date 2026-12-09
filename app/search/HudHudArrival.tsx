"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {arrivalVisit,arrivalWord} from "../lib/hudhud-act-first";
import "./hudhud-arrival.css";

export function useHudHudArrival(owner:string){
 const [visit,setVisit]=useState({owner:"",stage:0,ready:false});
 useEffect(()=>{
  if(!owner)return;
  let stage=1;
  try{
   stage=arrivalVisit(localStorage,sessionStorage,owner);
   if(sessionStorage.getItem("1muslim:tour-done:"+owner))stage=4;
  }catch{/* Blocked storage does not grant sound or mic access. */}
  setVisit({owner,stage,ready:false});
  const finish=()=>setVisit({owner,stage,ready:true});
  const timeout=window.setTimeout(finish,4000);
  window.addEventListener("1muslim:landing-film-finished",finish,{once:true});
  return()=>{clearTimeout(timeout);window.removeEventListener("1muslim:landing-film-finished",finish)};
 },[owner]);
 const stage=visit.owner===owner?visit.stage:0;
 const dismiss=()=>{
  try{sessionStorage.setItem("1muslim:tour-done:"+owner,"1")}catch{}
  setVisit({owner,stage:4,ready:false});
 };
 return {stage,offer:visit.ready&&stage>0&&stage<=3,dismiss};
}

export default function HudHudArrival({active,text,offset,start,later}:{
 active:boolean;text:string;offset:number;start?:()=>void;later?:()=>void;
}){
 const current=arrivalWord(text,offset,active);
 const [held,setHeld]=useState("");
 const label=useRef<HTMLSpanElement>(null);
 useLayoutEffect(()=>{
  if(active){setHeld(current);return}
  if(!held)return;
  // Keep the SAME node and ease out from its actual on-screen position.
  const node=label.current;
  const motion=node?.animate&&!matchMedia("(prefers-reduced-motion: reduce)").matches?
   node.animate([{transform:getComputedStyle(node).transform,opacity:getComputedStyle(node).opacity},
    {transform:"translateX(0) scale(.48)",opacity:.7,offset:.74},
    {transform:"translateX(0) scale(.48)",opacity:0}],
    {duration:1350,easing:"ease-out",fill:"forwards"}):null;
  const timer=window.setTimeout(()=>setHeld(""),motion?1350:0);
  return()=>{clearTimeout(timer);motion?.cancel()};
 },[active,current,held]);
 if(held)return <div className="hhArrival" aria-hidden="true">
  <span className="hhArrivalWord" key={held} ref={label}>{held}</span>
 </div>;
 if(active||!start)return null;
 return <div className="hhArrival">
  <div className="hhArrivalInvite">
   <button type="button" onClick={start} aria-label="Tap to screen. Hear HudHud introduce One Muslim">
    <span>Tap to screen</span>
   </button>
   {later&&<button type="button" onClick={later} aria-label="Skip HudHud introduction">Not now</button>}
  </div>
 </div>;
}
