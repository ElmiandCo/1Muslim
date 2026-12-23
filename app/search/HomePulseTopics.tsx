"use client";
import Link from "next/link";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {PULSE_TOPICS,pulseGradient,pulsePostTitle,pulsePostTags,homePulseDiscovery,pulsePublicImage,type PulsePost} from "../lib/pulse";
import PulseBrand from "../pulse/PulseBrand";
import PulseTopicArtwork from "../pulse/PulseTopicArtwork";
import PulseIcon from "../pulse/PulseIcon";
import styles from "./HomePulseTopics.module.css";

function TrendingPulseCard({post}:{post:PulsePost}){
 const topic=pulsePostTags(post)[0],label=PULSE_TOPICS.find(t=>t[1]===topic)?.[0]||"Daily life";
 const image=pulsePublicImage(post);
 const [failed,setFailed]=useState<string|null>(null);
 return <Link className={styles.postCard} href={"/pulse?post="+encodeURIComponent(post.id)} prefetch={false}>
  <span className={styles.postArt} style={{background:pulseGradient(topic)}}>
   {image&&failed!==image?<img src={image} alt="" loading="lazy" decoding="async" onError={()=>setFailed(image)}/>:<PulseTopicArtwork topic={topic}/>}
  </span>
  <span className={styles.postCopy}><small>{label}</small><strong>{pulsePostTitle(post)}</strong><span>{post.author_name||"Community member"}</span></span>
 </Link>
}
export function HomePulseTrending(){
 const root=useRef<HTMLDivElement>(null);
 const [rows,setRows]=useState<PulsePost[]>([]);
 useEffect(()=>{
  let active=true,near=false,controller:AbortController|null=null;
  const refresh=async()=>{
   if(!near||document.visibilityState!=="visible"||controller)return;
   const request=new AbortController();controller=request;
   try{
    const response=await fetch("/api/community-posts?pulse=1&post_type=pulse&limit=24",{cache:"no-store",signal:request.signal});
    if(!response.ok)throw Error("Pulse unavailable");
    const data=await response.json();
    if(active&&!request.signal.aborted)setRows(Array.isArray(data.posts)?data.posts.filter((p:PulsePost)=>p&&p.post_type==="pulse"&&typeof p.id==="string"&&typeof p.body==="string"&&typeof p.created_at==="string"):[]);
   }catch{if(active&&!request.signal.aborted)setRows([])}
   finally{if(controller===request)controller=null}
  };
  const observer=typeof IntersectionObserver==="undefined"?null:new IntersectionObserver(entries=>{
   near=entries.some(entry=>entry.isIntersecting);if(near)void refresh();
  },{rootMargin:"300px 0px"});
  if(observer&&root.current)observer.observe(root.current);else{near=true;void refresh()}
  const update=()=>void refresh();
  const timer=window.setInterval(update,300000);
  document.addEventListener("visibilitychange",update);
  window.addEventListener("1muslim:community-post-published",update);
  return()=>{active=false;observer?.disconnect();controller?.abort();clearInterval(timer);document.removeEventListener("visibilitychange",update);window.removeEventListener("1muslim:community-post-published",update)};
 },[]);
 const discovery=homePulseDiscovery(rows);
 return <div ref={root}>{discovery.posts.length>0&&<section className={styles.trending} aria-label={discovery.kind==="trending"?"Trending on PuLsE":"Recent on PuLsE"}>
  <div className={styles.heading}><h2>{discovery.kind==="trending"?"Trending on PuLsE":"Recent on PuLsE"}</h2><Link href="/pulse?latest=1" prefetch={false}>Explore posts <PulseIcon name="chevron-right"/></Link></div>
  {discovery.kind==="trending"&&<p className={styles.trendNote}>Recent posts ranked by views and freshness</p>}
  <div className={styles.rail} aria-label="PuLsE posts">{discovery.posts.map(post=><TrendingPulseCard key={post.id} post={post}/>)}</div>
 </section>}</div>
}
/** Canonical cards for the existing shared Topics nav; no nested rail or feed fetch. */
export function HomePulseTopicCards({onAsk}:{onAsk?:(question:string)=>void}={}){
 return <>
  <Link className={styles.card} data-pulse-topic="all" href="/pulse?topic=all" prefetch={false}><span className={styles.all}><PulseIcon name="grid"/></span><span>All</span></Link>
  {PULSE_TOPICS.map(([label,id])=>{
   const content=<><span className={styles.art}><PulseTopicArtwork topic={id} homeTone/></span><span>{label}</span></>;
   const href="/pulse?topic="+id;
   return onAsk?<div key={id} className={styles.topicChoice} data-pulse-topic={id}>
    <button type="button" className={styles.card} onClick={()=>onAsk("Tell me about "+label)} aria-label={"Ask HudHud about "+label}>{content}</button>
    <Link className={styles.topicFeed} href={href} prefetch={false} aria-label={"Open "+label+" posts"}>↗</Link>
   </div>:<Link key={id} className={styles.card} data-pulse-topic={id} href={href} prefetch={false}>{content}</Link>;
  })}
 </>
}
export function HomePulseBrandLink(){
 return <Link href="/pulse" aria-label="Open 1PuLsE" prefetch={false}><PulseBrand compact/></Link>
}
/** Standalone composition retained for the existing narrow release until the shared owner mounts the exports above. */
export default function HomePulseTopics({onAsk,photoLead,photoTail,combined=false}:{onAsk?:(question:string)=>void;photoLead?:ReactNode;photoTail?:ReactNode;combined?:boolean}={}){
 return <section className={styles.section} aria-label={combined?"Topics":"Explore PuLsE"}>
  <div className={styles.heading}><h2>{combined?"Topics":"Explore PuLsE"}</h2><HomePulseBrandLink/></div>
  <nav className={styles.rail} aria-label={combined?"Topics and photographs":"Explore PuLsE topics"} tabIndex={combined?0:undefined}>{photoLead}<HomePulseTopicCards onAsk={onAsk}/>{photoTail}</nav>
  <HomePulseTrending/>
 </section>
}
