"use client";

import {useCallback,useEffect,useRef,useState} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {hudHudLivePhotoSubject} from "../lib/hudhud-live-photo-intent.mjs";
import {prefetchHudHudTopicPhotos} from "./useHudHudTopicImages";
import {hudHudPhotoIsRelevant} from "../lib/hudhud-media-relevance";
import {hudHudFamilyPhotoMetadataAllowed,hudHudPhotoIsSuitableDisplayFormat} from "../lib/hudhud-family-visual-safety.ts";
import {hudHudPublicPersonMention,hudHudPublicPersonCaptionMatches} from "../lib/hudhud-live-followup";
import {safeGalleryUrl} from "./search-home-gallery-data";
import {hudHudProphetVisual} from "../lib/hudhud-prophet-visual";
import {hudHudRequestedVerseKey} from "../lib/hudhud-quran-request";

/** Silent, source-checked photo fetch on an interim VOICE phrase, long before
 * speech fades or the conversational AI/search turn is submitted. Never owns
 * microphone, Search bar, pricing, page scroll, or the narration director.
 */
export function useHudHudLiveVoicePhotos({
 liveTranscript,question,enabled
}:{liveTranscript:string;question:string;enabled:boolean}){
 const interim=hudHudLivePhotoSubject(liveTranscript);
 const committed=hudHudLivePhotoSubject(question);
 const [carry,setCarry]=useState<string|null>(null);
 const previousQuestion=useRef(question);
 useEffect(()=>{
  if(!enabled){setCarry(null);return}
  if(interim){setCarry(interim);return}
  if(liveTranscript.trim()){setCarry(null);return}
  // A new finalized non-photo question abandons any previous visual subject.
  // A transient empty caption MUST NOT cancel an already-running fetch.
  if(previousQuestion.current!==question){
   previousQuestion.current=question;
   if(!committed)setCarry(null);
  }
 },[enabled,interim,liveTranscript,question,committed]);
 const candidate=enabled?(liveTranscript.trim()?interim:committed||carry):null;
 // The 25 prophets and scripture never enter the speculative photo lane.
 // Their dedicated calligraphy/verified reader retains its own timing.
 const subject=candidate&&!hudHudProphetVisual(candidate)&&
  !hudHudRequestedVerseKey(candidate)&&
  !/\b(?:qur['’]?an|quran|koran|ayah|surah?)\b/i.test(candidate)?candidate:null;
 const lastVisiblePhoto=useRef<{src:string}>({src:""});
 const [active,setActive]=useState<{subject:string;photo:HudHudImage}|null>(null);
 const [hold,setHold]=useState<{subject:string;url:string}|null>(null);
 const onPhotoLoaded=useCallback((url:string)=>{
  if(url&&lastVisiblePhoto.current.src!==url)
   lastVisiblePhoto.current={src:url};
 },[]);
 useEffect(()=>{
  if(!subject||!enabled||document.hidden){
   setActive(null);setHold(null);return;
  }
  let canceled=false;
  setActive(previous=>previous?.subject===subject?previous:null);
  const held=lastVisiblePhoto.current;
  setHold({subject,url:held.src});
  void prefetchHudHudTopicPhotos(subject).then(async found=>{
    if(canceled||document.hidden)return;
    const person=hudHudPublicPersonMention("Show me photos of "+subject);
    const approved=found.find(photo=>{
     const src=safeGalleryUrl(photo.imageUrl)||safeGalleryUrl(photo.thumbnailUrl);
     if(!src||!safeGalleryUrl(photo.pageUrl)||!photo.title?.trim()||
      !hudHudFamilyPhotoMetadataAllowed(photo)||
      !hudHudPhotoIsSuitableDisplayFormat(photo,subject))return false;
     return person?hudHudPublicPersonCaptionMatches(photo.title,person):
      hudHudPhotoIsRelevant(photo.title,subject,"");
    });
    if(!approved)return; // Never substitute an unrelated or unverified image.
    const src=safeGalleryUrl(approved.imageUrl)||safeGalleryUrl(approved.thumbnailUrl);
    if(!src)return;
    // Download quietly before the frame transition to prevent white flashes.
    try{
     await new Promise<void>((resolve,reject)=>{
      const img=new Image();img.onload=()=>resolve();
      img.onerror=()=>reject(new Error("Unable to load image"));img.src=src;
      if(img.complete&&img.naturalWidth>0)resolve();
     });
    }catch{return}
    if(canceled)return;
    // The decoded old frame survives until the new subject is ready.
    setActive({subject,photo:approved});
  }).catch(()=>{/* Keep the current frame if sources fail. */});
  return()=>{canceled=true};
 },[subject,enabled]);
 return {
  subject,
  photo:active?.subject===subject?active.photo:null,
  holdUrl:hold?.subject===subject?hold.url:"",
  onPhotoLoaded
 };
}
