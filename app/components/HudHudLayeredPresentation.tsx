"use client";
import {topicalTitle,africaRequest} from "../lib/hudhud-continuity";

import {createPortal} from "react-dom";
import HudHudImageCredits from "../search/HudHudImageCredits";
import {creditBook,slideCursor,type CreditBook,type CreditPhoto} from "../lib/hudhud-slide-entry";
import {useCallback,useLayoutEffect,useEffect,useMemo,useRef,useState,type KeyboardEvent,type TouchEvent} from "react";
import ProfileQiblaCompass from "./ProfileQiblaCompass";
import HudHudExpressionOverlay from "./HudHudExpressionOverlay";
import HudHudPhotoBrandOverlay from "./HudHudPhotoBrandOverlay";
import {matchesContext,sentenceSubject} from "../lib/hudhud-visual-training";
import {UnsplashPhotoCredit,trackUnsplashPhotoSelection} from "./UnsplashPhotoCredit";
import HudHudMovieIcon from "./HudHudMovieIcon";
import {planHudHudExpressionCue} from "../lib/hudhud-expression-cues";
import {useHudHudCardPositions,type HudHudCardPositions} from "./useHudHudCardPositions";
import HudHudVerseCard from "./HudHudVerseCard";
import HudHudProphetCalligraphy from "./HudHudProphetCalligraphy";
import {hudHudProphetVisual} from "../lib/hudhud-prophet-visual";
import {buildHudHudStoryboard} from "../lib/hudhud-storyboard";
import {hudHudCitedVerseKey as citedVerseKey} from "../lib/hudhud-quran-request";

import {safeGalleryUrl} from "../search/search-home-gallery-data";
import {hudHudHeelEvidence} from "../lib/hudhud-footwear-visuals";
import {useHudHudTopicImages} from "../search/useHudHudTopicImages";
import {useHudHudApprovedVideos} from "../search/useHudHudApprovedVideos";
import HudHudClipPlayer,{type HudHudSceneClip,type HudHudClipTransport} from "./HudHudClipPlayer";
import HudHudMotionOverlay from "./HudHudMotionOverlay";
import {hudHudMayPresentPublicMotion} from "../lib/hudhud-motion-policy";
import HudHudPillarStage from "./HudHudPillarStage";
import HudHudNumberedBeat,{HudHudPresentationOrb} from "../search/HudHudNumberedBeat";
import {hudHudSpokenListCue} from "../lib/hudhud-spoken-list-cue.mjs";
import {hudHudPillarCard} from "../lib/hudhud-pillar-card";
import {historicalImageEvidence,historicalTopic} from "../lib/hudhud-home-media";
import {planHudHudMedia,describeHudHudMedia} from "../lib/hudhud-media-director";
import {selectHudHudScenePhoto} from "../lib/hudhud-scene-photo";
import {rankHudHudBeatPhotos,buildHudHudFilmstrip,hudHudPhotoAssetKey,allocateHudHudBeatPhotos,hudHudDistinctScenePhotos} from "../lib/hudhud-smart-photo-filmstrip";
import {buildHudHudSceneVisuals,hudHudPhotoMatchesBeatCategory} from "../lib/hudhud-scene-visual";
import {hudHudNamedSceneSubject,hudHudNamedSceneTopics,hudHudPublicMediaSubject} from "../lib/hudhud-scene-topics";
import {hudHudScreenMediaSeries,hudHudResolvedScreenTitle} from "../lib/hudhud-screen-media";
import {hudHudImageTopics} from "../lib/hudhud-image-subject";
import {hudHudPublicTopicsInAnswer,hudHudPublicBeatFocus} from "../lib/hudhud-public-scene-topics";
import {visualEvidence,visualLock} from "../lib/hudhud-open-visual-intent";
import {hudHudVisualKeywordCues} from "../lib/hudhud-visual-keyword-timeline";
import {hudHudAssignSpokenPhotos,hudHudCarryPhotoForScene,hudHudPhotoMatchesSpokenCue,hudHudNextAssignedPhotoSrc,hudHudPhotoForPresentation,hudHudPhotoReservedForOtherScene,hudHudRecordPhotoFailure,hudHudReserveSpokenPhotos,hudHudSpokenCueAtChar,hudHudVisualIndexForPresentation} from "../lib/hudhud-spoken-photo-sync";
import {hudHudFamilyPhotoMetadataAllowed,hudHudConversationNeedsNoWebPhotos,hudHudPhotoIsSuitableDisplayFormat} from "../lib/hudhud-family-visual-safety.ts";
import {hudHudDiversePhotoSequence} from "../lib/hudhud-photo-variety.ts";
import {hudHudPhotoIsRelevant,hudHudVideoIsRelevant,hudHudSourceMatchesSubject,hudHudCarBrandMatches} from "../lib/hudhud-media-relevance";
import {cleanHudHudPresentationText} from "../lib/hudhud-media-copy";
import {HUDHUD_CINEMATIC_IMAGE_FADE_MS} from "../lib/hudhud-cinematic-timing";
import {useHudHudSinglePhotoDirector} from "../lib/use-hudhud-single-photo-director";
import {hudHudCinematicTransitionFor,hudHudRapidCueTransition,HUDHUD_RAPID_CUE_TRANSITION_MS,type HudHudPhotoLane,type HudHudQueuedPhoto} from "../lib/hudhud-single-photo-director";
import {hudHudApprovedPlaceVisual} from "../lib/hudhud-visual-places";
import type {HudHudLine,HudHudStoryboardPlayback} from "../hudhud/HudHudFocusStage";
import "./hudhud-layered-presentation.css";
import "./hudhud-always-visual-stage.css";
import "./hudhud-slide-transport.css";
import "./hudhud-movie-editor.css";
import "./hudhud-deepwatch-clips.css";
import "./hudhud-photo-canvas-playback.css";

type Photo=CreditPhoto&{src:string;pinned?:boolean};
type Props={
  creditHost?:HTMLElement|null;
  editorHost?:HTMLElement|null;
  homeOwnsBeat?:boolean;
  creditHistory?:CreditBook;
  presentationSession?:string;
  suspended?:boolean;
  onMediaPlayer?:(transport:HudHudClipTransport|null)=>void;
  line:HudHudLine;
  question?:string;
  privateConversation?:boolean;
  /** Search Home uses one active motion owner: photo hero OR narrated overlay. */
  motionEnabled?:boolean;
  storyboard?:HudHudStoryboardPlayback|null;
  speaking?:boolean;
  listening?:boolean;
  playbackPaused?:boolean;
  fallbackPhoto?:Photo|null;
  /** Undefined returns control to ordinary media. Null holds the neutral stage. */
  portraitFrame?:Photo|null;
  closingIllustration?:{src:string;title:string}|null;
  cardDrag?:HudHudCardPositions;
  allowCardDrag?:boolean;
  onPause?:()=>void;
  onPlayFrom?:(index:number)=>void;
  onSelectSlide?:(index:number)=>void;
  /** Command Center Grid View button, no duplicate gallery or media state. */
  gridViewRequest?:number;
  onReset?:()=>void;
  onSpeakerToggle?:()=>void;
  speakerOn?:boolean;
  onDescribeMedia?:(description:string)=>void;
  /** Second tap on a manually promoted image opens HudHud on THAT subject. */
  rejectedByOwner?:string[];
  onPhotoSubjectQuery?:(subject:string)=>void;
  /** Search Home foreground reads this one director; never runs a second slideshow. */
  onDirectedPhotoChange?:(photo:Photo|null)=>void;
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
const NO_FAILED_PHOTOS:string[]=[];
// Autoplay dwell is centrally owned by useHudHudSinglePhotoDirector.
const HUDHUD_IMAGE_DISSOLVE_MS=HUDHUD_CINEMATIC_IMAGE_FADE_MS;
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
 line,rejectedByOwner,creditHost,editorHost,homeOwnsBeat=false,creditHistory,presentationSession,onMediaPlayer,suspended=false,question="",privateConversation=false,motionEnabled=true,storyboard=null,speaking=false,listening=false,playbackPaused=false,portraitFrame,fallbackPhoto=null,closingIllustration=null,cardDrag,allowCardDrag=true,onPause,onPlayFrom,onSelectSlide,onReset,onSpeakerToggle,speakerOn=true,onDescribeMedia,onPhotoSubjectQuery,onDirectedPhotoChange,gridViewRequest=0
}:Props){
 const ownCardDrag=useHudHudCardPositions("companion");
 const drag=cardDrag||ownCardDrag;
 // Search Home locks both image and text coordinates; other HudHud screens retain their own controls.
 const staticHomeMedia=Boolean(cardDrag&&!allowCardDrag);
 const scenes=useMemo(()=>buildHudHudStoryboard(line),[line]);
 const sceneVisualTopics=useMemo(()=>buildHudHudSceneVisuals(scenes),[scenes]);

 const mediaPlan=useMemo(()=>planHudHudMedia(privateConversation?"private":question,
  privateConversation?"":line.content),[privateConversation,question,line.content]);
 const screenPosterStory=Boolean(hudHudScreenMediaSeries(question)||hudHudResolvedScreenTitle(question,line.content));
 // A short question may omit the place that HudHud identifies in its answer.
 // Keep the named source-verified site as the media anchor for EVERY scene,
 // including later voice beats that say "there" instead of "Cave of Hira".
 const compound=privateConversation?null:visualLock(question);
 const visualQuestion=historicalTopic(question)?question:mediaPlan.subject||question;
 // Even when HudHud returns one image, supplement it with verified topical
 // photographs instead of showing just that one throughout the presentation.
 // Count distinct displayable assets, not provider rows. Duplicate resized
 // images and rejected/missing sources must not suppress subject retrieval.
 const matchingProvidedImages=new Set((line.images||[]).flatMap(item=>{
  const src=safeGalleryUrl(item.imageUrl)||safeGalleryUrl(item.thumbnailUrl);
  if(privateConversation||!src||!safeGalleryUrl(item.pageUrl)||
   hudHudConversationNeedsNoWebPhotos(question)||!hudHudFamilyPhotoMetadataAllowed(item)||
   !hudHudPhotoIsSuitableDisplayFormat(item,question)||!topicalTitle(item.title,question)||
   !visualEvidence(item.title,compound)||historicalImageEvidence(item.title,question)===false||
   hudHudHeelEvidence(item.title,question)===false||!hudHudPhotoIsRelevant(item.title,question,"")||
   !hudHudApprovedPlaceVisual(src,question,line.content,item.pageUrl))return [];
  const identity=hudHudPhotoAssetKey(src);
  return identity?[identity]:[];
 })).size;
 const searchedPhotos=useHudHudTopicImages(privateConversation?"private":question,
  privateConversation?"":line.content,
  privateConversation||matchingProvidedImages>=8&&mediaPlan.keywordCues.length<=1,
  staticHomeMedia?10:0,undefined,presentationSession);
 // Personal, local-only "not relevant" feedback; do not upload a user's
 // browsing history or send an unreviewed photo back to image search.
 const [rejectedPhotoUrls,setRejectedPhotoUrls]=useState<string[]>([]);
 // Network/decode failures are transient to this committed presentation, not
 // permanent user feedback. A delayed callback from a previous turn must
 // not poison this turn's image pool, even if a source URL is reused.
 const presentationKey=presentationSession||JSON.stringify([question,line.content]);
 const failureScope=useMemo(()=>({presentationKey}),[presentationKey]);
 const activeFailureScope=useRef<typeof failureScope|null>(null);
 const [failureState,setFailureState]=useState<{scope:typeof failureScope;urls:string[]}|null>(null);
 const failedPhotoUrls=failureState?.scope===failureScope?failureState.urls:NO_FAILED_PHOTOS;
 useLayoutEffect(()=>{
  activeFailureScope.current=failureScope;
  return()=>{if(activeFailureScope.current===failureScope)activeFailureScope.current=null};
 },[failureScope]);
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
 const imageLoadFailed=(url:string)=>{
  if(activeFailureScope.current!==failureScope)return;
  setFailureState(previous=>hudHudRecordPhotoFailure(previous,activeFailureScope.current,failureScope,url,feedbackLimit));
 };
 // Explicit feedback is about the photograph, not its CDN dimensions.
 // A transient decode failure is still URL-specific: a viable alternate
 // rendition can be tried without resurrecting a user-rejected asset.
 const rejectedAssetKeys=new Set([...rejectedPhotoUrls,...(rejectedByOwner||[])].map(hudHudPhotoAssetKey).filter(Boolean));
 const failedSourceUrls=new Set(failedPhotoUrls);
 const isBlockedPhoto=(src:string)=>failedSourceUrls.has(src)||rejectedAssetKeys.has(hudHudPhotoAssetKey(src));
 // Resolve a viable rendition before ranking and reserving candidates. A
 // failed primary URL must not hide a working thumbnail of the same photo.
 const viablePhotoSrc=(photo:{imageUrl?:unknown;thumbnailUrl?:unknown})=>{
  const sources=[safeGalleryUrl(photo.imageUrl),safeGalleryUrl(photo.thumbnailUrl)].filter((src):src is string=>Boolean(src));
  if(sources.some(src=>rejectedAssetKeys.has(hudHudPhotoAssetKey(src))))return null;
  return sources.find(src=>!failedSourceUrls.has(src))||null;
 };
 const approvedVideos=useHudHudApprovedVideos(mediaPlan);
 const relevantVideos=useMemo(()=>approvedVideos.filter(clip=>
  hudHudVideoIsRelevant(clip.title,question,mediaPlan.videoSubject)),[approvedVideos,question,mediaPlan.videoSubject]);
 const sceneTopics=useMemo(()=>[...new Set([
  ...hudHudNamedSceneTopics(line.content,12),
  ...hudHudImageTopics(question,line.content).slice(1),
  ...hudHudPublicTopicsInAnswer(line.content,12).map(t=>t.query)
 ])].slice(0,12),[question,line.content]);
 const mediaPhotos=useMemo(()=>{
  const seen=new Set<string>();
  const eligible=privateConversation||hudHudConversationNeedsNoWebPhotos(question)?[]:[...(line.images||[]),...searchedPhotos]
   .flatMap(photo=>{
    const src=viablePhotoSrc(photo);
    const candidateKey=JSON.stringify([hudHudPhotoAssetKey(src||""),(photo.title||"").trim().toLowerCase()]);
    if(!topicalTitle(photo.title,question)||!visualEvidence(photo.title,compound)||!src||!safeGalleryUrl(photo.pageUrl)||hudHudHeelEvidence(photo.title,question)===false||historicalImageEvidence(photo.title,question)===false||!hudHudFamilyPhotoMetadataAllowed(photo)||!hudHudPhotoIsSuitableDisplayFormat(photo,question)||
     seen.has(candidateKey)||isBlockedPhoto(src)||
     !(compound||africaRequest(question)||hudHudPhotoIsRelevant(photo.title,visualQuestion,line.content)||
       mediaPlan.keywordCues.some(cue=>hudHudPhotoMatchesSpokenCue(photo.title,cue))||
       sceneTopics.some(topic=>hudHudSourceMatchesSubject(photo.title,topic))||
       scenes.some(part=>hudHudPhotoIsRelevant(photo.title,visualQuestion,part.narration)))||
     !hudHudApprovedPlaceVisual(src,visualQuestion,line.content,photo.pageUrl))return [];
    seen.add(candidateKey);return [{...photo,imageUrl:src}];
   });
  const cap=Math.min(30,Math.max(staticHomeMedia?10:3,mediaPlan.photoTarget||3,
   Math.min(15,line.images?.length||0)));
  // The incoming answer's overview images can fill this second cap even
  // when the retrieval hook already reserved one image per spoken subject.
  // Reserve again after the actual presenter safety gates; keep original
  // source metadata while deduplicating on the exact safe display URL.
  const spokenCues=[...scenes.flatMap(part=>hudHudVisualKeywordCues(question,part.narration||"",20)),
   ...mediaPlan.keywordCues];
  return hudHudReserveSpokenPhotos(eligible.map(photo=>({
   ...photo,imageUrl:safeGalleryUrl(photo.imageUrl)||safeGalleryUrl(photo.thumbnailUrl)||"",original:photo
  })),spokenCues,cap,hudHudPhotoAssetKey).map(photo=>photo.original);
 },[line.images,searchedPhotos,mediaPlan.photoTarget,mediaPlan.keywordCues,question,compound,staticHomeMedia,visualQuestion,line.content,sceneTopics,scenes,rejectedPhotoUrls,failedPhotoUrls,rejectedByOwner,privateConversation]);
 const [photoPage,setPhotoPage]=useState(0);
 const [showMediaInfo,setShowMediaInfo]=useState(false);
 const [showVideo,setShowVideo]=useState(false);
 const nativeVideo=useRef<HTMLVideoElement|null>(null);
 const bindVideo=useCallback((node:HTMLVideoElement|null)=>{
  nativeVideo.current=node;
  if(!node){onMediaPlayer?.(null);return}
  onMediaPlayer?.({
   snapshot:()=>({
    playing:!node.paused&&!node.ended,currentTime:node.currentTime,
    duration:Number.isFinite(node.duration)?node.duration:0,
    canSeek:node.seekable.length>0&&Number.isFinite(node.duration)
   }),
   playWithSound:()=>{
    if(document.hidden)return;
    node.muted=false;void node.play().catch(()=>{});
   },
   play:()=>{if(!document.hidden)void node.play().catch(()=>{})},
   pause:()=>node.pause(),
   seek:seconds=>{
    if(!node.seekable.length||!Number.isFinite(seconds))return;
    node.currentTime=Math.max(node.seekable.start(0),Math.min(node.seekable.end(node.seekable.length-1)-.1,seconds));
   }
  });
 },[onMediaPlayer]);
 useEffect(()=>{
  const pause=()=>{if(suspended||document.hidden)nativeVideo.current?.pause()};
  pause();
  document.addEventListener("visibilitychange",pause);
  return()=>document.removeEventListener("visibilitychange",pause);
 },[suspended]);
 const [videoPlaying,setVideoPlaying]=useState(false);
 const [videoIndex,setVideoIndex]=useState(0);
 const [videoMenuOpen,setVideoMenuOpen]=useState(false);
 const [videoCinema,setVideoCinema]=useState(false);
 const [momentBusy,setMomentBusy]=useState(false);
 const [momentStatus,setMomentStatus]=useState("");
 const [clipTimestampInput,setClipTimestampInput]=useState("");
 const [clipMoment,setClipMoment]=useState<{
  videoId:string;startSeconds:number;endSeconds:number;
  source:"caption"|"viewer"|"catalog";note:string;
 }|null>(null);
 const videoStartTimer=useRef<number|null>(null);
 const videoReturnTimer=useRef<number|null>(null);
 const momentRequest=useRef<AbortController|null>(null);
 const wasSpeakingBeforeVideo=useRef(false);
 const playbackPausedNow=useRef(playbackPaused);
 playbackPausedNow.current=playbackPaused;
 const onPauseNow=useRef(onPause);
 onPauseNow.current=onPause;
 const [viewIndex,setViewIndex]=useState(0);
 const [front,setFront]=useState<"text"|"media">("text");
 const [browsingKey,setBrowsingKey]=useState<string|null>(null);
 const browsing=browsingKey===presentationKey;
 const setBrowsing=(value:boolean)=>setBrowsingKey(value?presentationKey:null);
 // Full-size images are user-controlled, not the default presentation.
 const [mediaExpanded,setMediaExpanded]=useState(false);
 // A chosen thumbnail takes over the hero photo, with no remount or URL
 // navigation. It stays pinned until the user explicitly resumes Auto.
 // Manual selection belongs to its originating turn, including the render
 // before passive reset effects run. Never publish a previous turn's pin.
 const [pinnedSelection,setPinnedSelection]=useState<{presentationKey:string;photo:Photo}|null>(null);
 const pinnedPhoto=hudHudPhotoForPresentation(pinnedSelection,presentationKey);
 const setPinnedPhoto=(photo:Photo|null)=>setPinnedSelection(photo?{presentationKey,photo}:null);
 const [interactionKey,setInteractionKey]=useState(0);
 const touchStart=useRef<{x:number;y:number}|null>(null);
 const ignoreSwipeTap=useRef(false);
 // Passive on-canvas feedback; speech is paused synchronously, not after a delay.
 const [canvasTapSignal,setCanvasTapSignal]=useState<"pause"|"play"|null>(null);
 const [canvasTapEpoch,setCanvasTapEpoch]=useState(0);
 const canvasSignalTimer=useRef<number|null>(null);
 const showCanvasTransportSignal=(signal:"pause"|"play")=>{
  if(canvasSignalTimer.current!==null)window.clearTimeout(canvasSignalTimer.current);
  setCanvasTapSignal(signal);setCanvasTapEpoch(epoch=>epoch+1);
  canvasSignalTimer.current=window.setTimeout(()=>{
   setCanvasTapSignal(null);canvasSignalTimer.current=null;
  },950);
 };
 useEffect(()=>()=>{if(canvasSignalTimer.current!==null)window.clearTimeout(canvasSignalTimer.current)},[]);

 // A photo resolving or narration text filling in does not start a new Home turn.
 const localHistory=useMemo(creditBook,[presentationKey]);
 // The existing Home movie controls appear with one tap and quietly retreat
 // after one second. This is UI-only: neither tap nor fading changes audio.
 const [transportVisible,setTransportVisible]=useState(true);
 const [gridOpen,setGridOpen]=useState(false);
 const lastExternalGridRequest=useRef(gridViewRequest);
 useEffect(()=>{
  if(!gridViewRequest||gridViewRequest===lastExternalGridRequest.current)return;
  lastExternalGridRequest.current=gridViewRequest;
  if(!gridOpen&&storyboard?.playing&&!playbackPaused)onPause?.();
  setGridOpen(!gridOpen);
 },[gridViewRequest]);
 const [clearedKey,setClearedKey]=useState<string|null>(null);
 const transportTimer=useRef<number|null>(null);
 const revealTransport=()=>{
  if(transportTimer.current)window.clearTimeout(transportTimer.current);
  setTransportVisible(true);
  transportTimer.current=window.setTimeout(()=>{transportTimer.current=null;setTransportVisible(false)},1000);
 };
 useEffect(()=>{
  setGridOpen(false);setClearedKey(null);revealTransport();
  return()=>{if(transportTimer.current)window.clearTimeout(transportTimer.current)};
 },[presentationKey]);
 const cursor=useRef({session:presentationKey,index:0});
 const liveIndex=slideCursor(cursor.current,presentationKey,storyboard?.sceneIndex,scenes.length);
 useLayoutEffect(()=>{cursor.current={session:presentationKey,index:liveIndex}},[presentationKey,liveIndex]);
 useEffect(()=>{setFront("text");setBrowsing(false);
  setPinnedPhoto(null);setPhotoPage(0);setMediaExpanded(false);setShowMediaInfo(false);
  setShowVideo(false);setVideoPlaying(false);setVideoIndex(0);
  setVideoMenuOpen(false);setVideoCinema(false);setClipMoment(null);
  setMomentStatus("");setClipTimestampInput("");
  wasSpeakingBeforeVideo.current=false;
  momentRequest.current?.abort();
  if(videoStartTimer.current!==null)window.clearTimeout(videoStartTimer.current);
  if(videoReturnTimer.current!==null)window.clearTimeout(videoReturnTimer.current);
 },[presentationKey]);
 useEffect(()=>{
  if(!browsing)setViewIndex(liveIndex);
  else if(staticHomeMedia&&liveIndex!==viewIndex){
   // An external timeline seek supersedes a pinned manual slide.
   setBrowsing(false);setViewIndex(liveIndex);setPinnedPhoto(null);setPhotoPage(0);
  }
 },[liveIndex,browsing,staticHomeMedia,viewIndex]);
 useEffect(()=>()=>{momentRequest.current?.abort();
  if(videoStartTimer.current!==null)window.clearTimeout(videoStartTimer.current);
  if(videoReturnTimer.current!==null)window.clearTimeout(videoReturnTimer.current);
 },[]);
 // After a user reviews earlier slides, quietly catch up with the real-time
 // narration. Never steal focus during an actively playing video.
 useEffect(()=>{
  // Manual Home editor slide selections remain fixed until Play is tapped.
  if(!browsing||staticHomeMedia||videoPlaying||showMediaInfo)return;
  const timer=window.setTimeout(()=>{
   setBrowsing(false);setViewIndex(liveIndex);setPhotoPage(0);setFront("text");
  },7000);
  return()=>window.clearTimeout(timer);
 },[browsing,staticHomeMedia,interactionKey,liveIndex,videoPlaying,showMediaInfo]);
 // Follow speech directly. Mirroring it through a reset-to-zero render replayed the entrance.
 const chosen=browsing?Math.min(Math.max(0,viewIndex),Math.max(0,scenes.length-1)):liveIndex;
 const scene=scenes[chosen];
 const prophetSubject=hudHudProphetVisual(question,scene?.narration||"",storyboard?.activeChar??-1);
 useEffect(()=>{
  if(!prophetSubject)return;
  setVideoPlaying(false);setShowVideo(false);
 },[prophetSubject?.id]);
 // One visual count per actual narration list item; never invent numbering.
 const spokenBeat=scene?hudHudSpokenListCue(scene.narration,scene.kind):null;
 // Swipe gestures may arrive faster than the photographs can settle.
 // Debounce PHOTO replacement for 500 ms; voice text remains immediate.
 const [visualSelection,setVisualSelection]=useState<{presentationKey:string;index:number}|null>(null);
 const visualIndex=hudHudVisualIndexForPresentation(visualSelection,presentationKey,chosen,browsing,scenes.length);
 useLayoutEffect(()=>{
  if(!browsing){setVisualSelection({presentationKey,index:chosen});return}
  const timer=window.setTimeout(()=>setVisualSelection({presentationKey,index:chosen}),500);
  return()=>window.clearTimeout(timer);
 },[presentationKey,chosen,browsing]);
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
  const recentlyShown=new Set(recentPresentedPhotos.map(hudHudPhotoAssetKey));
  const choices=scenes.map((part,index):Photo[]=>{
   if(part.kind==="verse")return []; // Scripture has a verified visual.
   const seen=new Set<string>();
   const choices:Photo[]=[];
   const beat=part.narration;
   const scopedSubject=sentenceSubject(question,beat,0);
   const topical=sceneVisualTopics[index];
   const named=hudHudNamedSceneSubject(beat);
   // Storyboard images originate in line.images. Do not reintroduce a raw
   // storyboard URL after the shared pool has rejected or normalized it.
   const rawFirst=part.kind==="image"||part.kind==="image-expanded"?part.image:
    part.kind==="gallery"?part.images[0]:null;
   const firstSrc=rawFirst&&viablePhotoSrc(rawFirst);
   const first=firstSrc?mediaPhotos.find(item=>item.imageUrl===firstSrc&&item.title===rawFirst?.title)||null:null;
   const matching=selectHudHudScenePhoto(mediaPhotos,beat,visualQuestion);
   // A picture must match THIS explanation beat; source order and unrelated
   // category matches never outrank an exact named-topic caption.
   const ranked=rankHudHudBeatPhotos(mediaPhotos,beat,visualQuestion);
   // Every bullet/passage receives its OWN category. Reject a car during a
   // money bullet, a dog during a cat bullet, or the preceding landmark.
   const candidates=rankHudHudBeatPhotos([first,matching,...ranked].filter((item):item is NonNullable<typeof item>=>
    Boolean(item&&hudHudPhotoIsRelevant(item.title,visualQuestion,beat)&&
     hudHudCarBrandMatches(item.title,beat)&&
     (screenPosterStory||hudHudPhotoMatchesBeatCategory(item.title,topical?.topic||"unmatched"))&&
     (!named||hudHudSourceMatchesSubject(item.title,named)))),beat,visualQuestion);
   const fresh=candidates.filter(item=>{
    if(!item)return false;
    const src=safeGalleryUrl(item.imageUrl)||safeGalleryUrl("thumbnailUrl" in item?item.thumbnailUrl:null);
    return Boolean(src&&!isBlockedPhoto(src)&&
     hudHudApprovedPlaceVisual(src,visualQuestion,line.content)&&!recentlyShown.has(hudHudPhotoAssetKey(src)));
   });
   for(const item of [...fresh,...candidates]){
    if(!item||!matchesContext(item.title,scopedSubject)||!visualEvidence(item.title,compound))continue;
    const src=safeGalleryUrl(item.imageUrl)||safeGalleryUrl("thumbnailUrl" in item?item.thumbnailUrl:null);
    if(!src||seen.has(hudHudPhotoAssetKey(src))||isBlockedPhoto(src)||
     !hudHudApprovedPlaceVisual(src,visualQuestion,line.content))continue;
    seen.add(hudHudPhotoAssetKey(src));
    choices.push({src,title:item.title||"Relevant sourced photograph",source:item.source,pageUrl:item.pageUrl});
   }
   // Never recycle the same image into another numbered slide. When there
   // are fewer approved pictures, show fewer distinct pictures instead.
   // Editorial illustration only when a known, relevant sourced photo exists.
   const curated=topical?.photo;
   const url=curated&&safeGalleryUrl(curated.imageUrl);
   if(url&&matchesContext(curated.title,scopedSubject)&&visualEvidence(curated.title,compound)&&!seen.has(hudHudPhotoAssetKey(url))&&!isBlockedPhoto(url)&&
    (screenPosterStory||hudHudPhotoMatchesBeatCategory(curated.title,topical?.topic||"unmatched"))&&
    (!named||hudHudSourceMatchesSubject(curated.title,named))&&
    hudHudPhotoIsRelevant(curated.title,visualQuestion,beat)&&
    hudHudCarBrandMatches(curated.title,beat)){
    choices.push({src:url,title:curated.title,source:curated.source,pageUrl:curated.pageUrl});
   }
   return choices; // An honest missing visual beats a misleading one.
  });
  return allocateHudHudBeatPhotos(choices);
 },[scenes,mediaPhotos,visualQuestion,question,compound,rejectedByOwner,rejectedPhotoUrls,failedPhotoUrls,line.content,sceneVisualTopics]);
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
 const currentBrand=/\b(?:lamborghin(?:i|is)|lambo|ferraris?|mustang|porsche|tesla|mercedes|bmw|toyota|supra|nissan|honda)\b/i.test(
  scenes[visualIndex]?.narration||"");
 const activeBeatCategory=sceneVisualTopics[visualIndex]?.topic||"unmatched";
 // Only carry the previous image forward within the SAME visual category.
 // Never display the prior cats image when the next bullet discusses banking.
 const activeVisualBeat=scenes[visualIndex]?.narration||"";
 const activeVisualSubject=sentenceSubject(question,activeVisualBeat,0);
 const approvedFallback=(candidate:Photo)=>Boolean(candidate.src&&
   !isBlockedPhoto(candidate.src)&&
   visualEvidence(candidate.title||"",compound)&&
   matchesContext(candidate.title||"",activeVisualSubject)&&
   (screenPosterStory||hudHudPhotoMatchesBeatCategory(candidate.title||"",activeBeatCategory))&&
   (!currentNamedPlace||hudHudSourceMatchesSubject(candidate.title||"",currentNamedPlace))&&
   hudHudPhotoIsRelevant(candidate.title||"",visualQuestion,activeVisualBeat)&&
   hudHudCarBrandMatches(candidate.title||"",activeVisualBeat)&&
   hudHudApprovedPlaceVisual(candidate.src,visualQuestion,line.content,candidate.pageUrl));
 const lastRelevantPhoto=currentNamedPlace||currentBrand?null:
  hudHudCarryPhotoForScene(perScenePhotos,sceneVisualTopics.map(entry=>entry?.topic),visualIndex,approvedFallback);
 const automaticPhoto=perScenePhotos[visualIndex]||lastRelevantPhoto||
  (chosen===liveIndex&&visualIndex===liveIndex&&fallbackPhoto&&approvedFallback(fallbackPhoto)&&
   !hudHudPhotoReservedForOtherScene(fallbackPhoto,perScenePhotos,visualIndex)?
   fallbackPhoto:null);
 // A narrated TOPIC may have several verified photographs. While HudHud
 // speaks, rotate these roughly every second so a long explanation never
 // freezes on one image. A named landmark/vehicle can ONLY receive matching
 // sourced imagery. A user-chosen thumbnail always overrides rotation.
 const scenePhotoPool=useMemo(()=>{
  const beat=scenes[visualIndex]?.narration||"";
  const named=hudHudNamedSceneSubject(beat);
  const primary=perScenePhotos[visualIndex];
  const beatCategory=sceneVisualTopics[visualIndex]?.topic||"unmatched";
  const candidates=rankHudHudBeatPhotos(mediaPhotos.filter(item=>(
    (!named||hudHudSourceMatchesSubject(item.title,named))&&
    (screenPosterStory||hudHudPhotoMatchesBeatCategory(item.title,beatCategory))&&
    hudHudPhotoIsRelevant(item.title,visualQuestion,beat)&&
    hudHudCarBrandMatches(item.title,beat))),beat,visualQuestion)
   .map(item=>({src:safeGalleryUrl(item.imageUrl)||safeGalleryUrl(item.thumbnailUrl)||"",
    title:item.title,source:item.source,pageUrl:item.pageUrl}));
  const seen=new Set<string>();
  const all:Array<Photo|null>=[primary,...candidates];
  const eligible=all.filter((item):item is Photo=>{
   if(!item?.src||isBlockedPhoto(item.src)||seen.has(hudHudPhotoAssetKey(item.src))||
     hudHudPhotoReservedForOtherScene(item,perScenePhotos,visualIndex)||
     !hudHudApprovedPlaceVisual(item.src,visualQuestion,line.content,item.pageUrl))return false;
   seen.add(hudHudPhotoAssetKey(item.src));
   return true;
  });
  // Six-to-eight truly distinct subjects rather than eight near-identical
  // thumbnails. The first chosen narrated photo keeps its priority.
  const approved=hudHudDistinctScenePhotos(eligible);
  return hudHudDiversePhotoSequence(approved,visualQuestion,8);
 },[mediaPhotos,scenes,visualIndex,perScenePhotos,visualQuestion,rejectedPhotoUrls,failedPhotoUrls,sceneVisualTopics,rejectedByOwner,screenPosterStory,line.content]);
 // The first-party TTS/storyboard owns exact spoken-character progress.
 // Browser speech-boundary events drive this when available; its existing
 // fallback is only an approximation (never claim a synthetic timestamp).
 // Keep photos inside the SAME image card; do not create more text slides.
 const keywordSync=Boolean(storyboard&&chosen===liveIndex&&visualIndex===liveIndex&&
  (storyboard.playing||playbackPaused||speaking)&&!browsing&&!mediaExpanded&&
  !showMediaInfo&&!showVideo&&!videoPlaying&&
  scenes[visualIndex]?.kind!=="verse"&&scenes[visualIndex]?.kind!=="hadith");
 const spokenVisualCues=useMemo(()=>hudHudVisualKeywordCues(
  question,scenes[visualIndex]?.narration||"",20
 ),[question,scenes,visualIndex]);
 const syncedCue=keywordSync?
  hudHudSpokenCueAtChar(spokenVisualCues,storyboard?.activeChar??-1):null;
 const rapidCueTransition=hudHudRapidCueTransition(spokenVisualCues,syncedCue);
 // Allocate across the entire presentation, not independently per scene or
 // per playback boundary. Use the actual safe display URL as the asset key.
 const spokenAssignments=useMemo(()=>hudHudAssignSpokenPhotos(
  scenes.flatMap(part=>hudHudVisualKeywordCues(question,part.narration||"",20)),
  mediaPhotos.flatMap(item=>{
   const src=safeGalleryUrl(item.imageUrl)||safeGalleryUrl(item.thumbnailUrl);
   return src?[{...item,imageUrl:src}]:[];
  })
 ),[question,scenes,mediaPhotos]);
 const syncedCandidate=syncedCue?
  spokenAssignments.get(syncedCue.query.trim().replace(/\s+/g," ").toLowerCase())||null:null;
 const syncedPhoto=syncedCandidate?{
  src:safeGalleryUrl(syncedCandidate.imageUrl)||safeGalleryUrl(syncedCandidate.thumbnailUrl)||"",
  title:syncedCandidate.title,source:syncedCandidate.source,pageUrl:syncedCandidate.pageUrl
 }:null;
 // The ONE photo director below owns every automatic transition.
 // Source requests, numbered-word cues and timed alternatives do not compete
 // to replace the currently loaded frame. They submit ranked contenders.

 // Warm just ONE next allocated asset. Prefer the next spoken phrase;
 // when that scene has no further cue, prepare the next numbered scene.
 // This is decode-only; it never publishes a frame or starts narration.
 const canPreloadPhoto=!privateConversation&&!suspended&&!browsing&&!mediaExpanded&&!showMediaInfo&&!showVideo&&!videoPlaying&&!pinnedPhoto&&
  chosen===liveIndex&&visualIndex===liveIndex&&!playbackPaused&&(speaking||storyboard?.playing);
 const nextCuePhotoSrc=canPreloadPhoto&&keywordSync&&storyboard?hudHudNextAssignedPhotoSrc(
  spokenVisualCues,storyboard.activeChar,next=>{
   const found=spokenAssignments.get(next.query.trim().replace(/\s+/g," ").toLowerCase());
   const src=found&&(safeGalleryUrl(found.imageUrl)||safeGalleryUrl(found.thumbnailUrl));
   return src&&!isBlockedPhoto(src)?src:null;
  }
 ):null;
 const nextScenePhoto=perScenePhotos[visualIndex+1];
 const nextScenePhotoSrc=canPreloadPhoto&&
  nextScenePhoto?.src&&!isBlockedPhoto(nextScenePhoto.src)&&
  !hudHudPhotoReservedForOtherScene(nextScenePhoto,perScenePhotos,visualIndex+1)?nextScenePhoto.src:null;
 const nextSpokenPhotoSrc=nextCuePhotoSrc||nextScenePhotoSrc;
 useEffect(()=>{
  if(!nextSpokenPhotoSrc)return;
  const preloader=new Image();
  preloader.referrerPolicy="no-referrer";preloader.src=nextSpokenPhotoSrc;
  if(preloader.decode)void preloader.decode().catch(()=>{});
 },[presentationKey,nextSpokenPhotoSrc]);
 const exactBeat=sentenceSubject(question,activeVisualBeat,visualIndex===liveIndex&&!browsing?storyboard?.activeChar??0:0);
 const photoContenders=useMemo(()=>{
  const next:HudHudQueuedPhoto[]=[];
  const present=new Set<string>();
  const offer=(candidate:Photo|null|undefined,lane:HudHudPhotoLane)=>{
   if(syncedCue?!hudHudPhotoMatchesSpokenCue(candidate?.title||"",syncedCue):!matchesContext(candidate?.title||"",exactBeat))return;
   if(!candidate?.src||!visualEvidence(candidate.title||"",compound)||isBlockedPhoto(candidate.src)||present.has(hudHudPhotoAssetKey(candidate.src))||
    (!syncedCue&&(hudHudPhotoReservedForOtherScene(candidate,perScenePhotos,visualIndex)||
     !approvedFallback(candidate))))return;
   present.add(hudHudPhotoAssetKey(candidate.src));
   next.push({photo:candidate,lane,order:next.length});
  };
  // A verified spoken keyword leads the editorial queue. The accepted
  // opening image stays on-screen while subsequent candidates are scored.
  if(syncedCue){
   if(syncedPhoto?.src)offer(syncedPhoto,"spoken");
   // Do not reintroduce a photo reserved for a different subject through
   // the generic contender queue. Decode failure re-runs the allocation.
   return next;
  }
  if(compound){
   // Compound overview matches are not evidence of the active numbered beat.
   // Prefer its vetted allocation; raw alternatives must pass the same scene gate.
   offer(automaticPhoto,"scene");
   for(const item of mediaPhotos){
    const src=safeGalleryUrl(item.imageUrl)||safeGalleryUrl(item.thumbnailUrl);
    if(src)offer({src,title:item.title,source:item.source,pageUrl:item.pageUrl},"scene");
   }
   return next;
  }
  offer(automaticPhoto,"scene");
  if(!syncedCue)for(const entry of scenePhotoPool)offer(entry,"rotation");
  return next;
 },[compound,mediaPhotos,automaticPhoto?.src,automaticPhoto?.title,automaticPhoto?.source,automaticPhoto?.pageUrl,syncedPhoto?.src,syncedPhoto?.title,syncedPhoto?.source,syncedPhoto?.pageUrl,syncedCue,
    scenePhotoPool,rejectedPhotoUrls,failedPhotoUrls,rejectedByOwner,exactBeat,perScenePhotos,visualIndex,
    activeVisualBeat,activeVisualSubject,activeBeatCategory,currentNamedPlace,screenPosterStory,visualQuestion,line.content]);
 // A repeated spoken topic can occur in separate numbered beats. Decode
 // and director identity must include the beat, not just the search phrase.
 const visualBeatKey=JSON.stringify([visualIndex,(syncedCue?.query||exactBeat||"").trim().toLowerCase()||null]);
 const directedPhoto=useHudHudSinglePhotoDirector({
  presentationKey,sceneKey:JSON.stringify([compound||"",visualBeatKey]),
  contenders:photoContenders,spokenContext:syncedCue?.query||scenes[visualIndex]?.narration||"",manualScene:browsing,
  playing:Boolean(!compound&&(speaking||storyboard?.playing)&&!playbackPaused&&!browsing&&!mediaExpanded&&!videoPlaying),
  narrationChar:storyboard&&chosen===liveIndex&&visualIndex===liveIndex&&!browsing&&!syncedCue?
   storyboard.activeChar:-1,
  narrationLength:!syncedCue?scenes[visualIndex]?.narration.length||0:0,
  pinned:pinnedPhoto&&!isBlockedPhoto(pinnedPhoto.src)?pinnedPhoto:null,
  blocked:[...rejectedPhotoUrls,...failedPhotoUrls,...(rejectedByOwner||[])]
 });
 const portraitMode=portraitFrame!==undefined&&!pinnedPhoto&&!prophetSubject&&!browsing&&
  (!syncedCue||Boolean(portraitFrame&&hudHudPhotoMatchesSpokenCue(portraitFrame.title||"",syncedCue)));
 const photo:Photo|null=pinnedPhoto&&!isBlockedPhoto(pinnedPhoto.src)?{...pinnedPhoto,pinned:true}:
  portraitMode?(portraitFrame&&!isBlockedPhoto(portraitFrame.src)?portraitFrame:null):directedPhoto&&(syncedCue?Boolean(syncedPhoto?.src&&hudHudPhotoAssetKey(directedPhoto.src)===hudHudPhotoAssetKey(syncedPhoto.src)&&hudHudPhotoMatchesSpokenCue(directedPhoto.title||"",syncedCue)):(matchesContext(directedPhoto.title||"",exactBeat)&&
   !hudHudPhotoReservedForOtherScene(directedPhoto,perScenePhotos,visualIndex)&&
   approvedFallback(directedPhoto)))&&!isBlockedPhoto(directedPhoto.src)?directedPhoto:null;
 // Signed-in and guest Search Home display this SAME accepted frame in their
 // fixed top media stage. Only this director decides when it changes.
 useEffect(()=>{
  if(staticHomeMedia&&chosen===visualIndex)onDirectedPhotoChange?.(photo);
 },[presentationKey,photo?.src,photo?.title,photo?.source,photo?.pageUrl,photo?.pinned,staticHomeMedia,onDirectedPhotoChange,chosen,visualIndex]);
 // Never flash to white while a new remote image loads.
 // Keep the old image underneath until the next is confirmed decoded/onLoad.
 const lastPicture=useRef<Photo|null>(null);
 // Keep the previous decoded frame through even rapid slide changes.
 const lastSettledPicture=useRef<Photo|null>(null);
 const pictureKey=JSON.stringify([presentationKey,visualBeatKey,portraitMode]);
 const lastPicturePresentation=useRef(presentationKey);
 const [rapidDeparting,setRapidDeparting]=useState<{key:string;incoming:string;photo:Photo}|null>(null);
 const lastPictureKey=useRef(pictureKey);
 const [previousPictureState,setPreviousPicture]=useState<{key:string;photo:Photo}|null>(null);
 const [loadedPicture,setLoadedPicture]=useState<{key:string;src:string}|null>(null);
 // Scope readiness at render time, before effects run. A portrait or
 // repeated URL in a new scene must not inherit an earlier decode.
 const loadedPhotoSrc=loadedPicture?.key===pictureKey?loadedPicture.src:"";
 // Every retained automatic frame, including an animation-only outgoing
 // image, must still qualify for the currently displayed narration.
 const approvedRetainedPicture=(candidate:Photo|null|undefined)=>Boolean(candidate?.src&&!candidate.pinned&&
  !portraitMode&&!privateConversation&&!isBlockedPhoto(candidate.src)&&
  visualEvidence(candidate.title||"",compound)&&
  hudHudApprovedPlaceVisual(candidate.src,visualQuestion,line.content,candidate.pageUrl)&&
  (syncedCue?Boolean(syncedPhoto?.src&&
    hudHudPhotoAssetKey(candidate.src)===hudHudPhotoAssetKey(syncedPhoto.src)&&
    hudHudPhotoMatchesSpokenCue(candidate.title||"",syncedCue)):
   !hudHudPhotoReservedForOtherScene(candidate,perScenePhotos,visualIndex)&&
   approvedFallback(candidate)&&matchesContext(candidate.title||"",exactBeat)));
 const previousPicture=previousPictureState?.key===pictureKey&&
  approvedRetainedPicture(previousPictureState.photo)?previousPictureState.photo:null;
 useLayoutEffect(()=>{
  const sameAnswer=lastPictureKey.current===pictureKey;
  // A metadata/owner-rejection update must not clear a still-current decode.
  // The render-time relevance and blocklist guards still reject old frames.
  if(sameAnswer&&lastPicture.current?.src===photo?.src)return;
  // The outgoing image is animation-only, never a substitute for an unready
  // new subject. It can be shown beneath the already-decoded next image.
  const outgoing=lastSettledPicture.current;
  const samePresentation=lastPicturePresentation.current===presentationKey;
  setRapidDeparting(rapidCueTransition&&samePresentation&&photo?.src&&outgoing?.src&&
   outgoing.src!==photo.src&&approvedRetainedPicture(outgoing)&&mediaPhotos.some(item=>
    item.imageUrl===outgoing.src||item.thumbnailUrl===outgoing.src)?{key:pictureKey,incoming:photo.src,photo:outgoing}:null);
  lastPicturePresentation.current=presentationKey;
  // A partially loaded candidate never displaces the last settled photo.
  // Distinct requests cannot inherit an unrelated predecessor.
  if(!sameAnswer){
   lastPictureKey.current=pictureKey;
   lastSettledPicture.current=null;
  }
  const old=sameAnswer&&lastSettledPicture.current?.src!==photo?.src&&
   approvedRetainedPicture(lastSettledPicture.current)?
   lastSettledPicture.current:null;
  if(old?.src===photo?.src)return;
  setPreviousPicture(old&&old.src!==photo?.src?{key:pictureKey,photo:old}:null);
  setLoadedPicture(null);
  lastPicture.current=photo||null;
 },[photo?.src,pictureKey,exactBeat,rejectedByOwner,rapidCueTransition,presentationKey]);
 const rapidOutgoingPhoto=rapidCueTransition&&photo?.src&&loadedPhotoSrc===photo.src&&
  rapidDeparting?.key===pictureKey&&rapidDeparting.incoming===photo.src&&
  approvedRetainedPicture(rapidDeparting.photo)&&mediaPhotos.some(item=>
   item.imageUrl===rapidDeparting.photo.src||item.thumbnailUrl===rapidDeparting.photo.src)?rapidDeparting.photo:null;
 useEffect(()=>{
  if(!rapidOutgoingPhoto)return;
  const timer=window.setTimeout(()=>setRapidDeparting(null),HUDHUD_RAPID_CUE_TRANSITION_MS+40);
  return()=>window.clearTimeout(timer);
 },[rapidOutgoingPhoto?.src,loadedPhotoSrc,pictureKey]);
 useEffect(()=>{
  if(!previousPicture?.src||!photo?.src||loadedPhotoSrc!==photo.src)return;
  const timer=window.setTimeout(()=>setPreviousPicture(null),HUDHUD_IMAGE_DISSOLVE_MS+100);
  return()=>window.clearTimeout(timer);
 },[previousPicture?.src,photo?.src,loadedPhotoSrc]);
 // Bound a source attempt, including decode that never settles. Invalidate
 // it at commit on scene changes so obsolete pixels cannot revive the stage.
 useLayoutEffect(()=>{
  if(!photo?.src)return;
  let live=true;
  const img=new Image();
  let decoding=false;
  let timer=0;
  const stop=()=>{
   if(!live)return false;
   live=false;window.clearTimeout(timer);img.onload=null;img.onerror=null;
   return true;
  };
  const failed=()=>{if(stop())imageLoadFailed(photo.src)};
  const loaded=async()=>{
   if(!live||decoding)return;
   decoding=true;
   try{
    if(img.decode)await img.decode();
    if(!live)return;
    if(!img.naturalWidth||!img.naturalHeight){failed();return}
    if(!stop())return;
    lastSettledPicture.current=photo;setLoadedPicture({key:pictureKey,src:photo.src});
   }catch{failed()}
  };
  img.onload=loaded;
  img.onerror=failed;
  img.referrerPolicy="no-referrer";
  timer=window.setTimeout(failed,8000);
  img.src=photo.src;
  if(img.complete&&img.naturalWidth>0)void loaded();
  return()=>{stop()};
 },[photo?.src,pictureKey]);
 const mapLink=map?safeDestination(map.href):null;
 const videoCandidate=relevantVideos[videoIndex]||null;
 const videoLink=videoCandidate?.url||(video?safeDestination(video.href):null);
 const videoSource=videoLink?directVideo(videoLink):null;
 const embeddedId=videoCandidate?.videoId||youtubeId(videoLink);
 const videoPoster=safeGalleryUrl(videoCandidate?.thumbnail)||safeGalleryUrl(video?.image);
 const hasVideo=Boolean(!prophetSubject&&videoCandidate);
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
 // A verified Short is already a short source. A full episode only gets
 // bounded seconds when editorial source metadata or an actual caption match
 // supplies them; HudHud must never make up a point in a Prophet's life.
 const activeClip:HudHudSceneClip|null=embeddedId?{
  videoId:embeddedId,title:videoCandidate?.title||video?.title||"Source video",
  sourceUrl:videoLink||"https://www.youtube.com/watch?v="+embeddedId,
  startSeconds:clipMoment?.videoId===embeddedId?clipMoment.startSeconds:
   videoCandidate?.clipStartSeconds||0,
  endSeconds:clipMoment?.videoId===embeddedId?clipMoment.endSeconds:
   videoCandidate?.clipEndSeconds??(videoCandidate?.format==="short"?
    null:(videoCandidate?.clipStartSeconds||0)+15),
  format:videoCandidate?.format||"episode",
  provenance:clipMoment?.videoId===embeddedId?clipMoment.source:
   videoCandidate?.clipEndSeconds!==undefined?"catalog":
   videoCandidate?.format==="short"?"short":"preview",
  note:clipMoment?.videoId===embeddedId?clipMoment.note:
   videoCandidate?.format==="short"||videoCandidate?.clipEndSeconds!==undefined?
   undefined:"15-second source preview, not a verified match to the narrated event."
 }:null;
 const requestDeepWatchMoment=async(index:number,manualStartSeconds?:number)=>{
  const choice=relevantVideos[index];
  if(!choice||choice.source!=="Approved DeepWatch"){
   setMomentStatus("This video has no reviewed DeepWatch transcript for scene clipping.");
   return;
  }
  momentRequest.current?.abort();
  const controller=new AbortController();momentRequest.current=controller;
  setVideoIndex(index);setClipMoment(null);setMomentBusy(true);
  setMomentStatus(manualStartSeconds===undefined?
   "Checking approved DeepWatch captions for this passage…":"Checking the selected time…");
  // Only a brief public paragraph is used by our FIRST-PARTY caption index.
  // The route rejects personal or sensitive terms. Nothing goes to YouTube.
  const hint=manualStartSeconds===undefined?
   (scenes[chosen]?.narration||"").slice(0,155):"";
  try{
   const response=await fetch("/api/hudhud/video-moment",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({videoId:choice.videoId,hint,...(manualStartSeconds===undefined?{}:{manualStartSeconds})}),
    signal:controller.signal,cache:"no-store"
   });
   if(controller.signal.aborted)return;
   const data=await response.json() as {status?:string;videoId?:string;startSeconds?:number;
    endSeconds?:number;source?:"caption"|"viewer"|"catalog";note?:string};
   if(response.ok&&data.status==="clip"&&data.videoId===choice.videoId&&
    typeof data.startSeconds==="number"&&typeof data.endSeconds==="number"&&
    data.endSeconds>data.startSeconds&&data.endSeconds-data.startSeconds<=45&&
    (data.source==="caption"||data.source==="viewer"||data.source==="catalog")){
    setClipMoment({videoId:choice.videoId,startSeconds:data.startSeconds,
     endSeconds:data.endSeconds,source:data.source,note:data.note||""});
    setMomentStatus(data.source==="caption"?"Possible caption-matched excerpt (not visually verified).":
     data.source==="viewer"?"15-second excerpt at your selected time.":"DeepWatch-curated preview.");
   }else setMomentStatus("No matching captioned moment verified. Play the source or choose a timestamp.");
  }catch{if(!controller.signal.aborted)setMomentStatus("Clip search unavailable. The approved source is still accessible.");}
  finally{if(!controller.signal.aborted)setMomentBusy(false)}
 };
 const chooseVideoSource=(index:number)=>{
  setVideoIndex(index);setShowVideo(true);setVideoPlaying(false);
  setVideoMenuOpen(true);setClipMoment(null);setClipTimestampInput("");
  setMomentStatus("");
  if(relevantVideos[index]?.source==="Approved DeepWatch"&&
   relevantVideos[index]?.format!=="short")void requestDeepWatchMoment(index);
 };
 const startSourcedVideo=()=>{
  if(!hasVideo||!embeddedId&&!videoSource)return;
  if(videoStartTimer.current!==null)window.clearTimeout(videoStartTimer.current);
  if(videoReturnTimer.current!==null)window.clearTimeout(videoReturnTimer.current);
  wasSpeakingBeforeVideo.current=Boolean(storyboard?.playing&&!playbackPaused);
  if(wasSpeakingBeforeVideo.current)onPause?.();
  window.dispatchEvent(new Event("1muslim:audio-focus"));
  setVideoMenuOpen(false);setShowVideo(true);setVideoCinema(true);
  // Keep the selected poster visible while narration fades. The existing
  // card size and the Command Center never jump during this 1s transition.
  videoStartTimer.current=window.setTimeout(()=>{
   videoStartTimer.current=null;if(!document.hidden)setVideoPlaying(true);
  },1000);
 };
 const finishSourcedVideo=()=>{
  if(videoStartTimer.current!==null){window.clearTimeout(videoStartTimer.current);videoStartTimer.current=null}
  setVideoPlaying(false);setVideoCinema(false);
  const shouldResume=wasSpeakingBeforeVideo.current;
  wasSpeakingBeforeVideo.current=false;
  if(videoReturnTimer.current!==null)window.clearTimeout(videoReturnTimer.current);
  if(shouldResume)videoReturnTimer.current=window.setTimeout(()=>{
   videoReturnTimer.current=null;
   if(!document.hidden&&playbackPausedNow.current)onPauseNow.current?.();
  },1000);
 };
 const playManualExcerpt=()=>{
  const time=/^(\d{1,3}):([0-5]\d)$/.exec(clipTimestampInput.trim());
  if(!time){setMomentStatus("Enter a time like 12:40.");return}
  const seconds=Number(time[1])*60+Number(time[2]);
  if(seconds>43169){setMomentStatus("That time exceeds the supported video length.");return}
  void requestDeepWatchMoment(videoIndex,seconds);
 };
 // A slide is the unit of narration. Grid thumbnails carry their real
 // storyboard index, not guessed YouTube timestamps or generated media.
 const gridEntries=useMemo(()=>{
  type Entry={sceneIndex:number;src:string|null;title:string;source?:string;kind:"image"|"video"|"verse"|"passage"};
  const list:Entry[]=[];
  // Global, across ALL numbered slides: one actual photograph may appear
  // only once even if another slide or provider reuses the same image URL.
  const used=new Set<string>();
  scenes.forEach((part,index)=>{
   if(part.kind==="verse"){
    list.push({sceneIndex:index,src:null,title:"Qur'an "+part.verse.key,kind:"verse"});return;
   }
   const beat=part.narration;
   const gridSubject=sentenceSubject(question,beat,0);
   const category=sceneVisualTopics[index]?.topic||"unmatched";
   const named=hudHudNamedSceneSubject(beat);
   const candidates=[perScenePhotos[index],...mediaPhotos.filter(image=>
    (!named||hudHudSourceMatchesSubject(image.title,named))&&
    (screenPosterStory||hudHudPhotoMatchesBeatCategory(image.title,category))&&
    hudHudPhotoIsRelevant(image.title,visualQuestion,beat)&&
    hudHudCarBrandMatches(image.title,beat))
    .map(image=>({src:safeGalleryUrl(image.imageUrl)||safeGalleryUrl(image.thumbnailUrl)||"",
     title:image.title,source:image.source,pageUrl:image.pageUrl}))];
   let added=0;
   for(const item of candidates){
    if(!item?.src||isBlockedPhoto(item.src)||used.has(hudHudPhotoAssetKey(item.src))||
       hudHudPhotoReservedForOtherScene(item,perScenePhotos,index))continue;
    if(!matchesContext(item.title||"",gridSubject)||!visualEvidence(item.title||"",compound))continue;
    used.add(hudHudPhotoAssetKey(item.src));
    list.push({sceneIndex:index,src:item.src,title:item.title||"Sourced image",
     source:item.source,kind:"image"});
    if(++added>=4)break;
   }
   if(!added&&part.narration.trim()){
    list.push({sceneIndex:index,src:null,
     title:part.narration.trim().slice(0,70),kind:"passage"});
   }
  });
  if(hasVideo&&embeddedId){
   const index=Math.max(0,Math.min(scenes.length-1,videoBeat));
   list.splice(Math.min(list.length,index+1),0,{
    sceneIndex:index,src:videoPoster,title:videoCandidate?.title||video?.title||"Approved video",
    kind:"video"
   });
  }
  return list.slice(0,72);
 },[scenes,sceneVisualTopics,perScenePhotos,mediaPhotos,visualQuestion,question,compound,rejectedByOwner,
     rejectedPhotoUrls,failedPhotoUrls,hasVideo,embeddedId,videoBeat,videoPoster,videoCandidate?.title,video?.title]);
 const chooseGridEntry=(entry:(typeof gridEntries)[number])=>{
  // The still-image grid is a visual picker, not a narration transport.
  if(entry.kind!=="image"||!entry.src||isBlockedPhoto(entry.src))return;
  const full=mediaPhotos.find(item=>item.imageUrl===entry.src||item.thumbnailUrl===entry.src);
  setGridOpen(false);setPhotoPage(0);setMediaExpanded(false);
  setPinnedPhoto(full?{...full,src:entry.src}:{src:entry.src,title:entry.title,source:entry.source});
  trackUnsplashPhotoSelection(full);
  revealTransport();
 };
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
 // An authorized, decoded current-question illustration may arrive during narration.
 // Manual visual selection and specialized source-backed modes take precedence.
 const explicitTextOnly=/\b(?:no images?|no photos?|without (?:images?|photos?|pictures?)|text[- ]only|just text|don't show (?:images?|photos?))\b/i.test(question);
 // Latch the arrival scene, not the last scene or all remaining scenes.
 // A later narrated beat must be free to show its own source-backed visual.
 const generatedSrc=closingIllustration?.src||"";
 const [generatedArrival,setGeneratedArrival]=useState<{session:string;src:string;scene:number}|null>(null);
 useLayoutEffect(()=>{
  setGeneratedArrival(old=>!generatedSrc?null:
   old?.session===presentationKey&&old.src===generatedSrc?old:
   {session:presentationKey,src:generatedSrc,scene:visualIndex});
 },[generatedSrc,presentationKey,visualIndex]);
 const showGenerated=Boolean(!portraitMode&&closingIllustration&&!privateConversation&&!explicitTextOnly&&
  !pinnedPhoto&&!browsing&&!mediaExpanded&&!line.profileAvatar&&!verseData&&!qibla&&!map&&!videoMode&&
  generatedArrival?.session===presentationKey&&generatedArrival.src===generatedSrc&&generatedArrival.scene===visualIndex);
 // Do not waste the user's entire iPhone viewport on the static "Finding
 // Photos" canvas. Show the real answer immediately, and reveal a photo
 // only after its remote pixels are loaded/decoded.

 // The director can briefly return no candidate during a same-scene refresh.
 // Keep the already-decoded, same-scene public photo, not a new candidate or
 // a previous turn. The render-time key, relevance and rejection checks apply
 // even before the layout effect transfers it into previousPictureState.
 const gapCandidate=!photo&&!privateConversation&&!portraitMode&&!explicitTextOnly&&
  !hudHudConversationNeedsNoWebPhotos(question)?
  (loadedPhotoSrc&&lastSettledPicture.current?.src===loadedPhotoSrc?
   lastSettledPicture.current:previousPicture):null;
 const heldPicture=gapCandidate&&approvedRetainedPicture(gapCandidate)&&
  hudHudPhotoIsRelevant(gapCandidate.title||"",visualQuestion,activeVisualBeat)&&
  hudHudCarBrandMatches(gapCandidate.title||"",activeVisualBeat)?gapCandidate:null;
 const renderPhoto=photo||heldPicture;
 const shownPhotoSrc=photo&&loadedPhotoSrc===photo.src?photo.src:photo?previousPicture?.src:heldPicture?.src;
 const hasLoadedPicture=Boolean(shownPhotoSrc);
 // The retained outgoing frame owns its own caption and attribution until the
 // successor is ready. Never credit a candidate that is not on screen.
 const shownPhoto=shownPhotoSrc?(renderPhoto?.src===shownPhotoSrc?renderPhoto:previousPicture):null;
 const creditedPhoto=shownPhotoSrc?mediaPhotos.find(item=>
  item.imageUrl===shownPhotoSrc||item.thumbnailUrl===shownPhotoSrc)??null:null;
 // A clearly labeled Islamic-learning title card occupies the SAME media
 // frame until a source-matched decoded photo is ready, without fake imagery.
 const pillarCard=hudHudPillarCard(question,scene?.narration||line.content);
 const mediaKind=line.profileAvatar?"avatar":verseData?"verse":qibla?"qibla":map?"map":videoMode?"video":showGenerated?"generated":hasLoadedPicture?"photo":pillarCard?"topic":"none";
 // The companion's personality is a brief DECORATIVE reaction to supported
 // narration, never an evidence image, a guessed user's mood or an extra
 // slide. Its sole mount is inside the existing media card used by both Home
 // and fullscreen HudHud. Respect text-only, paused and user-focused states.
 const expressionInteracting=Boolean(browsing||pinnedPhoto||mediaExpanded||showMediaInfo||videoPlaying);
 const expressionActive=Boolean(speaking&&!playbackPaused&&!expressionInteracting);
 // For this release, HudHud owns the visual stage throughout an answer.
 // A verified relevant photo always wins. When no sourced image is ready,
 // show ONLY HudHud's clearly decorative local mark, never a false "photo".
 // An explicit text-only request remains respected; a future Settings toggle
 // may opt out of this default, but no new settings/persistence is added now.
 const alwaysVisualStage=mediaKind==="none"&&!explicitTextOnly&&Boolean(line.content.trim());
 // Prefer genuine public moving footage for the CURRENT named spoken beat,
 // never a different scene, Qur'an citation, user-pinned photo or DeepWatch.
 const activeMotionSubject=syncedCue?.query||
  hudHudNamedSceneSubject(scene?.narration||"")||
  hudHudPublicBeatFocus(scene?.narration||"")?.query||mediaPlan.subject;
 const motionActive=Boolean(!compound&&!portraitMode&&motionEnabled&&!prophetSubject&&!privateConversation&&!explicitTextOnly&&
  hudHudMayPresentPublicMotion(question)&&
  !hudHudConversationNeedsNoWebPhotos(question)&&!verseData&&!qibla&&!map&&
  !line.profileAvatar&&!pinnedPhoto&&!browsing&&!mediaExpanded&&!showGenerated&&
  !showVideo&&!videoPlaying&&!videoMode&&
  (mediaKind==="photo"||mediaKind==="topic"||mediaKind==="none"));
 const expressionNoVisuals=explicitTextOnly||
  (mediaKind!=="photo"&&!alwaysVisualStage);
 const expressionCue=planHudHudExpressionCue(scene?.narration||"",{
  latestUserWords:question,
  noVisuals:expressionNoVisuals,
  religiousEvidence:Boolean(verseData||scene?.kind==="hadith"),
  speaking:expressionActive,
  userInteracting:expressionInteracting
 });
 // The standalone expanded gallery must use the same approved scene pool as
 // swipes. Preserve original source metadata by resolving each exact URL.
 const galleryCandidates=(()=>{
  if(privateConversation||explicitTextOnly)return [];
  const seen=new Set<string>();
  return scenePhotoPool.flatMap(photo=>{
   const src=photo.src;
   if(!src||isBlockedPhoto(src)||seen.has(hudHudPhotoAssetKey(src)))return [];
   const item=mediaPhotos.find(item=>
    (safeGalleryUrl(item.imageUrl)||safeGalleryUrl(item.thumbnailUrl))===src);
   if(!item)return [];
   seen.add(hudHudPhotoAssetKey(src));
   return [item];
  });
 })();
 const groupCount=Math.max(1,Math.ceil(galleryCandidates.length/3));
 const galleryPage=Math.max(0,Math.min(groupCount-1,photoPage));
 const galleryPhotos=mediaExpanded&&galleryCandidates.length>=1
  ?galleryCandidates.slice(galleryPage*3,galleryPage*3+3):[];
 // Gallery navigation changes only the visible photo page, not the narration cursor.
 const nextPhotoPage=(direction:number)=>{
  setInteractionKey(key=>key+1);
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
  const beatCategory=sceneVisualTopics[chosen]?.topic||"unmatched";
  const precise=hudHudNamedSceneSubject(beat);
  const ranked=mediaPhotos.filter(item=>(
   !precise||hudHudSourceMatchesSubject(item.title,precise))&&
   (screenPosterStory||hudHudPhotoMatchesBeatCategory(item.title,beatCategory))&&
   hudHudPhotoIsRelevant(item.title,visualQuestion,beat)&&
   hudHudCarBrandMatches(item.title,beat));
  const selected=selectHudHudScenePhoto(ranked,beat,visualQuestion);
  const ordered=selected?[selected,...ranked.filter(item=>item.imageUrl!==selected.imageUrl)]:ranked;
  const seen=new Set<string>();
  return ordered.filter(item=>{
   const url=safeGalleryUrl(item.imageUrl)||safeGalleryUrl(item.thumbnailUrl);
   if(!url||isBlockedPhoto(url)||seen.has(hudHudPhotoAssetKey(url))||
    hudHudPhotoReservedForOtherScene({src:url,pageUrl:item.pageUrl},perScenePhotos,chosen)||
    !hudHudApprovedPlaceVisual(url,visualQuestion,line.content,item.pageUrl))return false;
   seen.add(hudHudPhotoAssetKey(url));return true;
  }).slice(0,3);
 },[mediaPhotos,scenes,chosen,visualQuestion,rejectedPhotoUrls,failedPhotoUrls,sceneVisualTopics,perScenePhotos,screenPosterStory,rejectedByOwner,line.content]);
 // Intelligent ten-photo rail: preview a verified visual for EACH
 // upcoming narration beat first, then provide distinct, relevant angles.
 // Existing hard gates protect against wrong animals, brands, places and
 // suggestive/irrelevant third-party photos.
 const upcomingSlidePreviews=useMemo(()=>{
  const alternates=scenes.map((part,index)=>{
   if(part.kind==="verse"||!part.narration.trim())return [] as Photo[];
   const beat=part.narration;
   const gridSubject=sentenceSubject(question,beat,0);
   const category=sceneVisualTopics[index]?.topic||"unmatched";
   const named=hudHudNamedSceneSubject(beat);
   const candidates=mediaPhotos.filter(item=>{
    const src=safeGalleryUrl(item.imageUrl)||safeGalleryUrl(item.thumbnailUrl);
    return Boolean(src&&!isBlockedPhoto(src)&&matchesContext(item.title,gridSubject)&&
     (screenPosterStory||hudHudPhotoMatchesBeatCategory(item.title,category))&&
     (!named||hudHudSourceMatchesSubject(item.title,named))&&
     hudHudPhotoIsRelevant(item.title,visualQuestion,beat)&&
     hudHudCarBrandMatches(item.title,beat)&&
     hudHudApprovedPlaceVisual(src!,visualQuestion,line.content,item.pageUrl));
   });
   return rankHudHudBeatPhotos(candidates,beat,visualQuestion)
    .map(item=>({src:safeGalleryUrl(item.imageUrl)||safeGalleryUrl(item.thumbnailUrl)||"",
     title:item.title,source:item.source,pageUrl:item.pageUrl}));
  });
  return buildHudHudFilmstrip<Photo>(perScenePhotos,alternates,chosen,10,shownPhotoSrc||photo?.src);
 },[perScenePhotos,scenes,chosen,sceneVisualTopics,mediaPhotos,visualQuestion,
    question,rejectedByOwner,rejectedPhotoUrls,failedPhotoUrls,screenPosterStory,line.content,shownPhotoSrc,photo?.src]);
 // Glass card describes the image, never repeats narration or overlays Arabic.
 const imageDescription=photo?.title?.trim()||"";
 const contextText=verseData?(scene?.kind==="verse"?"":plain(verseData.english)):shownPhoto?"":(currentNamedPlace||mediaPlan.subject)?
  "Finding a relevant sourced photograph of "+(currentNamedPlace||mediaPlan.subject):"";
 const contextLabel=verseData?"QUR’AN · "+verseData.key:shownPhoto?"SOURCE IMAGE · "+(shownPhoto.source||"WEB SOURCE"):mediaPlan.subject?"TOPIC · "+mediaPlan.subject:"HUDHUD · STORY";
 const activeChar=(storyboard?.playing||playbackPaused)&&chosen===liveIndex?Math.min(Math.max(storyboard?.activeChar??0,0),activeText.length):0;
 const prophetVisual=!verseData?prophetSubject:null;
 const spokenChars=activeChar?cleanHudHudPresentationText(plain(activeText.slice(0,activeChar))).length:0;
 const swipePhoto=(direction:number)=>{
  // The validated active-scene pool is authoritative even when it has zero
  // or one photo. Never fall back to a broader list that skips named-subject,
  // brand, place and cross-scene asset reservations just to enable a swipe.
  const pool=scenePhotoPool;
  if(!pool.length)return; // Image swipes never seek or pause the spoken presentation.
  const index=pool.findIndex(item=>item.src===(showGenerated?closingIllustration?.src:pinnedPhoto?.src||photo?.src));
  if(pool.length===1&&index===0)return;
  const next=index<0?(direction>0?0:pool.length-1):(index+direction+pool.length)%pool.length;
  
  setPinnedPhoto(pool[next]);setInteractionKey(key=>key+1);
  setMediaExpanded(false);setPhotoPage(0);
 };
 const go=(direction:number)=>{
   if(staticHomeMedia&&scenes.length>1){
    const next=Math.max(0,Math.min(scenes.length-1,chosen+direction));
    if(next===chosen)return;
    // Selecting a slide is a manual edit. Stop the old audio transport and
    // synchronize the Command Center narration to the selected slide.
    setViewIndex(next);setBrowsing(true);setPinnedPhoto(null);
    setInteractionKey(key=>key+1);
    if(onSelectSlide)onSelectSlide(next);
    else if(storyboard?.playing&&!playbackPaused)onPause?.();
    return;
   }
   if(mediaExpanded||scenes.length<2){
    if(galleryCandidates.length>1)nextPhotoPage(direction);
    return;
   }
   setBrowsing(true);setInteractionKey(key=>key+1);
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
    if((staticHomeMedia||(event.target as HTMLElement).closest(".hldMedia"))&&
      ["photo","generated","topic","none"].includes(mediaKind)&&!videoMode){
     if(mediaExpanded)nextPhotoPage(dx<0?1:-1);
     else swipePhoto(dx<0?1:-1);
     return;
    }
    go(dx<0?1:-1);
   }
 };
 const bringForward=(layer:"text"|"media")=>{if(staticHomeMedia)return;setFront(layer);drag.setFront(layer)};
 // The source photo is a Netflix-style transport ONLY while Home is presenting.
 // The existing voice player suspends/resumes at its true audio sample position.
 const canvasPlaybackAvailable=Boolean(staticHomeMedia&&storyboard&&onPause&&!videoMode&&
  !videoPlaying&&!mediaExpanded&&!gridOpen&&!showMediaInfo&&
  !["avatar","verse","qibla","map","video"].includes(mediaKind));
 const toggleCanvasPlayback=()=>{
  if(!canvasPlaybackAvailable||ignoreSwipeTap.current)return false;
  if(playbackPaused||storyboard?.playing){
   const wasPaused=playbackPausedNow.current;
   playbackPausedNow.current=!wasPaused; // quick repeated taps show correct icon
   onPause?.(); // audio and narrator timeline freeze immediately
   showCanvasTransportSignal(wasPaused?"play":"pause");
   return true;
  }
  if(onPlayFrom){
   setPinnedPhoto(null);setMediaExpanded(false);setBrowsing(false);
   onPlayFrom(chosen);showCanvasTransportSignal("play");
   return true;
  }
  return false;
 };
 const canvasInteractiveTarget=(target:EventTarget|null)=>
  target instanceof Element&&Boolean(target.closest(
   "a,button,input,textarea,select,video,iframe,.hldSlideNavigator,.hldMovieGrid,.hldDeepWatchClipMenu,.hldMediaInfo,.hldCompass,.qcnRoot"
  ));
 if(clearedKey===presentationKey)return null;
 const inDock=Boolean(editorHost&&staticHomeMedia);
 const placeTransport=(buttons:React.ReactElement)=>inDock&&editorHost?createPortal(buttons,editorHost):buttons;
 const movieTransport=scenes.length>0?placeTransport(<nav className="hldSlideNavigator"
     data-visible={transportVisible||gridOpen?"true":"false"}
     onPointerDown={revealTransport} onFocusCapture={revealTransport}
     aria-label="HudHud presentation editor">
     <button type="button" aria-label={gridOpen?"Close presentation grid":"Show presentation grid"}
      aria-expanded={gridOpen} aria-controls="hudhud-media-grid"
      onClick={event=>{event.stopPropagation();revealTransport();
       if(!gridOpen&&storyboard?.playing&&!playbackPaused)onPause?.();
       setGridOpen(open=>!open)}}>
      <HudHudMovieIcon name="grid"/>
     </button>
     <button type="button" aria-label="Previous presentation slide" disabled={gridOpen||chosen===0}
      onClick={event=>{event.stopPropagation();revealTransport();go(-1)}}>
      <HudHudMovieIcon name="previous"/>
     </button>
     <button type="button" className="hldSlideReplay"
      aria-label={playbackPaused?"Resume HudHud narration":storyboard?.playing?"Pause HudHud narration":"Play HudHud narration from slide "+(chosen+1)}
      title={playbackPaused?"Resume":storyboard?.playing?"Pause":"Play"}
      disabled={gridOpen}
      onClick={event=>{
       event.stopPropagation();revealTransport();
       if(playbackPaused||storyboard?.playing){onPause?.();return}
       setPinnedPhoto(null);setMediaExpanded(false);setBrowsing(false);
       onPlayFrom?.(chosen);
      }}><HudHudMovieIcon name={storyboard?.playing&&!playbackPaused?"pause":"play"}/></button>
     <button type="button" aria-label="Next presentation slide"
      disabled={gridOpen||chosen===scenes.length-1}
      onClick={event=>{event.stopPropagation();revealTransport();go(1)}}>
      <HudHudMovieIcon name="next"/>
     </button>
     <button type="button" aria-label="Reset and clear the current presentation" title="Reset"
      onClick={event=>{event.stopPropagation();
       stopVerseRecitation();setGridOpen(false);setVideoPlaying(false);setShowVideo(false);
       setVideoCinema(false);setVideoMenuOpen(false);momentRequest.current?.abort();wasSpeakingBeforeVideo.current=false;
       setPinnedPhoto(null);setClearedKey(presentationKey);
       if(onReset)onReset();else if(storyboard?.playing&&!playbackPaused)onPause?.();
      }}><HudHudMovieIcon name="reset"/></button>
    </nav>):null;

 return <section ref={node=>{if(!cardDrag)ownCardDrag.stageRef.current=node}} className="hldDeck" data-media-pulse={drag.mediaTapActive?(drag.mediaPulse%2?"odd":"even"):"none"} data-front={staticHomeMedia?"text":cardDrag?drag.front:front} data-static-home-media={staticHomeMedia?"true":"false"} data-media={mediaKind} data-video-cinema={videoCinema?"true":"false"} data-inline-photos={inlinePhotos.length?"true":"false"} data-pinned={pinnedPhoto?"true":"false"} data-expanded={mediaExpanded&&mediaKind==="photo"?"true":"false"}
  data-resting={Boolean(storyboard&&!storyboard.playing&&!playbackPaused&&!speaking)} data-visual-always={alwaysVisualStage?"true":"false"} aria-label="HudHud floating image, context and narration cards"
   onTouchStart={touchBegin} onTouchEnd={touchFinish} onTouchCancel={()=>{touchStart.current=null}}
   onKeyDown={keyNav}>
  <div className="hldMedia" style={staticHomeMedia?undefined:drag.style("media")} data-prophet-active={prophetVisual?"true":"false"} data-card-dragged={staticHomeMedia?"false":drag.moved("media")?"true":"false"} data-card-dragging={drag.dragging==="media"?"true":"false"} data-card-landing={drag.landing.media||"none"} data-canvas-playback={canvasPlaybackAvailable?"true":"false"} data-playback-paused={playbackPaused?"true":"false"} tabIndex={0} role="group"
    aria-label={canvasPlaybackAvailable?(playbackPaused?"Photo presentation paused. Tap to resume at this point.":storyboard?.playing?"Photo presentation playing. Tap to pause at this point.":"Tap photo to play this presentation."):mediaKind==="qibla"?"Live Qibla compass":mediaKind==="map"?"Map card":"HudHud media card"}
    onPointerDownCapture={revealTransport}
    onClick={event=>{
     if(canvasInteractiveTarget(event.target)||ignoreSwipeTap.current)return;
     if(toggleCanvasPlayback()){event.stopPropagation();return;}
     // Outside active narration, preserve user-selected source-image lookup.
     if(!staticHomeMedia||!pinnedPhoto||mediaKind!=="photo"||!onPhotoSubjectQuery)return;
     event.stopPropagation();onPhotoSubjectQuery(pinnedPhoto.title?.trim()||question);
    }}
    onKeyDown={event=>{
     if(event.target!==event.currentTarget)return;
     if(canvasPlaybackAvailable&&(event.key==="Enter"||event.key===" ")){
      event.preventDefault();event.stopPropagation();toggleCanvasPlayback();return;
     }
     if(staticHomeMedia&&pinnedPhoto&&mediaKind==="photo"&&onPhotoSubjectQuery&&
       (event.key==="Enter"||event.key===" ")){
      event.preventDefault();event.stopPropagation();
      onPhotoSubjectQuery(pinnedPhoto.title?.trim()||question);return;
     }
     if(allowCardDrag&&(event.key==="Enter"||event.key===" ")){event.preventDefault();drag.toggleMedia()}
    }}>
   {prophetVisual&&<HudHudProphetCalligraphy prophet={prophetVisual} speaking={speaking}/>}
   {mediaKind==="avatar"?<button type="button" className="hldAvatar" aria-label="Edit your profile avatar in Settings" onClick={()=>window.dispatchEvent(new CustomEvent("1muslim:open-settings",{detail:{section:"avatar"}}))}>
     {line.profileAvatar?.src?<img src={line.profileAvatar.src} alt={"Profile picture of "+line.profileAvatar.displayName}/>:
      <span>{line.profileAvatar?.initials||"1M"}</span>}
     <strong>{line.profileAvatar?.displayName}</strong><small>Tap to edit your photo</small>
    </button>:
    mediaKind==="qibla"?<div className="hldCompass"><ProfileQiblaCompass/></div>:
    mediaKind==="verse"&&verseData?<div className="hldQuranArt hudVersePresentation">
       <HudHudVerseCard verseKey={verseData.key} verseData={verseData} href={"/quran-library?verse="+encodeURIComponent(verseData.key)} featured/>
      </div>:
    mediaKind==="map"?<div className="hldMap">
       <img src={safeGalleryUrl(map?.image)||"/maps/ummah-world-light.svg"} alt={map?.title||"1Muslim map"} loading="lazy"/>
       {mapLink&&<a href={mapLink} target={mapLink.startsWith("/")?undefined:"_blank"} rel="noopener noreferrer">Explore this map ↗</a>}
      </div>:
    mediaKind==="video"?<div className="hldVideo">
      {videoPlaying&&activeClip?
       <HudHudClipPlayer key={activeClip.videoId+"|"+activeClip.startSeconds+"|"+activeClip.endSeconds}
        clip={activeClip} onMediaPlayer={onMediaPlayer} active={!suspended} onComplete={finishSourcedVideo}/>:
       videoPlaying&&videoSource?
        <video ref={bindVideo} src={videoSource} controls={!onMediaPlayer} playsInline autoPlay={!onMediaPlayer} muted preload="metadata"
         onEnded={finishSourcedVideo} aria-label={video?.title||"Video"}/>:
       <>{videoPoster?<img src={videoPoster} alt={videoCandidate?.title||video?.title||"Video"} loading="lazy"/>:
          <div className="hldVideoPosterPlaceholder"><img className="hldVideoBirdFallback" src="/assets/hudhud-logo.PNG" alt="" loading="lazy"/><strong>{videoCandidate?.title||video?.title||"Video"}</strong></div>}
         <button type="button" className="hldPlayVideo" onClick={startSourcedVideo}
          aria-label={"Play "+(videoCandidate?.title||video?.title||"video")+" in HudHud"}>▶ Play source video</button></>}
      {videoLink&&!videoPlaying&&<a href={videoLink} target="_blank" rel="noopener noreferrer">Original source ↗</a>}
     </div>:
    galleryPhotos.length>0?<div className={"hldTripleGallery"+(galleryPage%2===0?" tallRight":"")}>
      {galleryPhotos.map((item,index)=>{
       const thumb=safeGalleryUrl(item.imageUrl)||safeGalleryUrl(item.thumbnailUrl)||"";
       const source=safeGalleryUrl(item.imageUrl)||thumb;
       return <button type="button" className="hldGalleryChoice" key={item.imageUrl+index}
        title={item.title} aria-label={"Make "+item.title+" the main HudHud photo"}
        onClick={event=>{event.stopPropagation();trackUnsplashPhotoSelection(item);setPinnedPhoto({...item,src:source});
         setMediaExpanded(false);setPhotoPage(0);setBrowsing(false);setInteractionKey(key=>key+1)}}>
         <img src={thumb} alt={item.title} loading="lazy" referrerPolicy="no-referrer"
          onError={()=>imageLoadFailed(thumb)}/>
        </button>;
      })}
      {galleryPhotos.some(item=>item.photographerUrl)&&<div className="hldTripleUnsplashCredits"
       aria-label="Unsplash photo credits">{galleryPhotos.map(item=>
        <UnsplashPhotoCredit key={item.imageUrl} photo={item}/>)}</div>}
     </div>:
    mediaKind==="generated"&&closingIllustration?
    <div className="hldGeneratedArtwork">
      <img src={closingIllustration.src} alt={"AI-generated illustration, not a documentary photograph. "+(closingIllustration.title||"HudHud illustration")} loading="eager"/>
      
    </div>:
    renderPhoto&&hasLoadedPicture?<><div className="hldPhotoCrossfade" data-transition={hudHudCinematicTransitionFor(renderPhoto.src,visualIndex)} data-rapid-transition={rapidCueTransition||undefined}>
       {rapidOutgoingPhoto&&!previousPicture&&<img className="hldPhotoPrevious hldRapidOutgoing" src={rapidOutgoingPhoto.src} alt="" aria-hidden="true" referrerPolicy="no-referrer"/>}
       {lastPictureKey.current===pictureKey&&previousPicture?.src&&previousPicture.src!==renderPhoto.src&&
        <img className="hldPhotoPrevious" src={previousPicture.src} alt="" aria-hidden="true" referrerPolicy="no-referrer"/>}
       <img className="hldPhotoCurrent" key={renderPhoto.src} data-ready={shownPhotoSrc===renderPhoto.src?"true":"false"}
        src={renderPhoto.src} alt={renderPhoto.title||"Relevant source photo"} loading="eager" referrerPolicy="no-referrer"
        onError={()=>imageLoadFailed(renderPhoto.src)}/>
        {lastPictureKey.current===pictureKey&&previousPicture?.src&&previousPicture.src!==renderPhoto.src&&
         <HudHudPhotoBrandOverlay key={"out-"+previousPicture.src} src={previousPicture.src}
          fit="contain" outgoing/>}
        {shownPhotoSrc===renderPhoto.src&&<HudHudPhotoBrandOverlay
         key={"in-"+renderPhoto.src} src={renderPhoto.src} fit="contain"/>}
      </div></>:
    pillarCard?<HudHudPillarStage card={pillarCard}/>:
    alwaysVisualStage?<div className="hldBirdCanvas hldSourceUnavailable" role="group"
     aria-label="HudHud 3D orb while a verified photograph is unavailable"/>:
    null /* Explicit text-only answer: no artificial source photo. */}
   <HudHudImageCredits host={creditHost} book={creditHistory||localHistory} photos={mediaKind==="generated"&&closingIllustration?
    [{src:closingIllustration.src,title:closingIllustration.title||"HudHud illustration",
      source:"AI-generated illustration · HudHud · not a documentary photograph"}]:
    galleryPhotos.length?galleryPhotos:
    mediaKind==="photo"&&shownPhoto&&hasLoadedPicture?[creditedPhoto||shownPhoto]:[]}>
    {mediaKind==="photo"&&!galleryPhotos.length&&creditedPhoto?.photographerUrl&&
     <UnsplashPhotoCredit photo={creditedPhoto} overlay/>}
   </HudHudImageCredits>
   {/* Show the same tech orb when a verified image is unavailable. */}
   <HudHudPresentationOrb visible={Boolean(alwaysVisualStage&&mediaKind==="none")}
    speaking={speaking&&!playbackPaused}/>
   {/* Standalone presentations own their count. Search Home shares one fixed overlay. */}
   {!homeOwnsBeat&&spokenBeat&&<HudHudNumberedBeat key={chosen+":"+spokenBeat.order}
    cue={spokenBeat} hasPhoto={Boolean(mediaKind==="photo"||galleryPhotos.length>0)}/>}
   {/* A gentle one-second cue is visual-only. TTS pauses/resumes at once. */}
   {canvasTapSignal&&<span key={canvasTapEpoch} className="hldCanvasPlaybackSignal"
    data-action={canvasTapSignal} aria-hidden="true">
    <HudHudMovieIcon name={canvasTapSignal==="pause"?"pause":"play"}/>
   </span>}
   {canvasPlaybackAvailable&&playbackPaused&&!inDock&&<button type="button"
    className="hldCanvasResume" aria-label="Resume HudHud presentation"
    onClick={event=>{event.stopPropagation();toggleCanvasPlayback()}}>
    <HudHudMovieIcon name="play"/>
   </button>}
   <HudHudMotionOverlay subject={activeMotionSubject} enabled={motionActive} paused={playbackPaused}/>
   <HudHudExpressionOverlay cue={expressionCue} sceneKey={presentationKey+"|"+chosen}
    active={expressionActive&&!expressionNoVisuals}
    paused={playbackPaused||!speaking} userInteracting={expressionInteracting}/>
   {scenes.length>0&&<div id="hudhud-media-grid" className="hldMovieGrid" data-open={gridOpen?"true":"false"}
    aria-hidden={!gridOpen} role="region" aria-label="Presentation photographs">
    <div className="hldMovieGridScroller">
     {gridEntries.filter(entry=>entry.kind==="image"&&entry.src&&!isBlockedPhoto(entry.src)).map((entry,index)=><button key={entry.sceneIndex+"|"+entry.kind+"|"+entry.src+"|"+index}
       type="button" tabIndex={gridOpen?0:-1}
       className="hldMovieGridItem" data-current={(pinnedPhoto?.src||shownPhotoSrc)===entry.src?"true":"false"}
       aria-label={"Show "+entry.title+" as presentation image"}
       aria-pressed={(pinnedPhoto?.src||shownPhotoSrc)===entry.src}
       onClick={event=>{event.stopPropagation();chooseGridEntry(entry)}}>
       {entry.src&&<img src={entry.src} alt="" loading="lazy" referrerPolicy="no-referrer"
        onError={()=>imageLoadFailed(entry.src||"")}/>}

      </button>)}
    </div>
   </div>}
   {!staticHomeMedia&&movieTransport}
   <span className="hldSrOnly" aria-live="polite" aria-atomic="true">{chosen+1} / {scenes.length}</span>
  </div>
  {staticHomeMedia&&movieTransport}
  {allowCardDrag&&<button {...drag.gripProps("media")}><span aria-hidden="true">⠿</span></button>}
  {!staticHomeMedia&&(mediaExpanded||mediaKind==="photo"&&galleryCandidates.length>1)&&<button type="button" className="hldExpandGallery" aria-expanded={mediaExpanded}
    onClick={()=>{setMediaExpanded(value=>!value);setPhotoPage(0)}}>
    {mediaExpanded?"↙ Back":"▦ Photos"}
   </button>}
  <button type="button" className="hldCornerBird"
    aria-label={"HudHud media sources and presentation details"}
    title="HudHud · presentation sources"
    onClick={()=>setShowMediaInfo(value=>!value)}>
   <img src="/assets/hudhud-logo.PNG" alt="" loading="lazy"/>
  </button>
  {hasVideo&&!videoPlaying&&<button type="button" className="hldVideoChip hldClipsToggle"
   aria-expanded={videoMenuOpen} aria-controls="hudhud-source-video-menu"
   onClick={()=>{
    if(!videoMenuOpen&&videoCandidate?.source==="Approved DeepWatch"&&videoCandidate.format!=="short")
     void requestDeepWatchMoment(videoIndex);
    setVideoMenuOpen(open=>!open);setShowVideo(true);setVideoPlaying(false);
   }}>
   <HudHudMovieIcon name="film"/> Clips &amp; Shorts
  </button>}
  {videoMode&&mediaPhotos.length>0&&!videoMenuOpen&&!videoPlaying&&
   <button type="button" className="hldVideoChip hldPhotoReturnChip"
    onClick={()=>{setShowVideo(false);setVideoPlaying(false);setClipMoment(null)}}>← Photos</button>}
  {videoMenuOpen&&!videoPlaying&&hasVideo&&<aside id="hudhud-source-video-menu"
   className="hldDeepWatchClipMenu" role="region" aria-label="Select DeepWatch videos and source clips">
    <div className="hldClipMenuHeading"><strong>DeepWatch · Videos &amp; Shorts</strong>
     <button type="button" onClick={()=>setVideoMenuOpen(false)} aria-label="Close video menu">×</button>
    </div>
    <p>Choose an approved DeepWatch video or Short.</p>
    <div className="hldClipMenuChoices">
     {relevantVideos.map((item,index)=><button key={item.videoId} type="button"
      className={"hldClipMenuChoice"+(index===videoIndex?" isSelected":"")}
      aria-pressed={index===videoIndex} onClick={()=>chooseVideoSource(index)}>
       <img src={safeGalleryUrl(item.thumbnail)||"/assets/hudhud-logo.PNG"} alt="" loading="lazy" referrerPolicy="no-referrer"/>
       <span><strong>{item.title}</strong><small>{item.source==="Approved DeepWatch"?
        item.format==="short"?"Verified DeepWatch Short":"Approved DeepWatch episode":
        item.source==="Brave Video Search"?"Public video search · not DeepWatch-approved":"YouTube result · not DeepWatch-approved"}</small></span>
      </button>)}
     {!relevantVideos.length&&video&&<a href={videoLink||"#"} target="_blank"
      rel="noopener noreferrer">{video.title} · original source</a>}
    </div>
    {videoCandidate&&<div className="hldClipMenuSelected">
     <strong>{videoCandidate.format==="short"?"Play the complete verified Short":
      clipMoment?.videoId===videoCandidate.videoId?"Source-matched clip ready":
      videoCandidate.clipEndSeconds!==undefined?"DeepWatch preview segment":"15-second source preview"}</strong>
     {momentBusy&&<small role="status">Checking DeepWatch's own captions…</small>}
     {!momentBusy&&momentStatus&&<small role="status">{momentStatus}</small>}
     {clipMoment?.videoId===videoCandidate.videoId&&<small>
      Clip: {Math.floor(clipMoment.startSeconds/60)}:{String(clipMoment.startSeconds%60).padStart(2,"0")}
      {" – "}{Math.floor(clipMoment.endSeconds/60)}:{String(clipMoment.endSeconds%60).padStart(2,"0")}
      {" · "}{clipMoment.source==="caption"?"Caption match, not verified footage":clipMoment.source==="viewer"?"You selected this time":"DeepWatch preview"}</small>}
     {videoCandidate.source==="Approved DeepWatch"&&videoCandidate.format!=="short"&&
      <div className="hldClipTimeControls">
       <label htmlFor="hldClipTimeInput">Exact time</label>
       <input id="hldClipTimeInput" inputMode="numeric" autoComplete="off"
        placeholder="12:40" value={clipTimestampInput}
        onChange={event=>setClipTimestampInput(event.target.value.slice(0,8))}/>
       <button type="button" onClick={playManualExcerpt} disabled={momentBusy}>Clip 15s</button>
      </div>}
     <button type="button" className="hldClipMenuPlay" onClick={startSourcedVideo}
      aria-label={"Play selected "+(videoCandidate.format==="short"?"Short":"video")+" inside HudHud"}>
      <HudHudMovieIcon name="play"/> {clipMoment?.videoId===videoCandidate.videoId?"Play this clip":
       videoCandidate.format==="short"?"Play Short":"Play 15s preview"}
     </button>
    </div>}
   </aside>}
  {showMediaInfo&&<aside className="hldMediaInfo" aria-label="HudHud media descriptions">
    <button type="button" className="hldMediaClose" onClick={()=>setShowMediaInfo(false)} aria-label="Close media descriptions">×</button>
    <strong>HudHud's media report</strong>
    <p>{mediaSummary}</p>
    {mediaPhotos.length>0&&<ol className="hldMediaCatalog" aria-label="Photos and their sources">
      {mediaPhotos.map((item,index)=><li key={item.imageUrl+index}>
       <span>Photo {index+1}: {item.title} · {item.source}</span>
       {safeDestination(item.pageUrl)&&<a href={safeDestination(item.pageUrl)||"#"} target="_blank" rel="noopener noreferrer">Source ↗</a>}
       <button type="button" className="hldMediaReject" aria-label={"Mark photo "+(index+1)+" inaccurate"}
        onClick={()=>rejectPhoto(safeGalleryUrl(item.imageUrl)||safeGalleryUrl(item.thumbnailUrl)||"")}>Not relevant</button>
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
  {(!staticHomeMedia||mediaKind==="verse")&&<article className="hldText" style={staticHomeMedia?undefined:drag.style("text")} data-card-dragged={staticHomeMedia?"false":drag.moved("text")?"true":"false"} data-card-dragging={drag.dragging==="text"?"true":"false"} data-card-landing={drag.landing.text||"none"} tabIndex={0} role="button"
    aria-label={playbackPaused?"Resume HudHud narration":storyboard?.playing?"Pause HudHud narration":"Play HudHud narration from this slide"}
    aria-pressed={Boolean(playbackPaused)}
    onPointerDownCapture={()=>bringForward("text")} onFocus={()=>bringForward("text")}
    onClick={event=>{if(ignoreSwipeTap.current)return;
     if(verseAudio.current)stopVerseRecitation();
     if((event.target as HTMLElement).closest("a,button,input,textarea"))return;
     if(chosen===liveIndex&&(storyboard?.playing||playbackPaused))onPause?.();
     else {setBrowsing(false);onPlayFrom?.(chosen)}}}
    onKeyDown={event=>{if(event.target!==event.currentTarget||!["Enter"," "].includes(event.key))return;
     event.preventDefault();event.stopPropagation();
     if(verseAudio.current)stopVerseRecitation();
     if(chosen===liveIndex&&(storyboard?.playing||playbackPaused))onPause?.();
     else {setBrowsing(false);onPlayFrom?.(chosen)}}}>
   <header>{allowCardDrag&&<button {...drag.gripProps("text")} onClick={event=>event.stopPropagation()}><span aria-hidden="true">⠿</span></button>}<span className="hldWave" aria-hidden="true">▥</span><strong>{scene?.kind==="verse"?"ENGLISH TRANSLATION":verseData?"HUDHUD EXPLAINS":scene?.kind==="hadith"?"HADITH":listening?"HUDHUD LISTENING":scene&&!scene.narration.trim()?"HUDHUD · PHOTO":"HUDHUD PRESENTING"}</strong>
     <small className="hldNarrationToggle">{playbackPaused?"▶ Resume":storyboard?.playing?"Ⅱ Pause":"▶ Play"}</small></header>
   <div className="hldTextScroll">
    {scene?.kind==="verse"&&!verseData&&<div className="hldVerse">
       <small>{scene.verse.key}</small>
       <p lang="ar" dir="rtl">{scene.verse.arabic}</p>
       <small>English translation · {scene.verse.translation}</small>
     </div>}
    {scene?.kind==="hadith"&&<small className="hldSource">{scene.hadith.collection} {scene.hadith.number}</small>}
    <p>{displayText?(spokenChars>0?<><mark>{displayText.slice(0,spokenChars)}</mark>{displayText.slice(spokenChars)}</>:displayText):"Your answer is being prepared."}</p>
    {!verseData&&!qibla&&!map&&!videoMode&&
     (!staticHomeMedia&&inlinePhotos.length>0)&&
     <div className="hldInlinePhotoSection"
      aria-label={staticHomeMedia?"Browse HudHud’s next ten sourced photo choices":"Choose a real sourced photo to display behind HudHud"}>
      {staticHomeMedia&&<small className="hldPreviewCount" aria-label={"Photo preview rail has "+upcomingSlidePreviews.length+" sourced images"}>
       {"NEXT SCENES · "+upcomingSlidePreviews.length+" PHOTOS · SWIPE ↔"}
      </small>}
      <div className="hldInlinePhotoRow" data-next-photo-rail={staticHomeMedia?"true":"false"}
       role={staticHomeMedia?"region":undefined}
       aria-label={staticHomeMedia?"Swipe through up to ten verified next-slide photo choices":undefined}
       tabIndex={staticHomeMedia?0:undefined}
       onKeyDown={event=>{
        if(!staticHomeMedia||!["ArrowLeft","ArrowRight"].includes(event.key))return;
        event.preventDefault();event.stopPropagation();
        event.currentTarget.scrollBy({left:event.key==="ArrowRight"?205:-205,
         behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
       }}>
       {staticHomeMedia?upcomingSlidePreviews.map(({photo:next,sceneIndex,option})=>
        <button type="button" key={sceneIndex+"|"+next.src}
         className="hldInlinePhoto hldNextSlidePreview" data-next-slide-preview="true"
         aria-label={"Preview slide "+(sceneIndex+1)+(option>1?" alternative "+option:"")+": "+(next.title||"Sourced photograph")}
         onClick={event=>{
          event.stopPropagation();
          // Browsing a photo must not seek, pause or replace narration.
           setPinnedPhoto({src:next.src,title:next.title,source:next.source});
           setInteractionKey(key=>key+1);
         }}>
         <img src={next.src} alt={next.title||"Sourced photograph"} loading="lazy" referrerPolicy="no-referrer"
          onError={()=>imageLoadFailed(next.src)}/>
        </button>
       ):inlinePhotos.map((item,index)=>{
       const src=safeGalleryUrl(item.imageUrl)||safeGalleryUrl(item.thumbnailUrl)||"";
       const original=safeGalleryUrl(item.imageUrl)||src;
       return <button type="button" key={original+"|"+index}
        className={"hldInlinePhoto"+(pinnedPhoto?.src===original?" hldInlinePhotoChosen":"")}
        aria-label={"Show "+item.title+" as the large photo behind this card"}
        aria-pressed={pinnedPhoto?.src===original}
                onClick={event=>{event.stopPropagation();trackUnsplashPhotoSelection(item);setPinnedPhoto({
         src:original,title:item.title||"Sourced photograph",source:item.source});
         setMediaExpanded(false);setPhotoPage(0);setFront("text")}}>
        <img src={src} alt={item.title} loading="lazy" referrerPolicy="no-referrer"
         onError={()=>imageLoadFailed(src)}/>
       </button>;
      })}</div>
      {!staticHomeMedia&&inlinePhotos.some(item=>item.photographerUrl)&&<div className="hldInlineUnsplashCredits"
       aria-label="Unsplash photo credits">{inlinePhotos.map(item=>
        <UnsplashPhotoCredit key={item.imageUrl} photo={item}/>)}</div>}
      {pinnedPhoto&&<button type="button" className="hldInlineAuto"
       onClick={event=>{event.stopPropagation();setPinnedPhoto(null)}}
       aria-label="Resume automatic photo changes with HudHud's narration">↻ Resume auto photos</button>}
     </div>}
    {scene?.kind==="hadith"&&<a href={scene.hadith.sourceUrl} target="_blank" rel="noopener noreferrer">Verify hadith ↗</a>}
   </div>
  </article>}
  <span className="hldSrOnly">Swipe left or right to explore previous or upcoming presentation slides. HudHud automatically returns to the live slide after a short pause.</span>
  <span className="hldSrOnly" aria-live="polite">{browsing?"Selected presentation slide "+(chosen+1):speaking?"HudHud is speaking":""}</span>
 </section>;
}
