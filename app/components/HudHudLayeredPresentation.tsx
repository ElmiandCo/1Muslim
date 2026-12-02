"use client";

import {useEffect,useMemo,useRef,useState,type KeyboardEvent,type TouchEvent} from "react";
import ProfileQiblaCompass from "./ProfileQiblaCompass";
import {useHudHudCardPositions,type HudHudCardPositions} from "./useHudHudCardPositions";
import HudHudVerseCard from "./HudHudVerseCard";
import {buildHudHudStoryboard} from "../lib/hudhud-storyboard";
import {HUDHUD_VISUAL_IDLE_MS,HUDHUD_NIGHT_LIGHT_MS,hudHudNextImageHoldMs,hudHudNightCueAt,hudHudShouldRotateImages} from "../lib/hudhud-visual-cadence";
import {HUDHUD_VOICE_INPUT_EVENT} from "../lib/hudhud-photo-dismiss";

import {safeGalleryUrl} from "../search/search-home-gallery-data";
import {useHudHudTopicImages} from "../search/useHudHudTopicImages";
import {useHudHudApprovedVideos} from "../search/useHudHudApprovedVideos";
import {planHudHudMedia,describeHudHudMedia} from "../lib/hudhud-media-director";
import {selectHudHudScenePhoto} from "../lib/hudhud-scene-photo";
import {hudHudNamedSceneSubject,hudHudNamedSceneTopics} from "../lib/hudhud-scene-topics";
import {hudHudPhotoIsRelevant,hudHudVideoIsRelevant,hudHudSourceMatchesSubject,hudHudCarBrandMatches} from "../lib/hudhud-media-relevance";
import {cleanHudHudPresentationText} from "../lib/hudhud-media-copy";
import {hudHudApprovedPlaceVisual} from "../lib/hudhud-visual-places";
import type {HudHudLine,HudHudStoryboardPlayback} from "../hudhud/HudHudFocusStage";
import "./hudhud-layered-presentation.css";

type Photo={src:string;title?:string;source?:string};
type Props={
  line:HudHudLine;
  question?:string;
  storyboard?:HudHudStoryboardPlayback|null;
  speaking?:boolean;
  listening?:boolean;
  playbackPaused?:boolean;
  fallbackPhoto?:Photo|null;
  closingIllustration?:{src:string;title:string}|null;
  cardDrag?:HudHudCardPositions;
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
type VerifiedVerse={key:string;arabic:string;english:string;translation:string;source?:string};
const verifiedQuoteCache=new Map<string,VerifiedVerse>();
const recentPresentedPhotos:string[]=[]; // transient tab-local rotation, no personal data
const PHOTO_FEEDBACK_KEY="1muslim:hudhud:incorrect-photo-urls:v1";
const feedbackLimit=60;
/** Only explicit, verse-numbered Qur’an citations qualify for first-party verified art. */
const citedVerseKey=(text:string)=>{
 if(!/qur[’\x27]?an|quran|surah|sura|ayah|verse|al-anfal/i.test(text))return null;
 const hit=text.match(/\b(\d{1,3}):(\d{1,3})\b/);
 if(!hit)return null;
 const chapter=Number(hit[1]),ayah=Number(hit[2]);
 return chapter>0&&chapter<=114&&ayah>0&&ayah<=286?chapter+":"+ayah:null;
};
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
 line,question="",storyboard=null,speaking=false,listening=false,playbackPaused=false,fallbackPhoto=null,closingIllustration=null,cardDrag,onPause,onPlayFrom,onDescribeMedia
}:Props){
 const ownCardDrag=useHudHudCardPositions("companion");
 const drag=cardDrag||ownCardDrag;
 const scenes=useMemo(()=>buildHudHudStoryboard(line),[line]);

 const mediaPlan=useMemo(()=>planHudHudMedia(question,line.content),[question,line.content]);
 // A short question may omit the place that HudHud identifies in its answer.
 // Keep the named source-verified site as the media anchor for EVERY scene,
 // including later voice beats that say "there" instead of "Cave of Hira".
 const visualQuestion=mediaPlan.subject||question;
 // Even when HudHud returns one image, supplement it with verified topical
 // photographs instead of showing just that one throughout the presentation.
 const searchedPhotos=useHudHudTopicImages(question,line.content,false);
 // Personal, local-only "not relevant" feedback; do not upload a user's
 // browsing history or send an unreviewed photo back to image search.
 const [rejectedPhotoUrls,setRejectedPhotoUrls]=useState<string[]>([]);
 const [failedPhotoUrls,setFailedPhotoUrls]=useState<string[]>([]);
 useEffect(()=>{
  try{
   const stored=JSON.parse(window.localStorage.getItem(PHOTO_FEEDBACK_KEY)||"[]");
   if(Array.isArray(stored))setRejectedPhotoUrls(stored.filter((url):url is string=>
    typeof url==="string"&&Boolean(safeGalleryUrl(url))).slice(-feedbackLimit));
  }catch{}
 },[]);
 const rejectPhoto=(url:string)=>{
  if(!safeGalleryUrl(url))return;
  setRejectedPhotoUrls(previous=>{
   const next=[...previous.filter(item=>item!==url),url].slice(-feedbackLimit);
   try{window.localStorage.setItem(PHOTO_FEEDBACK_KEY,JSON.stringify(next))}catch{}
   return next;
  });
  setPhotoPage(0);
 };
 const imageLoadFailed=(url:string)=>setFailedPhotoUrls(previous=>
  previous.includes(url)?previous:[...previous,url].slice(-feedbackLimit));
 const blockedPhotos=new Set([...rejectedPhotoUrls,...failedPhotoUrls]);
 const approvedVideos=useHudHudApprovedVideos(mediaPlan);
 const relevantVideos=useMemo(()=>approvedVideos.filter(clip=>
  hudHudVideoIsRelevant(clip.title,question,mediaPlan.videoSubject)),[approvedVideos,question,mediaPlan.videoSubject]);
 const sceneTopics=useMemo(()=>hudHudNamedSceneTopics(line.content,12),[line.content]);
 const mediaPhotos=useMemo(()=>{
  const seen=new Set<string>();
  return [...(line.images||[]),...searchedPhotos]
   .filter(photo=>{
    const src=safeGalleryUrl(photo.thumbnailUrl)||safeGalleryUrl(photo.imageUrl);
    if(!src||seen.has(photo.imageUrl)||blockedPhotos.has(src)||
     !(hudHudPhotoIsRelevant(photo.title,visualQuestion,line.content)||
       sceneTopics.some(topic=>hudHudSourceMatchesSubject(photo.title,topic)))||
     !hudHudApprovedPlaceVisual(src,visualQuestion,line.content,photo.pageUrl))return false;
    seen.add(photo.imageUrl);return true;
   }).slice(0,Math.max(mediaPlan.photoTarget||3,Math.min(15,line.images?.length||0)));
 },[line.images,searchedPhotos,mediaPlan.photoTarget,visualQuestion,line.content,sceneTopics,rejectedPhotoUrls,failedPhotoUrls]);
 const [photoPage,setPhotoPage]=useState(0);
 const [showMediaInfo,setShowMediaInfo]=useState(false);
 const [showVideo,setShowVideo]=useState(false);
 const [videoPlaying,setVideoPlaying]=useState(false);
 const [videoIndex,setVideoIndex]=useState(0);
 const [viewIndex,setViewIndex]=useState(0);
 const [front,setFront]=useState<"text"|"media">("text");
 const [browsing,setBrowsing]=useState(false);
 // Full-size images are user-controlled, not the default presentation.
 const [mediaExpanded,setMediaExpanded]=useState(false);
 // A chosen thumbnail takes over the hero photo, with no remount or URL
 // navigation. It stays pinned until the user explicitly resumes Auto.
 const [pinnedPhoto,setPinnedPhoto]=useState<Photo|null>(null);
 const [interactionKey,setInteractionKey]=useState(0);
 const touchStart=useRef<{x:number;y:number}|null>(null);
 const ignoreSwipeTap=useRef(false);
 const presentationKey=line.content+"|"+(line.images?.[0]?.imageUrl||"");
 const liveIndex=Math.max(0,Math.min(scenes.length-1,storyboard?.sceneIndex??0));
 useEffect(()=>{setViewIndex(0);setFront("text");setBrowsing(false);
  setPinnedPhoto(null);setPhotoPage(0);setMediaExpanded(false);setShowMediaInfo(false);setShowVideo(false);setVideoPlaying(false);setVideoIndex(0)},[presentationKey]);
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
 // Swipe gestures may arrive faster than the photographs can settle.
 // Debounce PHOTO replacement for 500 ms; voice text remains immediate.
 const [visualIndex,setVisualIndex]=useState(0);
 useEffect(()=>{
  if(!browsing){setVisualIndex(chosen);return}
  const timer=window.setTimeout(()=>setVisualIndex(chosen),500);
  return()=>window.clearTimeout(timer);
 },[chosen,browsing]);
 const map=useMemo(()=>line.matches?.find(match=>/\b(?:map|location|regions?)\b/i.test(match.kind)),[line.matches]);
 // Prefer the verified DeepWatch biography over generic web/video links. In
 // a Prophet’s story, a video about political news must never be substituted.
 const video=useMemo(()=>!mediaPlan.videoRequested||mediaPlan.videoSubject?null:
  line.matches?.find(match=>/\b(?:video|deepwatch|movie|episode)\b/i.test(match.kind)&&
   hudHudVideoIsRelevant(match.title,question,null)),[line.matches,mediaPlan.videoRequested,mediaPlan.videoSubject,question]);
 const qibla=compassRequested(question);
 // Assign each slide a distinct, credited image where possible. Do not
 // repeatedly reuse the first mosque image across the narrated storyline.
 const perScenePhotos=useMemo(()=>{
  const used=new Set<string>();
  const recentlyShown=new Set(recentPresentedPhotos);
  return scenes.map((part,index)=>{
   if(part.kind==="verse")return null; // Scripture has its own typography.
   const first=part.kind==="image"||part.kind==="image-expanded"?part.image:
    part.kind==="gallery"?part.images[0]:null;
   const matching=selectHudHudScenePhoto(mediaPhotos,part.narration,visualQuestion);
   const rotated=mediaPhotos.length?
    [...mediaPhotos.slice(index%mediaPhotos.length),...mediaPhotos.slice(0,index%mediaPhotos.length)]:[];
   // Never let a stock fallback or yesterday's car stand in for a named
   // vehicle in the narrated paragraph. A brand/model change requires a
   // source-supported caption for that precise beat.
   const candidates=[first,matching,...rotated].filter(item=>
    Boolean(item&&hudHudPhotoIsRelevant(item.title,visualQuestion,part.narration)
     &&hudHudCarBrandMatches(item.title,part.narration)));
   const fresh=[...candidates].filter(item=>{
    if(!item)return false;
    const src=safeGalleryUrl("thumbnailUrl" in item?item.thumbnailUrl:null)||safeGalleryUrl(item.imageUrl);
    return Boolean(src&&!blockedPhotos.has(src)&&
     hudHudApprovedPlaceVisual(src,visualQuestion,line.content)&&!recentlyShown.has(src));
   });
   for(const item of [...fresh,...candidates]){
    if(!item)continue;
    const src=safeGalleryUrl("thumbnailUrl" in item?item.thumbnailUrl:null)||safeGalleryUrl(item.imageUrl);
    if(!src||used.has(src)||blockedPhotos.has(src)||
     !hudHudApprovedPlaceVisual(src,visualQuestion,line.content))continue;
    used.add(src);
    return {src,title:item.title||"Relevant sourced photograph",source:item.source};
   }
   return null; // No source match is better than repeating an unrelated photo.
  });
 },[scenes,mediaPhotos,visualQuestion,rejectedPhotoUrls,failedPhotoUrls,line.content]);
 useEffect(()=>{
  for(const photo of perScenePhotos){
   if(!photo?.src)continue;
   const at=recentPresentedPhotos.indexOf(photo.src);
   if(at>=0)recentPresentedPhotos.splice(at,1);
   recentPresentedPhotos.push(photo.src);
  }
  if(recentPresentedPhotos.length>32)recentPresentedPhotos.splice(0,recentPresentedPhotos.length-32);
 },[presentationKey,perScenePhotos]);
 // A silent gallery or concluding slide should keep the last TOPIC-MATCHED
 // photograph; don't replace a factual source with HudHud's mascot.
 const currentNamedPlace=hudHudNamedSceneSubject(scenes[visualIndex]?.narration||"");
 const currentBrand=/\b(?:lamborghin(?:i|is)|lambo|ferraris?|mustang|porsche|tesla|mercedes|bmw)\b/i.test(
  scenes[visualIndex]?.narration||"");
 const lastRelevantPhoto=currentNamedPlace||currentBrand?null:
  [...perScenePhotos.slice(0,visualIndex)].reverse().find(item=>item!==null)||null;
 const automaticPhoto=perScenePhotos[visualIndex]||lastRelevantPhoto||
  (chosen===liveIndex&&fallbackPhoto?.src&&hudHudPhotoIsRelevant(fallbackPhoto.title||"",visualQuestion,scene?.narration||"")&&
   !blockedPhotos.has(fallbackPhoto.src)&&
    hudHudCarBrandMatches(fallbackPhoto.title||"",scene?.narration||"")&&
    hudHudApprovedPlaceVisual(fallbackPhoto.src,visualQuestion,line.content)&&
    !perScenePhotos.slice(0,chosen).some(item=>item?.src===fallbackPhoto.src)?
    fallbackPhoto:null);
 // The storyboard already changes images between narrated topics. Within a
 // longer single topic, occasionally rotate ONLY accurate, credited matches.
 // A pinned photo always wins; mismatched images never enter this sequence.
 const visualBeatKey=presentationKey+"|"+visualIndex;
 const [visualBeat,setVisualBeat]=useState<{key:string;step:number}>({key:"",step:0});
 const visualStep=visualBeat.key===visualBeatKey?visualBeat.step:0;
 const rotationCandidates=mediaPhotos.filter(item=>{
  const src=safeGalleryUrl(item.thumbnailUrl)||safeGalleryUrl(item.imageUrl);
  return Boolean(src&&!blockedPhotos.has(src)&&
   hudHudPhotoIsRelevant(item.title,visualQuestion,scenes[visualIndex]?.narration||"")&&
   hudHudCarBrandMatches(item.title,scenes[visualIndex]?.narration||"")&&
   hudHudApprovedPlaceVisual(src,visualQuestion,line.content)&&
   (!currentNamedPlace||hudHudSourceMatchesSubject(item.title,currentNamedPlace)));
 });
 const rotated=visualStep>0&&rotationCandidates.length>1?
  rotationCandidates[visualStep%rotationCandidates.length]:null;
 const rotatedSrc=rotated&&(safeGalleryUrl(rotated.thumbnailUrl)||safeGalleryUrl(rotated.imageUrl));
 const rotatingPhoto=rotated&&rotatedSrc?{src:rotatedSrc,title:rotated.title,source:rotated.source}:null;
 const photo=pinnedPhoto&&!blockedPhotos.has(pinnedPhoto.src)?pinnedPhoto:
  rotatingPhoto||automaticPhoto;
 // Reset cross-answer photos, so an old Mustang cannot linger under an
 // unrelated Lamborghini request while the new source photo is loading.
 // Keep the outgoing sourced picture beneath the incoming one for the
 // full 500ms dissolve. Fast swipes update only after the visual debounce.
 const lastPicture=useRef<Photo|null>(null);
 const lastPictureKey=useRef(presentationKey);
 const [previousPicture,setPreviousPicture]=useState<Photo|null>(null);
 useEffect(()=>{
  const old=lastPictureKey.current===presentationKey?lastPicture.current:null;
  if(lastPictureKey.current!==presentationKey){
   lastPictureKey.current=presentationKey;
   setPreviousPicture(null);
  }
  if(old?.src===photo?.src)return;
  if(old)setPreviousPicture(old);
  lastPicture.current=photo||null;
  const timer=window.setTimeout(()=>setPreviousPicture(null),1_100);
  return()=>window.clearTimeout(timer);
 },[photo?.src,presentationKey]);
 const mapLink=map?safeDestination(map.href):null;
 const videoCandidate=relevantVideos[videoIndex]||null;
 const videoLink=videoCandidate?.url||(video?safeDestination(video.href):null);
 const videoSource=videoLink?directVideo(videoLink):null;
 const embeddedId=videoCandidate?.videoId||youtubeId(videoLink);
 const videoPoster=safeGalleryUrl(videoCandidate?.thumbnail)||safeGalleryUrl(video?.image);
 const hasVideo=Boolean(videoCandidate||video);
 const mediaTopic=mediaPlan.videoSubject?.includes("hijrah")?"hijrah":
  mediaPlan.subject?.toLowerCase()||"";
 const beatWords=mediaTopic.split(/\W+/).filter(t=>t.length>=4);
 const firstTopicalBeat=scenes.findIndex(s=>
  (s.kind==="passage"||s.kind==="answer")&&beatWords.some(word=>
   s.narration.toLowerCase().includes(word)));
 const firstSpokenBeat=scenes.findIndex(s=>s.kind==="passage"||s.kind==="answer");
 const videoBeat=firstTopicalBeat>=0?firstTopicalBeat:firstSpokenBeat>=0?firstSpokenBeat:0;
 // Even explicit videos belong to ONE relevant scene, not every slide.
 // The user can still request or reopen the verified source manually.
 const videoMode=hasVideo&&(showVideo||chosen===videoBeat&&
  (mediaPlan.videoRequested||Boolean(mediaPlan.videoSubject)));
 const quoteKey=scene?.kind==="verse"?scene.verse.key:citedVerseKey(scene?.narration||"");
 const [verifiedQuote,setVerifiedQuote]=useState<VerifiedVerse|null>(null);
 // Warm at most two exact, already-cited verses at the start of the answer.
 // Citation slides should not be replaced by an image while a lookup starts.
 const quotedKeys=useMemo(()=>[...new Set(scenes.map(s=>citedVerseKey(s.narration)).filter(
  (key):key is string=>Boolean(key)))].slice(0,2),[scenes]);
 const quotedKeysId=quotedKeys.join("|");
 useEffect(()=>{
  if(!quotedKeysId)return;
  const controller=new AbortController();
  for(const key of quotedKeys){
   if(verifiedQuoteCache.has(key))continue;
   void fetch("/api/hudhud/verse?key="+encodeURIComponent(key),{signal:controller.signal})
    .then(async response=>response.ok?await response.json() as VerifiedVerse:null)
    .then(data=>{
     if(controller.signal.aborted||!data||data.key!==key||!data.arabic?.trim()||!data.english?.trim())return;
     verifiedQuoteCache.set(key,data);
     if(key===quoteKey)setVerifiedQuote(data);
    }).catch(()=>{});
  }
  return()=>controller.abort();
 },[quotedKeysId]);

 useEffect(()=>{
  if(!quoteKey||scene?.kind==="verse"){setVerifiedQuote(null);return}
  const cached=verifiedQuoteCache.get(quoteKey);
  if(cached){setVerifiedQuote(cached);return}
  let active=true;
  const controller=new AbortController();
  setVerifiedQuote(null);
  void fetch("/api/hudhud/verse?key="+encodeURIComponent(quoteKey),{signal:controller.signal})
   .then(async res=>res.ok?await res.json() as VerifiedVerse:null)
   .then(data=>{if(!active||!data||data.key!==quoteKey||!data.arabic?.trim()||!data.english?.trim())return;
    verifiedQuoteCache.set(quoteKey,data);setVerifiedQuote(data)})
   .catch(()=>{});
  return()=>{active=false;controller.abort()};
 },[quoteKey,scene?.kind]);
 const verseData=scene?.kind==="verse"?scene.verse:verifiedQuote?.key===quoteKey?verifiedQuote:null;
 // Reuse the Qur'an Reader's audio manifest and Alafasy fallback.
 // Actual Arabic recitation is only initiated by a user tap, never synthetic speech.
 const verseKey=verseData?.key||"";
 const verseAudio=useRef<HTMLAudioElement|null>(null);
 const [verseReciting,setVerseReciting]=useState(false);
 const [verseAudioUrl,setVerseAudioUrl]=useState<string|null>(null);
 const [verseAudioError,setVerseAudioError]=useState(false);
 useEffect(()=>{
  verseAudio.current?.pause();verseAudio.current=null;
  setVerseReciting(false);setVerseAudioUrl(null);setVerseAudioError(false);
  if(!verseKey)return;
  const match=/^(\d{1,3}):(\d{1,3})$/.exec(verseKey);
  if(!match)return;
  const controller=new AbortController();
  const params=new URLSearchParams({reciter:"ar.alafasy",chapter:match[1],verse:match[2]});
  void fetch("/api/quran-audio?"+params,{signal:controller.signal})
   .then(async res=>res.ok?await res.json() as {available?:boolean;url?:string}:null)
   .then(data=>{if(!controller.signal.aborted&&data?.available&&data.url?.startsWith("https://"))setVerseAudioUrl(data.url)})
   .catch(()=>{});
  return()=>{controller.abort();verseAudio.current?.pause();verseAudio.current=null};
 },[verseKey]);
 const stopVerseRecitation=()=>{
  const clip=verseAudio.current;verseAudio.current=null;
  if(clip){clip.onended=null;clip.onerror=null;clip.pause()}
  setVerseReciting(false);
 };
 const toggleVerseRecitation=()=>{
  if(verseAudio.current){stopVerseRecitation();return}
  const match=/^(\d{1,3}):(\d{1,3})$/.exec(verseKey);
  if(!match)return;
  if(storyboard?.playing&&!playbackPaused)onPause?.();
  window.dispatchEvent(new Event("1muslim:audio-focus"));
  // Start on the tap: Safari can reject playback after an async fetch.
  const url=verseAudioUrl||
   "https://cdn.islamic.network/quran/audio/128/ar.alafasy/"+match[1]+"/"+match[2]+".mp3";
  const clip=new Audio(url);clip.preload="auto";verseAudio.current=clip;
  setVerseAudioError(false);
  clip.onended=()=>{if(verseAudio.current===clip){verseAudio.current=null;setVerseReciting(false)}};
  clip.onerror=()=>{if(verseAudio.current===clip){verseAudio.current=null;setVerseReciting(false);setVerseAudioError(true)}};
  void clip.play().then(()=>{if(verseAudio.current===clip)setVerseReciting(true)})
   .catch(()=>{if(verseAudio.current===clip){verseAudio.current=null;setVerseReciting(false);setVerseAudioError(true)}});
 };
 // A real named subject deserves source-backed media. Do not swap
 // its final slide for unverified AI art or HudHud's own bird logo.
 const showGenerated=Boolean(closingIllustration&&visualIndex===scenes.length-1&&
  !line.profileAvatar&&!verseData&&!qibla&&!map&&!videoMode);
 const mediaKind=line.profileAvatar?"avatar":verseData?"verse":qibla?"qibla":map?"map":videoMode?"video":showGenerated?"generated":photo?"photo":"topic";
 // Do not rotate during religious text, movies, user browsing, a hidden tab,
 // reduced-motion preference, or manual review of an individual photo.
 useEffect(()=>{
  const allowed=hudHudShouldRotateImages({
   hasMultipleRelevantImages:rotationCandidates.length>1,playing:Boolean(storyboard?.playing),
   paused:playbackPaused,browsing,pinned:Boolean(pinnedPhoto),expanded:mediaExpanded,
   modalOpen:showMediaInfo,videoActive:videoMode||videoPlaying||showGenerated,
   scriptureActive:Boolean(verseData||qibla||map||line.profileAvatar),
   pageHidden:document.hidden,
   reducedMotion:window.matchMedia("(prefers-reduced-motion: reduce)").matches
  });
  if(!allowed)return;
  const timer=window.setTimeout(()=>{
   if(document.hidden)return;
   setVisualBeat(old=>({key:visualBeatKey,step:old.key===visualBeatKey?old.step+1:1}));
  },hudHudNextImageHoldMs(visualStep));
  return()=>window.clearTimeout(timer);
 },[visualBeatKey,visualStep,rotationCandidates.length,storyboard?.playing,
  playbackPaused,browsing,pinnedPhoto,mediaExpanded,showMediaInfo,videoMode,
  videoPlaying,showGenerated,verseData,qibla,map,line.profileAvatar]);

 // Quiet-mode check-in: a 60-second pause offers Qur'an/DeepWatch paths.
 // No unsolicited sound, tracking, recording or forced microphone restart.
 // A 3-second visual night cue is gentle, local-clock based and dismissible.
 const [idleOffer,setIdleOffer]=useState(false);
 const [nightCue,setNightCue]=useState(false);
 const [dayCue,setDayCue]=useState(false);
 useEffect(()=>{
  let idleTimer:number|undefined,nightTimer:number|undefined,offerTimer:number|undefined;
  const cancel=()=>{
   window.clearTimeout(idleTimer);window.clearTimeout(nightTimer);
   window.clearTimeout(offerTimer);
  };
  const begin=()=>{
   cancel();setIdleOffer(false);setNightCue(false);setDayCue(false);
   if(document.hidden||storyboard?.playing||speaking||videoPlaying||verseReciting||playbackPaused)return;
   idleTimer=window.setTimeout(()=>{
    if(document.hidden)return;
    setIdleOffer(true);
    if(hudHudNightCueAt(new Date().getHours()))setNightCue(true);
    else setDayCue(true);
    nightTimer=window.setTimeout(()=>{
     setNightCue(false);setDayCue(false);
    },HUDHUD_NIGHT_LIGHT_MS);
    offerTimer=window.setTimeout(()=>setIdleOffer(false),15_000);
   },HUDHUD_VISUAL_IDLE_MS);
  };
  const activity=(event:Event)=>{
   if((event.target as Element|null)?.closest?.(".hldIdleOffer"))return;
   begin();
  };
  const visible=()=>begin();
  begin();
  window.addEventListener("pointerdown",activity,{passive:true});
  window.addEventListener("keydown",activity);
  window.addEventListener(HUDHUD_VOICE_INPUT_EVENT,activity);
  document.addEventListener("visibilitychange",visible);
  return()=>{
   cancel();
   window.removeEventListener("pointerdown",activity);
   window.removeEventListener("keydown",activity);
   window.removeEventListener(HUDHUD_VOICE_INPUT_EVENT,activity);
   document.removeEventListener("visibilitychange",visible);
  };
 },[presentationKey,storyboard?.playing,speaking,videoPlaying,verseReciting,playbackPaused]);
 const groupCount=Math.max(1,Math.ceil(mediaPhotos.length/3));
 const galleryPhotos=mediaExpanded&&mediaPhotos.length>=3
  ?mediaPhotos.slice(photoPage*3,photoPage*3+3):[];
 const nextPhotoPage=(direction:number)=>{
  setBrowsing(true);setInteractionKey(key=>key+1);
  setPhotoPage(old=>Math.max(0,Math.min(groupCount-1,old+direction)));
 };
 const mediaSummary=describeHudHudMedia(mediaPlan.subject,mediaPhotos,
  relevantVideos.length?relevantVideos:video?[{title:video.title}]:[]);
 const activeText=scene?.kind==="verse"?scene.verse.english:scene?.kind==="hadith"?scene.hadith.excerpt:
  scene?.kind==="passage"?scene.narration:scene?.kind==="answer"?scene.text:scene?.narration||"";
 // A quiet image-expanded/gallery beat must not show a boilerplate placeholder
 // in the speech card. Preserve the real narration already spoken instead.
 const lastNarratedScene=[...scenes.slice(0,chosen+1)].reverse().find(item=>item.narration.trim());
 const displayText=cleanHudHudPresentationText(plain(activeText||lastNarratedScene?.narration||line.content));
 // Only factual, source-caption-verified images can enter the narration card.
 // Showing 2-3 small thumbnails lets a listener choose which REAL image
 // becomes the large background behind this exact same glass card.
 const inlinePhotos=useMemo(()=>{
  const beat=scenes[chosen]?.narration||"";
  const precise=hudHudNamedSceneSubject(beat);
  const ranked=mediaPhotos.filter(item=>(
   !precise||hudHudSourceMatchesSubject(item.title,precise))&&
   hudHudPhotoIsRelevant(item.title,visualQuestion,beat)&&
   hudHudCarBrandMatches(item.title,beat));
  const selected=selectHudHudScenePhoto(ranked,beat,visualQuestion);
  const ordered=selected?[selected,...ranked.filter(item=>item.imageUrl!==selected.imageUrl)]:ranked;
  const seen=new Set<string>();
  return ordered.filter(item=>{
   const url=safeGalleryUrl(item.thumbnailUrl)||safeGalleryUrl(item.imageUrl);
   if(!url||blockedPhotos.has(url)||seen.has(url))return false;
   seen.add(url);return true;
  }).slice(0,3);
 },[mediaPhotos,scenes,chosen,visualQuestion,rejectedPhotoUrls,failedPhotoUrls]);
 // Glass card describes the image, never repeats narration or overlays Arabic.
 const imageDescription=photo?.title?.trim()||"";
 const contextText=verseData?(scene?.kind==="verse"?"":plain(verseData.english)):photo?"":(currentNamedPlace||mediaPlan.subject)?
  "Finding a relevant sourced photograph of "+(currentNamedPlace||mediaPlan.subject):"";
 const contextLabel=verseData?"QUR’AN · "+verseData.key:photo?"SOURCE IMAGE · "+(photo.source||"WEB SOURCE"):mediaPlan.subject?"TOPIC · "+mediaPlan.subject:"HUDHUD · STORY";
 const activeChar=(storyboard?.playing||playbackPaused)&&chosen===liveIndex?Math.min(Math.max(storyboard?.activeChar??0,0),activeText.length):0;
 const spokenChars=activeChar?cleanHudHudPresentationText(plain(activeText.slice(0,activeChar))).length:0;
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
    ignoreSwipeTap.current=true;
    window.setTimeout(()=>{ignoreSwipeTap.current=false},450);
    if((event.target as HTMLElement).closest(".hldMedia")&&mediaPhotos.length>1&&!videoMode){
     nextPhotoPage(dx<0?1:-1);return;
    }
    go(dx<0?1:-1);
   }
 };
 const bringForward=(layer:"text"|"media")=>{setFront(layer);drag.setFront(layer)};
 return <section ref={node=>{if(!cardDrag)ownCardDrag.stageRef.current=node}} className="hldDeck" data-night-cue={nightCue?"true":"false"} data-day-cue={dayCue?"true":"false"} data-front={cardDrag?drag.front:front} data-media={mediaKind} data-inline-photos={inlinePhotos.length?"true":"false"} data-pinned={pinnedPhoto?"true":"false"} data-expanded={mediaExpanded&&mediaKind==="photo"?"true":"false"}
  data-resting={Boolean(storyboard&&!storyboard.playing&&!playbackPaused&&!speaking)} aria-label="HudHud floating image, context and narration cards"
   onTouchStart={touchBegin} onTouchEnd={touchFinish} onTouchCancel={()=>{touchStart.current=null}}
   onKeyDown={keyNav}>
  <div className="hldMedia" style={drag.style("media")} data-card-dragged={drag.moved("media")?"true":"false"} data-card-dragging={drag.dragging==="media"?"true":"false"} data-card-landing={drag.landing.media||"none"} tabIndex={0} role="group" aria-label={mediaKind==="qibla"?"Live Qibla compass":mediaKind==="map"?"Map card":"HudHud media card"}
    onPointerDownCapture={()=>bringForward("media")} onFocus={()=>bringForward("media")}>
   {mediaKind==="avatar"?<button type="button" className="hldAvatar" aria-label="Edit your profile avatar in Settings" onClick={()=>window.dispatchEvent(new CustomEvent("1muslim:open-settings",{detail:{section:"avatar"}}))}>
     {line.profileAvatar?.src?<img src={line.profileAvatar.src} alt={"Profile picture of "+line.profileAvatar.displayName}/>:
      <span>{line.profileAvatar?.initials||"1M"}</span>}
     <strong>{line.profileAvatar?.displayName}</strong><small>Tap to edit your photo</small>
    </button>:
    mediaKind==="qibla"?<div className="hldCompass"><ProfileQiblaCompass/></div>:
    mediaKind==="verse"&&verseData?<div className="hldQuranArt hudVersePresentation">
       <span className="hldQuranKicker">القرآن الكريم</span>
       <HudHudVerseCard verseKey={verseData.key} verseData={verseData} href={"/quran-library?verse="+encodeURIComponent(verseData.key)} featured
        spokenChars={scene?.kind==="verse"&&(storyboard?.playing||playbackPaused)?Math.max(0,storyboard?.activeChar??0):undefined}/>
      </div>:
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
          <div className="hldVideoPosterPlaceholder"><img className="hldVideoBirdFallback" src="/assets/hudhud-logo.PNG" alt="" loading="lazy"/><strong>{videoCandidate?.title||video?.title||"Video"}</strong></div>}
         <button type="button" className="hldPlayVideo" onClick={()=>setVideoPlaying(true)}
          aria-label={"Play "+(videoCandidate?.title||video?.title||"video")+" in HudHud"}>▶ Play source video</button></>}
      {videoLink&&<a href={videoLink} target="_blank" rel="noopener noreferrer">Original source ↗</a>}
     </div>:
    galleryPhotos.length>0?<div className={"hldTripleGallery"+(photoPage%2===0?" tallRight":"")}>
      {galleryPhotos.map((item,index)=><img key={item.imageUrl+index}
       src={safeGalleryUrl(item.thumbnailUrl)||safeGalleryUrl(item.imageUrl)||""}
       alt={item.title} loading="lazy" referrerPolicy="no-referrer"
       onError={()=>imageLoadFailed(safeGalleryUrl(item.thumbnailUrl)||safeGalleryUrl(item.imageUrl)||"")}/>)}
     </div>:

    mediaKind==="generated"&&closingIllustration?
    <div className="hldGeneratedArtwork">
      <img src={closingIllustration.src} alt={closingIllustration.title||"HudHud's generated closing illustration"} loading="eager"/>
      <span>AI-generated illustration · HudHud by One Muslim · not a documentary photograph</span>
    </div>:
    photo?<><div className="hldPhotoCrossfade">
       {previousPicture?.src&&previousPicture.src!==photo.src&&
        <img className="hldPhotoPrevious" src={previousPicture.src} alt="" aria-hidden="true" referrerPolicy="no-referrer"/>}
       <img className="hldPhotoCurrent" key={photo.src} src={photo.src} alt={photo.title||"Relevant source photo"} loading="eager" referrerPolicy="no-referrer"
         onError={()=>imageLoadFailed(photo.src)}/>
      </div>{photo.source&&<small className="hldCredit">{photo.source}</small>}</>:
    <div className="hldTopicCanvas" aria-label={currentNamedPlace||mediaPlan.subject?
     "Finding accurate visual references for "+(currentNamedPlace||mediaPlan.subject):"HudHud spoken explanation"}>
       <span className="hldTopicKicker">HUDHUD · PHOTO SEARCH</span>
       <strong>{currentNamedPlace||mediaPlan.subject||"Finding photos"}</strong>
       <span className="hldTopicCaption">Waiting for a matching sourced photo, rather than showing an unrelated image.</span>
      </div>}
  </div>
  <button {...drag.gripProps("media")} onClick={event=>event.stopPropagation()}><span aria-hidden="true">⠿</span></button>
  {mediaKind==="photo"&&mediaPhotos.length>1&&<button type="button" className="hldExpandGallery" aria-expanded={mediaExpanded}
    onClick={()=>{setMediaExpanded(value=>!value);setPhotoPage(0);setBrowsing(true)}}>
    {mediaExpanded?"↙ Back":"▦ Photos"}
   </button>}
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
       <button type="button" className="hldMediaReject" aria-label={"Mark photo "+(index+1)+" inaccurate"}
        onClick={()=>rejectPhoto(safeGalleryUrl(item.thumbnailUrl)||safeGalleryUrl(item.imageUrl)||"")}>Not relevant</button>
      </li>)}
    </ol>}
    {relevantVideos.length>0&&<ol className="hldMediaCatalog" aria-label="Videos and their sources">
      {relevantVideos.map((item,index)=><li key={item.videoId}>
       <span>Video {index+1}: {item.title} · {item.source}</span>
       <a href={item.url} target="_blank" rel="noopener noreferrer">Source ↗</a>
      </li>)}
    </ol>}
    {onDescribeMedia&&<button type="button" className="hldMediaSpeak" onClick={()=>onDescribeMedia(mediaSummary)}>▶ Hear HudHud describe</button>}
   </aside>}
  <aside className="hldContextCard" aria-label={verseData?"Verified Qur'an source and recitation controls":"HudHud image context"}>
    <span className="hldContextLabel">{contextLabel}</span>
    {!verseData&&imageDescription&&<strong className="hldImageDescription">{imageDescription}</strong>}
    {contextText&&<p className={verseData?"hldVerseContextTranslation":undefined}>{contextText}</p>}
    {verseData?<div className="hldVerseAudioControls">
      <small>Verified Arabic · {verseData.translation} English translation below the cover</small>
      <button type="button" className="hldVersePlay" onClick={toggleVerseRecitation}
       aria-label={verseReciting?"Stop Arabic Qur'an recitation":"Hear Arabic Qur'an recitation"}>
       {verseReciting?"Ⅱ Stop recitation":"▶ Hear Arabic"}
      </button>
      {verseAudioError&&<small role="status">Recitation unavailable. Open Qur'an Library to read.</small>}
     </div>:null}
   </aside>
  <article className="hldText" style={drag.style("text")} data-card-dragged={drag.moved("text")?"true":"false"} data-card-dragging={drag.dragging==="text"?"true":"false"} data-card-landing={drag.landing.text||"none"} tabIndex={0} role="button"
    aria-label={playbackPaused?"Resume HudHud narration":storyboard?.playing?"Pause HudHud narration":"Play HudHud narration from this slide"}
    aria-pressed={Boolean(playbackPaused)}
    onPointerDownCapture={()=>bringForward("text")} onFocus={()=>bringForward("text")}
    onClick={event=>{if(ignoreSwipeTap.current)return;
     if(verseAudio.current)stopVerseRecitation();
     if((event.target as HTMLElement).closest("a,button,input,textarea"))return;
     if(storyboard?.playing||playbackPaused)onPause?.();else onPlayFrom?.(chosen)}}
    onKeyDown={event=>{if(event.target!==event.currentTarget||!["Enter"," "].includes(event.key))return;
     event.preventDefault();event.stopPropagation();
     if(verseAudio.current)stopVerseRecitation();
     if(storyboard?.playing||playbackPaused)onPause?.();else onPlayFrom?.(chosen)}}>
   <header><button {...drag.gripProps("text")} onClick={event=>event.stopPropagation()}><span aria-hidden="true">⠿</span></button><span className="hldWave" aria-hidden="true">▥</span><strong>{scene?.kind==="verse"?"ENGLISH TRANSLATION":verseData?"HUDHUD EXPLAINS":scene?.kind==="hadith"?"HADITH":listening?"HUDHUD LISTENING":scene&&!scene.narration.trim()?"HUDHUD · PHOTO":"HUDHUD PRESENTING"}</strong>
     <small className="hldNarrationToggle">{playbackPaused?"▶ Resume":storyboard?.playing?"Ⅱ Pause":"▶ Play"}</small></header>
   <div className="hldTextScroll">
    {scene?.kind==="verse"&&!verseData&&<div className="hldVerse">
       <small>{scene.verse.key}</small>
       <p lang="ar" dir="rtl">{scene.verse.arabic}</p>
       <small>English translation · {scene.verse.translation}</small>
     </div>}
    {scene?.kind==="hadith"&&<small className="hldSource">{scene.hadith.collection} {scene.hadith.number}</small>}
    <p>{displayText?(spokenChars>0?<><mark>{displayText.slice(0,spokenChars)}</mark>{displayText.slice(spokenChars)}</>:displayText):"Your answer is being prepared."}</p>
    {!verseData&&!qibla&&!map&&!videoMode&&inlinePhotos.length>0&&
     <div className="hldInlinePhotoSection" aria-label="Choose a real sourced photo to display behind HudHud">
      <div className="hldInlinePhotoRow">{inlinePhotos.map((item,index)=>{
       const src=safeGalleryUrl(item.thumbnailUrl)||safeGalleryUrl(item.imageUrl)||"";
       const original=safeGalleryUrl(item.imageUrl)||src;
       return <button type="button" key={original+"|"+index}
        className={"hldInlinePhoto"+(pinnedPhoto?.src===original?" hldInlinePhotoChosen":"")}
        aria-label={"Show "+item.title+" as the large photo behind this card"}
        aria-pressed={pinnedPhoto?.src===original}
        title={item.title}
        onClick={event=>{event.stopPropagation();setPinnedPhoto({
         src:original,title:item.title||"Sourced photograph",source:item.source});
         setMediaExpanded(false);setPhotoPage(0);setFront("text")}}>
        <img src={src} alt={item.title} loading="lazy" referrerPolicy="no-referrer"
         onError={()=>imageLoadFailed(src)}/>
        <small>{(item.title||"Photo").slice(0,40)}</small>
       </button>;
      })}</div>
      {pinnedPhoto&&<button type="button" className="hldInlineAuto"
       onClick={event=>{event.stopPropagation();setPinnedPhoto(null)}}
       aria-label="Resume automatic photo changes with HudHud's narration">↻ Resume auto photos</button>}
     </div>}
    {scene?.kind==="hadith"&&<a href={scene.hadith.sourceUrl} target="_blank" rel="noopener noreferrer">Verify hadith ↗</a>}
   </div>
  </article>
  {idleOffer&&<aside className="hldIdleOffer" aria-label="HudHud quiet check-in">
    <button type="button" className="hldIdleDismiss" onClick={()=>{setIdleOffer(false);setNightCue(false);setDayCue(false)}} aria-label="Dismiss HudHud check-in">×</button>
    <strong>Still exploring?</strong>
    <p>I was just checking whether you're still here. Sorry to interrupt. I'll be quiet until you're ready.</p>
    <div className="hldIdleChoices">
     {onDescribeMedia&&<button type="button" onClick={()=>{setIdleOffer(false);onDescribeMedia("Sorry to interrupt. I was checking whether you were still here. I'll be quiet now. You can explore the Qur'an or watch Qur'an videos on DeepWatch.")}}>▶ Hear HudHud</button>}
     <a href="/quran-library">Read or play Qur’an</a>
     <a href="/deepwatch?tab=quran">Explore Qur’an videos</a>
    </div>
   </aside>}
  <span className="hldSrOnly">Swipe left or right to explore previous or upcoming presentation slides. HudHud automatically returns to the live slide after a short pause.</span>
  <span className="hldSrOnly" aria-live="polite">{browsing?"Selected presentation slide "+(chosen+1):speaking?"HudHud is speaking":""}</span>
 </section>;
}
