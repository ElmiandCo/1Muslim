"use client";
import {useEffect,useRef,useState,type CSSProperties} from "react";
import {HUDHUD_REWARD_EVENT,HUDHUD_TONE_EVENT} from "../lib/hudhud-answer-moment";
import type {HudHudTone} from "../lib/hudhud-interaction-intelligence";
import "./hudhud-ambient-reward.css";

type Reward={id:number;amount:5000|10000;tone:HudHudTone};
const validTone=(tone:unknown):tone is HudHudTone=>
 ["warm","reflective","celebratory","spiritual","focused"].includes(String(tone));
const sparks=Array.from({length:16},(_,i)=>({id:i,angle:(i*137.5)%360,distance:85+i%5*19,delay:(i%5)*.08}));
export default function HudHudAmbientReward(){
 const [tone,setTone]=useState<HudHudTone>("warm");
 const [active,setActive]=useState(false);
 const [reward,setReward]=useState<Reward|null>(null);
 const [reduced,setReduced]=useState(false);
 const [effects,setEffects]=useState(true);
 const timer=useRef<number|null>(null),toneTimer=useRef<number|null>(null),sequence=useRef(0);
 useEffect(()=>{
  try{setEffects(localStorage.getItem("1muslim:hudhud:visual-effects")!=="off")}catch{}
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  setReduced(media.matches);
  const onMotion=()=>setReduced(media.matches);
  media.addEventListener?.("change",onMotion);
  const onTone=(event:Event)=>{
   const data=(event as CustomEvent<{tone:HudHudTone}>).detail;
   if(!validTone(data?.tone))return;
   setTone(data.tone);setActive(true);
   if(toneTimer.current)window.clearTimeout(toneTimer.current);
   toneTimer.current=window.setTimeout(()=>setActive(false),8000);
  };
  const onReward=(event:Event)=>{
   const d=(event as CustomEvent<{xp_awarded:number;xp_total:number;tone:HudHudTone;source?:string}>).detail;
   if(d?.source!=="hudhud"||(d.xp_awarded!==5000&&d.xp_awarded!==10000)||!Number.isSafeInteger(d.xp_total))return;
   const nextTone=validTone(d.tone)?d.tone:"celebratory";
   setTone(nextTone);setActive(true);
   setReward({id:++sequence.current,amount:d.xp_awarded,tone:nextTone});
   if(timer.current)window.clearTimeout(timer.current);
   timer.current=window.setTimeout(()=>setReward(null),4800);
   if(toneTimer.current)window.clearTimeout(toneTimer.current);
   toneTimer.current=window.setTimeout(()=>setActive(false),8000);
  };
  window.addEventListener(HUDHUD_TONE_EVENT,onTone);
  window.addEventListener(HUDHUD_REWARD_EVENT,onReward);
  return()=>{window.removeEventListener(HUDHUD_TONE_EVENT,onTone);window.removeEventListener(HUDHUD_REWARD_EVENT,onReward);media.removeEventListener?.("change",onMotion);
   if(timer.current)window.clearTimeout(timer.current);if(toneTimer.current)window.clearTimeout(toneTimer.current)};
 },[]);
 const toggleEffects=()=>{
  const next=!effects;
  setEffects(next);setActive(next);
  try{localStorage.setItem("1muslim:hudhud:visual-effects",next?"on":"off")}catch{}
 };
 return <div className={"hudhudMoments hudhudMood"+tone+(effects&&active?" hudhudMoodActive":"")+(reduced?" hudhudMotionReduced":"")} aria-live="off">
  {effects&&active&&<div className="hudhudEdgeLight" aria-hidden="true"><i/><i/><i/><i/></div>}
  {reward&&<div key={reward.id} className={"hudhudRewardMoment"+(reward.amount===10000?" hudhudRewardDeep":" hudhudRewardBright")} role="status" aria-live="polite" aria-label={"HudHud rewarded "+reward.amount.toLocaleString()+" XP"}>
   <div className="hudhudRewardHalo" aria-hidden="true"/>
   {effects&&!reduced&&<div className="hudhudRewardSparks" aria-hidden="true">{sparks.map(p=>
    <span key={p.id} style={{"--spark-angle":p.angle+"deg","--spark-radius":p.distance+"px","--spark-delay":p.delay+"s"} as CSSProperties}/>)}</div>}
   <span className="hudhudRewardBird" aria-hidden="true">✦</span>
   <div className="hudhudRewardHeadline">{reward.amount===10000?"THOUGHTFUL DEEP DIVE":"GREAT QUESTION"}</div>
   <div className="hudhudRewardAmount">+{reward.amount.toLocaleString()} <small>XP</small></div>
   <p>{reward.amount===10000?"You explored several perspectives. Keep that curiosity going.":"Your curiosity earned a thoughtful-question reward."}</p>
   <button className="hudhudRewardEffectsToggle" type="button" onClick={toggleEffects}>{effects?"Reduce visual effects":"Enable visual effects"}</button>
  </div>}
 </div>;
}
