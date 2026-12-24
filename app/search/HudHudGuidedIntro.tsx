"use client";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import HomeEntryGameLens from "./HomeEntryGameLens";
import {useHomeEntryReady} from "./HomeIntroBoundary";
import {useHudHudShopResults} from "./useHudHudShopResults";
import {HOME_GALLERY_PHOTOS,homeHeroPhotoUrl,safeGalleryUrl} from "./search-home-gallery-data";
import {NASA_SOLAR_SYSTEM_URL} from "../lib/hudhud-nasa";
import {welcomeCanLoadGame} from "../lib/hudhud-conversational-welcome";
import {homePulseDiscovery,pulsePostTitle,pulsePostText,pulsePublicImage,type PulsePost} from "../lib/pulse";
import {QuietVerse} from "./HudHudIntroShowcase";
import {GUIDED_INTRO_BEATS,type GuidedIntroBeat} from "./hudhud-guided-intro";
import {INTRO_TOPIC_EVENT} from "./hudhud-intro-topics";
import {createClient} from "../../utils/supabase/client";
import NewsLogo from "../components/NewsLogo";
import {hudHudFamilyPhotoMetadataAllowed} from "../lib/hudhud-family-visual-safety";
import "./hudhud-guided-intro.css";

function wallpaper(beat:GuidedIntroBeat){
 const photo=HOME_GALLERY_PHOTOS.find(p=>p.title===beat.image);
 return photo?homeHeroPhotoUrl(photo.imageUrl):null;
}
// Keep the outgoing decoded image underneath the incoming one. A failed or
// late decode cannot replace visible pixels or jump to an unrelated beat.
function GuidedWallpaper({cue,night}:{cue:GuidedIntroBeat;night:boolean}){
 const fallback=night?"/assets/decorations/background-nature-night.PNG":"/assets/decorations/background-nature-day.PNG";
 const [frames,setFrames]=useState<{current:string;prior:string|null}>({current:fallback,prior:null});
 const warmed=useRef(new Map<string,HTMLImageElement>());
 useEffect(()=>{
  let active=true;
  const urls=GUIDED_INTRO_BEATS.map(wallpaper).filter((url):url is string=>Boolean(url));
  const wanted=wallpaper(cue)||fallback;
  const get=(url:string)=>{
   const cached=warmed.current.get(url);if(cached)return cached;
   const img=new Image();img.referrerPolicy="no-referrer";img.decoding="async";img.src=url;warmed.current.set(url,img);return img;
  };
  const img=get(wanted);
  void img.decode().then(()=>{
   if(active&&img.naturalWidth)setFrames(old=>old.current===wanted?old:{current:wanted,prior:old.current});
  }).catch(()=>{});
  const next=GUIDED_INTRO_BEATS[GUIDED_INTRO_BEATS.findIndex(b=>b.id===cue.id)+1];
  if(next&&!document.hidden&&!(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData){
   const url=wallpaper(next);if(url)void get(url).decode().catch(()=>{});
  }
  return()=>{active=false};
 },[cue,night,fallback]);
 useEffect(()=>{
  if(!frames.prior)return;
  const timeout=window.setTimeout(()=>setFrames(old=>old.current===frames.current?{...old,prior:null}:old),950);
  return()=>clearTimeout(timeout);
 },[frames.current,frames.prior]);
 return <div className="hhGuidedWallpaper" aria-hidden="true">
  {frames.prior&&<img key={frames.prior} src={frames.prior} alt="" referrerPolicy="no-referrer"/>}
  <img key={frames.current} src={frames.current} alt="" referrerPolicy="no-referrer" data-current="true"/>
 </div>;
}
function SpaceTaste(){
 const [ready,setReady]=useState(false),[allowed,setAllowed]=useState(false);
 useEffect(()=>{
  const connection=(navigator as Navigator&{connection?:Parameters<typeof welcomeCanLoadGame>[0]}).connection;
  setAllowed(!document.hidden&&welcomeCanLoadGame(connection,matchMedia("(prefers-reduced-data: reduce)").matches,navigator.onLine));
 },[]);
 if(!allowed)return null;
 return <iframe src={NASA_SOLAR_SYSTEM_URL} title="NASA Eyes solar system preview" tabIndex={-1}
  aria-hidden="true" referrerPolicy="no-referrer" data-ready={ready} onLoad={()=>setReady(true)}/>;
}
function useDemoPost(active:boolean){
 const [post,setPost]=useState<PulsePost|null>(null);
 useEffect(()=>{
  if(!active||document.hidden)return;
  const controller=new AbortController();
  void fetch("/api/community-posts?pulse=1&post_type=pulse&limit=8",{cache:"no-store",credentials:"same-origin",signal:controller.signal})
   .then(async r=>r.ok?await r.json():null)
   .then(data=>{
    if(controller.signal.aborted||!Array.isArray(data?.posts))return;
    const rows=data.posts.filter((p:PulsePost)=>p&&p.post_type==="pulse"&&typeof p.id==="string"&&typeof p.body==="string"&&typeof p.created_at==="string");
    setPost(homePulseDiscovery<PulsePost>(rows).posts[0]||null);
   }).catch(()=>{});
  return()=>controller.abort();
 },[active]);
 return post;
}
type DemoNews={id:string;title:string;cover:string|null;date:string};
type DemoWeb={title:string;url:string;description:string;source:string};
function useDiscoveryTastes(active:boolean){
 const [news,setNews]=useState<DemoNews|null>(null),[web,setWeb]=useState<DemoWeb[]>([]);
 useEffect(()=>{
  if(!active||document.hidden)return;
  let alive=true;const controller=new AbortController();
  const db=createClient();
  void Promise.all([db.from("qibla_articles").select("id,title,cover_url,published_at").eq("status","published").order("published_at",{ascending:false}).limit(3),db.from("qibla_pages").select("id,title,hero_media_path,template_type,created_at").eq("published",true).order("created_at",{ascending:false}).limit(3)]).then(([a,b])=>{
   if(!alive)return;
   const rows:DemoNews[]=[...(a.data??[]).map(p=>({id:p.id,title:p.title,cover:p.cover_url||null,date:p.published_at||""})),...(b.data??[]).map(p=>({id:p.id,title:p.title,cover:String(p.template_type).includes("video")?null:p.hero_media_path||null,date:p.created_at||""}))];
   setNews(rows.filter(p=>p.id&&p.title).sort((a,b)=>b.date.localeCompare(a.date))[0]||null);
  }).catch(()=>{});
  void fetch("/api/web-search?q=NASA%20solar%20system&type=web&filter=halal",{credentials:"same-origin",signal:controller.signal,cache:"no-store"}).then(async r=>r.ok?await r.json():null).then(data=>{
   if(!alive||!Array.isArray(data?.results))return;
   setWeb(data.results.filter((p:DemoWeb)=>p&&typeof p.title==="string"&&typeof p.description==="string"&&typeof p.source==="string"&&safeGalleryUrl(p.url)&&hudHudFamilyPhotoMetadataAllowed({title:p.title+" "+p.description,pageUrl:p.url,source:p.source})).slice(0,2));
  }).catch(()=>{});
  return()=>{alive=false;controller.abort()};
 },[active]);
 return {news,web};
}
export default function HudHudGuidedIntro({cue,night}:{cue:GuidedIntroBeat;night:boolean}){
 const visible=useHomeEntryReady();
 const [started,setStarted]=useState(false);
 useEffect(()=>{if(visible)setStarted(true)},[visible]);
 const {products}=useHudHudShopResults("shop for prayer mats",started&&visible);
 const post=useDemoPost(started&&visible);
 const {news,web}=useDiscoveryTastes(started&&visible);
 const listings=useMemo(()=>{
  const seen=new Set<string>();
  return products.filter(p=>{
   const src=safeGalleryUrl(p.imageUrl);
   if(!src||!p.title||!p.merchant||seen.has(src))return false;
   seen.add(src);return true;
  }).slice(0,3);
 },[products]);
 useEffect(()=>{
  if(!visible)return;
  window.dispatchEvent(new CustomEvent(INTRO_TOPIC_EVENT,{detail:cue.id==="nature"?"daily-life":cue.id}));
  return()=>{window.dispatchEvent(new CustomEvent(INTRO_TOPIC_EVENT,{detail:null}))};
 },[visible,cue.id]);
 if(!visible)return null;
 const postHref=post?"/pulse?post="+encodeURIComponent(post.id):"/pulse";
 const image=post?pulsePublicImage(post):null;
 return <>
  <section className="hhGuidedIntro" data-guided-stage={cue.id} aria-label={cue.label+" demo"}>
   <GuidedWallpaper cue={cue} night={night}/>
   <div key={cue.id} className="hhGuidedFeature">
    {cue.id==="shop"&&listings.length>0&&<div className="hhGuidedProducts">{listings.map(p=><article key={p.imageUrl}>
     <img src={p.imageUrl!} alt={p.title} referrerPolicy="no-referrer"/><strong>{p.title}</strong><small>{p.merchant}</small>
    </article>)}</div>}
    {cue.id==="games"&&<div className="hhGuidedGame"><HomeEntryGameLens/></div>}
    {cue.id==="space"&&<SpaceTaste/>}
    {cue.id==="quran"&&<div className="hhGuidedVerse"><QuietVerse seed={cue.id}/></div>}
    {cue.id==="pulse"&&post&&<article className="hhGuidedPost">
     {image&&<img src={image} alt="" referrerPolicy="no-referrer"/>}
     <div><small>{post.author_name||"Community member"}</small><strong>{pulsePostTitle(post)}</strong><p>{pulsePostText(post).slice(0,160)}</p>
      <Link href={postHref} prefetch={false} aria-label="Open this PuLsE post to view likes, comments and sharing">♡ &nbsp; Comment &nbsp; Share ↗</Link>
     </div>
    </article>}
    {cue.id==="news"&&<Link className="hhGuidedDiscovery" href={news?"/qibla/newsroom/"+encodeURIComponent(news.id):"/qibla/newsroom"} prefetch={false}><NewsLogo size={100}/>{news&&<><strong>{news.title}</strong>{news.cover&&safeGalleryUrl(news.cover)&&<img src={news.cover} alt="" referrerPolicy="no-referrer"/>}</>}<small>1News · Read the editorial desk ↗</small></Link>}
    {cue.id==="web"&&<div className="hhGuidedDiscovery"><strong>NASA solar system</strong><small>Halal filter · Strict SafeSearch</small>{web.map(p=><a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer"><b>{p.title}</b><small>{p.source}</small></a>)}{!web.length&&<small>Explore filtered web results when available.</small>}</div>}
    {cue.id==="stories"&&<div className="hhGuidedStories"><strong>Characters · Portraits · Voice</strong></div>}
   </div>
   <div key={cue.label} className="hhGuidedTitle"><strong>{cue.label}</strong><small>{cue.caption}</small></div>
  </section>
  <span className="hhGuidedOrbDock" data-guided-dock="true" aria-hidden="true"/>
 </>;
}
