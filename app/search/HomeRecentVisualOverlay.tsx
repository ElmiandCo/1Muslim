"use client";
import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import type {RecentSavedTopicVisual} from "./home-recent-visuals.mjs";

/** Show the exact saved photo(s) even if a later follow-up in the restored
 * chat was text-only. The authenticated member explicitly opened this topic.
 * No image search, generated picture, autoplay or remote provider request. */
export default function HomeRecentVisualOverlay({topic,night,onClose}:{
 topic:RecentSavedTopicVisual;night:boolean;onClose:()=>void;
}){
 const [mounted,setMounted]=useState(false);
 const [index,setIndex]=useState(0);
 const [broken,setBroken]=useState<string[]>([]);
 const dialog=useRef<HTMLDialogElement>(null);
 const close=useRef(onClose);close.current=onClose;
 useEffect(()=>{setMounted(true)},[]);
 useEffect(()=>{
  if(!mounted)return;
  const node=dialog.current;
  if(node&&!node.open)try{node.showModal()}catch{}
  const hide=()=>close.current();
  const visibility=()=>{if(document.hidden)hide()};
  window.addEventListener("pagehide",hide);
  document.addEventListener("visibilitychange",visibility);
  return()=>{if(node?.open)node.close();window.removeEventListener("pagehide",hide);
   document.removeEventListener("visibilitychange",visibility)};
 },[mounted,topic.id]);
 if(!mounted)return null;
 const current=topic.photos[index];
 if(!current)return null;
 return createPortal(<dialog ref={dialog} className="smhRecentVisualDialog" data-night={night}
  aria-labelledby="smhRecentVisualTitle"
  onCancel={event=>{event.preventDefault();onClose()}}
  onClick={event=>{if(event.target===event.currentTarget)onClose()}}>
  <div className="smhRecentVisualDialogInner">
   <header><h2 id="smhRecentVisualTitle">{topic.title}</h2>
    <button type="button" className="smhRecentVisualClose" aria-label="Close saved images" onClick={onClose}>×</button>
   </header>
   {broken.includes(current.imageUrl)?<p role="status">This saved image is no longer available.</p>:
    <img key={current.imageUrl} src={current.imageUrl} alt={current.title} referrerPolicy="no-referrer"
     decoding="async" onError={()=>setBroken(rows=>[...rows,current.imageUrl])}/>}
   <nav aria-label="Saved images from this topic">
    <button type="button" disabled={topic.photos.length<2} aria-label="Previous saved image"
     onClick={()=>setIndex(i=>(i+topic.photos.length-1)%topic.photos.length)}>‹</button>
    <span>{index+1} / {topic.photos.length}</span>
    <button type="button" disabled={topic.photos.length<2} aria-label="Next saved image"
     onClick={()=>setIndex(i=>(i+1)%topic.photos.length)}>›</button>
   </nav>
  </div>
 </dialog>,document.body);
}
