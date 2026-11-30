"use client";

import {useRef,type TouchEvent} from "react";
import "./membership-intro-cinema.css";

export type IntroMembershipPlan="lifetime"|"unlocked"|"business";
const ORDER:IntroMembershipPlan[]=["lifetime","unlocked","business"];
const PLANS:{
 [K in IntroMembershipPlan]:{title:string;amount:string;period:string;description:string;tag:string;image:string}
}={
 lifetime:{
  title:"1Muslim Lifetime",amount:"$1.00",period:"ONE TIME · FOR LIFE",
  description:"Basic access, one payment for life.",
  tag:"01 / YOUR JOURNEY",
  image:"https://images.unsplash.com/photo-1519817650390-64a93db51149?auto=format&fit=crop&w=960&q=85"
 },
 unlocked:{
  title:"1Muslim Unlocked",amount:"$9.99",period:"PER MONTH",
  description:"HudHud Unlimited · More presentations and DeepWatch.",
  tag:"02 / HUDHUD AI",
  image:"https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=960&q=85"
 },
 business:{
  title:"1Muslim Business",amount:"$100.00",period:"PER YEAR",
  description:"Annual premium membership.",
  tag:"03 / BUSINESS",
  image:"https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?auto=format&fit=crop&w=960&q=85"
 }
};

export default function MembershipIntroCinema({selected,onSelect}:{
 selected:IntroMembershipPlan;
 onSelect:(plan:IntroMembershipPlan)=>void;
}){
 const touchStart=useRef<number|null>(null);
 const lastSwipe=useRef(0);
 const position=(plan:IntroMembershipPlan)=>{
  const offset=(ORDER.indexOf(plan)-ORDER.indexOf(selected)+ORDER.length)%ORDER.length;
  return offset===0?"active":offset===1?"next":"previous";
 };
 const slide=(direction:-1|1)=>{
  onSelect(ORDER[(ORDER.indexOf(selected)+direction+ORDER.length)%ORDER.length]);
 };
 const onTouchStart=(event:TouchEvent<HTMLDivElement>)=>{
  touchStart.current=event.touches[0]?.clientX??null;
 };
 const onTouchEnd=(event:TouchEvent<HTMLDivElement>)=>{
  if(touchStart.current===null)return;
  const distance=(event.changedTouches[0]?.clientX??touchStart.current)-touchStart.current;
  touchStart.current=null;
  if(Math.abs(distance)>45){lastSwipe.current=Date.now();slide(distance<0?1:-1)}
 };
 return <section className="hsMemberCinema" aria-label="Slide three: Choose your 1Muslim membership">
   <div className="hsMemberTrack" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
    {ORDER.map(plan=>{
     const item=PLANS[plan],place=position(plan);
     return <button key={plan} type="button"
       className={"hsMemberSlide hsMemberSlide-"+place}
       onClick={()=>{if(Date.now()-lastSwipe.current>450)onSelect(plan)}}
       aria-label={item.title+" "+item.amount+" "+item.period}
       aria-pressed={selected===plan}
       tabIndex={place==="active"?0:-1}>
       <span className="hsMemberPhoto"><img src={item.image} alt="" loading={place==="active"?"eager":"lazy"}/><span/></span>
       <span className="hsMemberImageTag">{item.tag}</span>
       <span className="hsMemberGlass">
        <span className="hsMemberGlassTop"><span>1MUSLIM.LIVE · HUDHUD</span><span aria-hidden="true">{place==="active"?"✓":"↗"}</span></span>
        <strong>{item.title}</strong>
        <span className="hsMemberRate">{item.amount}<small>{item.period}</small></span>
        <span className="hsMemberDescription">{item.description}</span>
        {plan==="unlocked"&&<img className="hsMemberHudHud" src="/assets/hudhud-logo.PNG" alt="" aria-hidden="true"/>}
       </span>
      </button>;
    })}
   </div>
   <nav className="hsMemberNav" aria-label="Browse memberships">
    <button type="button" onClick={()=>slide(-1)} aria-label="Previous membership slide">‹</button>
    <span aria-live="polite">{ORDER.indexOf(selected)+1} of 3</span>
    <div className="hsMemberDots" aria-hidden="true">{ORDER.map(p=><i key={p} className={p===selected?"active":""}/>)}</div>
    <button type="button" onClick={()=>slide(1)} aria-label="Next membership slide">›</button>
   </nav>
  </section>;
}
