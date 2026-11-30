"use client";

import {useMemo,useState} from "react";
import type {HudHudLine,HudHudStoryboardPlayback} from "../hudhud/HudHudFocusStage";
import {buildHudHudStoryboard} from "../lib/hudhud-storyboard";
import {chooseHudHudAmbientVisual} from "../lib/hudhud-presenter-plan";
import {HOME_GALLERY_PHOTOS,safeGalleryUrl} from "./search-home-gallery-data";

type Props={
  line?:HudHudLine|null;
  storyboard?:HudHudStoryboardPlayback|null;
  speaking?:boolean;
  preparing?:boolean;
  introText?:string;
  night?:boolean;
};

/** The three intended tiers are informational until verified Stripe checkout
 * and entitlements are ready. These cards never initiate a charge. */
const MEMBERSHIPS=[
 {id:"security",name:"1Muslim Lifetime",rate:"$1",period:"for life",
  summary:"One-time admission. Lifetime basic access.",photo:"Qibla",atmosphere:"Prayer and community"},
 {id:"unlocked",name:"1Muslim Unlocked",rate:"$9.99",period:"per month",
  summary:"HudHud Unlimited, presentations and DeepWatch.",photo:"Technology",atmosphere:"Modern technology and science"},
 {id:"business",name:"1Muslim Business",rate:"$100",period:"per year",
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
 introText="As-salamu alaykum. Ask HudHud what you would like to explore.",night=false
}:Props){
 const [selectedPlan,setSelectedPlan]=useState(0);
 const hasReply=Boolean(line?.content.trim());
 const plan=MEMBERSHIPS[selectedPlan]??MEMBERSHIPS[0];
 const scenes=useMemo(()=>line?buildHudHudStoryboard(line):[],[line]);
 const scene=storyboard&&hasReply?scenes[storyboard.sceneIndex]:null;
 // Only show material actually returned by HudHud or a verified scene.
 const narration=(scene?.narration?.trim()||line?.content?.trim()||introText).slice(0,620);
 const activeChar=speaking&&scene&&storyboard?.playing?Math.max(0,Math.min(narration.length,storyboard.activeChar)):0;
 const provided=line?.images?.[0];
 const currentPhoto=scene?.kind==="image"||scene?.kind==="image-expanded"?scene.image:
  scene?.kind==="gallery"?scene.images[0]:(scene?null:provided);
 const photoUrl=safeGalleryUrl(currentPhoto?.thumbnailUrl)||safeGalleryUrl(currentPhoto?.imageUrl);
 const illustration=hasReply?sceneIllustration(narration):
  HOME_GALLERY_PHOTOS.find(photo=>photo.topic===plan.photo)??HOME_GALLERY_PHOTOS[0];
 const ambient=chooseHudHudAmbientVisual(hasReply?(line?.content||narration):plan.atmosphere);
 const imageUrl=hasReply?(photoUrl||illustration.imageUrl):illustration.imageUrl;
 const imageLabel=photoUrl?"HudHud source image · "+(currentPhoto?.source||"Web image"):
  "Illustrative · "+illustration.source;
 const status=preparing?"HudHud preparing":speaking?"HudHud presenting":hasReply?"HudHud presentation":"Explore memberships";

 return <section className="shcStack" aria-label={hasReply?"HudHud layered visual presentation":"1Muslim membership presentations"}
   data-has-reply={hasReply?"true":"false"} data-speaking={speaking?"true":"false"}
   data-preparing={preparing?"true":"false"} data-night={night?"true":"false"}
   data-membership={hasReply?"none":plan.id} data-scene={scene?.kind||"none"}>
   <div className="shcAtmosphere" aria-hidden="true"
    style={{backgroundImage:'linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,.86)),url("'+(night?ambient.night:ambient.day)+'")'}}/>
   <div key={hasReply?"scene-media-"+(storyboard?.sceneIndex??"answer"):"tier-media-"+selectedPlan} className="shcPhotoEntrance" aria-hidden="true">
    <div className="shcPhotoFloat">
     <img src={imageUrl} alt="" loading="eager" referrerPolicy="no-referrer"/>
     <span className="shcImageCredit">{imageLabel}</span>
    </div>
   </div>
   <div key={hasReply?"scene-copy-"+(storyboard?.sceneIndex??"answer"):"tier-copy-"+selectedPlan} className="shcVoiceEntrance">
    <div className="shcVoiceFloat">
     <div className="shcVoiceHeading">
       <span className="shcBars" aria-hidden="true"><i/><i/><i/><i/><i/></span>
       <span>{status}</span>
     </div>
     {hasReply?<div className="shcVoiceCopy shcSceneCopy">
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
        <p>{activeChar>0?<><mark>{narration.slice(0,activeChar)}</mark>{narration.slice(activeChar)}</>:narration}</p>}
     </div>
     :<div className="shcVoiceCopy shcMemberCopy">
       <strong className="shcMemberTitle">{plan.name}</strong>
       <p className="shcMemberRate">{plan.rate}<small> {plan.period}</small></p>
       <p className="shcMemberSummary">{plan.summary}</p>
      </div>}
     <span className="shcVoiceHint">{hasReply?"HudHud's full response and sources appear below" : "Explore our membership options"}</span>
    </div>
   </div>
   {!hasReply&&<nav className="shcTierChooser" aria-label="Explore 1Muslim membership tiers">
    {MEMBERSHIPS.map((tier,index)=><button type="button" key={tier.id}
     className={"shcTierButton"+(index===selectedPlan?" shcTierActive":"")}
     aria-pressed={index===selectedPlan} onClick={()=>setSelectedPlan(index)}>
     <span>{tier.name}</span><strong>{tier.rate}<small> / {tier.period}</small></strong>
    </button>)}
   </nav>}
 </section>;
}
