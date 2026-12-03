"use client";

import {useEffect,useRef,useState} from "react";
import {
 hudHudBrandDrawRect,hudHudChoosePhotoBrandZone,
 HUDHUD_PHOTO_BRAND_DELAY_MS,HUDHUD_PHOTO_BRAND_MORPH_MS,
 type HudHudBrandPlacement
} from "../lib/hudhud-photo-brand-space";
import "./hudhud-photo-brand-overlay.css";

// Ephemeral tab-local placement: no remote model calls, image uploads,
// localStorage, cookies, background network polling or user tracking.
const placementCache=new Map<string,HudHudBrandPlacement|null>();
const cacheMax=48;
const save=(key:string,result:HudHudBrandPlacement|null)=>{
 placementCache.set(key,result);
 if(placementCache.size>cacheMax)placementCache.delete(placementCache.keys().next().value||"");
};
function analyzePhoto(image:HTMLImageElement,element:HTMLElement,fit:"cover"|"contain"){
 const rect=element.getBoundingClientRect();
 if(rect.width<120||rect.height<110||image.naturalWidth<80||image.naturalHeight<80)return null;
 const width=192,height=Math.max(85,Math.min(270,Math.round(width*rect.height/rect.width)));
 const canvas=document.createElement("canvas");
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});
 if(!ctx)return null;
 const box=hudHudBrandDrawRect(image.naturalWidth,image.naturalHeight,width,height,fit);
 if(!box)return null;
 ctx.drawImage(image,box.x,box.y,box.width,box.height);
 // Cross-origin content without CORS cannot be sampled. Fail closed rather
 // than decorating a possibly text-heavy or face-filled image.
 return hudHudChoosePhotoBrandZone(ctx.getImageData(0,0,width,height).data,width,height);
}

type Props={
 src:string|null|undefined;
 fit?:"cover"|"contain"|"auto";
 /** Previous photo is visually dissolving away with its source image. */
 outgoing?:boolean;
 enabled?:boolean;
};
export default function HudHudPhotoBrandOverlay({
 src,fit="auto",outgoing=false,enabled=true
}:Props){
 const layer=useRef<HTMLSpanElement>(null);
 const [placement,setPlacement]=useState<HudHudBrandPlacement|null>(null);
 const [visible,setVisible]=useState(false);
 const [finished,setFinished]=useState(false);
 useEffect(()=>{
  setPlacement(null);setVisible(false);setFinished(false);
  if(!enabled||!src||!/^https:\/\//i.test(src)||document.hidden)return;
  let live=true;
  const abort=new AbortController();
  const timers:number[]=[];
  const frame=layer.current?.parentElement;
  if(!frame)return;
  const width=frame.getBoundingClientRect().width;
  const height=frame.getBoundingClientRect().height;
  if(width<120||height<110)return;
  // Signed-in Home uses cover, guest Home sometimes uses contain; inspect
  // the ACTUAL source image to avoid stamping a white letterbox.
  const renderedImage=Array.from(frame.children).find(child=>child.tagName==="IMG");
  const currentFit=fit==="auto"?
   (renderedImage&&window.getComputedStyle(renderedImage).objectFit==="cover"?"cover":"contain"):fit;
  const key=src+"|"+currentFit+"|"+Math.round(width/35)+"|"+Math.round(height/35);
  const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start=(value:HudHudBrandPlacement|null)=>{
   if(!live||!value)return;
   setPlacement(value);
   // A previous photo should fade OUT immediately; the current image
   // waits a full second after successful loading, then glides in.
   const delay=outgoing?0:HUDHUD_PHOTO_BRAND_DELAY_MS;
   timers.push(window.setTimeout(()=>{
    if(!live)return;
    setVisible(true);
    timers.push(window.setTimeout(()=>{if(live)setFinished(true)},
     reduce?0:outgoing?0:HUDHUD_PHOTO_BRAND_MORPH_MS));
   },delay));
  };
  if(placementCache.has(key)){
   start(placementCache.get(key)||null);
   return()=>{live=false;abort.abort();timers.forEach(id=>window.clearTimeout(id))};
  }
  if(outgoing)return;
  // CORS-denying public sources are common with real Brave search results.
  // If pixel read is blocked, our SAME-ORIGIN, host-allowlisted server returns
  // ONLY the safe zone, never a copyrighted picture or stored photo.
  const askSourceVision=async()=>{
   if(!live||abort.signal.aborted)return;
   const scale=Math.min(1,1600/width,1600/height);
   const frame=Math.max(120,Math.round(width*scale))+"x"+
    Math.max(110,Math.round(height*scale));
   const params=new URLSearchParams({src,fit:currentFit,frame});
   let result:HudHudBrandPlacement|null=null;
   try{
    const answer=await fetch("/api/hudhud/photo-brand-zone?"+params.toString(),{
     method:"GET",signal:abort.signal,cache:"no-store"
    });
    if(!answer.ok){if(live)save(key,null);return}
    const payload=await answer.json() as {placement?:unknown};
    const candidate=payload.placement as Partial<HudHudBrandPlacement>|null|undefined;
    if(candidate&&
      (candidate.zone==="top-right"||candidate.zone==="bottom-right")&&
      (candidate.tone==="dark"||candidate.tone==="light")&&
      typeof candidate.confidence==="number"&&Number.isFinite(candidate.confidence)&&
      candidate.confidence>=.47&&candidate.confidence<=1){
     result={zone:candidate.zone,tone:candidate.tone,confidence:candidate.confidence};
    }
   }catch{/* Canceled/offline/server failed: original image stays untouched. */}
   if(!live||abort.signal.aborted)return;
   save(key,result);start(result);
  };
  const img=new window.Image();
  img.crossOrigin="anonymous";
  img.referrerPolicy="no-referrer";
  img.decoding="async";
  img.onload=()=>{
   if(!live)return;
   // Decoding waits for real pixels instead of inferring empty space from
   // filenames or full transcripts. This is safe for iOS Safari.
   const decode=typeof img.decode==="function"?img.decode().catch(()=>{}):Promise.resolve();
   void decode.then(()=>{
    if(!live)return;
    let zone:HudHudBrandPlacement|null=null;
    try{zone=analyzePhoto(img,frame,currentFit)}
    catch{void askSourceVision();return}
    save(key,zone);
    start(zone);
   });
  };
  img.onerror=()=>{if(live)void askSourceVision()};
  img.src=src;
  return()=>{live=false;abort.abort();img.onload=null;img.onerror=null;
   timers.forEach(id=>window.clearTimeout(id))};
 },[src,fit,outgoing,enabled]);
 return <><span ref={layer} className="hpbProbe" aria-hidden="true"/>
 {src&&enabled&&placement&&visible&&<span className={"hpbSignature"+(finished?" hpbFinal":"")+
   (outgoing?" hpbOutgoing":"")} data-zone={placement.zone} data-tone={placement.tone}
   aria-hidden="true">
   <span className="hpbBrandBody">
    <span className="hpbOneWord">One{"\u00a0"}</span>
    <span className="hpbOneDigit">1</span>
    <span className="hpbMuslim">Muslim</span>
    <span className="hpbDomain"><span className="hpbCom">.com</span><span className="hpbLive">.Live</span></span>
   </span>
  </span>}</>;
}
