"use client";
import Link from "next/link";
import NewsLogo from "../components/NewsLogo";
import OneShopLogo from "../components/OneShopLogo";
import {useEffect,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {homeProfileDestination,rememberHomeProfile} from "../lib/home-profile-navigation";
import {PULSE_TOPICS,cleanPulseTags,pulseGradient,pulseTitle,pulseTags,homePulseDiscovery,type PulseTopic} from "../lib/pulse";
import PulseTopicArtwork from "../pulse/PulseTopicArtwork";
import PulseIcon from "../pulse/PulseIcon";
import styles from "./ProfilePulseDiscovery.module.css";

type Story={id:string;title:string;date:string};
type TopicPost={id:string;title:string;topic:PulseTopic;created_at:string;view_count:number|null;image:string|null};
type Discovery={owner:string;news:Story[];posts:TopicPost[];loading:boolean};
const EMPTY=(owner:string):Discovery=>({owner,news:[],posts:[],loading:true});
const validId=(id:unknown):id is string=>typeof id==="string"&&/^[a-z0-9-]{1,100}$/i.test(id);
const cleanTitle=(title:unknown)=>typeof title==="string"?title.trim().replace(/\s+/g," ").slice(0,130):"";
function storyRows(rows:unknown,dateKey:string):Story[]{
 if(!Array.isArray(rows))return [];
 return rows.flatMap(row=>{
  if(!row||!validId(row.id)||!cleanTitle(row.title))return [];
  return [{id:row.id,title:cleanTitle(row.title),date:typeof row[dateKey]==="string"?row[dateKey]:""}];
 });
}
// Reuse only image URLs already returned by the permission-scoped public feed.
function publicPostImage(row:Record<string,unknown>):string|null{
 const items=Array.isArray(row.media_items)?row.media_items:[];
 const candidates=[{url:row.media_url,type:row.media_type},...items];
 for(const item of candidates){
  if(!item||typeof item.type!=="string"||!item.type.startsWith("image/")||typeof item.url!=="string")continue;
  try{const url=new URL(item.url);if(url.protocol==="https:"&&!url.username&&!url.password)return url.href}catch{}
 }
 return null;
}
function publicPulseRows(rows:unknown,owner:string):TopicPost[]{
 if(!Array.isArray(rows))return [];
 const result:TopicPost[]=[],seen=new Set<string>();
 for(const row of rows){
  if(!row||row.post_type!=="pulse"||!validId(row.id)||seen.has(row.id)||
   typeof row.author_id!=="string"||row.author_id===owner||typeof row.body!=="string"||!row.body.trim())continue;
  seen.add(row.id);
  const title=cleanTitle(row.pulse_title)||pulseTitle(row.body);
  const topic=cleanPulseTags(row.pulse_tags)[0]||pulseTags(row.body)[0]||"daily-life";
  const created_at=typeof row.created_at==="string"?row.created_at:"";
  const view_count=typeof row.view_count==="number"&&Number.isFinite(row.view_count)&&row.view_count>=0?row.view_count:null;
  result.push({id:row.id,title,topic,created_at,view_count,image:publicPostImage(row)});
  if(result.length===12)break;
 }
 return result;
}
const topicLabel=(topic:PulseTopic)=>PULSE_TOPICS.find(row=>row[1]===topic)?.[0]||"Daily life";

function ProfilePulseBrand(){
 return <span className={styles.brand}>
  <span className={styles.signalMark} aria-hidden="true"><svg viewBox="0 0 36 36" fill="none"><path d="M4 18h7l4-9 6 18 4-9h7" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
  <span className={styles.wordmark}>Pu<span className={styles.wordmarkL}>L</span>sE<span className={styles.brandDot}>.</span></span>
 </span>
}
function ProfilePulseCard({post,lead,remember}:{post:TopicPost;lead:boolean;remember:()=>void}){
 const [broken,setBroken]=useState<string|null>(null);
 return <Link className={styles.postCard} data-lead={lead?"true":"false"} href={"/pulse?post="+encodeURIComponent(post.id)} onClick={remember} prefetch={false}>
  <span className={styles.postArt} style={{background:pulseGradient(post.topic)}} aria-hidden="true">
   {post.image&&broken!==post.image?<img src={post.image} alt="" loading="lazy" decoding="async" onError={()=>setBroken(post.image)}/>:<PulseTopicArtwork topic={post.topic}/>}
  </span>
  <span className={styles.cardShade} aria-hidden="true"/>
  <span className={styles.postTop}><span className={styles.topicBadge}>{topicLabel(post.topic)}</span>{lead&&<span className={styles.featureBadge}>Featured</span>}</span>
  <span className={styles.postBottom}><strong>{post.title}</strong><span className={styles.postAction}>Read post <PulseIcon name="arrow-up-right"/></span></span>
 </Link>
}

/** Mounted only inside the authenticated, explicitly opened Home profile.
 * The existing published newsroom and public PuLsE feed remain authoritative.
 * No fabricated cards, recommendations based on private history, or posting
 * side effects. Closing the profile aborts the fetch and removes the rail. */
export default function HudHudProfileDiscovery({memberId}:{memberId:string}){
 const [state,setState]=useState<Discovery>(()=>EMPTY(memberId));
 const [pulseMode,setPulseMode]=useState<"latest"|"trending">("latest");
 useEffect(()=>{
  const controller=new AbortController(),db=createClient();
  let active=true;
  setState(EMPTY(memberId));setPulseMode("latest");
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
   if(event!=="INITIAL_SESSION"&&session?.user.id!==memberId){active=false;controller.abort();setState({...EMPTY(memberId),loading:false})}
  });
  void(async()=>{
   try{
    const {data:{user},error}=await db.auth.getUser();
    if(!active)return;
    if(error||user?.id!==memberId){setState({...EMPTY(memberId),loading:false});return}
    const [legacy,editorial,pulse]=await Promise.allSettled([
     db.from("qibla_pages").select("id,title,created_at").eq("published",true).order("created_at",{ascending:false}).limit(4).abortSignal(controller.signal),
     db.from("qibla_articles").select("id,title,published_at").eq("status","published").order("published_at",{ascending:false}).limit(4).abortSignal(controller.signal),
     fetch("/api/community-posts?pulse=1&post_type=pulse&limit=12",{credentials:"same-origin",cache:"no-store",signal:controller.signal}).then(async response=>{
      if(!response.ok)return null;
      return await response.json();
     })
    ]);
    if(!active||controller.signal.aborted)return;
    const news=[
     ...(legacy.status==="fulfilled"&&!legacy.value.error?storyRows(legacy.value.data,"created_at"):[]),
     ...(editorial.status==="fulfilled"&&!editorial.value.error?storyRows(editorial.value.data,"published_at"):[])
    ].sort((a,b)=>b.date.localeCompare(a.date));
    const unique=new Map<string,Story>();
    for(const item of news)if(!unique.has(item.id))unique.set(item.id,item);
    setState({owner:memberId,news:[...unique.values()].slice(0,3),
     posts:publicPulseRows(pulse.status==="fulfilled"?pulse.value?.posts:null,memberId),loading:false});
   }catch{if(active&&!controller.signal.aborted)setState({...EMPTY(memberId),loading:false})}
  })();
  return()=>{active=false;controller.abort();subscription.unsubscribe()};
 },[memberId]);
 const shown=state.owner===memberId?state:EMPTY(memberId);
 const remember=()=>rememberHomeProfile(memberId);
 const trend=homePulseDiscovery(shown.posts);
 const visiblePosts=(pulseMode==="trending"?trend.posts:shown.posts).slice(0,4);
 return <section className="hhProfileDiscovery" aria-label="Discover more within your profile">
  <div className="hhProfileDiscoverHeader"><span>YOUR WORLD · DISCOVER</span><h2>Explore what matters.</h2></div>
  <section className="hhProfileDiscoverCard" data-discovery="news" aria-label="Published 1News stories">
   <header><Link href="/qibla/newsroom" onClick={remember} prefetch={false} className="hhDiscoverBrand"><NewsLogo size={108}/></Link><Link href="/qibla/newsroom" onClick={remember} prefetch={false}>Read more ↗</Link></header>
   <p>Reporting, context and perspectives from 1Muslim.</p>
   {shown.news.length>0?<div className="hhDiscoverNewsRows">{shown.news.map(story=><Link href={"/qibla/newsroom/"+encodeURIComponent(story.id)} key={story.id} prefetch={false} onClick={remember}><strong>{story.title}</strong><span aria-hidden="true">↗</span></Link>)}</div>:
    <small role="status">{shown.loading?"Loading published stories…":"Explore published stories in the 1News newsroom."}</small>}
  </section>
  <section className={"hhProfileDiscoverCard "+styles.panel} data-discovery="pulse" aria-label="Discover community PuLsE topics">
   <header className={styles.header}>
    <div className={styles.headerIdentity}><Link href="/pulse" aria-label="Open PuLsE" onClick={remember} prefetch={false}><ProfilePulseBrand/></Link><span className={styles.tagline}>Live ideas, faith and conversation.</span></div>
    <Link className={styles.exploreLink} href="/pulse?latest=1" onClick={remember} prefetch={false}>Explore <PulseIcon name="arrow-up-right"/></Link>
   </header>
   <nav className={styles.topics} aria-label="Explore public PuLsE topics">
    <Link className={styles.allTopics} href="/pulse?topic=all" onClick={remember} prefetch={false}><span aria-hidden="true"/>All</Link>
    {PULSE_TOPICS.map(([label,id])=><Link key={id} href={"/pulse?topic="+id} onClick={remember} prefetch={false}>{label}</Link>)}
   </nav>
   <div className={styles.feedHeader}>
    <h3>{pulseMode==="latest"?"Latest posts":trend.kind==="trending"?"Trending posts":"Recent posts"}</h3>
    <div className={styles.switcher} role="group" aria-label="Sort PuLsE discovery posts">
     <button type="button" aria-pressed={pulseMode==="latest"} onClick={()=>setPulseMode("latest")}>Latest</button>
     <button type="button" aria-pressed={pulseMode==="trending"} onClick={()=>setPulseMode("trending")}>Trending</button>
    </div>
   </div>
   {pulseMode==="trending"&&trend.kind==="recent"&&shown.posts.length>0&&<small className={styles.feedNote}>Showing recent posts until view activity is available.</small>}
   {visiblePosts.length>0?<div className={styles.postRail} aria-label="Public PuLsE posts">{visiblePosts.map((post,index)=><ProfilePulseCard key={post.id} post={post} lead={index===0} remember={remember}/>)}</div>:<small className={styles.empty} role="status">{shown.loading?"Loading conversations…":"Explore topics or start a conversation."}</small>}
   <Link className={styles.creator} href="/pulse?compose=1" onClick={remember} prefetch={false}>
    <span className={styles.creatorCopy}><small>YOUR VOICE ON PuLsE</small><strong>Start a conversation.</strong><span>Share an idea, ask a question or add a topic.</span></span><span className={styles.createButton} aria-hidden="true"><PulseIcon name="plus"/></span>
   </Link>
  </section>
  <Link className="hhProfileDiscoverCard hhDiscoverDestination" data-discovery="shop" href={homeProfileDestination("/shop")} onClick={remember} prefetch={false}>
   <div><span className="hhDiscoverBrand"><OneShopLogo size={92}/></span><h3>Discover something useful.</h3><p>Explore books, essentials and the marketplace.</p></div><span aria-hidden="true" className="hhDiscoverArrow">↗</span>
  </Link>
  <Link className="hhProfileDiscoverCard hhDiscoverDestination" data-discovery="hudhud" href="/features/hudhud-ai" onClick={remember} prefetch={false}>
   <div><span className="hhDiscoverBrand">HudHud<span> AI</span></span><h3>Get to know HudHud.</h3><p>Learn about voice, conversation and the 1Muslim experience.</p></div><span aria-hidden="true" className="hhDiscoverArrow">↗</span>
  </Link>
 </section>
}
