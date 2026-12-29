"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import "./hudhud-idle-discover.css";
const cards=[
 {title:"Stories by HudHud",detail:"Create your own AI character",href:"/stories",image:"/stories-by-hudhud-banner.PNG"},
 {title:"1Files",detail:"Open your private files",href:"/files",tone:"mint"},
 {title:"Explore the Qur’an",detail:"Read, listen and reflect",href:"/quran-library",tone:"lavender"},
 {title:"1Shop",detail:"Discover collections",href:"/shop",tone:"peach"},
 {title:"1News",detail:"See what’s happening",href:"/qibla/newsroom",tone:"sky"}
] as const;
export default function HudHudIdleDiscover({onPrompt}:{onPrompt:(prompt:string)=>void}){
 const [offset,setOffset]=useState(0);
 const [paused,setPaused]=useState(false);
 useEffect(()=>{
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  if(motion.matches||paused)return;
  const timer=window.setInterval(()=>{if(!document.hidden)setOffset(n=>(n+1)%cards.length)},5500);
  return()=>window.clearInterval(timer);
 },[paused]);
 const ordered=[...cards.slice(offset),...cards.slice(0,offset)];
 return <section className="hhIdleDiscover" aria-label="Explore with HudHud" onPointerEnter={()=>setPaused(true)} onPointerLeave={()=>setPaused(false)} onFocusCapture={()=>setPaused(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setPaused(false)}}>
  <div className="hhIdleDiscoverTop"><span>Discover something new</span><div><button type="button" aria-label="Previous suggestions" onClick={()=>setOffset(n=>(n+cards.length-1)%cards.length)}>‹</button><button type="button" aria-label="Next suggestions" onClick={()=>setOffset(n=>(n+1)%cards.length)}>›</button></div></div>
  <div className="hhIdleDiscoverRail">{ordered.slice(0,4).map((card,index)=><Link className={"hhIdleDiscoverCard "+("tone" in card?card.tone:"hero")} href={card.href} key={card.href} style={{animationDelay:index*80+"ms"}}>{("image" in card)&&<img src={card.image} alt="" loading="lazy"/>}<span><strong>{card.title}</strong><small>{card.detail}</small></span></Link>)}</div>
  <button type="button" className="hhIdleDiscoverPrompt" onClick={()=>onPrompt("Show me something fascinating to explore today")}>Surprise me with something fascinating <span aria-hidden="true">→</span></button>
 </section>;
}
