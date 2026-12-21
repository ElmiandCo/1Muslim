"use client";
import {useState} from "react";
import {hudHudQuickReactionIndex} from "../lib/hudhud-quick-reaction.mjs";
import "./hudhud-quick-reaction.css";
type Beat={emoji:string;label:string;at:number};
export default function HudHudQuickReaction({beats,spokenChar=-1,onDismiss}:{beats:Beat[];spokenChar?:number;onDismiss:()=>void}){
 const [dismissed,setDismissed]=useState(false);
 const index=hudHudQuickReactionIndex(beats,spokenChar);
 const beat=beats[index];
 if(!beat)return null;
 return <div className="hhQuickReaction" data-dismissed={dismissed?"true":"false"}>
  <div className="hhQuickReactionRest" key={"rest-"+index} aria-hidden="true"><img src="/assets/hudhud-logo.PNG" alt="" /></div>
  <button type="button" disabled={dismissed} className="hhQuickReactionTap" aria-label={beat.label+". Tap to clear the reaction and talk to HudHud"}
   onClick={event=>{event.stopPropagation();setDismissed(true);onDismiss()}}>
   <span className="hhQuickReactionGlyph" key={index+":"+beat.emoji} role="img" aria-label={beat.label}>{beat.emoji}</span>
  </button>
 </div>;
}
