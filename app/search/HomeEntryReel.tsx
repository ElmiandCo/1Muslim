"use client";
import {useEffect,useState,useRef} from "react";
import {HOME_GALLERY_PHOTOS,homeHeroPhotoUrl} from "./search-home-gallery-data";

const community=HOME_GALLERY_PHOTOS.filter(photo=>photo.topic==="Community");
const ocean=HOME_GALLERY_PHOTOS.find(photo=>photo.title==="Ocean and coastline")!;
const space=HOME_GALLERY_PHOTOS.find(photo=>photo.title==="Space and astronomy")!;
const prophets=[
 {arabic:"آدم",name:"Adam"},{arabic:"نوح",name:"Nūḥ"},{arabic:"إبراهيم",name:"Ibrāhīm"},
 {arabic:"موسى",name:"Mūsā"},{arabic:"عيسى",name:"ʿĪsā"},{arabic:"محمد",name:"Muḥammad"}
];
const commercial=process.env.NEXT_PUBLIC_HOME_COMMERCIAL_URL||"/videos/1muslim-commercial.mp4";
type Frame={id:string;title:string;detail:string;query:string;ms:number;image?:string;credit?:string;source?:string;arabic?:string;video?:boolean};
const frames:Frame[]=[
 {id:"community",title:"A world of discovery",detail:"Explore with HudHud",query:"Show me Muslim communities around the world",ms:2500,image:homeHeroPhotoUrl(community[0].imageUrl)||community[0].imageUrl,credit:community[0].attribution+" · Pexels",source:community[0].pageUrl},
 {id:"ocean",title:"Explore the oceans",detail:"Discover the natural world",query:"Show me the wonders of the ocean",ms:2500,image:homeHeroPhotoUrl(ocean.imageUrl)||ocean.imageUrl,credit:"Unsplash",source:ocean.pageUrl},
 {id:"quran",title:"Indeed, with hardship comes ease.",detail:"Qur’an 94:5",query:"Read Qur'an 94:5",ms:3000,arabic:"فَإِنَّ مَعَ الْعُسْرِ يُسْرًا"},
 {id:"space",title:"Explore space",detail:"Discover the solar system in 3D",query:"Show me space",ms:2500,image:homeHeroPhotoUrl(space.imageUrl)||space.imageUrl,credit:"Unsplash",source:space.pageUrl},
 {id:"game",title:"1Muslim Games",detail:"Explore. Build. Play.",query:"Open a game",ms:2500},
 {id:"shop",title:"Discover the marketplace",detail:"Explore hijabs · compare live prices",query:"Shop for hijabs",ms:2500},
 {id:"stories",title:"Stories by HudHud",detail:"Create your own AI character",query:"Tell me about Stories by HudHud and how I can create my own AI character",ms:4500,image:"/images/hudhud-stories-intro.webp"},
 ...prophets.map(p=>({id:"prophet-"+p.name,title:p.name,detail:"Peace be upon him",query:"Tell me about Prophet "+p.name,ms:1000,arabic:p.arabic})),
 {id:"commercial",title:"Meet 1Muslim.Live",detail:"Watch our commercial",query:"",ms:30000,video:true}
];
export const HOME_ENTRY_REEL_FRAME_IDS=frames.map(frame=>frame.id);
export default function HomeEntryReel({exiting,onOpen}:{exiting:boolean;onOpen:(query:string)=>void}){
 const [index,setIndex]=useState(0),[previous,setPrevious]=useState<number|null>(null);
 const [paused,setPaused]=useState(false),[ready,setReady]=useState(false),[videoFailed,setVideoFailed]=useState(false),[videoReady,setVideoReady]=useState(false);
 const reduced=useRef(false),vid=useRef<HTMLVideoElement>(null);
 const [manual,setManual]=useState(false);
 const current=frames[index];
 useEffect(()=>{
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const sync=()=>{reduced.current=motion.matches;setManual(motion.matches)};
  sync();motion.addEventListener("change",sync);
  return()=>motion.removeEventListener("change",sync);
 },[]);
 const go=(next:number)=>{setPrevious(index);setIndex(next);setReady(!frames[next].image);setVideoReady(false)};
 useEffect(()=>{
  if(exiting||paused||manual||current.video)return;
  let active=true,elapsed=false,loaded=false,failed=false,advanced=false;
  let next=(index+1)%frames.length;
  if(frames[next].video&&videoFailed)next=0;
  const candidate=frames[next];
  let probe:HTMLImageElement|null=null;
  const advance=(force=false)=>{
   if(!active||advanced||!elapsed||(!force&&!failed&&!loaded&&candidate.image))return;
   advanced=true;
   if(failed||force&&candidate.image&&!loaded){go((next+1)%frames.length);return}
   go(next);if(loaded)setReady(true);
  };
  const timer=window.setTimeout(()=>{elapsed=true;advance()},current.ms);
  const deadline=window.setTimeout(()=>{elapsed=true;advance(true)},current.ms+1400);
  if(candidate.image){
   probe=new Image();probe.referrerPolicy="no-referrer";
   const success=()=>{loaded=true;advance()};
   const failure=()=>{failed=true;advance()};
   probe.onload=()=>{if(probe?.decode)void probe.decode().then(success,failure);else success()};
   probe.onerror=failure;probe.src=candidate.image;
  }
  return()=>{active=false;clearTimeout(timer);clearTimeout(deadline);if(probe){probe.onload=null;probe.onerror=null}};
 },[index,exiting,paused,manual,videoFailed]);
 useEffect(()=>{
  if(exiting||!current.video)return;
  const timer=window.setTimeout(()=>{setVideoFailed(true);go(0)},videoReady?35000:6500);
  return()=>clearTimeout(timer);
 },[index,exiting,videoReady]);
 useEffect(()=>{
  if(previous===null)return;
  const timer=window.setTimeout(()=>setPrevious(null),420);
  return()=>clearTimeout(timer);
 },[index,previous]);
 useEffect(()=>{if(exiting)vid.current?.pause()},[exiting]);
 const render=(frame:Frame,outgoing=false)=>{
  if(frame.video)return outgoing?null:<video ref={vid} src={commercial} autoPlay muted playsInline controls preload="metadata"
   aria-label="1Muslim.Live commercial" onLoadedData={()=>setVideoReady(true)} onEnded={()=>go(0)}
   onError={()=>{setVideoFailed(true);go(0)}}/>;
  return <>
   {frame.image&&<img src={frame.image} alt={frame.id==="stories"?"Three original Muslim superheroes. Stories by HudHud — create your own AI character.":""} referrerPolicy="no-referrer" onLoad={outgoing?undefined:()=>setReady(true)}
    onError={outgoing?undefined:()=>go((index+1)%frames.length)}/>}
   {frame.id==="game"&&<div className="hhEntryReelGame" aria-hidden="true"><span>◇</span><span>▰</span><span>◇</span><span>▰</span><span>◇</span></div>}
   {frame.id==="shop"&&<div className="hhEntryReelShop" aria-hidden="true"><span>◇</span><span>✦</span><span>↗</span></div>}
   {frame.id!=="stories"&&<div className="hhEntryReelText">{frame.arabic&&<span lang="ar" dir="rtl" className="hhEntryReelArabic">{frame.arabic}</span>}
    <strong>{frame.title}</strong><small>{frame.detail}</small></div>}
  </>;
 };
 return <figure className="hhEntryPhoto hhEntryReel" data-ready={ready} data-kind={current.id} onPointerEnter={e=>{if(e.pointerType==="mouse")setPaused(true)}} onPointerLeave={()=>setPaused(false)}
  onFocusCapture={()=>setPaused(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setPaused(false)}}>
  <div className="hhEntryPhotoFallback" aria-hidden="true"><span>1Muslim.Live</span></div>
  {previous!==null&&<div className="hhEntryReelFrame hhEntryReelOutgoing" data-kind={frames[previous].id} aria-hidden="true">{render(frames[previous],true)}</div>}
  {current.video?<div className="hhEntryReelFrame hhEntryReelVideo">{render(current)}</div>:
   <button key={current.id} className="hhEntryReelFrame hhEntryReelAction" data-kind={current.id} type="button" onClick={()=>onOpen(current.query)}
    aria-label={current.title+" — open in HudHud"}>{render(current)}{current.id!=="stories"&&<span className="hhEntryReelOpen">Explore ↗</span>}</button>}
  {current.source&&<figcaption><a href={current.source} target="_blank" rel="noopener noreferrer">{current.credit}</a></figcaption>}
  {manual&&!current.video&&<button type="button" className="hhEntryReelNext" onClick={()=>go((index+1)%frames.length)} aria-label="Next preview">›</button>}
 </figure>;
}
