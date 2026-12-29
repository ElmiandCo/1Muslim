"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {createPortal} from "react-dom";
import Link from "next/link";
import {hudHudLimitPlanChoices,hudHudLimitSpokenOffer,hudHudLimitNextPlan} from "../lib/hudhud-limit-plan-carousel.mjs";
import type {HudHudAccessTier} from "../lib/hudhud-access-ladder.mjs";
import "./hudhud-limit-plan-carousel.css";

type Props={
 /** Only server-verified exhausted HudHud quotas may open this sheet. */
 active:boolean;
 accessTier?:HudHudAccessTier|null;
 speakerOn?:boolean;
 speaking?:boolean;
 listening?:boolean;
 /** Reuse the already authorized HudHud player, never generate a new narrator. */
 onHear?:(script:string)=>void;
};

/** The original Home and chat stay mounted behind this sheet. The user can
 * dismiss it, continue reading, and reopen without another API request.
 * Plans only navigate to the existing verified membership flow. */
export default function HudHudLimitPlanCarousel({
 active,accessTier,speakerOn=false,speaking=false,listening=false,onHear
}:Props){
 const [mounted,setMounted]=useState(false);
 const [visible,setVisible]=useState(false);
 const [index,setIndex]=useState(0);
 const indexRef=useRef(0);
 const openedForQuota=useRef(false);
 const rail=useRef<HTMLDivElement>(null);
 const dialog=useRef<HTMLDivElement>(null);
 const dismissButton=useRef<HTMLButtonElement>(null);
 const savedFocus=useRef<HTMLElement|null>(null);
 const choices=useMemo(()=>hudHudLimitPlanChoices(accessTier),[accessTier]);
 const allowed=active&&accessTier!=="unlimited"&&choices.length>0;
 const spoken=hudHudLimitSpokenOffer(accessTier);

 useEffect(()=>{setMounted(true)},[]);
 useEffect(()=>{
  if(!allowed){
   openedForQuota.current=false;setVisible(false);setIndex(0);indexRef.current=0;
   return;
  }
  // Let the last answer finish speaking before introducing membership.
  // This also avoids flashing the sheet between a reply and its TTS start.
  if(openedForQuota.current||speaking||listening)return;
  const timer=window.setTimeout(()=>{
   openedForQuota.current=true;setIndex(0);indexRef.current=0;setVisible(true);
  },640);
  return()=>window.clearTimeout(timer);
 },[allowed,accessTier,speaking,listening]);

 const jump=useCallback((delta:number,absolute=false)=>{
  const target=absolute?Math.max(0,Math.min(choices.length-1,delta)):hudHudLimitNextPlan(indexRef.current,delta,choices.length);
  indexRef.current=target;setIndex(target);
  if(!rail.current)return;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  rail.current.scrollTo({left:target*rail.current.clientWidth,behavior:reduced?"auto":"smooth"});
 },[choices.length]);

 useEffect(()=>{
  if(!mounted||!visible||!allowed)return;
  savedFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const original=document.body.style.overflow;
  document.body.style.overflow="hidden";
  const frame=requestAnimationFrame(()=>dismissButton.current?.focus({preventScroll:true}));
  const key=(event:KeyboardEvent)=>{
   if(event.key==="Escape"){event.preventDefault();setVisible(false);return}
   if(event.key==="ArrowRight"){event.preventDefault();jump(1);return}
   if(event.key==="ArrowLeft"){event.preventDefault();jump(-1);return}
   if(event.key!=="Tab")return;
   const focusables=Array.from(dialog.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])')||[]);
   if(!focusables.length)return;
   const first=focusables[0],last=focusables[focusables.length-1];
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
  };
  document.addEventListener("keydown",key);
  return()=>{
   cancelAnimationFrame(frame);document.removeEventListener("keydown",key);
   document.body.style.overflow=original;
   savedFocus.current?.focus({preventScroll:true});
  };
 },[mounted,visible,allowed,jump]);

 if(!mounted||!allowed)return null;
 if(!visible)return createPortal(
  <button type="button" className="hplReturn" onClick={()=>setVisible(true)}
    aria-label="Reopen HudHud membership choices">Explore HudHud plans ✨</button>,document.body);

 return createPortal(
  <div className="hplBackdrop" onPointerDown={event=>{if(event.target===event.currentTarget)setVisible(false)}}>
   <div ref={dialog} className="hplSheet" role="dialog" aria-modal="true"
    aria-labelledby="hplTitle" aria-describedby="hplIntro" data-hudhud-plan-carousel="true">
    <header className="hplHeader">
     <span className="hplBrand"><span className="hplOrb" aria-hidden="true">✦</span>HudHud · 1Muslim.Live</span>
     <button ref={dismissButton} type="button" className="hplClose" aria-label="Close membership choices"
      onClick={()=>setVisible(false)}>×</button>
    </header>
    <h2 className="hplTitle" id="hplTitle">Your next chapter with HudHud ✨</h2>
    <p className="hplIntro" id="hplIntro">You've reached your current response allowance. Swipe through your options, or keep the conversation on screen and come back later.</p>
    <div className="hplRail" ref={rail} role="region" aria-roledescription="carousel"
      aria-label="Swipe HudHud membership plans"
      onScroll={event=>{
       const width=event.currentTarget.clientWidth;
       if(width>0){
        const next=Math.max(0,Math.min(choices.length-1,Math.round(event.currentTarget.scrollLeft/width)));
        indexRef.current=next;setIndex(next);
       }
      }}>
     {choices.map((plan,i)=><article className="hplCard" key={plan.id} data-plan={plan.id}
       aria-label={plan.title+", option "+(i+1)+" of "+choices.length} aria-roledescription="slide">
       <span className="hplBadge">{plan.badge}</span>
       <h3>{plan.title}</h3>
       <div className="hplPrice"><strong>{plan.price}</strong><small>{plan.period}</small></div>
       <p>{plan.description}</p>
       <ul className="hplFeatures">{plan.features.map(feature=><li key={feature}>{feature}</li>)}</ul>
       <Link href={plan.href} className="hplCardLink">{plan.cta} <span aria-hidden="true">→</span></Link>
      </article>)}
    </div>
    <nav className="hplControls" aria-label="Membership carousel controls">
     <button type="button" onClick={()=>jump(-1)} aria-label="Previous membership option">‹</button>
     <span className="hplDots">
      {choices.map((plan,i)=><button key={plan.id} type="button" aria-label={"Show "+plan.title}
       aria-current={i===index?"true":undefined} onClick={()=>jump(i,true)}/>)}
     </span>
     <button type="button" onClick={()=>jump(1)} aria-label="Next membership option">›</button>
    </nav>
    <div className="hplActions">
     <button type="button" onClick={()=>onHear?.(spoken)} disabled={!speakerOn||!onHear||speaking||listening}
      aria-label="Hear HudHud describe your options">▶ Hear HudHud</button>
     <Link href="/membership/sponsor">Sponsored access ↗</Link>
     <button type="button" onClick={()=>setVisible(false)}>Maybe later</button>
    </div>
    <p className="hplFine">No payment happens here. Membership eligibility, prices and checkout are verified on the next page. Unlimited access applies only during an active subscription, subject to service availability.</p>
   </div>
  </div>,document.body);
}
