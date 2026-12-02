"use client";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {HOME_GALLERY_SEARCH_KEY,buildHomeGalleryPhotos,galleryPhotosFromSource,photoQuickHudHudQuery,type GalleryPhoto} from "./search-home-gallery-data";


type Destination = {
  label: string;
  detail: string;
  href: string;
  icon: "posts" | "watch" | "live" | "book" | "prayer" | "compass" | "message";
};

const destinations: Destination[] = [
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


type Episode={video_id:string;title:string|null;canonical_title:string|null;episode_title:string|null;cover_url:string|null;episode_number:number|null};
/** A single rail for guests and members: images first; real app shortcuts
 * return on the left after this tab's first explicitly submitted search.
 * HudHud-supplied photos take priority; never persist photo data or publish art.
 */
export default function SearchFeatureRails({query="",images,onPhotoQuery,layout="default"}:{query?:string;images?:unknown;onPhotoQuery:(question:string)=>void;layout?:"default"|"editorial"}){
  const rail=useRef<HTMLElement>(null);
  const [lastQuery,setLastQuery]=useState("");
  const [searchedPhotos,setSearchedPhotos]=useState<GalleryPhoto[]>([]);
  const [episode,setEpisode]=useState<{id:string;title:string}|null>(null);
  const [videoCentered,setVideoCentered]=useState(false);

  useEffect(()=>{
    try{const previous=sessionStorage.getItem(HOME_GALLERY_SEARCH_KEY)||"";if(previous)setLastQuery(previous.slice(0,90));}catch{}
  },[]);
  useEffect(()=>{
    const clean=query.trim().slice(0,90);
    if(!clean)return;
    setLastQuery(clean);
    try{sessionStorage.setItem(HOME_GALLERY_SEARCH_KEY,clean);}catch{}
  },[query]);
  useEffect(()=>{
    const sync=(event:Event)=>{
      const detail=(event as CustomEvent<{query?:string}>).detail;
      const clean=typeof detail?.query==="string"?detail.query.trim().slice(0,90):"";
      if(!clean)return;
      setLastQuery(clean);
      try{sessionStorage.setItem(HOME_GALLERY_SEARCH_KEY,clean);}catch{}
    };
    window.addEventListener("1muslim:explore-search-submitted",sync);
    return()=>window.removeEventListener("1muslim:explore-search-submitted",sync);
  },[]);
  useEffect(()=>{
    const sourced=galleryPhotosFromSource(images);
    if(sourced.length){setSearchedPhotos(sourced);return}
    if(!lastQuery){setSearchedPhotos([]);return}
    // Uses the existing quota-guarded, strict-SafeSearch Brave endpoint.
    // One explicit search query, never background queries per gallery tile.
    const controller=new AbortController();
    setSearchedPhotos([]);
    void fetch("/api/web-search/images?q="+encodeURIComponent(lastQuery),{signal:controller.signal,cache:"no-store"})
      .then(async response=>response.ok?await response.json():null)
      .then(data=>{if(!controller.signal.aborted)setSearchedPhotos(galleryPhotosFromSource(data?.results))})
      .catch(()=>{if(!controller.signal.aborted)setSearchedPhotos([])});
    return()=>controller.abort();
  },[lastQuery,images]);
  useEffect(()=>{
    let alive=true;
    // Only display/preview the real, approved episode 11 when catalog data
    // positively identifies it as a Prophet's Life / seerah episode.
    void (async()=>{
      try{
        const {data,error}=await createClient().from("islamic_video_registry")
          .select("video_id,title,canonical_title,episode_title,cover_url,episode_number")
          .eq("status","approved").eq("episode_number",11).limit(50);
        if(!alive||error||!Array.isArray(data))return;
        const found=(data as Episode[]).find(item=>
          /^[a-zA-Z0-9_-]{11}$/.test(item.video_id||"") &&
          /prophet[’\x27]s?\\s+life|(?:life|biography)\\s+of\\s+(?:the\\s+)?prophet|seerah|s[iy]rah/i.test([item.title,item.canonical_title,item.episode_title].join(" ")));
        if(found)setEpisode({id:found.video_id,title:found.title||found.episode_title||"The Prophet's Life · Episode 11"});
      }catch{/* Offline or restricted catalog: show link without video. */}
    })();
    return()=>{alive=false};
  },[]);
  useEffect(()=>{
    const element=rail.current;
    if(!element||!episode)return;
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
  },[episode,lastQuery,searchedPhotos]);

  const photos=useMemo(()=>layout==="editorial"&&lastQuery?searchedPhotos:buildHomeGalleryPhotos(searchedPhotos),[searchedPhotos,lastQuery,layout]);
  const showShortcuts=Boolean(lastQuery);
  const editorial=layout==="editorial";
  const compactSubject=lastQuery.trim().length<=36&&lastQuery.trim().split(/\\s+/).length<=5&&!/[?!]/.test(lastQuery);
  const exploreTitle=editorial&&showShortcuts?(compactSubject?"Explore "+lastQuery:"Explore search topics"):"Explore 1Muslim";
  const picture=(photo:GalleryPhoto,index:number)=><div
    key={photo.imageUrl+"|"+index} className="dsGalleryCard dsGalleryQuickCard">
    <button className="dsGalleryAsk" type="button"
      aria-label={"Ask HudHud about "+(photo.topic==="Search result"?photo.title:photo.topic)}
      onClick={()=>onPhotoQuery(photoQuickHudHudQuery(photo))}>
      <img src={photo.imageUrl} alt={photo.title} loading={index<3?"eager":"lazy"}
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
      <img src={episode?"https://i.ytimg.com/vi/"+episode.id+"/hqdefault.jpg":"/assets/deepwatch-icon.PNG"}
        alt="" loading="lazy" referrerPolicy="no-referrer"/>}
    <span className="dsGalleryPlay" aria-hidden="true">▶</span>
    <span className="dsGalleryCaption"><strong>DeepWatch</strong><small>{episode?"Prophet's Life · Ep 11":"Watch films and shows"}</small></span>
  </Link>;
  return <section className="dsExploreFeatureSection" aria-labelledby="dsExploreFeatureTitle">
    <div className="dsSectionHead"><h2 id="dsExploreFeatureTitle">{exploreTitle}</h2></div>
    <nav ref={rail} className="dsFeatureRail dsImageExploreRail" aria-label={showShortcuts?
      editorial?"Photos related to your search; tap a photo to ask HudHud":
      "Explore 1Muslim apps on the left, followed by related photographs":
      "Explore 1Muslim photos and a DeepWatch preview. Swipe for more."} tabIndex={0}>
      {showShortcuts&&!editorial&&destinations.map(item=><Link className="dsFeatureCard" href={item.href} key={item.href}
        aria-label={item.label+": "+item.detail}>
        <span className="dsFeatureIcon"><FeatureIcon icon={item.icon}/></span>
        <span className="dsFeatureCopy"><strong>{item.label}</strong><small>{item.detail}</small></span>
        {item.icon==="posts"&&<span className="dsFeaturePostPulse" aria-hidden="true"/>}
      </Link>)}
      {photos.slice(0,3).map((photo,index)=>picture(photo,index))}
      {deepWatchCard}
      {photos.slice(3).map((photo,index)=>picture(photo,index+3))}
      {editorial&&showShortcuts&&!photos.length&&<span className="dsEditorialPhotoNote">Related photographs will appear when a relevant source is available.</span>}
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
