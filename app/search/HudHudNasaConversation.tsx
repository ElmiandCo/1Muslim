"use client";
import {useState} from "react";
import {NASA_NAVIGATION_GUIDE} from "../lib/hudhud-nasa";
export default function HudHudNasaConversation({listening,answer,onMic,onAsk,onGuide}:{listening:boolean;answer:string;onMic:()=>void;onAsk:(text:string)=>void;onGuide:()=>void}){
 const [draft,setDraft]=useState("");
 return <section className="hhNasaConversation" aria-label="Ask HudHud while exploring NASA">
  <div className="hhNasaGuideLine"><strong>Explore with HudHud</strong><button type="button" onClick={onGuide} aria-label="Hear NASA navigation instructions">▶ Guide</button></div>
  <div className="hhNasaAnswer" role="status" aria-live="polite">{answer||NASA_NAVIGATION_GUIDE}</div>
  <form onSubmit={e=>{e.preventDefault();if(draft.trim()){onAsk(draft.trim());setDraft("")}}}>
   <button type="button" onClick={onMic} aria-pressed={listening} aria-label={listening?"Pause HudHud microphone":"Enable HudHud microphone"}>{listening?"◉":"🎙"}</button>
   <input aria-label="Ask about a planet or spacecraft" value={draft} maxLength={900} onChange={e=>setDraft(e.target.value)} placeholder="Ask about a planet…"/>
   <button type="submit" disabled={!draft.trim()} aria-label="Send question to HudHud">↑</button>
  </form>
 </section>;
}
