"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {HUDHUD_FREE_PRESENTATIONS,hudHudAllowanceNotice,type HudHudAllowanceNotice} from "../../deepwatch/deepwatch-access-policy";
import "./allowance-preview.css";

const copy:Record<Exclude<HudHudAllowanceNotice,null>,{title:string;message:string}>={
 welcome:{title:"100 free HudHud presentations",message:"Your first 50 presentations are included, plus 50 more from us. Enjoy exploring, learning, and asking questions."},
 fifteen:{title:"15 presentations left",message:"A little heads-up from HudHud. You have 15 of your free presentations remaining."},
 five:{title:"5 presentations left",message:"There are five presentations left. Let's use them on something meaningful to you."},
 last:{title:"Your final free presentation",message:"Let's make this one count. I'm here to help you study, learn, and grow."},
 exhausted:{title:"We'll meet again, insha'Allah",message:"I hope we can help you on your journey through the Qur'an. You can explore optional membership plans later. As-salamu alaykum wa rahmatullahi wa barakatuhu."}
};
export default function HudHudAllowancePreview(){
 const [used,setUsed]=useState(0);
 const [notice,setNotice]=useState<HudHudAllowanceNotice>("welcome");
 const previous=useRef(0);
 const [show,setShow]=useState(true);
 const remaining=Math.max(0,HUDHUD_FREE_PRESENTATIONS-used);
 useEffect(()=>{
  if(!notice)return;
  setShow(true);
  // Fade out the quota card after a brief mention; keep ordinary presentations
  // free of constant counters and sales prompts.
  const timer=window.setTimeout(()=>setShow(false),6500);
  return()=>window.clearTimeout(timer);
 },[notice,used]);
 const change=(value:number)=>{
  const clamped=Math.max(0,Math.min(HUDHUD_FREE_PRESENTATIONS,value));
  const n=hudHudAllowanceNotice(clamped,previous.current);
  previous.current=clamped;setUsed(clamped);
  setNotice(n);setShow(Boolean(n));
 };
 return <main className="hudAllowanceDemo">
  <header className="hudAllowanceDemoTop"><Link href="/search">← 1Muslim</Link><span>HUDHUD PRESENTATION ACCESS · CONCEPT PREVIEW</span></header>
  <section className="hudAllowanceHero">
   <span className="hudAllowanceEyebrow">HUDHUD · YOUR LEARNING JOURNEY</span>
   <h1>100 presentations.<br/><em>Our welcome gift.</em></h1>
   <p>50 free presentations + 50 bonus presentations. This simulator shows exactly when HudHud would mention the allowance — not a live account counter or payment requirement.</p>
   {show&&notice&&<div className="hudAllowanceChart" aria-label={remaining+" of 100 presentations remaining"}>
     <div className="hudAllowanceChartNumbers"><span>Free presentations</span><strong>{remaining}<small> / 100 remaining</small></strong></div>
     <div className="hudAllowanceTrack"><span style={{width:remaining+"%"}}/></div>
     <div className="hudAllowanceMarks"><span>0 remaining</span><span>50</span><span>100 remaining</span></div>
   </div>}
   {show&&notice?<article className="hudAllowanceCard" role="status" aria-live="polite">
      <div className="hudAllowanceVoice"><span aria-hidden="true">≋</span> HudHud presenting</div>
      <h2>{copy[notice].title}</h2><p>{copy[notice].message}</p>
   </article>:<p className="hudAllowanceQuiet">HudHud is helping. The allowance chart stays hidden unless HudHud mentions it.</p>}
   <label className="hudAllowanceDemoLabel" htmlFor="hud-allowance-sim">Simulation only: used presentations {used} / 100</label>
   <input id="hud-allowance-sim" type="range" min="0" max="100" step="1"
      value={used} onChange={event=>change(Number(event.target.value))}/>
   <div className="hudAllowanceDemoSteps">
    {[0,85,95,99,100].map(n=><button key={n} type="button" onClick={()=>{if(n===0){previous.current=0;setUsed(0);setNotice("welcome");setShow(true)}else change(n)}}>
      {n===0?"Welcome":n===100?"Finish":(100-n)+" left"}
    </button>)}
   </div>
   <p className="hudAllowanceDemoFoot">Draft preview · Real per-account presentation counts, renewal rules and pricing must be verified on the server before any limits are enforced. Payment does not establish religious identity.</p>
  </section>
 </main>;
}
