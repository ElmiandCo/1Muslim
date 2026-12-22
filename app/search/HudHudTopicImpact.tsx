"use client";
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type RefObject,type CSSProperties} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {requestHudHudTopicImpact} from "../components/hudhud-flight-binding";
import {UnsplashPhotoCredit} from "../components/UnsplashPhotoCredit";
import {safeGalleryUrl} from "./search-home-gallery-data";
import {prefetchHudHudTopicPhotos} from "./useHudHudTopicImages";
import {hudHudFamilyPhotoMetadataAllowed,hudHudPhotoIsSuitableDisplayFormat} from "../lib/hudhud-family-visual-safety.ts";
import {hudHudPhotoIsRelevant} from "../lib/hudhud-media-relevance";
import {historicalImageEvidence} from "../lib/hudhud-home-media";
import {visualEvidence,visualLock} from "../lib/hudhud-open-visual-intent";
import {matchesContext} from "../lib/hudhud-visual-training";
import {decodeHomePhoto} from "../lib/hudhud-rendered-photo";
import {reconcileTopicPhotoMetadata,rememberTopicPhotoRejections,selectTopicImpactPhoto,topicImpactSubjectKey,type ImpactPoint,type TopicPhotoOrigin} from "../lib/hudhud-topic-impact";
import "./hudhud-topic-impact.css";

type TopicLease={subjectKey:string;requestScope:string|number|undefined};
type TopicFrame={key:TopicLease;id:string;photo:HudHudImage;src:string;origin:TopicPhotoOrigin;phase:"decoding"|"flight"|"shown";point?:ImpactPoint};
let nextId=0;
const photoSrc=(photo:HudHudImage)=>safeGalleryUrl(photo.imageUrl)||safeGalleryUrl(photo.thumbnailUrl);
const metadataFields=["title","imageUrl","thumbnailUrl","pageUrl","source","width","height","attribution","photographerUrl","downloadLocation","preferredVisual"] as const;
const sameMetadata=(a:HudHudImage,b:HudHudImage)=>metadataFields.every(key=>a[key]===b[key]);
function suitable(photo:HudHudImage,subject:string){
 const src=safeGalleryUrl(photo.imageUrl)||safeGalleryUrl(photo.thumbnailUrl);
 const locked=visualLock(subject);
 return !!(src&&safeGalleryUrl(photo.pageUrl)&&photo.title?.trim()&&hudHudFamilyPhotoMetadataAllowed(photo)&&
  hudHudPhotoIsSuitableDisplayFormat(photo,subject)&&historicalImageEvidence(photo.title,subject)!==false&&
  matchesContext(photo.title,subject)&&(locked?visualEvidence(photo.title,locked):hudHudPhotoIsRelevant(photo.title,subject,"")));
}
/** Topic identity, not narration offsets or source arrivals, owns the first
 * image. A correction or explicit source rejection invalidates the lease. */
export function useHudHudTopicImpact({root,subject,enabled,photos,requestScope,authoritativeRejectedUrls=[]}:{root:RefObject<HTMLDivElement|null>;subject:string;enabled:boolean;photos:HudHudImage[];requestScope?:string|number;authoritativeRejectedUrls?:readonly string[]}){
 const subjectKey=enabled?topicImpactSubjectKey(subject):"";
 // Each activation is a separate lease, even when returning to the same subject.
 // The shared stage may additionally supply its actual request/cue generation.
 const key=useMemo<TopicLease|null>(()=>subjectKey?{subjectKey,requestScope}:null,[subjectKey,requestScope]);
 const [lookup,setLookup]=useState<{key:TopicLease;photos:HudHudImage[]}|null>(null);
 const [frame,setFrame]=useState<TopicFrame|null>(null);
 const [rejected,setRejected]=useState<{key:TopicLease|null;urls:string[]}>({key:null,urls:[]});
 const [homeRejections,setHomeRejections]=useState<{key:TopicLease;urls:readonly string[]}|null>(null);
 const [notice,setNotice]=useState("");
 const [unavailable,setUnavailable]=useState<TopicLease|null>(null);
 const image=useRef<HTMLImageElement>(null);
 const active=!!key&&unavailable!==key;
 const activeKey=useRef<TopicLease|null>(null);activeKey.current=active?key:null;
 const current=active&&frame?.key===key?frame:null;
 // A fixed public subject uses the shared verified provider cache, including
 // Google Images via Serper. Never send interim free-form speech.
 useEffect(()=>{
  if(!active||!key)return;
  const ctrl=new AbortController();
  const timer=window.setTimeout(()=>{
   if(document.hidden||ctrl.signal.aborted)return;
   void prefetchHudHudTopicPhotos(subject,ctrl.signal).then(found=>{
    if(!ctrl.signal.aborted&&activeKey.current===key)setLookup({key,photos:found});
   }).catch(()=>{if(!ctrl.signal.aborted&&activeKey.current===key)setLookup({key,photos:[]})});
  },180);
  return()=>{clearTimeout(timer);ctrl.abort()};
 },[key,subject,active]);
 useLayoutEffect(()=>{
  if(!active||!key){if(frame)setFrame(null);return}
  const previous=homeRejections?.key===key?homeRejections.urls:[];
  const observed=rememberTopicPhotoRejections(previous,photos,photoSrc,p=>suitable(p,subject),authoritativeRejectedUrls);
  if(!observed){activeKey.current=null;setUnavailable(key);return}
  if(observed!==previous)setHomeRejections({key,urls:observed});
  const blocked=[...(rejected.key===key?rejected.urls:[]),...observed];
  const prefetched=lookup?.key===key?lookup.photos:[];
  if(current){
   const revision=reconcileTopicPhotoMetadata(current.photo,current.src,current.origin,photos,prefetched,photoSrc,p=>suitable(p,subject),blocked);
   if(revision.action==="reject"){fail(current.id,current.src);return}
   if(revision.action==="correct"&&(revision.origin!==current.origin||!sameMetadata(current.photo,revision.photo))){
    setFrame(old=>old?.id===current.id?{...old,photo:revision.photo,origin:revision.origin}:old);
   }
   return;
  }
  if(frame&&frame.key!==key)setFrame(null);
  const selected=selectTopicImpactPhoto(photos,prefetched,photoSrc,p=>suitable(p,subject),p=>!!p.preferredVisual,blocked);
  if(selected)setFrame({key,id:"topic-"+(++nextId),...selected,phase:"decoding"});
 },[key,subject,current,frame,lookup,photos,rejected,homeRejections,active,authoritativeRejectedUrls]);
 const fail=(id:string,src:string)=>{
  if(!key||activeKey.current!==key)return;
  setRejected(old=>({key,urls:[...(old.key===key?old.urls:[]),src].slice(-40)}));
  setFrame(old=>old?.id===id?null:old);
 };
 useLayoutEffect(()=>{
  if(!current||current.phase!=="decoding")return;
  const node=image.current;
  if(!node)return;
  let canceled=false,started=false;
  const decode=async()=>{
   if(started)return;started=true;
   const ok=await decodeHomePhoto(node,current.src);
   if(canceled||activeKey.current!==key||image.current!==node)return;
   if(!ok){fail(current.id,current.src);return}
   setFrame(old=>old?.id===current.id?{...old,phase:"flight"}:old);
  };
  const error=()=>{if(!canceled)fail(current.id,current.src)};
  node.addEventListener("load",decode);node.addEventListener("error",error);
  if(node.complete){if(node.naturalWidth>0)void decode();else error()}
  const timer=window.setTimeout(()=>{if(!canceled&&!started)error()},9000);
  return()=>{canceled=true;clearTimeout(timer);node.removeEventListener("load",decode);node.removeEventListener("error",error)};
 },[key,current?.id,current?.phase]);
 useLayoutEffect(()=>{
  if(!current||current.phase!=="flight"||!root.current)return;
  const host=root.current,id=current.id;
  return requestHudHudTopicImpact(host,id,point=>{
   if(activeKey.current!==key)return;
   setFrame(old=>old?.id===id&&old.phase==="flight"?{...old,phase:"shown",point}:old);
  });
 },[key,current?.id,current?.phase,root]);
 // Bound the whole image acquisition interval, not each individual candidate.
 // Successful decoding releases the deadline so an intentional orb grab is not timed out.
 const waiting=!current||current.phase==="decoding";
 useLayoutEffect(()=>{
  if(!active||!key||!waiting)return;
  const timeout=window.setTimeout(()=>{
   if(activeKey.current!==key)return;
   activeKey.current=null;
   setUnavailable(key);
  },12000);
  return()=>clearTimeout(timeout);
 },[key,active,waiting]);
 useEffect(()=>{
  if(!current)return;
  const reject=(event:Event)=>{
   const src=(event as CustomEvent<string>).detail;
   if(src===current.src||src===current.photo.imageUrl||src===current.photo.thumbnailUrl)fail(current.id,current.src);
  };
  window.addEventListener("hudhud:reject-visible",reject);
  return()=>window.removeEventListener("hudhud:reject-visible",reject);
 },[current?.id,current?.src,current?.photo.imageUrl,current?.photo.thumbnailUrl,key]);
 const [claimAttempted,setClaimAttempted]=useState(false);
 useEffect(()=>{
  if(current?.phase!=="shown"||claimAttempted||document.hidden||location.hostname!=="1muslim.live")return;
  setClaimAttempted(true);
  void fetch("/api/hudhud/topic-impact-notice",{method:"POST",cache:"no-store",credentials:"same-origin"})
   .then(async r=>r.ok?await r.json():null).then(result=>{
    if(typeof result?.notice==="string")setNotice(result.notice);
   }).catch(()=>{/* No local repeat or guessed global claim. */});
 },[current?.phase,claimAttempted]);
 const shown=current?.phase==="shown";
 const style=current?.point?{"--hh-impact-x":(current.point.x*100)+"%","--hh-impact-y":(current.point.y*100)+"%"} as CSSProperties:undefined;
 const stage=active?<div className="hhTopicImpactStage" data-phase={current?.phase||"waiting"} style={style}>
  {current&&<img ref={image} key={current.id} src={current.src} data-home-photo="" data-ready={shown?"true":"false"}
   alt={shown?current.photo.title:""} aria-hidden={!shown} decoding="async" fetchPriority="high" referrerPolicy="no-referrer"/>}
  {shown&&<><span className="hhTopicImpactPulse" aria-hidden="true"/><span className="hhTopicImpactBird" aria-hidden="true"><img src="/assets/hudhud-logo.PNG" alt=""/></span>
   <div className="hhTopicImpactCredit">{current.photo.photographerUrl?<UnsplashPhotoCredit photo={current.photo}/>:<a href={current.photo.pageUrl} target="_blank" rel="noreferrer noopener" aria-label={"Image source: "+current.photo.source}>Source ↗</a>}</div></>}
 </div>:key&&unavailable===key?<span className="sr-only" role="status">No verified topic image available. Continuing presentation.</span>:null;
 return {active,stage,photo:shown?{...current.photo,imageUrl:current.src}:null,notice,clearNotice:()=>setNotice("")};
}
