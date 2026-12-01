"use client";

import {useEffect,useState} from "react";
import {FRIDAY_CELEBRATION_CLICK_KEY,fridayLocalDate,shouldOfferFridayCelebration} from "../lib/hudhud-friday-celebration";
import "./friday-ownership-celebration.css";

/** Non-blocking Friday invitation on both signed-in and guest Search Home.
 * Only a deliberate click counts as "seen" for the current local Friday.
 * Closing the invite hides it for this page visit, without trapping anyone.
 */
export default function FridayOwnershipCelebration(){
 const [visible,setVisible]=useState(false);
 const [closed,setClosed]=useState(false);
 useEffect(()=>{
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
 const open=()=>{
  const today=fridayLocalDate(new Date());
  if(today)try{window.localStorage.setItem(FRIDAY_CELEBRATION_CLICK_KEY,today)}catch{}
  setVisible(false);
 };
 return <aside className="focRibbon" aria-label="Friday one-day HudHud celebration">
  <img className="focBird" src="/assets/hudhud-logo.PNG" alt="" loading="lazy"/>
  <div className="focCopy">
   <span className="focEyebrow">FRIDAY ONLY · A ONE-DAY DEMO</span>
   <strong>Stop right there. 🎉 Under New Ownership. We're Celebrating!</strong>
   <p>A fresh 1Muslim chapter with HudHud. Created by Elmi Inc. Consulting. No payment required to view the demo.</p>
  </div>
  <a className="focOpen" href="/search?intro=1&celebration=1" onClick={open}>See the celebration <span aria-hidden="true">↗</span></a>
  <button className="focDismiss" type="button" aria-label="Dismiss Friday celebration for this visit" onClick={()=>setClosed(true)}>×</button>
 </aside>;
}
