"use client";

import {useEffect,useMemo,useRef,useState,type KeyboardEvent,type TouchEvent} from "react";
import ProfileQiblaCompass from "./ProfileQiblaCompass";
import {buildHudHudStoryboard} from "../lib/hudhud-storyboard";
import {buildHudHudSceneVisuals} from "../lib/hudhud-scene-visual";
import {safeGalleryUrl} from "../search/search-home-gallery-data";
import type {HudHudLine,HudHudStoryboardPlayback} from "../hudhud/HudHudFocusStage";
import "./hudhud-layered-presentation.css";

type Photo={src:string;title?:string;source?:string};
type Props={
  line:HudHudLine;
  question?:string;
  storyboard?:HudHudStoryboardPlayback|null;
  speaking?:boolean;
  fallbackPhoto?:Photo|null;
  onPause?:()=>void;
  onPlayFrom?:(index:number)=>void;
};

const compassRequested=(question:string)=>
  /\b(?:qibla\s*(?:compass|navigator)|(?:prayer|kaaba|makkah)\s*direction\s*compass|compass\s*(?:for|to|toward)\s*(?:the\s*)?qibla)\b/i.test(question);
const safeDestination=(value:string)=>{
  if(value.startsWith("/")&&!value.startsWith("//"))return value;
  try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password?url.href:null}
  catch{return null}
};
const directVideo=(value:string)=>{
  const url=safeDestination(value);
  return url&&/\.(?:mp4|webm)(?:[?#]|$)/i.test(url)?url:null;
};
const plain=(value:string)=>value.replace(/\*\*|__/g,"").trim();

export default function HudHudLayeredPresentation({
 line,question="",storyboard=null,speaking=false,fallbackPhoto=null,onPause,onPlayFrom
}:Props){
 const scenes=useMemo(()=>buildHudHudStoryboard(line),[line]);
 const visuals=useMemo(()=>buildHudHudSceneVisuals(scenes),[scenes]);
 const [viewIndex,setViewIndex]=useState(0);
 const [front,setFront]=useState<"text"|"media">("text");
 const [browsing,setBrowsing]=useState(false);
 const touchStart=useRef<{x:number;y:number}|null>(null);
 const presentationKey=line.content+"|"+(line.images?.[0]?.imageUrl||"");
 const liveIndex=Math.max(0,Math.min(scenes.length-1,storyboard?.sceneIndex??0));
 useEffect(()=>{setViewIndex(0);setFront("text");setBrowsing(false)},[presentationKey]);
 useEffect(()=>{if(!browsing)setViewIndex(liveIndex)},[liveIndex,browsing]);
 const chosen=Math.min(Math.max(0,viewIndex),Math.max(0,scenes.length-1));
 const scene=scenes[chosen];
 const map=useMemo(()=>line.matches?.find(match=>/\b(?:map|location|regions?)\b/i.test(match.kind)),[line.matches]);
 const video=useMemo(()=>line.matches?.find(match=>/\b(?:video|deepwatch|movie|episode)\b/i.test(match.kind)),[line.matches]);
 const qibla=compassRequested(question);
 const slidePhoto=scene?.kind==="image"||scene?.kind==="image-expanded"?scene.image:
   scene?.kind==="gallery"?scene.images[0]:undefined;
 const sourcedPhoto=slidePhoto||line.images?.[0];
 const scenePhoto=visuals[chosen]?.photo;
 const matchedSrc=safeGalleryUrl(sourcedPhoto?.thumbnailUrl)||safeGalleryUrl(sourcedPhoto?.imageUrl);
 const themedSrc=safeGalleryUrl(scenePhoto?.imageUrl);
 const photo=matchedSrc?{src:matchedSrc,title:sourcedPhoto?.title||"Relevant photograph",source:sourcedPhoto?.source}:
   chosen===liveIndex&&fallbackPhoto?.src?fallbackPhoto:
   themedSrc?{src:themedSrc,title:scenePhoto?.title||"Related visual",source:scenePhoto?.source}:null;
 const mapLink=map?safeDestination(map.href):null;
 const videoLink=video?safeDestination(video.href):null;
 const videoSource=videoLink?directVideo(videoLink):null;
 const mediaKind=line.profileAvatar?"avatar":qibla?"qibla":map?"map":video?"video":photo?"photo":"none";
 const activeText=scene?.kind==="verse"?scene.verse.english:scene?.kind==="hadith"?scene.hadith.excerpt:
  scene?.kind==="passage"?scene.narration:scene?.kind==="answer"?scene.text:scene?.narration||line.content;
 const displayText=plain(activeText);
 const activeChar=storyboard?.playing&&chosen===liveIndex?Math.min(Math.max(storyboard.activeChar,0),activeText.length):0;
 const spokenChars=activeChar?plain(activeText.slice(0,activeChar)).length:0;
 const go=(direction:number)=>{
   if(scenes.length<2)return;
   setBrowsing(true);setViewIndex(old=>Math.max(0,Math.min(scenes.length-1,old+direction)));
 };
 const keyNav=(event:KeyboardEvent<HTMLElement>)=>{
   if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
    event.preventDefault();go(event.key==="ArrowRight"?1:-1);
   }
 };
 const touchBegin=(event:TouchEvent<HTMLElement>)=>{
   if(event.touches.length!==1||((event.target as HTMLElement).closest("button,a,input,textarea,video,iframe,.qcnRoot"))){
    touchStart.current=null;return;
   }
   touchStart.current={x:event.touches[0].clientX,y:event.touches[0].clientY};
 };
 const touchFinish=(event:TouchEvent<HTMLElement>)=>{
   const from=touchStart.current;touchStart.current=null;
   if(!from||event.changedTouches.length!==1)return;
   const dx=event.changedTouches[0].clientX-from.x;
   const dy=event.changedTouches[0].clientY-from.y;
   if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.3)go(dx<0?1:-1);
 };
 const bringForward=(layer:"text"|"media")=>setFront(layer);
 const replay=()=>{setBrowsing(false);onPlayFrom?.(chosen)};
 return <section className="hldDeck" data-front={front} data-media={mediaKind} aria-label="HudHud interactive image and narration cards"
   onTouchStart={touchBegin} onTouchEnd={touchFinish} onTouchCancel={()=>{touchStart.current=null}}
   onKeyDown={keyNav}>
  <div className="hldMedia" tabIndex={0} role="group" aria-label={mediaKind==="qibla"?"Live Qibla compass":mediaKind==="map"?"Map card":"HudHud media card"}
    onPointerDownCapture={()=>bringForward("media")} onFocus={()=>bringForward("media")}>
   {mediaKind==="avatar"?<button type="button" className="hldAvatar" aria-label="Edit your profile avatar in Settings" onClick={()=>window.dispatchEvent(new CustomEvent("1muslim:open-settings",{detail:{section:"avatar"}}))}>
     {line.profileAvatar?.src?<img src={line.profileAvatar.src} alt={"Profile picture of "+line.profileAvatar.displayName}/>:
      <span>{line.profileAvatar?.initials||"1M"}</span>}
     <strong>{line.profileAvatar?.displayName}</strong><small>Tap to edit your photo</small>
    </button>:
    mediaKind==="qibla"?<div className="hldCompass"><ProfileQiblaCompass/></div>:
    mediaKind==="map"?<div className="hldMap">
       <img src={safeGalleryUrl(map?.image)||"/maps/ummah-world-light.svg"} alt={map?.title||"1Muslim map"} loading="lazy"/>
       {mapLink&&<a href={mapLink} target={mapLink.startsWith("/")?undefined:"_blank"} rel="noopener noreferrer">Explore this map ↗</a>}
      </div>:
    mediaKind==="video"?<div className="hldVideo">
      {videoSource?<video key={videoSource} src={videoSource} controls playsInline preload="metadata" aria-label={video?.title||"Video"}/>:
       <>{video?.image&&<img src={safeGalleryUrl(video.image)||""} alt="" loading="lazy"/>}
         {videoLink&&<a href={videoLink} aria-label={"Open video: "+video?.title}>▶ Open {video?.title||"video"}</a>}</>}
     </div>:
    photo?<><img className="hldPhoto" key={photo.src} src={photo.src} alt={photo.title||"Relevant source photo"} loading="eager" referrerPolicy="no-referrer"/>
      {photo.source&&<small className="hldCredit">{photo.source}</small>}</>:
    <div className="hldMediaEmpty" aria-label="No verified visual for this slide"><span>HudHud</span></div>}
  </div>
  <article className="hldText" tabIndex={0} aria-label="Bring HudHud's spoken explanation to the front"
    onPointerDownCapture={()=>bringForward("text")} onFocus={()=>bringForward("text")}>
   <header><span className="hldWave" aria-hidden="true">▥</span><strong>{scene?.kind==="verse"?"THE QUR’AN":scene?.kind==="hadith"?"HADITH":"HUDHUD PRESENTING"}</strong></header>
   <div className="hldTextScroll">
    {scene?.kind==="verse"&&<div className="hldVerse">
       <small>{scene.verse.key}</small>
       <p lang="ar" dir="rtl">{scene.verse.arabic}</p>
       <small>English translation · {scene.verse.translation}</small>
     </div>}
    {scene?.kind==="hadith"&&<small className="hldSource">{scene.hadith.collection} {scene.hadith.number}</small>}
    <p>{spokenChars>0?<><mark>{displayText.slice(0,spokenChars)}</mark>{displayText.slice(spokenChars)}</>:displayText}</p>
    {scene?.kind==="hadith"&&<a href={scene.hadith.sourceUrl} target="_blank" rel="noopener noreferrer">Verify hadith ↗</a>}
   </div>
  </article>
  <footer className="hldTransport" aria-label="HudHud presentation and audio controls">
    {scenes.length>1&&<button type="button" onClick={()=>go(-1)} disabled={chosen===0} aria-label="Previous presentation slide">‹</button>}
    {storyboard?.playing?<button type="button" onClick={onPause} aria-label="Pause HudHud narration">Ⅱ <span>Pause</span></button>:
     <button type="button" onClick={replay} aria-label="Play HudHud narration from this slide">▶ <span>Resume</span></button>}
    {scenes.length>1&&<button type="button" onClick={()=>go(1)} disabled={chosen===scenes.length-1} aria-label="Next presentation slide">›</button>}
  </footer>
  <span className="hldSrOnly" aria-live="polite">{browsing?"Selected presentation slide "+(chosen+1):speaking?"HudHud is speaking":""}</span>
 </section>;
}
