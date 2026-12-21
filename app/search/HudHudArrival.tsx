"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {useHomeEntryReady,useHomeEntryLaunch} from "./HomeIntroBoundary";
import {arrivalVisit,arrivalWord} from "../lib/hudhud-act-first";
import HudHudArrivalBrands from "./HudHudArrivalBrands";
import "./hudhud-arrival.css";

export function useHudHudArrival(owner:string){
 const entryReady=useHomeEntryReady();
 const [visit,setVisit]=useState({owner:"",stage:0,ready:false});
 useEffect(()=>{
  if(!owner)return;
  let stage=1;
  try{
   stage=arrivalVisit(localStorage,sessionStorage,owner);
   if(sessionStorage.getItem("1muslim:tour-done:"+owner))stage=4;
  }catch{/* Blocked storage does not grant sound or mic access. */}
  setVisit({owner,stage,ready:false});

 },[owner]);
 useEffect(()=>{
  if(!entryReady||!owner)return;
  const timeout=window.setTimeout(()=>setVisit(old=>({...old,ready:true})),4000);
  return()=>clearTimeout(timeout);
 },[entryReady,owner]);
 const stage=visit.owner===owner?visit.stage:0;
 const dismiss=()=>{
  try{sessionStorage.setItem("1muslim:tour-done:"+owner,"1")}catch{}
  setVisit({owner,stage:4,ready:false});
 };
 return {stage,offer:visit.ready&&stage>0&&stage<=3,dismiss};
}

export default function HudHudArrival({active,text,offset,start,later,stop}:{
 active:boolean;text:string;offset:number;start?:()=>void;later?:()=>void;stop?:()=>void;
}){
 const entryLaunch=useHomeEntryLaunch();
 const [leaving,setLeaving]=useState(false);
 useEffect(()=>{
  if(!leaving)return;
  const id=setTimeout(()=>setLeaving(false),200);
  return()=>clearTimeout(id);
 },[leaving]);
 const current=arrivalWord(text,offset,active);
 const [held,setHeld]=useState("");
 const label=useRef<HTMLSpanElement>(null);
 useLayoutEffect(()=>{
  if(active){setHeld(current);return}
  if(!held)return;
  // Keep the SAME node and ease out from its actual on-screen position.
  const node=label.current;
  const motion=node?.animate&&!matchMedia("(prefers-reduced-motion: reduce)").matches?
   node.animate(held==="1Muslim"?
    [{opacity:getComputedStyle(node).opacity},{opacity:0}]:
    [{transform:getComputedStyle(node).transform,opacity:getComputedStyle(node).opacity},
     {transform:"translateX(0) scale(.48)",opacity:.7,offset:.74},
     {transform:"translateX(0) scale(.48)",opacity:0}],
    {duration:1350,easing:"ease-out",fill:"forwards"}):null;
  const timer=window.setTimeout(()=>setHeld(""),motion?1350:0);
  return()=>{clearTimeout(timer);motion?.cancel()};
 },[active,current,held]);
 const dismissBrand=()=>{stop?.();setHeld("")};
 if(held&&!leaving)return <div className="hhArrival" aria-hidden={held!=="1Muslim"||undefined}>
  <span className={"hhArrivalWord"+(held==="1Muslim"?" hhArrivalCoBrand":"")} key={held} ref={label}>
   <span aria-hidden="true">{held}</span>
   {held==="1Muslim"&&<HudHudArrivalBrands onShop={()=>{dismissBrand();entryLaunch.open("shop")}} onNews={dismissBrand}/>}
  </span>
 </div>;
 if(!leaving&&(active||!start))return null;
 return <div className="hhArrival">
  <div className="hhArrivalInvite" inert={leaving}>
   <button type="button" onClick={event=>{
    const overlay=event.currentTarget.parentElement;
    if(overlay&&overlay.animate&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
     setLeaving(true);
     overlay.animate([{opacity:1},{opacity:0}],{duration:200,fill:"forwards"});
    }
    start?.();
   }} aria-label="Tap here for audio. Hear HudHud introduce One Muslim">
    <svg viewBox="0 0 48 48" stroke="currentColor" fill="none" strokeWidth="1.7" aria-hidden="true">
     <circle cx="24" cy="24" r="21"/><path d="m20 15 14 9-14 9Z" fill="currentColor" strokeLinejoin="round"/>
    </svg>
   </button>
   {later&&<button type="button" onClick={later} aria-label="Skip HudHud introduction">Not now</button>}
  </div>
 </div>;
}
