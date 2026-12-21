"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import HudHudContinuousQuranReader from "../search/HudHudContinuousQuranReader";
import {createHomeQuranNarration,reduceHomeQuranNarration} from "../lib/quran-verse-navigation";
import "../search/search-hudhud-quran-reader.css";
import "./hudhud-verse-presentation.css";

type Verse={key:string;arabic:string;english:string;translation:string;source?:string};
// A full verse scene always mounts the continuous verified reader. The focus
// stage retains its own audio, progress and close controls. Approximate scene
// positions are not source word boundaries and must not create highlights.
function StoryReader({origin,verse}:{origin:string;verse?:Verse}){
 const [position,setPosition]=useState(()=>createHomeQuranNarration(origin));
 if(!position)return null;
 return <div className="hhStoryReader">
  <HudHudContinuousQuranReader embedded narration={position}
   sceneVerse={verse?.key===origin&&verse.arabic?.trim()&&verse.english?.trim()&&verse.translation?.trim()
    ?{...verse,source:verse.source||""}:undefined} onChapter={()=>{}}
   onBrowse={key=>setPosition(previous=>previous&&reduceHomeQuranNarration(previous,{type:"browse",key}))}
   muted={false} error={false} canPlay={false} onPlay={()=>{}} onPause={()=>{}}
   onOpenLibrary={()=>{}} onAcceptOverview={()=>{}} onClose={()=>{}}/>
 </div>;
}
export default function HudHudVerseCard({verseKey,href,verseData,featured=false}:{
 verseKey:string;href:string;verseData?:Verse;featured?:boolean
}){
 if(featured)return <StoryReader key={verseKey} origin={verseKey} verse={verseData}/>;
 return <ReferenceLink verseKey={verseKey} href={href} verseData={verseData}/>;
}

// Compact results are citations only, never a second presentation.
function ReferenceLink({verseKey,href,verseData}:{verseKey:string;href:string;verseData?:Verse}){
 const [loaded,setLoaded]=useState<Verse|null>(verseData||null);
 useEffect(()=>{
  if(verseData){setLoaded(verseData);return}
  const controller=new AbortController();
  void fetch("/api/hudhud/verse?key="+encodeURIComponent(verseKey),{signal:controller.signal})
   .then(async response=>{if(!response.ok)throw Error("Verse unavailable");return response.json() as Promise<Verse>})
   .then(data=>{if(!controller.signal.aborted)setLoaded(data)})
   .catch(()=>{if(!controller.signal.aborted)setLoaded(null)});
  return()=>controller.abort();
 },[verseKey,verseData]);
 // Never show an earlier verse for one React paint while another key loads.
 const visible=verseData||(loaded?.key===verseKey?loaded:null);
 return <Link href={href} className="hudVerseCard">
  <span className="hudMatchKind">THE QUR’AN · {verseKey}</span>
  {visible?<><strong className="hudVerseArabic" lang="ar" dir="rtl">{visible.arabic}</strong>
    <p className="hudVerseEnglish" lang="en">{visible.english}</p>
    <small className="hudVerseTranslationCredit">English translation: {visible.translation}</small></>
    :<small>Open the Qur’an Reader for the verified text.</small>}
  <em>Read in Qur’an Library ↗</em>
 </Link>;
}
