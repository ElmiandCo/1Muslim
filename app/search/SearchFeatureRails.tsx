"use client";
import Link from "next/link";
import HomePulseTopics from "./HomePulseTopics";
import HomeShopExplore from "./HomeShopExplore";
import "./home-app-launchpad.css";
import {introTopicFor,INTRO_TOPIC_EVENT} from "./hudhud-intro-topics";
import "./hudhud-intro-showcase.css";
import {useEffect,useMemo,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {HOME_GALLERY_PHOTOS,buildHomeGalleryPhotos,galleryPhotosFromSource,photoQuickHudHudQuery,safeGalleryUrl,type GalleryPhoto} from "./search-home-gallery-data";
import {homeFeatureSlot,homeFeatureNextTick,homeFeatureIndex} from "../lib/home-feature-rotation";
import {isHudHudSceneQuestion} from "../lib/hudhud-live-screen-context";
import {planHudHudMedia} from "../lib/hudhud-media-director";
import {hudHudConversationNeedsNoWebPhotos} from "../lib/hudhud-family-visual-safety.ts";
import {hudHudProphetVisual} from "../lib/hudhud-prophet-visual";
import {hudHudPublicBeatFocus} from "../lib/hudhud-public-scene-topics";
import {hudHudSourceMatchesSubject} from "../lib/hudhud-media-relevance";
import {publishHomeSourcedPhotos} from "./hudhud-home-sourced-photos";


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


const launchApps=[
 {label:"Profile",detail:"Your world",href:"/profile",icon:"profile",tone:"blue"},
 {label:"Stories",detail:"Create & watch",href:"/stories",icon:"stories",tone:"violet"},
 {label:"1PuLsE",detail:"Community posts",href:"/pulse",icon:"posts",tone:"rose"},
 {label:"1News",detail:"Current stories",href:"/qibla/newsroom",icon:"news",tone:"blue",logo:"/assets/1news-logo.svg"},
 {label:"1Shop",detail:"Find products",href:"/shop",icon:"shop",tone:"green",logo:"/assets/1shop-logo.png"},
 {label:"HudHud",detail:"AI companion",href:"/hudhud",icon:"ai",tone:"violet",logo:"/assets/hudhud-logo.PNG"},
 {label:"Plans",detail:"Membership & Pro",href:"/membership",icon:"plans",tone:"gold"},
 {label:"DeepWatch",detail:"Films & shows",href:"/deepwatch",icon:"watch",tone:"rose"},
 {label:"Prayer",detail:"Times & learning",href:"/widget-tools/prayer",icon:"prayer",tone:"green"},
 {label:"Qur’an",detail:"Read & listen",href:"/quran-library",icon:"book",tone:"gold"},
 {label:"Messenger",detail:"Conversations",href:"/messages",icon:"message",tone:"blue"},
 {label:"Live",detail:"Join the Ummah",href:"/streaming",icon:"live",tone:"rose"},
 {label:"Qibla",detail:"Direction compass",href:"/profile?compass=1",icon:"compass",tone:"green"}
] as const;
function LaunchGlyph({icon}:{icon:string}){
 const paths:Record<string,string>={profile:"M5 20c0-4 3-6 7-6s7 2 7 6M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8",stories:"M4 4h16v16H4z M9 8l7 4-7 4z",plans:"M4 7h16v13H4z M7 7V4h10v3 M4 11h16 M8 16h3"};
 if(paths[icon])return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[icon]}/></svg>;
 return <FeatureIcon icon={icon as Destination["icon"]}/>;
}

type Episode={video_id:string;title:string|null;canonical_title:string|null;episode_title:string|null;cover_url:string|null;episode_number:number|null;categories?:string[]|null};
/** A single rail for guests and members: images first; real app shortcuts
 * return on the left after this tab's first explicitly submitted search.
 * HudHud-supplied photos take priority; never persist photo data or publish art.
 */
export default function SearchFeatureRails({query="",images,onPhotoQuery,onProfile,layout="default"}:{query?:string;images?:unknown;onPhotoQuery:(question:string)=>void;onProfile?:()=>void;layout?:"default"|"editorial"}){
  const rail=useRef<HTMLElement>(null);
  const [lastQuery,setLastQuery]=useState("");
  const [searchedPhotos,setSearchedPhotos]=useState<GalleryPhoto[]>([]);
  const [photosFor,setPhotosFor]=useState("");
  // The editorial Home is current-turn discovery, never the history drawer.
  // Keep full local intent for safety checks and the shared source-cache key.
  // Only normalized public subjects are sent to the image provider.
  const activeTopic=query.trim()||(layout==="editorial"?"":lastQuery);
  const [approvedMovies,setApprovedMovies]=useState<{id:string;title:string;cover:string|null}[]>([]);
  const [videoCentered,setVideoCentered]=useState(false);
  const [featureSlot,setFeatureSlot]=useState(0);
  // The same guest/member rail must fail closed before a network result can
  // render a portrait of a prophet below the safe presentation canvas.
  const prophetQuery=Boolean(hudHudProphetVisual(activeTopic));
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

  // Keep default-layout shortcuts in component memory only. Editorial Home
  // uses the current query prop; history belongs in the authorized drawer.
  useEffect(()=>{
    if(layout==="editorial"){setLastQuery("");return}
    const clean=query.trim();
    if(!clean||isHudHudSceneQuestion(clean))return;
    setLastQuery(clean);
  },[query,layout]);
  useEffect(()=>{
    if(layout==="editorial")return;
    const sync=(event:Event)=>{
      const detail=(event as CustomEvent<{query?:string}>).detail;
      const clean=typeof detail?.query==="string"?detail.query.trim():"";
      if(!clean||isHudHudSceneQuestion(clean))return;
      setLastQuery(clean);
    };
    window.addEventListener("1muslim:explore-search-submitted",sync);
    return()=>window.removeEventListener("1muslim:explore-search-submitted",sync);
  },[layout]);
  useEffect(()=>{
    if(!activeTopic||isHudHudSceneQuestion(activeTopic)||prophetQuery){setSearchedPhotos([]);setPhotosFor("");return}
    const wolfFocus=hudHudPublicBeatFocus(activeTopic)?.id==="wolves";
    const photosForTopic=(value:unknown)=>galleryPhotosFromSource(value,activeTopic).filter(photo=>!wolfFocus||(hudHudSourceMatchesSubject(photo.title,"wolf")&&!/\b(?:dogs?|pupp(?:y|ies)|wolfdogs?|husk(?:y|ies)|retrievers?|terriers?)\b/i.test(photo.title)));
    const sourced=hudHudConversationNeedsNoWebPhotos(activeTopic)?[]:photosForTopic(images);
    if(sourced.length){
     setSearchedPhotos(sourced);setPhotosFor(activeTopic);
     // The narrator can reuse these exact source-linked photos right now.
     publishHomeSourcedPhotos(activeTopic,sourced);
     return;
    }
    if(hudHudConversationNeedsNoWebPhotos(activeTopic)){setSearchedPhotos([]);setPhotosFor("");return}
    // Uses the existing quota-guarded, strict-SafeSearch Brave endpoint.
    // One explicit search query, never background queries per gallery tile.
    const controller=new AbortController();
    setSearchedPhotos([]);
    // Search and HudHud use the SAME public source label, e.g. the spoken
    // "What does engine oil do?" searches actual "engine oil" photos.
    // Identical requests coalesce in the existing server provider cache.
    // Keep the full submitted question local for safety, matching and cache identity.
    const publicTopic=planHudHudMedia(activeTopic,"").subject;
    if(!publicTopic){setPhotosFor("");return}
    void fetch("/api/web-search/images?q="+encodeURIComponent(publicTopic),{signal:controller.signal,cache:"no-store"})
      .then(async response=>response.ok?await response.json():null)
      .then(data=>{if(!controller.signal.aborted){
       const photos=photosForTopic(data?.results);
       setSearchedPhotos(photos);setPhotosFor(activeTopic);
       if(photos.length)publishHomeSourcedPhotos(activeTopic,photos);
      }})
      .catch(()=>{if(!controller.signal.aborted)setSearchedPhotos([])});
    return()=>controller.abort();
  },[activeTopic,images,prophetQuery]);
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

  const photos=useMemo(()=>prophetQuery?[]:layout==="editorial"&&activeTopic?(photosFor===activeTopic?searchedPhotos:[]):buildHomeGalleryPhotos(photosFor===activeTopic?searchedPhotos:[],30),[searchedPhotos,photosFor,activeTopic,layout,prophetQuery]);
  const rotatingPhotos=useMemo(()=>{
   // Submitted search images remain faithful to that query. Otherwise each
   // card keeps its own topic: cars never become wildlife, Qibla never cars.
   if(layout==="editorial"&&activeTopic)return photos;
   const group=new Map<string,GalleryPhoto[]>();
   for(const item of photos)group.set(item.topic,[...(group.get(item.topic)||[]),item]);
   return photos.map((photo,index)=>{
    const peers=group.get(photo.topic)||[photo];
    return peers[homeFeatureIndex(featureSlot,peers.length,index)];
   });
  },[photos,featureSlot,layout,activeTopic]);
  const episode=approvedMovies[homeFeatureIndex(featureSlot,approvedMovies.length)]||null;
  const theaterPhoto="https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=640&q=78";
  const showShortcuts=Boolean(activeTopic);
  const editorial=layout==="editorial";
  const exploreTitle=editorial?"Topics":"Explore 1Muslim";
  const sectionRef=useRef<HTMLElement>(null);
  useEffect(()=>{
   const sync=(event:Event)=>{
    const id=(event as CustomEvent<string|null>).detail;
    for(const node of sectionRef.current?.querySelectorAll<HTMLElement>("[data-pulse-topic],[data-intro-feature]")||[]){
     if(id&&(node.dataset.pulseTopic===id||node.dataset.introFeature===id))node.dataset.introHighlight="true";
     else delete node.dataset.introHighlight;
    }
   };
   window.addEventListener(INTRO_TOPIC_EVENT,sync);
   return()=>window.removeEventListener(INTRO_TOPIC_EVENT,sync);
  },[]);
  const ask=(question:string)=>{
    const stage=sectionRef.current?.closest(".smhPage")?.querySelector<HTMLElement>(".smhResponseSpace");
    stage?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
    onPhotoQuery(question);
  };
  const picture=(photo:GalleryPhoto,index:number)=><div
    key={photo.topic+"|"+index} className="dsGalleryCard dsGalleryQuickCard" data-intro-feature={introTopicFor(photo).id}>
    <button className="dsGalleryAsk" type="button"
      aria-label={"Ask HudHud about "+(editorial||photo.topic==="Search result"?photo.title:photo.topic)}
      onClick={event=>{
       const curated=HOME_GALLERY_PHOTOS.find(item=>item.imageUrl===photo.imageUrl&&item.title===photo.title);
       const question=curated?"Tell me about "+curated.title:photoQuickHudHudQuery(photo);
       const selectedImage=event.currentTarget.querySelector("img");
       if(selectedImage?.complete&&selectedImage.naturalWidth>0&&!hudHudConversationNeedsNoWebPhotos(question)&&!hudHudProphetVisual(question))publishHomeSourcedPhotos(question,[photo]);
       ask(question);
      }}>
      <img key={photo.imageUrl} src={photo.imageUrl} alt={photo.title} loading={index<3?"eager":"lazy"}
        referrerPolicy="no-referrer" onError={event=>{event.currentTarget.style.opacity="0"}}/>
      <span className="dsGalleryCaption"><strong>{editorial||photo.topic==="Search result"?photo.title:photo.topic}</strong>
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
  // Distinct photo actions, not duplicate category chips. The actual editorial
  // branch must mount idle curated photos as well as current-query results.
  const editorialPhotos=Array.from(new Map(rotatingPhotos.map(photo=>[photo.imageUrl,photo])).values()).slice(0,activeTopic?10:24);
  const leadPhotoCount=activeTopic?editorialPhotos.length:Math.min(3,editorialPhotos.length);
  if(editorial)return <section ref={sectionRef} className="dsExploreFeatureSection hhLaunchpad" aria-label="Explore 1Muslim">
    <HomePulseTopics onAsk={ask} combined photoLead={editorialPhotos.slice(0,leadPhotoCount).map((photo,index)=>picture(photo,index))} photoTail={editorialPhotos.slice(leadPhotoCount).map((photo,index)=>picture(photo,index+leadPhotoCount))}/>
    <HomeShopExplore/>
    <div className="dsSectionHead"><h2>Explore 1Muslim</h2></div>
    <nav className="hhLaunchApps" aria-label="1Muslim apps and widgets" tabIndex={0}>
     <button type="button" className="hhLaunchApp" data-tone="blue" data-intro-feature="games" onClick={()=>window.dispatchEvent(new Event("1muslim:hudhud-game-open"))}><span className="hhLaunchGlyph"><LaunchGlyph icon="watch"/></span><span className="hhLaunchCopy"><strong>1Muslim Games</strong><small>Explore Future City</small></span></button>
     <button type="button" className="hhLaunchApp" data-tone="violet" data-intro-feature="space" onClick={()=>ask("Open space")}><span className="hhLaunchGlyph"><LaunchGlyph icon="compass"/></span><span className="hhLaunchCopy"><strong>Open Space</strong><small>NASA Eyes</small></span></button>
     {launchApps.map(app=>{
      const contents=<><span className="hhLaunchGlyph">{("logo" in app)?<img src={app.logo} alt="" loading="lazy"/>:<LaunchGlyph icon={app.icon}/>}</span><span className="hhLaunchCopy"><strong>{app.label}</strong><small>{app.detail}</small></span><span className="hhLaunchArrow" aria-hidden="true">↗</span></>;
      return app.icon==="profile"&&onProfile?<button type="button" key={app.href} className="hhLaunchApp" data-tone={app.tone} onClick={onProfile}>{contents}</button>:<Link key={app.href} className="hhLaunchApp" data-tone={app.tone} data-intro-feature={app.icon==="book"?"quran":app.icon} href={app.href}>{contents}</Link>;
     })}
    </nav>
   </section>;
  return <section ref={sectionRef} className="dsExploreFeatureSection" aria-labelledby="dsExploreFeatureTitle">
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
      {rotatingPhotos.slice(0,3).map((photo,index)=>picture(photo,index))}
      {(!editorial||!showShortcuts)&&<>{!prophetQuery&&deepWatchCard}</>}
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
