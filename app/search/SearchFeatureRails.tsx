"use client";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {HOME_GALLERY_SEARCH_KEY,buildHomeGalleryPhotos,galleryPhotosFromSource,photoQuickHudHudQuery,safeGalleryUrl,type GalleryPhoto} from "./search-home-gallery-data";
import {homeFeatureSlot,homeFeatureNextTick,homeFeatureIndex} from "../lib/home-feature-rotation";
import {isHudHudSceneQuestion} from "../lib/hudhud-live-screen-context";
import {planHudHudMedia} from "../lib/hudhud-media-director";
import {hudHudConversationNeedsNoWebPhotos} from "../lib/hudhud-family-visual-safety.ts";
import {hudHudProphetVisual} from "../lib/hudhud-prophet-visual";
import {publishHomeSourcedPhotos} from "./hudhud-home-sourced-photos";
import {buildDiscoveryTopics} from "./home-discovery-topics";


type Destination = {
  label: string;
  detail: string;
  href: string;
  icon: "posts" | "watch" | "live" | "book" | "prayer" | "compass" | "message";
};

const destinations: Destination[] = [
  {label:"PuLsE",detail:"Topics and community conversations",href:"/pulse",icon:"posts"},
  {label:"Ummah Posts",detail:"What the Ummah is sharing",href:"/posts",icon:"posts"},
  {label:"DeepWatch",detail:"Films, shows and series",href:"/deepwatch",icon:"watch"},
  {label:"LIVE",detail:"Join live conversations",href:"/streaming",icon:"live"},
  {label:"Messenger",detail:"Your 1Muslim conversations",href:"/messages",icon:"message"},
  {label:"Qur’an",detail:"Read and explore",href:"/quran-library",icon:"book"},
  {label:"Prayer Journey",detail:"Prayer times and learning",href:"/widget-tools/prayer",icon:"prayer"},
  {label:"Qibla",detail:"Open your profile compass",href:"/profile?compass=1",icon:"compass"},
];

function FeatureIcon({icon}:{icon:Destination["icon"]}) {
  const common={viewBox:"0 0 24 24",width:24,height:24,fill:"none",stroke:"currentColor",strokeWidth:1.6,strokeLinecap:"round" as const,strokeLinejoin:"round" as const,"aria-hidden":true as const};
  if(icon==="posts")return <svg {...common}><rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>;
  if(icon==="watch")return <svg {...common}><circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z" fill="currentColor" stroke="none"/></svg>;
  if(icon==="live")return <svg {...common}><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/><path d="M6.6 6.6a7.6 7.6 0 0 0 0 10.8M17.4 6.6a7.6 7.6 0 0 1 0 10.8M3.7 3.7a11.6 11.6 0 0 0 0 16.6M20.3 3.7a11.6 11.6 0 0 1 0 16.6"/></svg>;
  if(icon==="message")return <svg {...common}><path d="M4 5.5h16v11H9l-5 3v-14Z"/><path d="M8 10.5h8M8 13.5h5"/></svg>;
  if(icon==="book")return <svg {...common}><path d="M12 5c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1ZM12 5v14"/></svg>;
  if(icon==="prayer")return <svg {...common}><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2M7 3.5 5 5M17 3.5 19 5"/></svg>;
  return <svg {...common}><circle cx="12" cy="12" r="8.5"/><path d="m10 10 6-3-3 7-6 3 3-7z" fill="currentColor" fillOpacity=".13"/><path d="m11 11 3-2-2 4-3 2z"/></svg>;
}


type Episode={video_id:string;title:string|null;canonical_title:string|null;episode_title:string|null;cover_url:string|null;episode_number:number|null;categories?:string[]|null};
/** A single rail for guests and members: images first; real app shortcuts
 * return on the left after this tab's first explicitly submitted search.
 * HudHud-supplied photos take priority; never persist photo data or publish art.
 */
export default function SearchFeatureRails({query="",images,onPhotoQuery,layout="default"}:{query?:string;images?:unknown;onPhotoQuery:(question:string)=>void;layout?:"default"|"editorial"}){
  const rail=useRef<HTMLElement>(null);
  const [lastQuery,setLastQuery]=useState("");
  const [searchedPhotos,setSearchedPhotos]=useState<GalleryPhoto[]>([]);
  const [searchedQuery,setSearchedQuery]=useState("");
  const [approvedMovies,setApprovedMovies]=useState<{id:string;title:string;cover:string|null}[]>([]);
  const [videoCentered,setVideoCentered]=useState(false);
  const [featureSlot,setFeatureSlot]=useState(0);
  // The same guest/member rail must fail closed before a network result can
  // render a portrait of a prophet below the safe presentation canvas.
  const editorial=layout==="editorial";
  // The editorial rail never loads the old unscoped tab history. The caller
  // supplies the current public query; private chat supplies an empty query.
  const currentQuery=editorial?(isHudHudSceneQuestion(query)?"":query.trim()):(query.trim()||lastQuery);
  const prophetQuery=Boolean(hudHudProphetVisual(currentQuery));
  const discoveryTopics=useMemo(()=>buildDiscoveryTopics(currentQuery),[currentQuery]);
  // All Explore fields and DeepWatch share the same half-hour clock.
  // This does not trigger image-search API calls or use the AI quota.
  useEffect(()=>{
   let timer=0;
   const sync=()=>{
    const now=Date.now();
    setFeatureSlot(homeFeatureSlot(now));
    timer=window.setTimeout(sync,homeFeatureNextTick(now));
   };
   sync();
   const visible=()=>{if(document.hidden)return;clearTimeout(timer);sync()};
   document.addEventListener("visibilitychange",visible);
   return()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",visible)};
  },[]);

  useEffect(()=>{
    if(editorial)return;
    try{const previous=sessionStorage.getItem(HOME_GALLERY_SEARCH_KEY)||"";if(previous)setLastQuery(previous.slice(0,90));}catch{}
  },[editorial]);
  useEffect(()=>{
    if(editorial)return;
    const clean=query.trim().slice(0,90);
    if(!clean||isHudHudSceneQuestion(clean))return;
    setLastQuery(clean);
    try{sessionStorage.setItem(HOME_GALLERY_SEARCH_KEY,clean);}catch{}
  },[query,editorial]);
  useEffect(()=>{
    if(editorial)return;
    const sync=(event:Event)=>{
      const detail=(event as CustomEvent<{query?:string}>).detail;
      const clean=typeof detail?.query==="string"?detail.query.trim().slice(0,90):"";
      if(!clean||isHudHudSceneQuestion(clean))return;
      setLastQuery(clean);
      try{sessionStorage.setItem(HOME_GALLERY_SEARCH_KEY,clean);}catch{}
    };
    window.addEventListener("1muslim:explore-search-submitted",sync);
    return()=>window.removeEventListener("1muslim:explore-search-submitted",sync);
  },[editorial]);
  useEffect(()=>{
    if(isHudHudSceneQuestion(query)||(!editorial&&isHudHudSceneQuestion(lastQuery))){setSearchedPhotos([]);return}
    setSearchedQuery(currentQuery);
    if(prophetQuery){setSearchedPhotos([]);return}
    const sourced=!currentQuery||hudHudConversationNeedsNoWebPhotos(currentQuery)?[]:galleryPhotosFromSource(images,currentQuery);
    if(sourced.length){
     setSearchedPhotos(sourced);
     // The narrator can reuse these exact source-linked photos right now.
     publishHomeSourcedPhotos(currentQuery,sourced);
     return;
    }
    if(!currentQuery||hudHudConversationNeedsNoWebPhotos(currentQuery)){setSearchedPhotos([]);return}
    // Uses the existing quota-guarded, strict-SafeSearch Brave endpoint.
    // One explicit search query, never background queries per gallery tile.
    const controller=new AbortController();
    setSearchedPhotos([]);
    // Search and HudHud use the SAME public source label, e.g. the spoken
    // "What does engine oil do?" searches actual "engine oil" photos.
    // Identical requests coalesce in the existing server provider cache.
    // Keep the full submitted question only for the local Explore label.
    const publicTopic=planHudHudMedia(currentQuery,"").subject||currentQuery;
    void fetch("/api/web-search/images?q="+encodeURIComponent(publicTopic),{signal:controller.signal,cache:"no-store"})
      .then(async response=>response.ok?await response.json():null)
      .then(data=>{if(!controller.signal.aborted){
       const photos=galleryPhotosFromSource(data?.results,currentQuery);
       setSearchedPhotos(photos);
       if(photos.length)publishHomeSourcedPhotos(currentQuery,photos);
      }})
      .catch(()=>{if(!controller.signal.aborted)setSearchedPhotos([])});
    return()=>controller.abort();
  },[lastQuery,images,query,prophetQuery,currentQuery,editorial]);
  useEffect(()=>{
   let alive=true;
   // The Home DeepWatch tile is a CINEMA/MOVIE visual, not the old fixed
   // HudHud/Prophet's Life episode. Select only approved registry videos
   // identified as movies/films; use a sourced theater photo otherwise.
   void (async()=>{
    try{
     const {data,error}=await createClient().from("islamic_video_registry")
      .select("video_id,title,canonical_title,episode_title,cover_url,episode_number,categories")
      .eq("status","approved").limit(150);
     if(!alive||error||!Array.isArray(data))return;
     const matches=(data as Episode[]).filter(item=>
      /^[A-Za-z0-9_-]{11}$/.test(item.video_id||"")&&
      /\\b(movies?|films?|cinema|animated movie|feature film)\\b/i.test(
       [item.title,item.canonical_title,item.episode_title,...(item.categories||[])].join(" ")));
     setApprovedMovies(matches.map(item=>({
      id:item.video_id,title:item.title||item.canonical_title||"DeepWatch film",
      cover:safeGalleryUrl(item.cover_url)
     })).slice(0,36));
    }catch{/* Source unavailable: a cinema image remains available. */}
   })();
   return()=>{alive=false};
  },[]);
  useEffect(()=>{
    const element=rail.current;
    if(!element||!approvedMovies.length)return;
    let frame=0;
    const refresh=()=>{
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        const tile=element.querySelector<HTMLElement>("[data-deepwatch-preview]");
        if(!tile)return;
        const a=element.getBoundingClientRect(),b=tile.getBoundingClientRect();
        const distance=Math.abs((a.left+a.right-b.left-b.right)/2);
        const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        setVideoCentered(!document.hidden&&!reduced&&distance<b.width*0.32);
      });
    };
    refresh();
    element.addEventListener("scroll",refresh,{passive:true});
    window.addEventListener("resize",refresh);
    document.addEventListener("visibilitychange",refresh);
    return()=>{
      cancelAnimationFrame(frame);element.removeEventListener("scroll",refresh);
      window.removeEventListener("resize",refresh);document.removeEventListener("visibilitychange",refresh);
    };
  },[approvedMovies.length,lastQuery,searchedPhotos]);

  const photos=useMemo(()=>prophetQuery?[]:editorial&&currentQuery?(searchedQuery===currentQuery?searchedPhotos.slice(0,1):[]):buildHomeGalleryPhotos(editorial?[]:searchedPhotos,30),[searchedPhotos,searchedQuery,currentQuery,editorial,prophetQuery]);
  const rotatingPhotos=useMemo(()=>{
   // Submitted search images remain faithful to that query. Otherwise each
   // card keeps its own topic: cars never become wildlife, Qibla never cars.
   if(editorial&&currentQuery)return photos;
   const group=new Map<string,GalleryPhoto[]>();
   for(const item of photos)group.set(item.topic,[...(group.get(item.topic)||[]),item]);
   return photos.map((photo,index)=>{
    const peers=group.get(photo.topic)||[photo];
    return peers[homeFeatureIndex(featureSlot,peers.length,index)];
   });
  },[photos,featureSlot,editorial,currentQuery]);
  const episode=approvedMovies[homeFeatureIndex(featureSlot,approvedMovies.length)]||null;
  const theaterPhoto="https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=640&q=78";
  const showShortcuts=Boolean(currentQuery);
  const compactSubject=currentQuery.trim().length<=36&&currentQuery.trim().split(/\s+/).length<=5&&!/[?!]/.test(currentQuery);
  const exploreTitle=editorial&&showShortcuts?(compactSubject?"Explore "+currentQuery:"Explore search topics"):"Explore 1Muslim";
  const picture=(photo:GalleryPhoto,index:number)=><div
    key={photo.topic+"|"+index} className="dsGalleryCard dsGalleryQuickCard">
    <button className="dsGalleryAsk" type="button"
      aria-label={"Ask HudHud about "+(photo.topic==="Search result"?photo.title:photo.topic)}
      onClick={()=>onPhotoQuery(photoQuickHudHudQuery(photo))}>
      <img key={photo.imageUrl} src={photo.imageUrl} alt={photo.title} loading={!editorial&&index<3?"eager":"lazy"} decoding="async"
        referrerPolicy="no-referrer" onError={event=>{event.currentTarget.style.opacity="0"}}/>
      <span className="dsGalleryCaption"><strong>{photo.topic==="Search result"?photo.title:photo.topic}</strong>
        <small>{photo.source}</small></span>
    </button>
    <a className="dsGallerySource" href={photo.pageUrl} target="_blank" rel="noopener noreferrer"
      referrerPolicy="no-referrer" aria-label={"View original photo source for "+photo.title}>↗</a>
  </div>;
  const deepWatchCard=<Link key="deepwatch-video" href="/deepwatch" className="dsGalleryCard dsGalleryVideo"
    data-deepwatch-preview aria-label={episode?"Open "+episode.title+" in DeepWatch":"Explore DeepWatch"}>
    {episode&&videoCentered?
      <iframe title={episode.title+" silent preview"} tabIndex={-1} aria-hidden="true"
        src={"https://www.youtube-nocookie.com/embed/"+episode.id+
          "?autoplay=1&mute=1&controls=0&playsinline=1&loop=1&playlist="+episode.id+"&rel=0"}
        allow="autoplay; encrypted-media" referrerPolicy="strict-origin-when-cross-origin"/>:
      <img key={episode?.id||"cinema"} src={episode?(episode.cover||"https://i.ytimg.com/vi/"+episode.id+"/hqdefault.jpg"):theaterPhoto}
        alt="" loading="lazy" referrerPolicy="no-referrer"/>}
    <span className="dsGalleryPlay" aria-hidden="true">▶</span>
    <span className="dsGalleryCaption"><strong>DeepWatch</strong><small>{episode?"Movie · "+episode.title:"Movies · Cinema & shows"}</small></span>
  </Link>;
  return <section className="dsExploreFeatureSection" aria-labelledby="dsExploreFeatureTitle">
    <div className="dsSectionHead"><h2 id="dsExploreFeatureTitle">{exploreTitle}</h2></div>
    <nav ref={rail} className="dsFeatureRail dsImageExploreRail" aria-label={showShortcuts?
      editorial?"Latest search and discovery topics; tap to ask HudHud":
      "Explore 1Muslim apps on the left, followed by related photographs":
      "Explore 1Muslim photos and a DeepWatch preview. Swipe for more."} tabIndex={0}>
      {showShortcuts&&!editorial&&destinations.map(item=><Link className="dsFeatureCard" href={item.href} key={item.href}
        aria-label={item.label+": "+item.detail}>
        <span className="dsFeatureIcon"><FeatureIcon icon={item.icon}/></span>
        <span className="dsFeatureCopy"><strong>{item.label}</strong><small>{item.detail}</small></span>
        {item.icon==="posts"&&<span className="dsFeaturePostPulse" aria-hidden="true"/>}
      </Link>)}
      {editorial&&discoveryTopics.map(topic=><div key={topic.question} className="dsGalleryCard dsGalleryQuickCard dsDiscoveryTopic" data-kind={topic.kind}>
        <button className="dsGalleryAsk" type="button" aria-label={"Ask HudHud: "+topic.question} onClick={()=>onPhotoQuery(topic.question)}>
          <span className="dsGalleryCaption"><small>{topic.kind==="latest"?"Latest search":topic.kind==="related"?"Related topic":"Discover"}</small><strong>{topic.question}</strong></span>
        </button>
      </div>)}
      {rotatingPhotos.slice(0,3).map((photo,index)=>picture(photo,index))}
      {!prophetQuery&&deepWatchCard}
      {rotatingPhotos.slice(3).map((photo,index)=>picture(photo,index+3))}
      {editorial&&showShortcuts&&!photos.length&&<span className="dsEditorialPhotoNote">{prophetQuery?"Prophet names are presented in Arabic calligraphy above.":"Related photographs will appear when a relevant source is available."}</span>}
    </nav>
    {editorial&&showShortcuts&&<nav className="dsEditorialDestinations" aria-label="Explore 1Muslim sections">
      {destinations.map(item=><Link className="dsFeatureCard" href={item.href} key={item.href}
        aria-label={item.label+": "+item.detail}>
         <span className="dsFeatureIcon"><FeatureIcon icon={item.icon}/></span>
         <span className="dsFeatureCopy"><strong>{item.label}</strong></span>
         {item.icon==="posts"&&<span className="dsFeaturePostPulse" aria-hidden="true"/>}
       </Link>)}
    </nav>}
  </section>;
}
