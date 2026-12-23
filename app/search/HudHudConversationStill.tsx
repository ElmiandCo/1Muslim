"use client";
import {useEffect,useState} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {hudHudConversationVisualQueryAllowed,hudHudConversationVisualCaptionMatches} from "../lib/hudhud-conversation-visual.mjs";
import {hudHudFamilyPhotoMetadataAllowed,hudHudPhotoIsSuitableDisplayFormat} from "../lib/hudhud-family-visual-safety";
import {decodeHomePhoto} from "../lib/hudhud-rendered-photo";
import {safeGalleryUrl} from "./search-home-gallery-data";
import {prefetchHudHudConversationStill} from "./useHudHudTopicImages";
import {UnsplashPhotoCredit} from "../components/UnsplashPhotoCredit";
import "./hudhud-conversation-still.css";
/** Optional single frame; does not own speech, slides or microphone. */
export default function HudHudConversationStill({subject}:{subject:string}){
 const [photo,setPhoto]=useState<HudHudImage|null>(null),[ready,setReady]=useState(false);
 useEffect(()=>{
  if(!hudHudConversationVisualQueryAllowed(subject)||document.hidden||(navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData)return;
  const controller=new AbortController();
  void prefetchHudHudConversationStill(subject,controller.signal).then(images=>{
   if(controller.signal.aborted)return;
   const match=images.find(item=>hudHudConversationVisualCaptionMatches(subject,item.title)&&hudHudFamilyPhotoMetadataAllowed(item)&&hudHudPhotoIsSuitableDisplayFormat(item,subject)&&Boolean(safeGalleryUrl(item.imageUrl)&&safeGalleryUrl(item.pageUrl)));
   if(match)setPhoto(match);
  }).catch(()=>{});
  return()=>controller.abort();
 },[subject]);
 const src=safeGalleryUrl(photo?.imageUrl),sourceUrl=safeGalleryUrl(photo?.pageUrl);
 if(!photo||!src||!sourceUrl)return null;
 return <figure className="hhConversationStill" data-ready={ready?"true":"false"} aria-hidden={!ready}>
  <img src={src} alt={photo.title||"Related photograph"} decoding="async" referrerPolicy="no-referrer" onLoad={async event=>{const image=event.currentTarget;const ok=await decodeHomePhoto(image,src);if(!image.isConnected)return;if(ok)setReady(true);else setPhoto(null)}} onError={()=>setPhoto(null)}/>
  {ready&&<figcaption><a href={sourceUrl} target="_blank" rel="noopener noreferrer" onClick={event=>event.stopPropagation()}>{photo.attribution||photo.source||"Image source"}</a><UnsplashPhotoCredit photo={photo}/></figcaption>}
 </figure>;
}
