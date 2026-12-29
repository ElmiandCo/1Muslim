"use client";
import Link from "next/link";
import {useEffect,useRef,useState,type RefObject,type Dispatch,type SetStateAction} from "react";
import HomeEntryGameLens from "./HomeEntryGameLens";
import {useHomeEntryReady} from "./HomeIntroBoundary";
import {needsVisibleCredit} from "../lib/hudhud-slide-entry";
import {peekHudHudShopPreview} from "./useHudHudShopResults";
import {galleryPhotosFromSource,type GalleryPhoto} from "./search-home-gallery-data";
import {HUDHUD_CHAPTER_ATTRIBUTION,type HudHudChapterRow} from "../lib/hudhud-quran-chapter";
import {parseHomeQuranChapter} from "../lib/hudhud-home-quran-reader";
import {NASA_SOLAR_SYSTEM_URL} from "../lib/hudhud-nasa";
import {introTopicFor,introPublicQuery,INTRO_LOOKUP_CAP,INTRO_TOPIC_EVENT,type IntroTopic,type IntroGalleryPhoto} from "./hudhud-intro-topics";
import "./hudhud-intro-showcase.css";
type Photo=IntroGalleryPhoto&{assetId:string};
const visitedLookups=new Set<string>();
const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches||
 Boolean((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData);
// React cleanup returns void, not the boolean returned by dispatchEvent.
const publish=(id:string|null):void=>{window.dispatchEvent(new CustomEvent(INTRO_TOPIC_EVENT,{detail:id}))};

// The decoded ambient reel owns the clock. This hook only supplies optional
// related imagery or a real feature preview, without a second slideshow clock.
export function useHudHudIntroShowcase(host:RefObject<HTMLDivElement|null>,eligible:boolean,visible:boolean,
 photo:Photo|undefined,append:Dispatch<SetStateAction<IntroGalleryPhoto[]>>){
 const [finished,setFinished]=useState(false);
 const shown=useRef(new Set<string>());
 const entryReady=useHomeEntryReady();
 const active=eligible&&entryReady&&!finished;
 useEffect(()=>{
  if(!active)return;
  const root=host.current;if(!root)return;
  const input=(event:Event)=>{
   if(event.target instanceof Element&&event.target.closest("[data-intro-action]"))return;
   setFinished(true);
  };
  root.addEventListener("pointerdown",input,true);
  window.addEventListener("keydown",input,true);
  window.addEventListener("1muslim:hudhud:user-sound-start",input);
  return()=>{root.removeEventListener("pointerdown",input,true);window.removeEventListener("keydown",input,true);window.removeEventListener("1muslim:hudhud:user-sound-start",input)};
 },[host,active]);
 useEffect(()=>{
  if(!eligible&&shown.current.size)setFinished(true);
 },[eligible]);
 // A stationary reduced-motion reel must not leave the chrome hidden forever.
 useEffect(()=>{
  if(!active)return;
  const stop=window.setTimeout(()=>setFinished(true),reduced()?4500:42000);
  return()=>clearTimeout(stop);
 },[active]);
 useEffect(()=>{
  if(!active||!visible||!photo)return;
  shown.current.add(photo.assetId);
  if(shown.current.size>10){setFinished(true);return}
  publish(introTopicFor(photo).id);
  return()=>{publish(null)};
 },[active,visible,photo?.assetId]);
 useEffect(()=>{
  if(!active||!visible||!photo||photo.introRelatedTo||document.hidden||reduced()||!navigator.onLine)return;
  const id=introTopicFor(photo).id,query=introPublicQuery(id,photo.title);
  if(!query||visitedLookups.has(id)||visitedLookups.size>=INTRO_LOOKUP_CAP)return;
  visitedLookups.add(id);
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),3200);
  const seed=photo.assetId;
  void fetch("/api/web-search/images?q="+encodeURIComponent(query),{signal:controller.signal,cache:"no-store"})
   .then(async response=>{if(!response.ok)return [];const data=await response.json();return galleryPhotosFromSource(data?.results,query)})
   .then(photos=>{
    if(controller.signal.aborted)return;
    const next=photos.find(p=>/^(?:CC0(?:\s|$)|public domain(?:\s|$))/i.test(p.license||"")&&!needsVisibleCredit(p)&&p.imageUrl.split("?")[0]!==photo.imageUrl.split("?")[0]);
    if(next)append(old=>old.some(p=>p.imageUrl===next.imageUrl)?old:[...old,{...next,introTopic:id,introRelatedTo:seed}]);
   }).catch(()=>{}).finally(()=>clearTimeout(timeout));
  return()=>{clearTimeout(timeout);controller.abort()};
 },[active,visible,photo?.assetId,append]);
 return active;
}
export function QuietVerse({seed}:{seed:string}){
 const [rows,setRows]=useState<HudHudChapterRow[]>([]);
 useEffect(()=>{
  const controller=new AbortController();
  const chapters=[94,112,103,108];
  let hash=0;for(const char of seed)hash=(hash+char.charCodeAt(0))%chapters.length;
  const chapter=chapters[hash];
  void fetch("/api/hudhud/quran-chapter?chapter="+chapter+"&translation="+HUDHUD_CHAPTER_ATTRIBUTION.edition,{signal:controller.signal})
   .then(async response=>response.ok?parseHomeQuranChapter(await response.json(),chapter):null)
   .then(data=>{if(data&&!controller.signal.aborted)setRows(data.verses.slice(0,2))}).catch(()=>{});
  return()=>controller.abort();
 },[seed]);
 if(!rows.length)return null;
 return <div className="hhIntroVerses">{rows.map(row=><div key={row.key}><span lang="ar" dir="rtl">{row.arabic}</span><p>{row.english}</p><small>Qur’an {row.key}</small></div>)}
  <small>{HUDHUD_CHAPTER_ATTRIBUTION.credit}</small></div>;
}
function SpacePreview(){
 const [allowed,setAllowed]=useState(false),[loaded,setLoaded]=useState(false);
 useEffect(()=>{if(!reduced()&&!document.hidden&&navigator.onLine)setAllowed(true)},[]);
 if(!allowed)return null;
 return <iframe title="NASA Eyes on the Solar System preview" tabIndex={-1} aria-hidden="true" data-loaded={loaded}
  src={NASA_SOLAR_SYSTEM_URL} referrerPolicy="no-referrer" onLoad={()=>setLoaded(true)}/>;
}
export default function HudHudIntroShowcase({topic,photo,onOpen}:{topic:IntroTopic;photo:GalleryPhoto;onOpen:(id:IntroTopic["id"])=>void}){
 const product=topic.id==="shop"?peekHudHudShopPreview():null;
 const [taste,setTaste]=useState(true);
 const realPreview=Boolean(topic.id==="games"||topic.id==="quran"||
  topic.id==="space"&&photo.title==="Space and astronomy"||product?.imageUrl);
 useEffect(()=>{
  const timer=window.setTimeout(()=>setTaste(false),3000);
  return()=>clearTimeout(timer);
 },[]);
 const text=<><strong>{topic.label}</strong><small>{topic.detail}</small></>;
 return <div className="hhIntroShowcase" data-topic={topic.id} data-has-taste={realPreview} data-taste-visible={realPreview&&taste}>
  {topic.href?<Link data-intro-action className="hhIntroTopicTitle" href={topic.href} prefetch={false}>{text}</Link>:
   <button data-intro-action type="button" className="hhIntroTopicTitle" onClick={()=>onOpen(topic.id)}>{text}</button>}
  {realPreview&&<div className="hhIntroTaste" aria-hidden={!taste}>
   {topic.id==="games"&&<div className="hhIntroGame"><HomeEntryGameLens/></div>}
   {topic.id==="space"&&photo.title==="Space and astronomy"&&<SpacePreview/>}
   {topic.id==="quran"&&<QuietVerse seed={photo.imageUrl}/>}
   {product?.imageUrl&&<div className="hhIntroShopProduct"><img src={product.imageUrl} alt={product.title} referrerPolicy="no-referrer"/><small>{product.title}</small></div>}
  </div>}
 </div>;
}
