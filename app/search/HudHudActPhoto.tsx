"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {UnsplashPhotoCredit} from "../components/UnsplashPhotoCredit";
import {ACT_FADE_MS,STABLE_MS,canCarryPhoto,canDisplayActPhoto} from "../lib/hudhud-act-first";
import {safeGalleryUrl} from "./search-home-gallery-data";
import {useHudHudLiveVoicePhotos} from "./useHudHudLiveVoicePhotos";

type Frame={id:number;src:string;subject:string;photo:HudHudImage;decoded:boolean;retained?:boolean};

// A preloaded URL is not proof that the actual mounted image has decoded.
// Preserve the last mounted, decoded frame until its successor is ready.
function stageActFrame(old:Frame[],next:Frame){
 const same=old.find(frame=>frame.src===next.src&&frame.subject===next.subject);
 if(same){
  // Returning to a retained frame supersedes any newer pending/decoded successor.
  const updated={...same,photo:next.photo};
  return old.at(-1)?.id===same.id?old.map(frame=>frame.id===same.id?updated:frame):[{...updated,retained:true}];
 }
 const prior=old.filter(frame=>frame.decoded&&frame.subject===next.subject).at(-1);
 return prior?[{...prior,retained:true},next]:[next];
}
function settleActFrame(old:Frame[],id:number,decoded:boolean){
 const target=old.find(frame=>frame.id===id);
 if(!target||(decoded&&target.decoded))return old;
 return decoded?old.map(frame=>frame.id===id?{...frame,decoded:true}:frame):old.filter(frame=>frame.id!==id);
}

// This component receives public labels only. It never starts recognition or submits an AI turn.
export default function HudHudActPhoto({topic,settled,ready,bridge}:{
 topic:string;settled:boolean;ready:boolean;bridge:boolean;
}){
 const [stable,setStable]=useState("");
 const [frames,setFrames]=useState<Frame[]>([]);
 const sequence=useRef(0);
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
  const next={id:++sequence.current,src,photo,subject,decoded:false};
  setFrames(old=>stageActFrame(old,next));
 },[photo,subject,topic,ready]);
 // Filter on the render path as well as in the layout effect: even a bridge
 // or a pending crossfade must not paint a frame from another subject.
 const visibleFrames=frames.filter(frame=>canDisplayActPhoto(frame.subject,topic,bridge));
 const decodedFrames=visibleFrames.filter(frame=>frame.decoded);
 const current=decodedFrames.at(-1);
 const pending=visibleFrames.find(frame=>!frame.decoded);
 useEffect(()=>{
  if(!pending)return;
  const timer=window.setTimeout(()=>setFrames(old=>old.filter(frame=>frame.id!==pending.id||frame.decoded)),4000);
  return()=>clearTimeout(timer);
 },[pending]);
 useLayoutEffect(()=>{
  if(ready)setFrames(old=>old.some(frame=>!frame.decoded)?old.filter(frame=>frame.decoded):old);
 },[ready]);
 const release=!!current&&ready&&settled&&current.subject===topic;
 useEffect(()=>{
  if(!current||(!release&&decodedFrames.length<2))return;
  const timer=window.setTimeout(()=>{
   if(release)setReleased(current.src);
   else setFrames(old=>old.filter(frame=>frame.id===current.id||!frame.decoded));
  },matchMedia("(prefers-reduced-motion: reduce)").matches?0:ACT_FADE_MS);
  return()=>clearTimeout(timer);
 },[release,current,decodedFrames.length]);
 if((!current&&!pending)||(current?.src===released))return null;
 const link=current?safeGalleryUrl(current.photo.pageUrl):"";
 return <div className="hhActPhoto" data-release={release}>
  {visibleFrames.map(frame=><img key={frame.id} src={frame.src} referrerPolicy="no-referrer"
   style={!frame.decoded?{visibility:"hidden",animation:"none"}:frame.retained?{animation:"none"}:undefined}
   alt={frame===current?frame.photo.title:""}
   onLoad={async event=>{
    const img=event.currentTarget;
    try{
     if(img.decode)await img.decode();
     if(!img.isConnected)return;
     setFrames(old=>settleActFrame(old,frame.id,img.naturalWidth>0&&img.naturalHeight>0));
    }catch{setFrames(old=>settleActFrame(old,frame.id,false))}
   }} onError={()=>setFrames(old=>settleActFrame(old,frame.id,false))}/>)}
  {current&&(current.photo.photographerUrl?<UnsplashPhotoCredit photo={current.photo} overlay/>:
   link&&<a href={link} target="_blank" rel="noreferrer noopener">{current.photo.source||"Image source"}</a>)}
 </div>;
}
