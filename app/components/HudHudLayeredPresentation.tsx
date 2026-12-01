"use client";

import {useEffect,useMemo,useRef,useState,type KeyboardEvent,type TouchEvent} from "react";
import ProfileQiblaCompass from "./ProfileQiblaCompass";
import {buildHudHudStoryboard} from "../lib/hudhud-storyboard";
import {buildHudHudSceneVisuals} from "../lib/hudhud-scene-visual";
import {safeGalleryUrl} from "../search/search-home-gallery-data";
import {useHudHudTopicImages} from "../search/useHudHudTopicImages";
import {useHudHudApprovedVideos} from "../search/useHudHudApprovedVideos";
import {planHudHudMedia,describeHudHudMedia} from "../lib/hudhud-media-director";
import {selectHudHudScenePhoto} from "../lib/hudhud-scene-photo";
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
  onDescribeMedia?:(description:string)=>void;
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
const youtubeId=(value:string|null):string|null=>{
 if(!value)return null;
 try{
  const url=new URL(value);
  if(!["youtube.com","www.youtube.com","m.youtube.com","youtu.be"].includes(url.hostname))return null;
  const id=url.hostname==="youtu.be"?url.pathname.slice(1):
   url.searchParams.get("v")||url.pathname.match(/^\/(?:shorts|embed)\/([\w-]{11})/)?.[1]||"";
  return /^[A-Za-z0-9_-]{11}$/.test(id)?id:null;
 }catch{return null}
};

export default function HudHudLayeredPresentation({
 line,question="",storyboard=null,speaking=false,fallbackPhoto=null,onPause,onPlayFrom,onDescribeMedia
}:Props){
 const scenes=useMemo(()=>buildHudHudStoryboard(line),[line]);
 const visuals=useMemo(()=>buildHudHudSceneVisuals(scenes),[scenes]);
 const mediaPlan=useMemo(()=>planHudHudMedia(question,line.content),[question,line.content]);
 // Even when HudHud returns one image, supplement it with verified topical
 // photographs instead of showing just that one throughout the presentation.
 const searchedPhotos=useHudHudTopicImages(question,line.content,false);
 const approvedVideos=useHudHudApprovedVideos(mediaPlan);
 const mediaPhotos=useMemo(()=>{
  const seen=new Set<string>();
  return [...(line.images||[]),...searchedPhotos]
   .filter(photo=>{
    const src=safeGalleryUrl(photo.thumbnailUrl)||safeGalleryUrl(photo.imageUrl);
    if(!src||seen.has(photo.imageUrl))return false;
    seen.add(photo.imageUrl);return true;
   }).slice(0,Math.max(mediaPlan.photoTarget||3,Math.min(15,line.images?.length||0)));
 },[line.images,searchedPhotos,mediaPlan.photoTarget]);
 const [photoPage,setPhotoPage]=useState(0);
 const [manualImage,setManualImage]=useState<number|null>(null);
 const [hiddenImages,setHiddenImages]=useState<string[]>([]);
 const [heldImage,setHeldImage]=useState<string|null>(null);
 const [imageExpanded,setImageExpanded]=useState(false);
 const [showMediaInfo,setShowMediaInfo]=useState(false);
 const [showVideo,setShowVideo]=useState(false);
 const [videoPlaying,setVideoPlaying]=useState(false);
 const [videoIndex,setVideoIndex]=useState(0);
 const [viewIndex,setViewIndex]=useState(0);
 const [front,setFront]=useState<"text"|"media">("text");
 const [browsing,setBrowsing]=useState(false);
 const [interactionKey,setInteractionKey]=useState(0);
 const touchStart=useRef<{x:number;y:number}|null>(null);
 const presentationKey=line.content+"|"+(line.images?.[0]?.imageUrl||"");
 const liveIndex=Math.max(0,Math.min(scenes.length-1,storyboard?.sceneIndex??0));
 useEffect(()=>{setViewIndex(0);setFront("text");setBrowsing(false);
  setPhotoPage(0);setManualImage(null);setHiddenImages([]);setHeldImage(null);setImageExpanded(false);
  setShowMediaInfo(false);setShowVideo(false);setVideoPlaying(false);setVideoIndex(0)},[presentationKey]);
 useEffect(()=>{if(!browsing)setViewIndex(liveIndex)},[liveIndex,browsing]);
 // After a user reviews earlier slides, quietly catch up with the real-time
 // narration. Never steal focus during an actively playing video.
 useEffect(()=>{
  if(!browsing||videoPlaying||showMediaInfo)return;
  const timer=window.setTimeout(()=>{
   setBrowsing(false);setViewIndex(liveIndex);setPhotoPage(0);setFront("text");
  },7000);
  return()=>window.clearTimeout(timer);
 },[browsing,interactionKey,liveIndex,videoPlaying,showMediaInfo]);
 const chosen=Math.min(Math.max(0,viewIndex),Math.max(0,scenes.length-1));
 const scene=scenes[chosen];
 const map=useMemo(()=>line.matches?.find(match=>/\b(?:map|location|regions?)\b/i.test(match.kind)),[line.matches]);
 const video=useMemo(()=>line.matches?.find(match=>/\b(?:video|deepwatch|movie|episode)\b/i.test(match.kind)),[line.matches]);
 const qibla=compassRequested(question);
 const slidePhoto=scene?.kind==="image"||scene?.kind==="image-expanded"?scene.image:
  scene?.kind==="gallery"?scene.images[0]:undefined;
 const availablePhotos=mediaPhotos.filter(item=>!hiddenImages.includes(item.imageUrl));
 const matchingPhoto=selectHudHudScenePhoto(availablePhotos,scene?.narration||line.content,question);
 const rotatingPhoto=availablePhotos.length?availablePhotos[chosen%availablePhotos.length]:null;
 const manualPhoto=manualImage===null?null:availablePhotos[Math.min(manualImage,Math.max(0,availablePhotos.length-1))]||null;
 const retained=heldImage?availablePhotos.find(item=>item.imageUrl===heldImage):null;
 const validSlidePhoto=slidePhoto&&!hiddenImages.includes(slidePhoto.imageUrl)?slidePhoto:null;
 const sourcedPhoto=retained||manualPhoto||validSlidePhoto||(matchingPhoto&&matchingPhoto!==availablePhotos[0]?matchingPhoto:rotatingPhoto);
 const matchedSrc=safeGalleryUrl(sourcedPhoto?.thumbnailUrl)||safeGalleryUrl(sourcedPhoto?.imageUrl);
 const scenePhoto=visuals[chosen]?.photo;
 const themedSrc=safeGalleryUrl(scenePhoto?.imageUrl);
 const allHidden=mediaPhotos.length>0&&availablePhotos.length===0;
 const photo=allHidden?null:matchedSrc?{src:matchedSrc,title:sourcedPhoto?.title||"Relevant source photograph",source:sourcedPhoto?.source}:
  chosen===liveIndex&&fallbackPhoto?.src?fallbackPhoto:
  !mediaPlan.subject&&themedSrc?{src:themedSrc,title:"Illustrative artwork",source:"Illustration"}:null;
 const mapLink=map?safeDestination(map.href):null;
 const videoCandidate=approvedVideos[videoIndex]||null;
 const videoLink=video?safeDestination(video.href):videoCandidate?.url||null;
 const videoSource=videoLink?directVideo(videoLink):null;
 const embeddedId=videoCandidate?.videoId||youtubeId(videoLink);
 const videoPoster=safeGalleryUrl(videoCandidate?.thumbnail)||safeGalleryUrl(video?.image);
 const hasVideo=Boolean(video||approvedVideos.length);
 const videoMode=hasVideo&&(showVideo||mediaPlan.videoRequested);
 const mediaKind=line.profileAvatar?"avatar":qibla?"qibla":map?"map":videoMode?"video":photo?"photo":"none";
 const groupCount=Math.max(1,Math.ceil(availablePhotos.length/3));
 const galleryPhotos=!imageExpanded&&manualImage===null&&!heldImage&&availablePhotos.length>=3&&(photoPage>0||chosen%2===0)
  ?availablePhotos.slice(photoPage*3,photoPage*3+3):[];
 const nextPhotoPage=(direction:number)=>{
  setBrowsing(true);setInteractionKey(key=>key+1);
  setPhotoPage(old=>Math.max(0,Math.min(groupCount-1,old+direction)));
 };
 const advanceImage=(direction:number)=>{
  if(!availablePhotos.length)return;
  setManualImage(previous=>(Math.max(0,previous??chosen%availablePhotos.length)+direction+availablePhotos.length)%availablePhotos.length);
  setFront("media");setBrowsing(true);setInteractionKey(value=>value+1);
 };
 const currentlyVisible=manualPhoto||retained||sourcedPhoto;
 const hideCurrentImage=()=>{
  if(!currentlyVisible||!availablePhotos.some(item=>item.imageUrl===currentlyVisible.imageUrl))return;
  setHiddenImages(previous=>previous.includes(currentlyVisible.imageUrl)?previous:[...previous,currentlyVisible.imageUrl]);
  setManualImage(null);setHeldImage(null);setImageExpanded(false);
 };
 useEffect(()=>{
  const onCommand=(event:Event)=>{
   const action=(event as CustomEvent<{action?:string}>).detail?.action;
   if(action==="next")advanceImage(1);
   else if(action==="previous")advanceImage(-1);
   else if(action==="hide")hideCurrentImage();
   else if(action==="hold"&&currentlyVisible?.imageUrl)setHeldImage(currentlyVisible.imageUrl);
   else if(action==="release"){setHeldImage(null);setManualImage(null)}
   else if(action==="focus"&&photo){setImageExpanded(true);setFront("media")}
   else if(action==="restore"){setHiddenImages([]);setManualImage(null)}
  };
  window.addEventListener("1muslim:hudhud-media-control",onCommand);
  return()=>window.removeEventListener("1muslim:hudhud-media-control",onCommand);
 },[availablePhotos,currentlyVisible,chosen,photo]);
 useEffect(()=>{
  if(!imageExpanded)return;
  const onKey=(event:globalThis.KeyboardEvent)=>{if(event.key==="Escape")setImageExpanded(false)};
  window.addEventListener("keydown",onKey);
  return()=>window.removeEventListener("keydown",onKey);
 },[imageExpanded]);
 const mediaSummary=describeHudHudMedia(mediaPlan.subject,mediaPhotos,
  approvedVideos.length?approvedVideos:video?[{title:video.title}]:[]);
 const activeText=scene?.kind==="verse"?scene.verse.english:scene?.kind==="hadith"?scene.hadith.excerpt:
  scene?.kind==="passage"?scene.narration:scene?.kind==="answer"?scene.text:scene?.narration||line.content;
 const displayText=plain(activeText);
 const activeChar=storyboard?.playing&&chosen===liveIndex?Math.min(Math.max(storyboard.activeChar,0),activeText.length):0;
 const spokenChars=activeChar?plain(activeText.slice(0,activeChar)).length:0;
 const go=(direction:number)=>{
   setBrowsing(true);setInteractionKey(key=>key+1);
   if(scenes.length<2){
    if(mediaPhotos.length>1)nextPhotoPage(direction);
    return;
   }
   setViewIndex(old=>Math.max(0,Math.min(scenes.length-1,old+direction)));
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
   if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.3){
    if((event.target as HTMLElement).closest(".hldMedia")&&mediaPhotos.length>1&&!videoMode){
     nextPhotoPage(dx<0?1:-1);return;
    }
    go(dx<0?1:-1);
   }
 };
 const bringForward=(layer:"text"|"media")=>setFront(layer);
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
      {videoPlaying&&embeddedId?
       <iframe key={embeddedId} title={videoCandidate?.title||video?.title||"Video"}
        src={"https://www.youtube-nocookie.com/embed/"+embeddedId+"?autoplay=1&mute=1&playsinline=1&rel=0"}
        allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"/>:
       videoPlaying&&videoSource?
        <video src={videoSource} controls playsInline autoPlay muted preload="metadata" aria-label={video?.title||"Video"}/>:
       <>{videoPoster?<img src={videoPoster} alt={videoCandidate?.title||video?.title||"Video"} loading="lazy"/>:
          <div className="hldVideoPosterPlaceholder"><strong>{videoCandidate?.title||video?.title||"Video"}</strong></div>}
         <button type="button" className="hldPlayVideo" onClick={()=>setVideoPlaying(true)}
          aria-label={"Play "+(videoCandidate?.title||video?.title||"video")+" in HudHud"}>▶ Play source video</button></>}
      {videoLink&&<a href={videoLink} target="_blank" rel="noopener noreferrer">Original source ↗</a>}
     </div>:
    galleryPhotos.length>0?<div className={"hldTripleGallery"+(photoPage%2===0?" tallRight":"")}>
      {galleryPhotos.map((item,index)=><button type="button" className="hldIndividualPhoto" key={item.imageUrl+index}
       aria-label={"Focus photo: "+item.title} onClick={()=>{
        setManualImage(availablePhotos.findIndex(photo=>photo.imageUrl===item.imageUrl));
        setImageExpanded(true);setFront("media");
       }}><img src={safeGalleryUrl(item.thumbnailUrl)||safeGalleryUrl(item.imageUrl)||""}
       alt={item.title} loading="lazy" referrerPolicy="no-referrer"/></button>)}
     </div>:
    photo?<><img className="hldPhoto" key={photo.src} src={photo.src} alt={photo.title||"Relevant source photo"} loading="eager" referrerPolicy="no-referrer"/>
      {photo.source&&<small className="hldCredit">{photo.source}</small>}</>:
    <div className="hldMediaEmpty" aria-hidden="true"/>}
   {(mediaKind==="photo"||galleryPhotos.length>0)&&availablePhotos.length>0&&<div className="hldImageControls" role="group" aria-label="Control individual HudHud images">
     <button type="button" title="Previous photo" aria-label="Previous photo" onClick={()=>advanceImage(-1)}>‹</button>
     <button type="button" title="Next photo" aria-label="Next photo" onClick={()=>advanceImage(1)}>›</button>
     <button type="button" title="Enlarge this photo" aria-label="Enlarge this photo" onClick={()=>setImageExpanded(true)}>⤢</button>
     <button type="button" title={heldImage?"Release held photo":"Hold this photo through slides"} aria-label={heldImage?"Release held photo":"Hold this photo through slides"} aria-pressed={Boolean(heldImage)}
      onClick={()=>setHeldImage(heldImage?null:currentlyVisible?.imageUrl||null)}>{heldImage?"◆":"◇"}</button>
     <button type="button" title="Hide this photo" aria-label="Hide this photo" onClick={hideCurrentImage}>×</button>
   </div>}
  </div>
  {hiddenImages.length>0&&<button type="button" className="hldRestoreImages" onClick={()=>{setHiddenImages([]);setManualImage(null)}}>Restore hidden photos</button>}
  {imageExpanded&&photo&&<div className="hldImageLightbox" role="dialog" aria-modal="true" aria-label="Selected HudHud photo" onClick={()=>setImageExpanded(false)}>
    <button type="button" className="hldImageLightboxClose" aria-label="Close enlarged image" onClick={()=>setImageExpanded(false)}>×</button>
    <img src={photo.src} alt={photo.title||"HudHud photo"} onClick={event=>event.stopPropagation()}/>
    <div className="hldImageLightboxActions" onClick={event=>event.stopPropagation()}>
      <button type="button" onClick={()=>advanceImage(-1)} aria-label="Previous enlarged photo">‹</button>
      <span>{photo.title||"Relevant photograph"}</span>
      <button type="button" onClick={()=>advanceImage(1)} aria-label="Next enlarged photo">›</button>
    </div>
  </div>}
  <button type="button" className="hldCornerBird"
    aria-label={"HudHud media sources and presentation details"}
    title="HudHud · presentation sources"
    onClick={()=>setShowMediaInfo(value=>!value)}>
   <img src="/assets/hudhud-logo.PNG" alt="" loading="lazy"/>
  </button>
  {hasVideo&&!videoMode&&<button type="button" className="hldVideoChip"
   onClick={()=>{setShowVideo(true);setVideoPlaying(false)}}>
   ▶ Video
  </button>}
  {videoMode&&mediaPhotos.length>0&&<button type="button" className="hldVideoChip"
   onClick={()=>{setShowVideo(false);setVideoPlaying(false)}}>← Photos</button>}
  {showMediaInfo&&<aside className="hldMediaInfo" aria-label="HudHud media descriptions">
    <button type="button" className="hldMediaClose" onClick={()=>setShowMediaInfo(false)} aria-label="Close media descriptions">×</button>
    <strong>HudHud's media report</strong>
    <p>{mediaSummary}</p>
    {mediaPhotos.length>0&&<ol className="hldMediaCatalog" aria-label="Photos and their sources">
      {mediaPhotos.map((item,index)=><li key={item.imageUrl+index}>
       <span>Photo {index+1}: {item.title} · {item.source}</span>
       {safeDestination(item.pageUrl)&&<a href={safeDestination(item.pageUrl)||"#"} target="_blank" rel="noopener noreferrer">Source ↗</a>}
      </li>)}
    </ol>}
    {approvedVideos.length>0&&<ol className="hldMediaCatalog" aria-label="Videos and their sources">
      {approvedVideos.map((item,index)=><li key={item.videoId}>
       <span>Video {index+1}: {item.title} · {item.source}</span>
       <a href={item.url} target="_blank" rel="noopener noreferrer">Source ↗</a>
      </li>)}
    </ol>}
    {onDescribeMedia&&<button type="button" className="hldMediaSpeak" onClick={()=>onDescribeMedia(mediaSummary)}>▶ Hear HudHud describe</button>}
   </aside>}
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
  <span className="hldSrOnly">Swipe left or right to explore previous or upcoming presentation slides. HudHud automatically returns to the live slide after a short pause.</span>
  <span className="hldSrOnly" aria-live="polite">{browsing?"Selected presentation slide "+(chosen+1):speaking?"HudHud is speaking":""}</span>
 </section>;
}
