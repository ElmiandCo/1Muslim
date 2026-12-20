"use client";

import {useEffect,useMemo,useRef,useState} from "react";
import {creditUrl,needsVisibleCredit,type CreditPhoto} from "../lib/hudhud-slide-entry";
import {UnsplashPhotoCredit} from "../components/UnsplashPhotoCredit";

export type NarrationPhoto=CreditPhoto&{src:string;sceneIndex:number};
const CYCLE_MS=4000;

/** The upper presenter owns the approved photo list and actual voice clock.
 * This decorative reel never searches, changes slides or plays narration. */
export default function HudHudNarrationBackdrop({photos,sceneIndex}:{photos:readonly NarrationPhoto[];sceneIndex:number}){
 const candidates=useMemo(()=>{
  const seen=new Set<string>();
  return photos.filter(photo=>photo.sceneIndex===sceneIndex&&!seen.has(photo.src)&&!!seen.add(photo.src));
 },[photos,sceneIndex]);
 const [frame,setFrame]=useState<{photo:NarrationPhoto;key:number;still:boolean;scope:readonly NarrationPhoto[]}|null>(null);
 const serial=useRef(0);
 useEffect(()=>{
  let stopped=false,timer=0,loadTimer=0,pending:HTMLImageElement|null=null,generation=0;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  const stop=()=>{generation++;clearTimeout(timer);clearTimeout(loadTimer);if(pending){pending.onload=null;pending.onerror=null;pending.removeAttribute("src");pending=null}if(!stopped)setFrame(null)};
  const start=()=>{
   stop();if(stopped||document.hidden||!candidates.length)return;
   const run=generation;
   let next=0,failures=0;
   const advance=()=>{
    if(stopped||run!==generation||document.hidden||failures>=candidates.length)return;
    const photo=candidates[next];next=(next+1)%candidates.length;
    const img=new Image();pending=img;
    const done=(ok:boolean)=>{
     if(stopped||run!==generation||pending!==img)return;
     clearTimeout(loadTimer);img.onload=null;img.onerror=null;pending=null;
     if(!ok){img.removeAttribute("src");failures++;advance();return}
     failures=0;
     setFrame({photo,key:++serial.current,still:reduced.matches,scope:candidates});
     if(!reduced.matches)timer=window.setTimeout(advance,CYCLE_MS);
    };
    img.referrerPolicy="no-referrer";
    img.onload=()=>{
     img.onload=null;
     // A successful network load is not decoded-media readiness. Keep the
     // existing timeout active through decode and reject obsolete completions.
     if(typeof img.decode!=="function"){done(false);return}
     try{void img.decode().then(()=>done(img.naturalWidth>0&&img.naturalHeight>0),()=>done(false))}catch{done(false)}
    };img.onerror=()=>done(false);
    loadTimer=window.setTimeout(()=>done(false),5000);
    img.src=photo.src;
   };
   advance();
  };
  start();document.addEventListener("visibilitychange",start);reduced.addEventListener("change",start);
  return()=>{stopped=true;stop();document.removeEventListener("visibilitychange",start);reduced.removeEventListener("change",start)};
 },[candidates]);
 // Render-time scope guard prevents one stale paint before effect cleanup.
 if(!frame||frame.scope!==candidates)return null;
 const photo=frame.photo,source=creditUrl(photo.pageUrl),license=creditUrl(photo.licenseUrl);
 return <>
  <div className="hhNarrationBackdrop" aria-hidden="true"><img key={frame.key} data-still={frame.still} src={photo.src} alt="" draggable={false} referrerPolicy="no-referrer" onError={()=>setFrame(previous=>previous?.key===frame.key?null:previous)}/></div>
  {photo.photographerUrl?<div className="hhNarrationBackdropCredit"><UnsplashPhotoCredit photo={photo}/></div>:needsVisibleCredit(photo)?<div className="hhNarrationBackdropCredit">
   {source?<a href={source} target="_blank" rel="noopener noreferrer">{photo.source||"Image source"}</a>:photo.source||"Image source"}
   {photo.attribution&&<> · {photo.attribution}</>}{license?<> · <a href={license} target="_blank" rel="noopener noreferrer">{photo.license||"License"}</a></>:photo.license&&<> · {photo.license}</>}
  </div>:null}
 </>;
}
