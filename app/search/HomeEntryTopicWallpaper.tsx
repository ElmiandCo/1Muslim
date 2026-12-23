"use client";
import {useEffect,useState} from "react";
import {ENTRY_KAABA_PHOTO,ENTRY_KAABA_WALLPAPER,ENTRY_TOPICS,type EntryTopic} from "../lib/hudhud-entry-launch";
import {HOME_GALLERY_PHOTOS,homeHeroPhotoUrl} from "./search-home-gallery-data";
import {peekHudHudShopPreview} from "./useHudHudShopResults";

type Photo={title:string;imageUrl:string;pageUrl:string;source:string;attribution?:string;license?:string;licenseUrl?:string};
const find=(title:string):Photo=>{
 const photo=HOME_GALLERY_PHOTOS.find(p=>p.title===title);
 if(!photo)throw Error("Missing reviewed entry photo: "+title);
 return {...photo,imageUrl:homeHeroPhotoUrl(photo.imageUrl)||photo.imageUrl};
};
const walls:Record<EntryTopic,Photo[]>={
 kaaba:[ENTRY_KAABA_WALLPAPER,ENTRY_KAABA_PHOTO],
 quran:[{title:"The Holy Qur’an",imageUrl:"https://upload.wikimedia.org/wikipedia/commons/e/ef/Pexels-photo.jpg",pageUrl:"https://commons.wikimedia.org/wiki/File:Pexels-photo.jpg",source:"Wikimedia Commons",attribution:"Abdulmeilk Aldawsari",license:"CC0 1.0",licenseUrl:"https://creativecommons.org/publicdomain/zero/1.0/"}],
 prayer:[find("Muslim men praying together at a mosque")],
 deepwatch:[{title:"Cinema · DeepWatch",imageUrl:"https://thumb.wikimedia.org/wikipedia/commons/thumb/5/53/Empty_Movie_Theater_Seats_(54279616742).jpg/1280px-Empty_Movie_Theater_Seats_(54279616742).jpg",pageUrl:"https://commons.wikimedia.org/wiki/File:Empty_Movie_Theater_Seats_(54279616742).jpg",source:"Wikimedia Commons",attribution:"Eden, Janine and Jim",license:"CC BY 2.0",licenseUrl:"https://creativecommons.org/licenses/by/2.0/"}],
 search:[find("Technology and innovation")],
 messenger:[find("Muslim women and community")],
 shop:[{title:"Marketplace inspiration",imageUrl:"https://upload.wikimedia.org/wikipedia/commons/4/49/Spices-bazaar.jpg",pageUrl:"https://commons.wikimedia.org/wiki/File:Spices-bazaar.jpg",source:"Wikimedia Commons",attribution:"Christophe Schindler",license:"CC0 1.0",licenseUrl:"https://creativecommons.org/publicdomain/zero/1.0/"}],
 space:[find("Stars and galaxies")],
 nature:[find("Mountain landscapes"),find("Ocean and coastline")],
 news:[find("Cities and discovery")],
 games:[],
 commercial:[]
};
const warm=new Map<string,HTMLImageElement>();
// Warm at most the next/previous destinations after the current photo has
// decoded. No image-search API, no private query, and no repeated cache fetch.
function warmWallpaper(photo:Photo){
 if(warm.has(photo.imageUrl)||warm.size>=ENTRY_TOPICS.length)return;
 const img=new Image();img.referrerPolicy="no-referrer";img.decoding="async";
 warm.set(photo.imageUrl,img);
 img.onerror=()=>warm.delete(photo.imageUrl);img.src=photo.imageUrl;
}
type Frame={topic:EntryTopic;photo:Photo};
type State={current:Frame|null;previous:Frame|null;status:"loading"|"ready"|"unavailable";requested:EntryTopic};
export default function HomeEntryTopicWallpaper({topic,active,showCredit,lens=false}:{topic:EntryTopic;active:boolean;showCredit:boolean;lens?:boolean}){
 const [state,setState]=useState<State>({current:null,previous:null,status:"loading",requested:topic});
 useEffect(()=>{
  if(!active)return;
  let alive=true,timer=0,cleanup=()=>{};
  setState(old=>({...old,requested:topic,status:"loading",previous:null}));
  const cached=topic==="shop"&&lens?peekHudHudShopPreview():null;
  const photos:Photo[]=cached?[{title:cached.title,imageUrl:cached.imageUrl!,pageUrl:cached.productUrl,source:cached.merchant},...walls[topic]]:walls[topic];
  const attempt=(index:number)=>{
   if(topic==="commercial"){if(alive)setState({current:null,previous:null,status:"ready",requested:topic});return}
   const photo=photos[index];
   if(!photo){if(alive)setState({current:null,previous:null,status:"unavailable",requested:topic});return}
   const img=new Image();
   let finished=false;
   const done=(ok:boolean)=>{
    if(finished)return;finished=true;clearTimeout(timer);img.onload=img.onerror=null;
    if(!alive)return;
    if(!ok){attempt(index+1);return}
    const frame={topic,photo};
    setState(old=>({current:frame,previous:old.current?.photo.imageUrl!==photo.imageUrl?old.current:null,status:"ready",requested:topic}));
   };
   cleanup=()=>{clearTimeout(timer);img.onload=img.onerror=null};
   timer=window.setTimeout(()=>done(false),6500);
   img.referrerPolicy="no-referrer";img.decoding="async";
   img.onload=()=>{void (img.decode?img.decode():Promise.resolve()).then(()=>done(Boolean(img.naturalWidth&&img.naturalHeight)),()=>done(false))};
   img.onerror=()=>done(false);img.src=photo.imageUrl;
  };
  attempt(0);
  return()=>{alive=false;cleanup()};
 },[topic,active,lens]);
 useEffect(()=>{
  if(lens||!active||state.status!=="ready"||state.current?.topic!==topic)return;
  const index=ENTRY_TOPICS.findIndex(x=>x.id===topic);
  const timer=window.setTimeout(()=>{
   if(document.hidden)return;
   for(const direction of [-1,1]){
    const item=ENTRY_TOPICS[(index+direction+ENTRY_TOPICS.length)%ENTRY_TOPICS.length];
    const photo=walls[item.id][0];if(photo)warmWallpaper(photo);
   }
  },350);
  return()=>clearTimeout(timer);
 },[active,topic,state.status,state.current,lens]);
 useEffect(()=>{
  if(!state.previous)return;
  const timer=window.setTimeout(()=>setState(old=>old.current===state.current?{...old,previous:null}:old),220);
  return()=>clearTimeout(timer);
 },[state.current,state.previous]);
 const displayed=state.current?.topic===topic?state.current:null;
 const label=ENTRY_TOPICS.find(x=>x.id===topic)?.label||"Explore";
 return <div className="hhEntryWallpapers" data-topic={displayed?.topic||topic} aria-busy={state.status==="loading"}>
  <div className="hhEntryPhotoFallback" aria-hidden="true"><span>{label}</span></div>
  {state.previous?.topic===topic&&<img className="hhEntryWallPrevious" key={"old:"+state.previous.photo.imageUrl} src={state.previous.photo.imageUrl} alt="" aria-hidden="true" referrerPolicy="no-referrer"/>}
  {displayed&&<img className="hhEntryWallCurrent" key={displayed.photo.imageUrl} src={displayed.photo.imageUrl} alt={displayed.photo.title} referrerPolicy="no-referrer"/>}
  {showCredit&&displayed&&(lens?<details className="hhEntryLensCredits" key={displayed.photo.imageUrl} onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}>
   <summary aria-label="Image credits" title="Image credits">i</summary>
   <div className="hhEntryLensCreditPanel"><strong>Image credits</strong><span>{displayed.photo.title}</span>
    <a href={displayed.photo.pageUrl} target="_blank" rel="noopener noreferrer">{displayed.photo.attribution?displayed.photo.attribution+" · ":""}{displayed.photo.source}</a>
    {displayed.photo.licenseUrl&&<a href={displayed.photo.licenseUrl} target="_blank" rel="noopener noreferrer">{displayed.photo.license}</a>}
   </div>
  </details>:<div className="hhEntryWallCredit">
   <strong>{displayed.photo.title}</strong><span>
    <a href={displayed.photo.pageUrl} target="_blank" rel="noopener noreferrer">{displayed.photo.attribution?displayed.photo.attribution+" · ":""}{displayed.photo.source}</a>
    {displayed.photo.licenseUrl&&<> · <a href={displayed.photo.licenseUrl} target="_blank" rel="noopener noreferrer">{displayed.photo.license}</a></>}
   </span>
  </div>)}
  {showCredit&&(state.requested!==topic||state.status==="loading")&&<span className="hhEntryWallStatus" role="status">Loading {label}…</span>}
  {showCredit&&state.status==="unavailable"&&state.requested===topic&&<span className="hhEntryWallStatus" role="status">{label} photo unavailable</span>}
 </div>;
}
