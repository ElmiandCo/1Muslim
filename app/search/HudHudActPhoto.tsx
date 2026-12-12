"use client";
import {useEffect,useLayoutEffect,useState} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {UnsplashPhotoCredit} from "../components/UnsplashPhotoCredit";
import {ACT_FADE_MS,STABLE_MS,canCarryPhoto,canDisplayActPhoto} from "../lib/hudhud-act-first";
import {safeGalleryUrl} from "./search-home-gallery-data";
import {useHudHudLiveVoicePhotos} from "./useHudHudLiveVoicePhotos";

type Frame={src:string;subject:string;photo:HudHudImage};

// This component receives public labels only. It never starts recognition or submits an AI turn.
export default function HudHudActPhoto({topic,settled,ready,bridge}:{
 topic:string;settled:boolean;ready:boolean;bridge:boolean;
}){
 const [stable,setStable]=useState("");
 const [frames,setFrames]=useState<Frame[]>([]);
 const [released,setReleased]=useState("");
 useLayoutEffect(()=>{
  if(!topic){setStable("");return}
  if(settled){setStable(topic);return}
  const timer=window.setTimeout(()=>setStable(topic),STABLE_MS);
  return()=>clearTimeout(timer);
 },[topic,settled]);
 // Don't debounce cancellation. A changed subject invalidates the request on this render.
 const publicLabel=topic===stable?stable:"";
 const {photo,subject}=useHudHudLiveVoicePhotos({
  liveTranscript:"",question:"",publicLabel,enabled:!!publicLabel&&!ready&&!released
 });
 useLayoutEffect(()=>{
  if(!topic&&!bridge){setFrames([]);setReleased("");return}
  if(!topic)return;
  setReleased("");
  setFrames(previous=>previous.filter(frame=>canCarryPhoto(frame.subject,topic)));
 },[topic,bridge,settled]);
 useEffect(()=>{
  if(!bridge)return;
  // Recognizers can clear the caption one tick before the settled request is installed.
  const timer=window.setTimeout(()=>setFrames([]),400);
  return()=>clearTimeout(timer);
 },[bridge]);
 useLayoutEffect(()=>{
  if(!photo||!subject||subject!==topic||ready)return;
  const src=safeGalleryUrl(photo.imageUrl)||safeGalleryUrl(photo.thumbnailUrl);
  if(!src)return;
  const next={src,photo,subject};
  setFrames(old=>old.at(-1)?.src===src?[next]:[...old.slice(-1),next]);
 },[photo,subject,topic,ready]);
 // Filter on the render path as well as in the layout effect: even a bridge
 // or a pending crossfade must not paint a frame from another subject.
 const visibleFrames=frames.filter(frame=>canDisplayActPhoto(frame.subject,topic,bridge));
 const current=visibleFrames.at(-1);
 const release=!!current&&ready&&settled&&current.subject===topic;
 useEffect(()=>{
  if(!current||(!release&&visibleFrames.length<2))return;
  const timer=window.setTimeout(()=>{
   if(release)setReleased(current.src);
   else setFrames([current]);
  },matchMedia("(prefers-reduced-motion: reduce)").matches?0:ACT_FADE_MS);
  return()=>clearTimeout(timer);
 },[release,current,visibleFrames.length]);
 if(!current||current.src===released)return null;
 const link=safeGalleryUrl(current.photo.pageUrl);
 return <div className="hhActPhoto" data-release={release}>
  {visibleFrames.map(frame=><img key={frame.src} src={frame.src} referrerPolicy="no-referrer"
   alt={frame===current?frame.photo.title:""} onError={()=>setFrames(old=>old.filter(f=>f.src!==frame.src))}/>)}
  {current.photo.photographerUrl?<UnsplashPhotoCredit photo={current.photo} overlay/>:
   link&&<a href={link} target="_blank" rel="noreferrer noopener">{current.photo.source||"Image source"}</a>}
 </div>;
}
