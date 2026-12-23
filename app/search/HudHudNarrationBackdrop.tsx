"use client";

import {useLayoutEffect,useMemo,useRef,useState} from "react";
import {creditUrl,needsVisibleCredit,type CreditPhoto} from "../lib/hudhud-slide-entry";
import {UnsplashPhotoCredit} from "../components/UnsplashPhotoCredit";

export type NarrationPhoto=CreditPhoto&{src:string;sceneIndex:number};
/** Keep one approved, decoded picture behind the current explanation.
 * This decorative layer never searches, rotates, advances scenes or plays audio. */
export default function HudHudNarrationBackdrop({photos,sceneIndex}:{photos:readonly NarrationPhoto[];sceneIndex:number}){
 const candidates=useMemo(()=>{
  const seen=new Set<string>();
  return photos.filter(photo=>photo.sceneIndex===sceneIndex&&!seen.has(photo.src)&&!!seen.add(photo.src));
 },[photos,sceneIndex]);
 const scopeKey=JSON.stringify([sceneIndex,candidates.map(photo=>photo.src)]);
 const [frame,setFrame]=useState<{sceneIndex:number;src:string}|null>(null);
 const [renderFailures,setRenderFailures]=useState<{scope:string;urls:string[]}|null>(null);
 const currentScope=useRef(scopeKey);
 const leadByScene=useRef(new Map<number,string>());
 // Keep a decoded asset on metadata refresh or candidate additions, but
 // never paint it outside its current approved scene/asset list.
 const photo=frame?.sceneIndex===sceneIndex?
  candidates.find(candidate=>candidate.src===frame.src&&
   !(renderFailures?.scope===scopeKey&&renderFailures.urls.includes(candidate.src)))||null:null;
 const visibleSrc=photo?.src||"";
 useLayoutEffect(()=>{
  currentScope.current=scopeKey;
  if(visibleSrc)return;
  setFrame(previous=>previous?null:previous);
  const [,sources]=JSON.parse(scopeKey) as [number,string[]];
  // Revisit the same approved lead, not a new choice after browsing/reorder.
  const remembered=leadByScene.current.get(sceneIndex);
  const rememberedIndex=remembered?sources.indexOf(remembered):-1;
  if(rememberedIndex>0)sources.unshift(...sources.splice(rememberedIndex,1));
  const failed=new Set(renderFailures?.scope===scopeKey?renderFailures.urls:[]);
  let stopped=false,loadTimer=0,pending:HTMLImageElement|null=null,generation=0;
  const stop=()=>{generation++;clearTimeout(loadTimer);if(pending){pending.onload=null;pending.onerror=null;pending.removeAttribute("src");pending=null}};
  const start=()=>{
   stop();if(stopped||document.hidden)return;
   const run=generation;
   let next=0;
   const advance=()=>{
    if(stopped||run!==generation||document.hidden)return;
    while(next<sources.length&&failed.has(sources[next]))next++;
    const src=sources[next++];if(!src)return;
    const img=new Image();pending=img;
    const done=(ok:boolean)=>{
     if(stopped||run!==generation||pending!==img)return;
     clearTimeout(loadTimer);img.onload=null;img.onerror=null;pending=null;
     if(!ok){img.removeAttribute("src");advance();return}
     // Stop on the first decoded approved candidate. No timed replacement.
     leadByScene.current.set(sceneIndex,src);
     if(leadByScene.current.size>64){const oldest=leadByScene.current.keys().next().value;if(oldest!==undefined)leadByScene.current.delete(oldest)}
     setFrame({sceneIndex,src});
    };
    img.referrerPolicy="no-referrer";
    img.onload=()=>{
     img.onload=null;
     if(typeof img.decode!=="function"){done(false);return}
     try{void img.decode().then(()=>done(img.naturalWidth>0&&img.naturalHeight>0),()=>done(false))}catch{done(false)}
    };img.onerror=()=>done(false);
    loadTimer=window.setTimeout(()=>done(false),5000);
    img.src=src;
   };
   advance();
  };
  start();document.addEventListener("visibilitychange",start);
  return()=>{stopped=true;stop();document.removeEventListener("visibilitychange",start)};
 },[scopeKey,sceneIndex,visibleSrc,renderFailures]);
 if(!photo)return null;
 const source=creditUrl(photo.pageUrl),license=creditUrl(photo.licenseUrl);
 return <>
  <div className="hhNarrationBackdrop" aria-hidden="true"><img key={photo.src} data-still={true} src={photo.src} alt="" draggable={false} referrerPolicy="no-referrer" onError={event=>{
   if(!event.currentTarget.isConnected||currentScope.current!==scopeKey)return;
   if(leadByScene.current.get(sceneIndex)===photo.src)leadByScene.current.delete(sceneIndex);
   setRenderFailures(previous=>({scope:scopeKey,urls:[...new Set([...(previous?.scope===scopeKey?previous.urls:[]),photo.src])]}));
   setFrame(previous=>previous?.sceneIndex===sceneIndex&&previous.src===photo.src?null:previous);
  }}/></div>
  {photo.photographerUrl?<div className="hhNarrationBackdropCredit"><UnsplashPhotoCredit photo={photo}/></div>:needsVisibleCredit(photo)?<div className="hhNarrationBackdropCredit">
   {source?<a href={source} target="_blank" rel="noopener noreferrer">{photo.source||"Image source"}</a>:photo.source||"Image source"}
   {photo.attribution&&<> · {photo.attribution}</>}{license?<> · <a href={license} target="_blank" rel="noopener noreferrer">{photo.license||"License"}</a></>:photo.license&&<> · {photo.license}</>}
  </div>:null}
 </>;
}
