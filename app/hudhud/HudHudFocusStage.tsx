"use client";
import {useEffect,useRef,useState,type CSSProperties,type TouchEvent} from "react";
import {DecodedPublicPhoto} from "../components/DecodedPublicPhoto";
import Link from "next/link";
import HudHudVerseCard from "../components/HudHudVerseCard";
import HudHudLayeredPresentation from "../components/HudHudLayeredPresentation";
import HudHudProphetCalligraphy from "../components/HudHudProphetCalligraphy";
import {hudHudProphetVisual} from "../lib/hudhud-prophet-visual";
import {UnsplashPhotoCredit,trackUnsplashPhotoSelection} from "../components/UnsplashPhotoCredit";
import type {HudHudPresentation} from "../lib/hudhud-presentation";
import {buildHudHudStoryboard,type HudHudStoryScene} from "../lib/hudhud-storyboard";
import {chooseHudHudAmbientVisual} from "../lib/hudhud-presenter-plan";
import {hudHudFamilyPhotoMetadataAllowed} from "../lib/hudhud-family-visual-safety.ts";
import {buildHudHudSceneVisuals,safeHudHudSceneImage} from "../lib/hudhud-scene-visual";
import {HUDHUD_PHOTO_IDLE_MS,HUDHUD_PHOTO_FADE_MS,HUDHUD_VOICE_INPUT_EVENT,isHudHudPhotoTarget} from "../lib/hudhud-photo-dismiss";
import type {HudHudOwnAvatar} from "../lib/hudhud-member-actions";
import "./hudhud-storyboard.css";
import "./hudhud-focus.css";

export type HudHudImage={title:string;imageUrl:string;thumbnailUrl:string;pageUrl:string;source:string;width?:number;height?:number;attribution?:string;photographerUrl?:string;downloadLocation?:string};
export type HudHudMatch={id:string;kind:string;title:string;href:string;image?:string;description?:string};
export type HudHudWebResult={title:string;url:string;source:string;description?:string;thumbnailUrl?:string};
export type HudHudLine={homeVisual?:"photo"|"answer"|"reference"|"unavailable";role:"user"|"assistant";content:string;matches?:HudHudMatch[];presentation?:HudHudPresentation;verses?:{key:string;arabic:string;english:string;translation:string;source?:string}[];images?:HudHudImage[];profileAvatar?:HudHudOwnAvatar;webResult?:HudHudWebResult;verifiedHadith?:{verified:true;collection:string;number:string;excerpt:string;sourceUrl:string}};
export type HudHudStoryboardPlayback={sessionId:string;index:number;sceneIndex:number;activeChar:number;playing:boolean};
type ScenePhoto={imageUrl:string;source:string;title:string};
const scenePhotoCache=new Map<string,ScenePhoto[]>();
type Props={lines:HudHudLine[];sessionId:string;busy:boolean;speakingAt:{sessionId:string;index:number}|null;speechChar:number;
 storyboard?:HudHudStoryboardPlayback|null;playbackPaused?:boolean;onStoryboardToggle?:()=>void;onStoryboardInterrupt?:()=>void;onStoryboardReplay?:()=>void;onStoryboardPlayFrom?:(sceneIndex:number)=>void;onDescribeMedia?:(description:string)=>void;
 persist?:boolean;idleAfterMs?:number;welcomeStyleCards?:boolean};

function Narration({text,spokenChars}:{text:string;spokenChars?:number}){
 const clean=text.trim();
 const wordCount=clean.split(/\s+/).filter(Boolean).length;
 const scale=wordCount<=7?"hudReplyXL":wordCount<=18?"hudReplyL":wordCount<=38?"hudReplyM":"hudReplyStandard";
 const sentences=text.match(/[^.!?]+[.!?]*\s*/g)||[text];
 let offset=0;
 return <p className={"hudNarratedReply "+scale}>{sentences.map((part,index)=>{
  const start=offset;offset+=part.length;
  const heard=spokenChars===undefined?"":spokenChars>=start?"hudNarratedHeard":"hudNarratedUpcoming";
  return <span key={index} className={heard+(index===0?" hudNarratedLead":"")}>{part}</span>;
 })}</p>;
}
/** One swipe advances exactly one three-photo group. Odd groups flip the
 * tall image to the right; the same source-backed photos remain tappable. */
function HudHudPhotoCarousel({photos,onImageOpen}:{photos:HudHudImage[];onImageOpen:(photoIndex:number)=>void}){
 const groups:{offset:number;items:HudHudImage[]}[]=[];
 for(let offset=0;offset<Math.min(15,photos.length);offset+=3)
  groups.push({offset,items:photos.slice(offset,offset+3)});
 return <div className="hudStoryPhotoCarousel" role="region" aria-roledescription="carousel"
  aria-label="Real HudHud photos, swipe left or right to see more" tabIndex={0}
  onKeyDown={event=>{
   if(event.key!=="ArrowRight"&&event.key!=="ArrowLeft")return;
   event.preventDefault();
   event.currentTarget.scrollBy({left:event.currentTarget.clientWidth*(event.key==="ArrowRight"?1:-1),behavior:"smooth"});
  }}>
  {groups.map(({offset,items},pageIndex)=><div key={offset}
   className={"hudStoryPhotoPage"+(pageIndex%2?" hudStoryTallRight":" hudStoryTallLeft")+
    (items.length===1?" hudStorySingle":items.length===2?" hudStoryPair":"")}
   role="group" aria-label={"Photos "+(offset+1)+" through "+(offset+items.length)}>
   {items.map((photo,localIndex)=><button type="button" className="hudStoryGalleryPhoto"
    key={photo.pageUrl+"|"+(offset+localIndex)} onClick={()=>{trackUnsplashPhotoSelection(photo);onImageOpen(offset+localIndex)}}
    aria-label={"Open photo "+(offset+localIndex+1)+": "+photo.title}>
    <DecodedPublicPhoto src={photo.imageUrl} alt={photo.title} loading={offset===0?"eager":"lazy"}/>
    <span>{photo.title}<small>{photo.source}</small></span>
   </button>)}
   {items.some(photo=>photo.photographerUrl)&&<div className="hudStoryPhotoCredits"
    aria-label="Unsplash photographers for displayed photos">
    {items.map(photo=><UnsplashPhotoCredit key={photo.imageUrl} photo={photo}/>)}</div>}
  </div>)}
 </div>;
}

/** Avatar is read from the authenticated member record, never from a
 * web search. The global settings canvas opens directly on its Avatars tab. */
function HudHudAvatarPreview({avatar}:{avatar:HudHudOwnAvatar}){
 return <div className="hudStoryMemberAvatar" aria-label="Your verified account profile avatar">
  <span className="hudStoryMemberEyebrow">YOUR PROFILE</span>
  <button type="button" className="hudStoryAvatarPreview"
   aria-label="Edit your profile avatar in Settings"
   onClick={()=>window.dispatchEvent(new CustomEvent("1muslim:open-settings",{detail:{section:"avatar"}}))}>
   <span className="hudStoryAvatarCircle">
    {avatar.src?<img src={avatar.src} alt={"Profile photo of "+avatar.displayName} loading="eager"
      onError={event=>{event.currentTarget.style.display="none";event.currentTarget.nextElementSibling?.removeAttribute("hidden")}}/>
     :null}
    <span className="hudStoryAvatarInitials" hidden={Boolean(avatar.src)} aria-hidden="true">{avatar.initials}</span>
   </span>
   <strong>{avatar.displayName}</strong>
   <small>Tap to edit your photo · Avatar settings ↗</small>
  </button>
 </div>;
}
function Answer({line,index,sessionId,speakingAt,speechChar,onImageOpen}:{line:HudHudLine;index:number;sessionId:string;speakingAt:Props["speakingAt"];speechChar:number;onImageOpen:(photoIndex:number)=>void}){
 const spoken=speakingAt?.sessionId===sessionId&&speakingAt.index===index?speechChar:undefined;
 if(line.profileAvatar)return <HudHudAvatarPreview avatar={line.profileAvatar}/>;
 const photos=line.presentation?.kind==="image"?(line.images||[])
  .filter(hudHudFamilyPhotoMetadataAllowed).slice(0,15):[];
 if(photos.length)return <div className="hudFocusImageGallery">
  <HudHudPhotoCarousel photos={photos} onImageOpen={onImageOpen}/>
 </div>;
 if(line.presentation?.kind==="verse"&&line.verses?.[0]){
  const verse=line.verses[0];
  return <div className="hudVersePresentation"><HudHudVerseCard featured verseKey={verse.key} verseData={verse} href={"/quran-library?verse="+encodeURIComponent(verse.key)}/></div>;
 }
 return <>
  <Narration text={line.content} spokenChars={spoken}/>
  {line.webResult&&<a className="hudTopWebsite" href={line.webResult.url} target="_blank" rel="noopener noreferrer" aria-label={"Open web result: "+line.webResult.title}>
    {line.webResult.thumbnailUrl?.startsWith("https://")&&<img src={line.webResult.thumbnailUrl} alt="" loading="lazy" referrerPolicy="no-referrer"/>}
    <span className="hudTopWebsiteCopy"><small>TOP WEB RESULT · {line.webResult.source}</small><strong>{line.webResult.title}</strong>{line.webResult.description&&<span>{line.webResult.description.slice(0,195)}</span>}<em>Visit website ↗</em></span>
   </a>}
  {line.matches?.some(match=>match.kind==="Web source")&&<div className="hudMatches" role="list" aria-label="Current answer sources">{line.matches.filter(match=>match.kind==="Web source").map(match=><div className="hudMatchCard" role="listitem" key={match.href}><a href={match.href} target="_blank" rel="noopener noreferrer"><span className="hudMatchKind">CURRENT WEB SOURCE</span><strong>{match.title}</strong><em>Read source ↗</em></a></div>)}</div>}
  {line.presentation?.kind==="results"&&line.matches&&line.matches.length>0&&<div className="hudMatches" role="list" aria-label="Verified search matches">{line.matches.slice(0,3).map(match=><div className="hudMatchCard" role="listitem" key={match.href}>{match.kind==="Qur’an"&&/^\d{1,3}:\d{1,3}$/.test(match.id)
   ?<HudHudVerseCard verseKey={match.id} href={match.href}/>
   :<Link href={match.href}>{match.image?.startsWith("https://")&&<img src={match.image} alt="" loading="lazy"/>}<span className="hudMatchKind">{match.kind}</span><strong>{match.title}</strong>{match.description&&<small>{match.description.slice(0,105)}</small>}<em>View source ↗</em></Link>}</div>)}</div>}
 </>;
}

function HudHudStoryCaption({text,activeChar}:{text:string;activeChar:number}){
 let cursor=0;
 return <span className="hudStoryTranscript">{text.split(/(\s+)/).map((word,i)=>{
  const start=cursor;cursor+=word.length;
  const speaking=activeChar>=start&&activeChar<cursor&&!/^\s+$/.test(word);
  return <span key={i} className={speaking?"hudStoryWordActive":undefined}>{word}</span>;
 })}</span>;
}
/** The complete answer stays in place while a narrow green cursor glides
 * to the next spoken sentence. We scroll *inside* the response, not the page.
 * The exact source passage gets a corresponding word highlight; intervening
 * text stays visible and intentionally unspoken. */
function HudHudStoryPassage({scene,activeChar}:{
 scene:Extract<HudHudStoryScene,{kind:"passage"}>;activeChar:number
}){
 const scroller=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const root=scroller.current;
  const target=root?.querySelector<HTMLElement>('[data-hud-current-passage="true"]');
  const bar=root?.querySelector<HTMLElement>(".hudStoryGlideBar");
  if(!root||!target||!bar)return;
  const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  bar.style.height=Math.max(20,target.offsetHeight)+"px";
  bar.style.transform="translate3d(0,"+target.offsetTop+"px,0)";
  const next=Math.max(0,target.offsetTop-root.clientHeight*.32);
  root.scrollTo({top:next,behavior:reduce?"instant":"smooth"});
 },[scene.range.start,scene.range.end]);
 const sentences=[...scene.fullText.matchAll(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g)]
  .flatMap(match=>{
   const raw=match[0];if(!raw.trim())return [];
   const leading=raw.length-raw.trimStart().length;
   const start=(match.index??0)+leading;
   const text=raw.trim();
   return [{start,end:start+text.length,text}];
  });
 return <div className="hudStoryArticle" role="region" aria-label="Written answer with highlighted spoken passages">
  <small className="hudStoryArticleLabel">HUDHUD · KEY PASSAGES</small>
  <div className="hudStoryArticleScroll" ref={scroller} tabIndex={0}
   aria-label="Complete written response; scroll to read paragraphs HudHud skips" aria-live="off">
   <span className="hudStoryGlideBar" aria-hidden="true"/>
   {sentences.map((part,index)=>{
    const selected=part.start===scene.range.start&&part.end===scene.range.end;
    return <p key={part.start+":"+index} data-hud-current-passage={selected?"true":undefined}
      className={"hudStoryArticleSentence"+(selected?" hudStoryArticleSpoken":"")}>
     {selected?<HudHudStoryCaption text={part.text} activeChar={activeChar}/>:part.text}
    </p>;
   })}
  </div>
  <small className="hudStoryArticleHint">Highlighted passages are narrated. Other text is available to read.</small>
 </div>;
}

function HudHudStorySceneView({scene,activeChar,onImageOpen}:{scene:HudHudStoryScene;activeChar:number;onImageOpen:(photoIndex?:number)=>void}){
 return <div className={"hudStoryScene hudStoryScene"+scene.kind} aria-label={"HudHud "+scene.kind+" scene"}>
  {(scene.kind==="image"||scene.kind==="image-expanded")&&<button type="button"
   className={"hudStoryHero"+(scene.kind==="image-expanded"?" hudStoryHeroExpanded":"")}
   onClick={()=>onImageOpen()} aria-label={"Expand photo and view its original source: "+scene.image.title}>
   <DecodedPublicPhoto src={scene.image.imageUrl} alt={scene.image.title} loading="eager"/>
   <span className="hudStoryHeroDescription">
    <strong>{scene.image.title}</strong><small>{scene.image.source} · Verified external photo</small>
   </span>
  </button>}
  {scene.kind==="gallery"&&<HudHudPhotoCarousel photos={scene.images} onImageOpen={index=>onImageOpen(index)}/>}
  {scene.kind==="profile-avatar"&&<HudHudAvatarPreview avatar={scene.avatar}/>}

  {scene.kind==="verse"&&<div className="hudVersePresentation"><HudHudVerseCard featured verseKey={scene.verse.key}
   verseData={scene.verse} href={"/quran-library?verse="+encodeURIComponent(scene.verse.key)}/></div>}
  {scene.kind==="hadith"&&<div className="hudStoryHadith">
   <span className="hudStoryEyebrow">HADITH · CITED SOURCE</span>
   <blockquote>{scene.hadith.excerpt}</blockquote>
   <a href={scene.hadith.sourceUrl} target="_blank" rel="noopener noreferrer">
    {scene.hadith.collection} {scene.hadith.number} · Check original ↗
   </a></div>}
  {scene.kind==="passage"&&<HudHudStoryPassage scene={scene} activeChar={activeChar}/>}
  {scene.kind==="results"&&<div className="hudStoryResults">{scene.matches.map(m=><Link href={m.href} key={m.href}>
   <span>{m.kind}</span><strong>{m.title}</strong></Link>)}</div>}
  {scene.kind==="answer"
   ?<p className="hudStoryTakeaway"><HudHudStoryCaption text={scene.text} activeChar={activeChar}/></p>
   :scene.kind!=="passage"&&scene.kind!=="gallery"&&scene.kind!=="image"&&scene.kind!=="image-expanded"&&scene.kind!=="profile-avatar"&&<p className="hudStoryNarration"><HudHudStoryCaption text={scene.narration} activeChar={activeChar}/></p>}
 </div>;
}

/** One visual response at a time; keep the complete chat in pull-down history. */
export default function HudHudFocusStage({lines,sessionId,busy,speakingAt,speechChar,storyboard,playbackPaused=false,onStoryboardToggle,onStoryboardInterrupt,onStoryboardReplay,onStoryboardPlayFrom,onDescribeMedia,persist=false,idleAfterMs=20_000,welcomeStyleCards=false}:Props){
 const latestIndex=lines.reduce((last,line,index)=>line.role==="assistant"?index:last,-1);
 const latest=latestIndex>=0?lines[latestIndex]:null;
 // This artwork is local and decorative. Never present it as a historical
 // photograph, a Qur'an image, or a sourced fact. The same HudHud stage serves
 // the signed-in Search Home and the full assistant screen.
 const ambient=latest&&!latest.profileAvatar&&!latest.images?.length
  ?chooseHudHudAmbientVisual(latest.content):null;
 // The full-page decorative image follows the CURRENT narration beat,
 // instead of being locked to the first image or entire answer topic.
 // Shared Search Home/Profile stages are unchanged.
 const scenes=latest?buildHudHudStoryboard(latest):[];
 const slideVisuals=welcomeStyleCards?buildHudHudSceneVisuals(scenes):[];
 const storyboardActive=Boolean(storyboard&&storyboard.sessionId===sessionId&&storyboard.index===latestIndex&&scenes.length);
 const sceneIndex=storyboardActive?Math.max(0,Math.min(storyboard!.sceneIndex,scenes.length-1)):0;
 const currentScene=storyboardActive?scenes[sceneIndex]:null;
 const selectedSlide=storyboardActive?sceneIndex:0;
 const sceneVisual=slideVisuals[selectedSlide];
 const [researchedPhotos,setResearchedPhotos]=useState<Record<string,ScenePhoto[]>>({});
 const photoOnScreen=Boolean(latest?.images?.length&&(
  currentScene?currentScene.kind==="image"||currentScene.kind==="image-expanded"||currentScene.kind==="gallery"
   :latest.presentation?.kind==="image"));
 const answerKey=sessionId+":"+(latestIndex<0?"none":latestIndex+":"+latest?.content.slice(0,80));
 // Prefetch a bounded set of the answer's *fixed public topic labels*.
 // Do not send the original user question or entire narration to image search.
 // Keep these requests alive as the storyteller advances to subsequent slides.
 useEffect(()=>{
  if(!welcomeStyleCards||!latest||!scenes.length)return;
  const queries=[...new Set(slideVisuals.filter(visual=>
   visual.query&&visual.topic!=="unmatched"
  ).map(visual=>visual.query))].slice(0,4);
  let active=true;
  const controllers:AbortController[]=[];
  for(const query of queries){
   if(scenePhotoCache.has(query))continue;
   const controller=new AbortController();
   controllers.push(controller);
   const timeout=window.setTimeout(()=>controller.abort(),6500);
   void fetch("/api/web-search/images?q="+encodeURIComponent(query),{
    signal:controller.signal,cache:"force-cache"
   }).then(async response=>{
    if(!response.ok)return [];
    const data=await response.json() as {results?:unknown[]};
    return (Array.isArray(data.results)?data.results:[])
     .map(item=>safeHudHudSceneImage(item,query))
     .filter((photo):photo is ScenePhoto=>photo!==null).slice(0,5);
   }).then(images=>{
    if(!active)return;
    scenePhotoCache.set(query,images);
    if(scenePhotoCache.size>32)scenePhotoCache.clear();
    setResearchedPhotos(old=>({...old,[query]:images}));
   }).catch(()=>{}).finally(()=>window.clearTimeout(timeout));
  }
  return()=>{active=false;controllers.forEach(controller=>controller.abort())};
 // answerKey changes on new replies; slide index deliberately is not a dependency.
 },[answerKey,welcomeStyleCards]);
 // The current slide chooses the photograph. A weak or unmatched topic has
 // NO fallback: showing no image is better than false historical/finance art.
 const previousSlide=selectedSlide>0?slideVisuals[selectedSlide-1]:null;
 const photoOptions=sceneVisual?(researchedPhotos[sceneVisual.query]||
   scenePhotoCache.get(sceneVisual.query)||[]):[];
 const preferredPhoto=photoOptions.length>0?photoOptions[selectedSlide%photoOptions.length]:null;
 const duplicateFromPrevious=Boolean(preferredPhoto&&previousSlide&&
   previousSlide.query===sceneVisual?.query&&photoOptions.length<2);
 // A provider URL can return HTML/403 instead of an image (Wikimedia is
 // especially prone to this). A failed source falls back to a known topic
 // photo; if that fails too, remove the image card, not a broken-image icon.
 const [failedScenePhotos,setFailedScenePhotos]=useState<Set<string>>(()=>new Set());
 const candidateUrl=!duplicateFromPrevious?preferredPhoto?.imageUrl:null;
 const fallbackUrl=sceneVisual?.photo?.imageUrl||null;
 const usesCandidate=Boolean(candidateUrl&&!failedScenePhotos.has(candidateUrl));
 const photoUrl=usesCandidate?candidateUrl:
  fallbackUrl&&!failedScenePhotos.has(fallbackUrl)?fallbackUrl:null;
 const displayPhoto=photoUrl?{
  src:photoUrl,
  credit:usesCandidate?preferredPhoto?.source||"":sceneVisual?.photo?.source||"",
  label:sceneVisual?.caption||"Related image"
 }:null;
 const observed=useRef<string|null>(null);
 const asked=useRef(false);
 const touch=useRef<{x:number;y:number;scrollTop:number}|null>(null);
 const lastActivity=useRef(0);
 const cardRef=useRef<HTMLDivElement>(null);
 const [visible,setVisible]=useState(false);
 const [idle,setIdle]=useState(false);
 const [historyOpen,setHistoryOpen]=useState(false);
 const [imageInfoOpen,setImageInfoOpen]=useState(false);
 const [activeImageIndex,setActiveImageIndex]=useState(0);
 const [revealCount,setRevealCount]=useState(0);
 const [activity,setActivity]=useState(0);
 const [photoFading,setPhotoFading]=useState(false);
 const [photoEngagement,setPhotoEngagement]=useState(0);
 const photoFadingRef=useRef(false);
 const photoWasDismissed=useRef(false);
 const photoPointerActive=useRef(false);
 const lastPhotoReset=useRef(0);
 const markActivity=()=>{const now=Date.now();if(now-lastActivity.current>550){lastActivity.current=now;setActivity(n=>n+1)}};
 // Photo interaction restarts the completed answer's idle timer.
 // A touch during the fade rescues the image and cancels dismissal.
 const resetPhotoTimer=()=>{
  if(!photoOnScreen||!visible||busy)return;
  if(photoFadingRef.current){photoFadingRef.current=false;setPhotoFading(false)}
  const now=Date.now();
  if(now-lastPhotoReset.current>180){lastPhotoReset.current=now;setPhotoEngagement(n=>n+1)}
 };
 const dismissPhoto=()=>{
  if(!photoOnScreen||!visible||busy||historyOpen||imageInfoOpen||photoFadingRef.current)return;
  photoFadingRef.current=true;setPhotoFading(true);
  if(storyboardActive&&storyboard?.playing)onStoryboardInterrupt?.();
 };
 useEffect(()=>{if(busy){asked.current=true;setImageInfoOpen(false);setActiveImageIndex(0);setHistoryOpen(false)}},[busy]);
 useEffect(()=>{
  if(observed.current===null){observed.current=answerKey;if(latest)setVisible(true);return}
  const changed=observed.current!==answerKey;
  if(changed){
   photoFadingRef.current=false;setPhotoFading(false);
   photoWasDismissed.current=false;photoPointerActive.current=false;
   observed.current=answerKey;
   if(latest){setVisible(true);setIdle(false);setRevealCount(n=>n+1)}
   else{setVisible(false);setIdle(false)}
  }
  if(!busy&&asked.current&&!changed)setVisible(false);
  if(!busy)asked.current=false;
 },[answerKey,busy,latest]);
 useEffect(()=>{
  if(persist||welcomeStyleCards||photoOnScreen||!visible||idle||historyOpen||busy||storyboardActive&&storyboard?.playing||speakingAt?.sessionId===sessionId&&speakingAt?.index===latestIndex)return;
  const timer=window.setTimeout(()=>setIdle(true),idleAfterMs);
  return()=>window.clearTimeout(timer);
 },[persist,welcomeStyleCards,visible,idle,historyOpen,busy,sessionId,latestIndex,answerKey,speakingAt,activity,idleAfterMs,storyboardActive,storyboard?.playing]);
 // Count eight idle seconds after the LAST scene has finished. Browsing
 // pauses/restarts the clock. The countdown never runs during narration.
 useEffect(()=>{
  if(!photoOnScreen||!visible||busy||idle||historyOpen||imageInfoOpen||photoFading
   ||(storyboardActive&&storyboard?.playing)
   ||(speakingAt?.sessionId===sessionId&&speakingAt.index===latestIndex))return;
  const timer=window.setTimeout(dismissPhoto,HUDHUD_PHOTO_IDLE_MS);
  return()=>window.clearTimeout(timer);
 },[photoOnScreen,visible,busy,idle,historyOpen,imageInfoOpen,photoFading,
    storyboardActive,storyboard?.playing,speakingAt,sessionId,latestIndex,answerKey,photoEngagement]);
 // Keep images mounted for the entire two-second fade, then remove from view.
 useEffect(()=>{
  if(!photoFading)return;
  const timer=window.setTimeout(()=>{
   photoFadingRef.current=false;
   photoWasDismissed.current=true;
   setPhotoFading(false);setVisible(false);
  },window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:HUDHUD_PHOTO_FADE_MS);
  return()=>window.clearTimeout(timer);
 },[photoFading,answerKey]);

 useEffect(()=>{
  if(!photoOnScreen||!visible||busy||historyOpen)return;
  const down=(event:PointerEvent)=>{
   if(isHudHudPhotoTarget(event.target)){
    photoPointerActive.current=true;resetPhotoTimer();
   }else{
    photoPointerActive.current=false;
    // Document capture also covers taps ABOVE the Search Home search bar.
    // Never preventDefault: the underlying button/input still works.
    dismissPhoto();
   }
  };
  const move=()=>{if(photoPointerActive.current)resetPhotoTimer()};
  const up=()=>{if(photoPointerActive.current){resetPhotoTimer();photoPointerActive.current=false}};
  document.addEventListener("pointerdown",down,true);
  document.addEventListener("pointermove",move,true);
  document.addEventListener("pointerup",up,true);
  document.addEventListener("pointercancel",up,true);
  return()=>{
   document.removeEventListener("pointerdown",down,true);
   document.removeEventListener("pointermove",move,true);
   document.removeEventListener("pointerup",up,true);
   document.removeEventListener("pointercancel",up,true);
  };
 },[photoOnScreen,visible,busy,historyOpen,imageInfoOpen,photoFading,storyboardActive,storyboard?.playing,answerKey]);

 // Both recognition flows emit on their first NONFINAL transcript, after
 // updating the text input. This skips waiting for pause/final recognition.
 useEffect(()=>{
  if(!photoOnScreen||!visible||busy)return;
  const onVoice=(event:Event)=>{
   const detail=(event as CustomEvent<{text?:string}>).detail;
   if(detail?.text?.trim())dismissPhoto();
  };
  window.addEventListener(HUDHUD_VOICE_INPUT_EVENT,onVoice);
  return()=>window.removeEventListener(HUDHUD_VOICE_INPUT_EVENT,onVoice);
 },[photoOnScreen,visible,busy,photoFading,storyboardActive,storyboard?.playing,answerKey]);

 useEffect(()=>{
  const open=()=>{if(lines.length)setHistoryOpen(true)};
  window.addEventListener("1muslim:hudhud-show-history",open);
  return()=>window.removeEventListener("1muslim:hudhud-show-history",open);
 },[lines.length]);
 useEffect(()=>{
  const onEscape=(event:KeyboardEvent)=>{if(event.key==="Escape"){setImageInfoOpen(false);setHistoryOpen(false)}};
  window.addEventListener("keydown",onEscape);
  return()=>window.removeEventListener("keydown",onEscape);
 },[]);
 const reveal=()=>{if(!latest||busy)return;setVisible(true);setIdle(false);setRevealCount(n=>n+1)};
 const onTouchStart=(event:TouchEvent<HTMLElement>)=>{
  markActivity();
  if(event.touches.length!==1){touch.current=null;return}
  const t=event.touches[0];
  touch.current={x:t.clientX,y:t.clientY,scrollTop:cardRef.current?.scrollTop||0};
 };
 const onTouchEnd=(event:TouchEvent<HTMLElement>)=>{
  const start=touch.current;touch.current=null;
  if(imageInfoOpen)return;
  if(!start||event.changedTouches.length!==1)return;
  const t=event.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;
  if(Math.abs(dx)>65||Math.abs(dy)<75)return;
  if(dy>0&&!historyOpen&&start.scrollTop<3&&lines.length){setHistoryOpen(true);setImageInfoOpen(false)}
  if(dy<0&&historyOpen&&(event.target as HTMLElement).closest(".hudHistoryTop"))setHistoryOpen(false);
 };
 const latestQuestion=lines.slice(0,latestIndex).reverse().find(line=>line.role==="user")?.content||"";
 const prophetVisual=hudHudProphetVisual(latestQuestion,currentScene?.narration||latest?.content||"",storyboard?.activeChar??-1);
 const image=(currentScene?.kind==="image"||currentScene?.kind==="image-expanded"?currentScene.image:undefined)
  ||(latest?.presentation?.kind==="image"?latest.images?.[activeImageIndex]:undefined);
 return <div className={"hudFocusSurface"+(historyOpen?" hudHistoryIsOpen":"")+(welcomeStyleCards?" hudWelcomeDeckLayout":"")} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}onClick={event=>{markActivity();if((idle||!visible)&&!busy&&!(photoOnScreen&&photoWasDismissed.current)&&event.target===event.currentTarget)reveal()}} aria-label="HudHud current answer. Swipe down to view previous answers.">
  {latest&&visible&&!busy&&welcomeStyleCards&&<div key={answerKey+":"+revealCount} className="hudFocusCard hudDualLayeredStage" aria-live="polite">
    <HudHudLayeredPresentation line={latest} question={latestQuestion} storyboard={storyboardActive?storyboard:null}
     speaking={Boolean(speakingAt?.sessionId===sessionId&&speakingAt?.index===latestIndex)} playbackPaused={playbackPaused}
     fallbackPhoto={displayPhoto?{src:displayPhoto.src,title:displayPhoto.label,source:displayPhoto.credit}:null}
     onPause={onStoryboardToggle||onStoryboardInterrupt} onPlayFrom={onStoryboardPlayFrom||(()=>onStoryboardReplay?.())}
     onReset={onStoryboardInterrupt} onDescribeMedia={onDescribeMedia}/>
   </div>}
  {!welcomeStyleCards&&<>{latest&&visible&&!busy&&<div key={answerKey+":"+revealCount} ref={cardRef} onScroll={markActivity} className={"hudFocusCard"+(busy?" hudFocusLeaving":"")+(idle?" hudFocusIdle":"")+(photoFading?" hudImageDismissing":"")+(revealCount%2?" hudFrameFromCenter":" hudFrameFromLeft")+(welcomeStyleCards?" hudCardStack":"")+(welcomeStyleCards&&!displayPhoto?" hudNoVisualCard":"")+(currentScene&&(currentScene.kind==="image"||currentScene.kind==="image-expanded"||currentScene.kind==="gallery")?" hudCardMediaScene":"")} onClick={()=>{if(idle)reveal()}} aria-live="polite">
   {welcomeStyleCards&&displayPhoto&&<div className="hudDeckPhotoCard" aria-hidden="true">
    <img key={answerKey+":"+selectedSlide+":"+displayPhoto.src}
     src={displayPhoto.src} alt="" loading="eager" referrerPolicy="no-referrer"
     onError={()=>setFailedScenePhotos(old=>new Set(old).add(displayPhoto.src))}/>
    <span className="hudDeckPhotoLabel">HUDHUD · {displayPhoto.label.toUpperCase()}</span>
    <small className="hudDeckPhotoCredit">Related visual · {displayPhoto.credit}</small>
   </div>}
   {!welcomeStyleCards&&ambient&&!prophetVisual&&<div className="hudAmbientVisual" aria-hidden="true"
     style={{"--hudAmbientDay":'url("'+ambient.day+'")',"--hudAmbientNight":'url("'+ambient.night+'")'} as CSSProperties}/>}


   <div className="hudFocusContent" onClickCapture={event=>{
     if(!photoOnScreen&&storyboardActive&&storyboard?.playing&&(event.target as HTMLElement).closest(".hudStoryScene")&&!(event.target as HTMLElement).closest(".hudStoryAvatarPreview"))onStoryboardInterrupt?.();
    }}>{prophetVisual?<div className="hudProphetFocusScene">
      <div className="hudProphetFocusArt"><HudHudProphetCalligraphy prophet={prophetVisual} speaking={Boolean(speakingAt?.sessionId===sessionId&&speakingAt?.index===latestIndex)}/></div>
      <p><HudHudStoryCaption text={currentScene?.narration||latest.content} activeChar={storyboard?.activeChar??-1}/></p>
     </div>:currentScene
     ?<><HudHudStorySceneView key={answerKey+":"+(currentScene.kind==="passage"?"passage":currentScene.kind==="image"||currentScene.kind==="image-expanded"?"hero":sceneIndex)} scene={currentScene} activeChar={storyboard?.activeChar??-1}
       onImageOpen={photoIndex=>{
        if(currentScene?.kind==="image"||currentScene?.kind==="image-expanded")
         setActiveImageIndex(Math.max(0,latest?.images?.findIndex(photo=>photo.pageUrl===currentScene.image.pageUrl)??0));
        else if(currentScene?.kind==="gallery")setActiveImageIndex(photoIndex??0);
        setImageInfoOpen(true);setIdle(false);
       }}/>
      {storyboard?.playing&&onStoryboardInterrupt&&<div className="hudStoryControls" aria-label="Narration control">
       <button type="button" onClick={onStoryboardInterrupt} aria-label="Stop HudHud narration" title="Stop narration"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="3"/></svg></button>
      </div>}</>
     :<Answer line={latest} index={latestIndex} sessionId={sessionId} speakingAt={speakingAt} speechChar={speechChar} onImageOpen={photoIndex=>{setActiveImageIndex(photoIndex);setImageInfoOpen(true);setIdle(false)}}/>}</div>
  </div>}</>}
  {latest&&idle&&!busy&&!historyOpen&&<button type="button" className="hudFocusRestore" aria-label="Show the last HudHud answer again" onClick={reveal}/>}
  {busy&&<div className="hudFocusWorking" role="status"><span className="hudFocusLoadingLine"/><span className="hudSrOnly">HudHud is preparing the next answer.</span></div>}
  {historyOpen&&<div className="hudHistoryOverlay" role="dialog" aria-modal="true" aria-label="Earlier HudHud conversation">
   <div className="hudHistoryTop"><div><small>PREVIOUS CONVERSATION</small><h2>History</h2></div><button type="button" onClick={()=>setHistoryOpen(false)} aria-label="Close conversation history">Close</button></div>
   <div className="hudHistoryList">{lines.map((line,index)=><article className={"hudHistoryItem "+(line.role==="user"?"hudHistoryQuestion":"hudHistoryAnswer")} key={sessionId+":"+index}><small>{line.role==="user"?"YOU":"HUDHUD"}</small>
    <p>{line.presentation?.kind==="verse"&&line.verses?.[0]?line.verses[0].english:line.content}</p>
    {line.presentation?.kind==="verse"&&line.verses?.[0]&&<span>Qur’an · {line.verses[0].key}</span>}
    {line.images?.[0]&&!hudHudProphetVisual(line.content)&&<DecodedPublicPhoto src={line.images[0].imageUrl} alt={line.images[0].title} loading="lazy"/>}
   </article>)}</div>
  </div>}
  {imageInfoOpen&&image&&!prophetVisual&&<div className="hudImageInfoBackdrop" onClick={()=>setImageInfoOpen(false)}><section className="hudImageInfoPanel" role="dialog" aria-modal="true" aria-label="Image information" onClick={event=>event.stopPropagation()}>
   <button className="hudImageInfoClose" type="button" onClick={()=>setImageInfoOpen(false)} aria-label="Close image information">×</button>
   <DecodedPublicPhoto src={image.imageUrl} alt={image.title} loading="eager"/><h2>{image.title}</h2><p>Image source: {image.source}</p>
   {image.width&&image.height&&<p>Original dimensions: {image.width} × {image.height}</p>}
   <a href={image.pageUrl} target="_blank" rel="noopener noreferrer">Visit original image source ↗</a>
  </section></div>}
 </div>;
}
