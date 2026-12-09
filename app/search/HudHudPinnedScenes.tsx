"use client";
import {useEffect,useState} from "react";
import {hudHudConversationNeedsNoWebPhotos,hudHudFamilyPhotoMetadataAllowed,hudHudPhotoIsSuitableDisplayFormat} from "../lib/hudhud-family-visual-safety";
import {hudHudProphetVisual} from "../lib/hudhud-prophet-visual";
import {visualEvidence} from "../lib/hudhud-open-visual-intent";
import {type PaneItem,type PanePair} from "../lib/hudhud-pane-request";
import {safeGalleryUrl} from "./search-home-gallery-data";
import {prefetchHudHudTopicPhotos} from "./useHudHudTopicImages";

type Photo={src:string;title:string;page:string;credit:string};
function Scene({item}:{item:PaneItem}){
 const [photo,setPhoto]=useState<Photo|null>(null);
 const [missing,setMissing]=useState(false);
 useEffect(()=>{
  if(item.color)return;
  const subject=item.name;
  if(hudHudProphetVisual(subject,"",-1)||hudHudConversationNeedsNoWebPhotos(subject)){setMissing(true);return}
  const controller=new AbortController(),{signal}=controller;
  void (async()=>{
   try{
    const images=await prefetchHudHudTopicPhotos(subject,signal);
    for(const image of images.slice(0,12)){
     if(signal.aborted)return;
     const page=safeGalleryUrl(image.pageUrl);
     const src=safeGalleryUrl(image.imageUrl)||safeGalleryUrl(image.thumbnailUrl);
     if(!page||!src||!visualEvidence(image.title,subject)||
       !hudHudFamilyPhotoMetadataAllowed(image)||!hudHudPhotoIsSuitableDisplayFormat(image,subject))continue;
     const candidate=new Image();
     candidate.referrerPolicy="no-referrer";
     candidate.src=src;
     try{await candidate.decode()}catch{continue}
     if(signal.aborted)return;
     if(!candidate.naturalWidth)continue;
     setPhoto({src,title:image.title,page,credit:image.attribution||image.source||"Source"});
     return;
    }
   }catch{/* Keep unverified images off the stage. */}
   if(!signal.aborted)setMissing(true);
  })();
  return()=>controller.abort();
 },[item.name,item.color]);
 return <>
  <div className="hhPinnedArt" role="img" aria-label={photo?.title||item.name} style={{backgroundColor:item.color}}>
   {photo?<img alt="" src={photo.src} referrerPolicy="no-referrer" draggable={false}/>:
    !item.color&&<span role="status">{missing?"No verified photo of ":"Finding "}{item.name}{missing?"":"…"}</span>}
  </div>
  {photo&&<a href={photo.page} target="_blank" rel="noopener noreferrer" title={photo.title}>{photo.credit} ↗</a>}
 </>;
}
export default function HudHudPinnedScenes({pair,clear}:{pair:PanePair;clear:()=>void}){
 return <>
  <section className="hhPinPrimary" aria-label="First pinned visual"><Scene key={pair.top.name} item={pair.top}/></section>
  <section className="hhPinSecondary" aria-label="Second pinned visual"><Scene key={pair.bottom.name} item={pair.bottom}/></section>
  <button type="button" className="hhClearPins" onClick={clear} aria-label="Remove both pinned visuals">×</button>
 </>;
}
