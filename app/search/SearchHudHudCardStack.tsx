"use client";

import {useEffect,useMemo,useRef,useState} from "react";
import Link from "next/link";
import type {HudHudLine,HudHudStoryboardPlayback} from "../hudhud/HudHudFocusStage";
import {buildHudHudStoryboard} from "../lib/hudhud-storyboard";
import {chooseHudHudAmbientVisual} from "../lib/hudhud-presenter-plan";
import {HOME_GALLERY_PHOTOS,safeGalleryUrl} from "./search-home-gallery-data";
import {useHudHudTopicImages} from "./useHudHudTopicImages";
import {selectHudHudScenePhoto} from "../lib/hudhud-scene-photo";
import {buildHudHudSceneVisuals} from "../lib/hudhud-scene-visual";
import {planHudHudMedia} from "../lib/hudhud-media-director";
import {chooseHudHudVisualRhythm,hudHudNoImageRequest,hudHudSafeIllustrationTopic} from "../lib/hudhud-visual-rhythm";
import HudHudLayeredPresentation from "../components/HudHudLayeredPresentation";
import "./search-hudhud-visual-rhythm.css";

type Props={
  line?:HudHudLine|null;
  storyboard?:HudHudStoryboardPlayback|null;
  speaking?:boolean;
  preparing?:boolean;
  introText?:string;
  night?:boolean;
  question?:string;
  onPause?:()=>void;
  onPlayFrom?:(index:number)=>void;
  onDescribeMedia?:(description:string)=>void;
};

/** The three intended tiers are informational until verified Stripe checkout
 * and entitlements are ready. These cards never initiate a charge. */
const MEMBERSHIPS=[
 {id:"security",name:"Security Access",rate:"$1",period:"for life",
  summary:"One-time admission. Lifetime basic access.",photo:"Qibla",atmosphere:"Prayer and community"},
 {id:"unlocked",name:"Unlocked",rate:"$15.99",period:"per month",
  summary:"Extra HudHud requests and submissions.",photo:"Technology",atmosphere:"Modern technology and science"},
 {id:"pro",name:"Pro",rate:"$100",period:"per year",
  summary:"Annual premium membership.",photo:"Cities",atmosphere:"Nature and journeys"}
] as const;
function sceneIllustration(text:string){
 const topic=/\b(?:cars?|vehicles?|driv|road)\b/i.test(text)?"Cars":
  /\b(?:science|ai|code|technology|computer|digital)\b/i.test(text)?"Technology":
  /\b(?:mosque|qur|prayer|salah|islam)\b/i.test(text)?"Qibla":
  /\b(?:city|community|business|people)\b/i.test(text)?"Cities":
  /\b(?:animal|cat|dog)\b/i.test(text)?"Wildlife":"Nature";
 return HOME_GALLERY_PHOTOS.find(photo=>photo.topic===topic)??HOME_GALLERY_PHOTOS[0];
}

/** A passive visual companion to the EXISTING HudHud voice/player and
 * ProfileImmersiveStage research area. It never fetches, invents scripture,
 * starts voice, or issues AI requests. Both guest and member Home use it.
 */
export default function SearchHudHudCardStack({
 line=null,storyboard=null,speaking=false,preparing=false,
 introText="As-salamu alaykum. Ask HudHud what you would like to explore.",night=false,question="",onPause,onPlayFrom,onDescribeMedia
}:Props){
 const [selectedPlan,setSelectedPlan]=useState(0);
 const [galleryPage,setGalleryPage]=useState(0);
 const touchStart=useRef<number|null>(null);
 const hasReply=Boolean(line?.content.trim());
 const isAnswerMode=hasReply||preparing||Boolean(question.trim());
 const topicImages=useHudHudTopicImages(question,hasReply?"":line?.content||"",Boolean(line?.images?.length));
 useEffect(()=>setGalleryPage(0),[question,line]);
 const plan=MEMBERSHIPS[selectedPlan]??MEMBERSHIPS[0];
 const scenes=useMemo(()=>line?buildHudHudStoryboard(line):[],[line]);
 const sceneVisuals=useMemo(()=>buildHudHudSceneVisuals(scenes),[scenes]);
 const mediaPlan=useMemo(()=>planHudHudMedia(question,line?.content||""),[question,line?.content]);
 const noImages=hudHudNoImageRequest(question);
 const scenePosition=Math.max(0,Math.min(scenes.length-1,storyboard?.sceneIndex??0));
 const styleScene=scenes[scenePosition]||null;
 const scene=storyboard&&hasReply?scenes[storyboard.sceneIndex]:null;
 // Only show material actually returned by HudHud or a verified scene.
 const narration=(scene?.narration?.trim()||line?.content?.trim()||introText).slice(0,620);
 const activeChar=speaking&&scene&&storyboard?.playing?Math.max(0,Math.min(narration.length,storyboard.activeChar)):0;
 const provided=line?.images?.[0];
 const sourceImages=(line?.images?.length?line.images:topicImages).filter(image=>
  Boolean(safeGalleryUrl(image.thumbnailUrl)||safeGalleryUrl(image.imageUrl)));
 const scenePhoto=scene?.kind==="image"||scene?.kind==="image-expanded"?scene.image:
  scene?.kind==="gallery"?scene.images[0]:null;
 const currentPhoto=scenePhoto||provided||selectHudHudScenePhoto(sourceImages,scene?.narration||line?.content||"",question);
 const photoUrl=safeGalleryUrl(currentPhoto?.thumbnailUrl)||safeGalleryUrl(currentPhoto?.imageUrl);
 const illustration=HOME_GALLERY_PHOTOS.find(photo=>photo.topic===plan.photo)??HOME_GALLERY_PHOTOS[0];
 const ambient=chooseHudHudAmbientVisual(hasReply?(line?.content||narration):plan.atmosphere);
 // No unrelated landscape is substituted for a missing topic photograph.
 const imageUrl=isAnswerMode?photoUrl:illustration.imageUrl;
 const imageLabel=photoUrl?"HudHud source image · "+(currentPhoto?.source||"Web image"):
  isAnswerMode?"":"Illustrative · "+illustration.source;
 // Editorially matched, preexisting Unsplash photo only. No automatic generic
 // nature/mosque substitution and no external query carrying private words.
 const visual=sceneVisuals[scenePosition];
 const curated=hasReply&&!photoUrl&&hudHudSafeIllustrationTopic(
  visual?.topic,Boolean(mediaPlan.subject),noImages
 )?visual?.photo:null;
 const curatedSrc=safeGalleryUrl(curated?.imageUrl);
 const relevantVisual=Boolean(photoUrl||curatedSrc||(!noImages&&mediaPlan.photoTarget>0));
 const rhythm=chooseHudHudVisualRhythm(
  styleScene?.kind,scenePosition,scenes.length,relevantVisual,
  styleScene?.narration?.length||line?.content?.length||0
 );
 const presentationFallback=noImages?null:photoUrl?{
  src:photoUrl,title:currentPhoto?.title||"Related source photograph",
  source:currentPhoto?.source
 }:curatedSrc?{
  src:curatedSrc,title:curated?.title||visual?.caption||"Related illustration",
  source:"Illustrative · "+(curated?.source||"Curated collection")
 }:null;
 const pageCount=sourceImages.length>1?1+Math.ceil((sourceImages.length-1)/3):1;
 const selectedGallery=galleryPage>0?sourceImages.slice(1+(galleryPage-1)*3,1+galleryPage*3):[];
 const goGallery=(direction:number)=>setGalleryPage(old=>Math.min(pageCount-1,Math.max(0,old+direction)));
 const onTouchEnd=(endX:number)=>{
  if(touchStart.current===null)return;
  const delta=endX-touchStart.current;
  touchStart.current=null;
  if(Math.abs(delta)>36)goGallery(delta<0?1:-1);
 };
 const status=preparing?"HudHud preparing":speaking?"HudHud presenting":hasReply?"HudHud presentation":isAnswerMode?"HudHud exploring":"Explore memberships";
 const displayNarration=narration.replace(/\*\*|__/g,"").replace(/^\s*[-•]\s*/,"");
 const displayActiveChar=activeChar>0?narration.slice(0,activeChar).replace(/\*\*|__/g,"").replace(/^\s*[-•]\s*/,"").length:0;

 if(hasReply&&line)return <section className="shcStack shcLayeredActive"
  data-rhythm={rhythm} aria-label="HudHud layered presentation">
  <HudHudLayeredPresentation line={line} question={question} storyboard={storyboard} speaking={speaking}
   fallbackPhoto={presentationFallback}
   onPause={onPause} onPlayFrom={onPlayFrom} onDescribeMedia={onDescribeMedia}/>
 </section>;

 return <section className="shcStack" aria-label={hasReply?"HudHud layered visual presentation":"1Muslim membership presentations"}
   data-has-reply={isAnswerMode?"true":"false"} data-speaking={speaking?"true":"false"}
   data-preparing={preparing?"true":"false"} data-night={night?"true":"false"}
   data-membership={isAnswerMode?"none":plan.id} data-scene={scene?.kind||"none"} data-has-photo={imageUrl?"true":"false"}>
   <div className="shcAtmosphere" aria-hidden="true"
    style={{backgroundImage:isAnswerMode?"none":'linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,.86)),url("'+(night?ambient.night:ambient.day)+'")'}}/>
   {(!isAnswerMode||Boolean(imageUrl))&&<div key={isAnswerMode?"scene-media-"+(storyboard?.sceneIndex??"answer"):"tier-media-"+selectedPlan}
    className="shcPhotoEntrance" aria-label={isAnswerMode?"Swipe through images for this answer":"Membership illustration"}
    onTouchStart={event=>{touchStart.current=event.touches[0]?.clientX??null}}
    onTouchEnd={event=>onTouchEnd(event.changedTouches[0]?.clientX??0)}
    onTouchCancel={()=>{touchStart.current=null}}>
    <div className="shcPhotoFloat">
     {selectedGallery.length>0?
      <div className={"shcTripleGallery"+(galleryPage%2===0?" shcGalleryTallRight":"")}>
       {selectedGallery.map((photo,index)=><img key={photo.imageUrl} src={safeGalleryUrl(photo.thumbnailUrl)||safeGalleryUrl(photo.imageUrl)||""}
        alt={photo.title||"Relevant source photograph"} loading="lazy" referrerPolicy="no-referrer"
        className={index===0?"shcGalleryTall":""}/>)}
      </div>:
      imageUrl?<img src={imageUrl} alt={currentPhoto?.title||""} loading="eager" referrerPolicy="no-referrer"/>:
      <div className="shcPhotoFallback" aria-label="HudHud is ready with your answer"><span>HudHud</span></div>}
     {galleryPage===0&&imageLabel&&<span className="shcImageCredit">{imageLabel}</span>}
     {isAnswerMode&&pageCount>1&&<div className="shcGalleryControls">
       <div className="shcGalleryDots" aria-hidden="true">{Array.from({length:pageCount},(_,index)=><i key={index} className={galleryPage===index?"isActive":""}/>)}</div>
       <div className="shcGalleryButtons">
        {galleryPage>0&&<button type="button" onClick={()=>goGallery(-1)} aria-label="Previous photographs">‹</button>}
        <span>{galleryPage===pageCount-1?"End of photos":"Swipe for more ↔"}</span>
        {galleryPage<pageCount-1&&<button type="button" onClick={()=>goGallery(1)} aria-label="Next photographs">›</button>}
       </div>
      </div>}
    </div>
   </div>}
   <div key={hasReply?"scene-copy-"+(storyboard?.sceneIndex??"answer"):"tier-copy-"+selectedPlan} className="shcVoiceEntrance">
    <div className="shcVoiceFloat">
     <div className="shcVoiceHeading">
       <span className="shcBars" aria-hidden="true"><i/><i/><i/><i/><i/></span>
       <span>{status}</span>
     </div>
     {isAnswerMode?<div className="shcVoiceCopy shcSceneCopy">
       {preparing?<p>Finding a thoughtful answer for you…</p>:
        scene?.kind==="verse"?<div className="shcCitedScene">
         <span className="shcCitedHeading">THE QUR’AN · {scene.verse.key}</span>
         <strong lang="ar" dir="rtl" className="shcVerseArabic">{scene.verse.arabic}</strong>
         <p className="shcVerseEnglish">{scene.verse.english}</p>
         <small>English translation: {scene.verse.translation}</small>
        </div>:
        scene?.kind==="hadith"?<div className="shcCitedScene">
         <span className="shcCitedHeading">HADITH · VERIFIED SOURCE</span>
         <p>{scene.hadith.excerpt}</p>
         <a href={scene.hadith.sourceUrl} target="_blank" rel="noopener noreferrer">
          {scene.hadith.collection} {scene.hadith.number} · Read source ↗
         </a>
        </div>:
        <p>{displayActiveChar>0?<><mark>{displayNarration.slice(0,displayActiveChar)}</mark>{displayNarration.slice(displayActiveChar)}</>:displayNarration}</p>}
     </div>
     :<div className="shcVoiceCopy shcMemberCopy">
       <strong className="shcMemberTitle">{plan.name}</strong>
       <p className="shcMemberRate"><Link href="/membership" className="shcPriceLink" aria-label={"View payment options for "+plan.name}>{plan.rate}<small> {plan.period}</small> ↗</Link></p>
       <p className="shcMemberSummary">{plan.summary}</p>
      </div>}
     <span className="shcVoiceHint">{hasReply?"HudHud's full response and sources appear below" : isAnswerMode?"Finding relevant imagery and information…" : "Explore our membership options"}</span>
    </div>
   </div>
   {!isAnswerMode&&<nav className="shcTierChooser" aria-label="Explore 1Muslim membership tiers">
    {MEMBERSHIPS.map((tier,index)=><button type="button" key={tier.id}
     className={"shcTierButton"+(index===selectedPlan?" shcTierActive":"")}
     aria-pressed={index===selectedPlan} onClick={()=>setSelectedPlan(index)}>
     <span>{tier.name}</span><strong>{tier.rate}<small> / {tier.period}</small></strong>
    </button>)}
   </nav>}
 </section>;
}
