"use client";
import {useEffect,useRef,useState} from "react";
import {DecodedPublicPhoto} from "../components/DecodedPublicPhoto";
import type {HudHudShopProduct} from "../lib/hudhud-shopping-intent";
export default function ShopListingMedia({product,onChoose}:{product:HudHudShopProduct;onChoose:()=>void}){
 const box=useRef<HTMLDivElement|null>(null),video=useRef<HTMLVideoElement|null>(null);
 const [visible,setVisible]=useState(false),[paused,setPaused]=useState(false),[failed,setFailed]=useState(false),[playing,setPlaying]=useState(false),[manual,setManual]=useState(false);
 const [reduced,setReduced]=useState(true),[foreground,setForeground]=useState(true);
 useEffect(()=>{
  const pref=window.matchMedia("(prefers-reduced-motion: reduce)");
  const sync=()=>setReduced(pref.matches);sync();pref.addEventListener("change",sync);
  const visibility=()=>setForeground(!document.hidden);visibility();document.addEventListener("visibilitychange",visibility);
  const element=box.current;
  const observer=typeof IntersectionObserver!=="undefined"&&element?new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting&&entry.intersectionRatio>=.55),{threshold:[0,.55]}):null;
  if(observer&&element)observer.observe(element);else setVisible(true);
  return()=>{observer?.disconnect();pref.removeEventListener("change",sync);document.removeEventListener("visibilitychange",visibility)};
 },[]);
 const hasVideo=!!product.videoUrl&&!failed;
 const showVideo=hasVideo&&visible&&(manual||!reduced);
 useEffect(()=>{
  const v=video.current;if(!v){setPlaying(false);return}
  if(visible&&foreground&&!paused&&(manual||!reduced)){v.muted=true;void v.play().catch(()=>setPlaying(false))}
  else v.pause();
  return()=>v.pause();
 },[visible,foreground,paused,reduced,manual,showVideo]);
 return <div ref={box} className="oneShopListingMedia">
  <button type="button" className="oneShopMediaOpen" onClick={onChoose} aria-label={"View "+product.title}>
   {product.imageUrl?<DecodedPublicPhoto src={product.imageUrl} alt={product.title} loading="lazy"/>:<span className="oneShopMediaUnavailable">Photo unavailable</span>}
   {showVideo&&<video ref={video} src={product.videoUrl!} poster={product.imageUrl||undefined} muted playsInline loop preload="none" aria-label={product.title+" retailer video"} onPlaying={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onError={()=>{setFailed(true);setPlaying(false)}}/>}
  </button>
  {hasVideo&&<button type="button" className="oneShopVideoControl" aria-label={playing?"Pause product video":"Play product video"} onClick={event=>{
   event.stopPropagation();if(playing){setPaused(true);video.current?.pause()}else{setManual(true);setPaused(false);const v=video.current;if(v){v.muted=true;void v.play().catch(()=>setPlaying(false))}}
  }}>{playing?"Ⅱ":"▶"}</button>}
 </div>
}
