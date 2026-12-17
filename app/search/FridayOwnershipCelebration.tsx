"use client";

import {useEffect,useState} from "react";
import {GUEST_MAINTENANCE,HUDHUD_UPGRADE_MESSAGE} from "../lib/guest-maintenance";
import {FRIDAY_CELEBRATION_CLICK_KEY,fridayLocalDate,shouldOfferFridayCelebration} from "../lib/hudhud-friday-celebration";
import "./friday-ownership-celebration.css";

/** Non-blocking Friday invitation on both signed-in and guest Search Home.
 * Only a deliberate click counts as "seen" for the current local Friday.
 * Closing the invite hides it for this page visit, without trapping anyone.
 */
export default function FridayOwnershipCelebration(){
 const [visible,setVisible]=useState(GUEST_MAINTENANCE);
 const [closed,setClosed]=useState(false);
 useEffect(()=>{
  if(GUEST_MAINTENANCE)return;
  const refresh=()=>{
   let clicked:string|null=null;
   try{clicked=window.localStorage.getItem(FRIDAY_CELEBRATION_CLICK_KEY)}catch{}
   setVisible(shouldOfferFridayCelebration(new Date(),clicked));
  };
  refresh();
  window.addEventListener("focus",refresh);
  window.addEventListener("storage",refresh);
  document.addEventListener("visibilitychange",refresh);
  const id=window.setInterval(refresh,60_000);
  return()=>{window.removeEventListener("focus",refresh);
   window.removeEventListener("storage",refresh);
   document.removeEventListener("visibilitychange",refresh);
   window.clearInterval(id)};
 },[]);
 if(!visible||closed)return null;
 if(GUEST_MAINTENANCE)return <aside className="focRibbon" aria-label="HudHud service update">
  <span className="focZananaMark" aria-hidden="true">Z</span>
  <div className="focCopy"><strong>{HUDHUD_UPGRADE_MESSAGE}</strong></div>
  <button className="focDismiss" type="button" aria-label="Dismiss HudHud service update" onClick={()=>setClosed(true)}>×</button>
 </aside>;
 const open=()=>{
  const today=fridayLocalDate(new Date());
  if(today)try{window.localStorage.setItem(FRIDAY_CELEBRATION_CLICK_KEY,today)}catch{}
  setVisible(false);
 };
 return <aside className="focRibbon focZanana" aria-label="Friday community spotlight: Zanana">
  <img className="focBird" src="/assets/hudhud-logo.PNG" alt="" loading="lazy"/>
  <div className="focCopy">
   <span className="focEyebrow">FRIDAY SPOTLIGHT · PALESTINIAN STORYTELLING</span>
   <strong>Stand with Palestinian storytellers.</strong>
   <p>Discover Zanana, a documentary by Bisan Owda with Tellers Productions, and learn how to support independent Palestinian film.</p>
  </div>
  <div className="focActions">
   <a className="focOpen" href="https://linktr.ee/Tellersproductions" target="_blank" rel="noopener noreferrer" onClick={open}>Visit Tellers ↗</a>
   <a className="focOpen focSecondary" href="/support/zanana" onClick={open}>Learn more →</a>
  </div>
  <button className="focDismiss" type="button" aria-label="Dismiss Friday spotlight for this visit" onClick={()=>setClosed(true)}>×</button>
 </aside>;
}
