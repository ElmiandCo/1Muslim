"use client";
import {useEffect,useState,type CSSProperties} from "react";
import {usePathname} from "next/navigation";
import "./hudhud-speaker-coach.css";

type Spot={x:number;y:number;tipTop:number};
/** One short foreground tour of the ACTUAL voice mute control.
 * No new player, synthetic audio, speech-recognizer session, or network call.
 * Unmounts on navigation and does not obscure the native permission prompt.
 */
export default function HudHudSpeakerCoach(){
 const pathname=usePathname();
 const [spot,setSpot]=useState<Spot|null>(null);
 useEffect(()=>{
  setSpot(null);
  if((pathname!=="/"&&pathname!=="/search")||document.hidden||
   window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const storageKey="1muslim:hudhud:speaker-tour:v1";
  try{if(sessionStorage.getItem(storageKey)==="1")return}catch{}
  let shown=false;
  let finish:number|undefined;
  const show=()=>{
   if(shown||document.hidden)return;
   const element=document.querySelector<HTMLElement>(".smhHeaderSpeaker");
   if(!element)return;
   const r=element.getBoundingClientRect();
   if(r.width<24||r.left<0||r.top<0||r.bottom>innerHeight)return;
   shown=true;
   try{sessionStorage.setItem(storageKey,"1")}catch{}
   setSpot({x:r.left+r.width/2,y:r.top+r.height/2,
    tipTop:Math.max(0,r.bottom+20)});
   element.classList.add("hudSpeakerNudge");
   finish=window.setTimeout(()=>{
    setSpot(null);element.classList.remove("hudSpeakerNudge");
   },1700);
  };
  // Wait for the consented five-second film. This never puts a spotlight
  // behind the browser's microphone Allow/Cancel dialog.
  let showTimer:number|undefined;
  const afterFilm=()=>{showTimer=window.setTimeout(show,180)};
  window.addEventListener("1muslim:landing-film-finished",afterFilm,{once:true});
  return()=>{
   window.removeEventListener("1muslim:landing-film-finished",afterFilm);
   if(showTimer!==undefined)window.clearTimeout(showTimer);
   if(finish!==undefined)window.clearTimeout(finish);
   document.querySelector(".hudSpeakerNudge")?.classList.remove("hudSpeakerNudge");
  };
 },[pathname]);
 if(!spot)return null;
 return <div className="hudSpeakerCoach" role="status"
  aria-label="HudHud speaker tip: tap the highlighted speaker to mute HudHud. You can still type quietly."
  style={{"--hud-spot-x":spot.x+"px","--hud-spot-y":spot.y+"px"} as CSSProperties}>
  <span className="hudSpeakerCoachTip" style={{top:spot.tipTop}}>
   <strong>Keep HudHud quiet whenever you like.</strong>
   <span>Tap the speaker to mute. You can still type a search, then tap again to hear the explanation.</span>
  </span>
 </div>;
}
