"use client";

import {topicalTitle} from "../lib/hudhud-continuity";
import {actTopic,currentActResult} from "../lib/hudhud-act-first";
import {useCallback,useEffect,useRef,useState} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {historicalImageEvidence} from "../lib/hudhud-home-media";
import {visualLock,visualEvidence} from "../lib/hudhud-open-visual-intent";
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
 liveTranscript,question,enabled,publicLabel=""
}:{liveTranscript:string;question:string;enabled:boolean;publicLabel?:string}){
 // Ordinary spoken public subjects should enter the same verified, cached photo lane\n // as explicit image commands; never forward the full transcript to providers.\n const interim=publicLabel?actTopic(publicLabel):actTopic(liveTranscript)||hudHudLivePhotoSubject(liveTranscript);
 const requested=actTopic(question)||hudHudLivePhotoSubject(question);
 const committed=requested?(visualLock(question)||requested):null;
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
 const candidate=enabled?(publicLabel||liveTranscript.trim()?interim:committed||
  (previousQuestion.current===question?carry:null)):null;
 // The 25 prophets and scripture never enter the speculative photo lane.
 // Their dedicated calligraphy/verified reader retains its own timing.
 const subject=candidate&&!hudHudProphetVisual(candidate)&&
  !hudHudRequestedVerseKey(candidate)&&
  !/\b(?:qur['’]?an|quran|koran|ayah|surah?)\b/i.test(candidate)?candidate:null;
 const lastVisiblePhoto=useRef<{subject:string;src:string}>({subject:"",src:""});
 const [active,setActive]=useState<{subject:string;photo:HudHudImage}|null>(null);
 const [hold,setHold]=useState<{subject:string;url:string}|null>(null);
 const onPhotoLoaded=useCallback((url:string)=>{
  // Only hold a decoded, approved asset for this exact same subject.
  if(subject&&active?.subject===subject&&url&&
    (active.photo.imageUrl===url||active.photo.thumbnailUrl===url))
   lastVisiblePhoto.current={subject,src:url};
 },[subject,active]);
 useEffect(()=>{
  if(!subject||!enabled||document.hidden){
   setActive(null);setHold(null);return;
  }
  let canceled=false;
  const controller=new AbortController();
  setActive(previous=>previous?.subject===subject?previous:null);
  const held=lastVisiblePhoto.current;
  if(held.subject===subject)setHold({subject,url:held.src});
  else setHold(null);
  void prefetchHudHudTopicPhotos(subject,controller.signal).then(async found=>{
    if(canceled||document.hidden)return;
    const person=hudHudPublicPersonMention("Show me photos of "+subject);
    const candidates=found.filter(photo=>{
     const src=safeGalleryUrl(photo.imageUrl)||safeGalleryUrl(photo.thumbnailUrl);
     if(!src||!safeGalleryUrl(photo.pageUrl)||!photo.title?.trim()||
      !hudHudFamilyPhotoMetadataAllowed(photo)||
      !hudHudPhotoIsSuitableDisplayFormat(photo,subject))return false;
     if(!topicalTitle(photo.title,subject)||historicalImageEvidence(photo.title,subject)===false)return false;
     const compound=visualLock(subject);
     if(compound)return visualEvidence(photo.title,compound);
     if(publicLabel)return visualEvidence(photo.title,subject);
     return person?hudHudPublicPersonCaptionMatches(photo.title,person):
      hudHudPhotoIsRelevant(photo.title,subject,"");
    });
    // At most two already-approved assets decode concurrently. A slow
    // first result must not block a ready relevant alternative. Preserve
    // ranked batch order, four-candidate ceiling and upstream checks.
    const decodeBatch=async(batch:HudHudImage[])=>{
     if(canceled||document.hidden||controller.signal.aborted)return null;
     const batchController=new AbortController();
     const stopBatch=()=>batchController.abort();
     controller.signal.addEventListener("abort",stopBatch,{once:true});
     try{
      return await Promise.any(batch.map(async candidate=>{
       const src=safeGalleryUrl(candidate.imageUrl)||safeGalleryUrl(candidate.thumbnailUrl);
       if(!src||batchController.signal.aborted)throw Error("Image unavailable");
       const good=await new Promise<boolean>(resolve=>{
        const img=new Image();
        let done=false;
        const finish=(ok:boolean)=>{
         if(done)return;
         done=true;
         clearTimeout(timeout);batchController.signal.removeEventListener("abort",cancel);
         img.onload=null;img.onerror=null;
         if(!ok)img.removeAttribute("src");
         resolve(ok);
        };
        const cancel=()=>finish(false);
        const timeout=setTimeout(cancel,1800);
        batchController.signal.addEventListener("abort",cancel,{once:true});
        img.onload=async()=>{
         try{if(img.decode)await img.decode();finish(!batchController.signal.aborted&&img.naturalWidth>0&&img.naturalHeight>0)}
         catch{finish(false)}
        };
        img.onerror=cancel;img.referrerPolicy="no-referrer";img.src=src;
       });
       if(!good)throw Error("Image not decoded");
       return candidate;
      })).catch(()=>null);
     }finally{
      // Stop pending losers immediately, including a stalled decode.
      stopBatch();controller.signal.removeEventListener("abort",stopBatch);
     }
    };
    const queue:HudHudImage[]=[];
    let winner:HudHudImage|null=null;
    for(const approved of candidates.slice(0,4)){
     queue.push(approved);
     if(queue.length===2){
      winner=await decodeBatch(queue.splice(0));
      if(winner||canceled||document.hidden||controller.signal.aborted)break;
     }
    }
    const approved=winner??(queue.length?await decodeBatch(queue):null);
    if(approved&&!canceled&&!document.hidden&&currentActResult(subject,publicLabel||subject,controller.signal)){
     setActive({subject,photo:approved});
    }
  }).catch(()=>{/* No verified result leaves the new subject neutral. */});
  return()=>{canceled=true;controller.abort()};
 },[subject,enabled,publicLabel]);
 return {
  subject,
  photo:active?.subject===subject?active.photo:null,
  holdUrl:hold?.subject===subject?hold.url:"",
  onPhotoLoaded
 };
}
