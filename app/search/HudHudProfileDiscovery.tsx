"use client";
import Link from "next/link";
import NewsLogo from "../components/NewsLogo";
import OneShopLogo from "../components/OneShopLogo";
import {useEffect,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {homeProfileDestination,rememberHomeProfile} from "../lib/home-profile-navigation";
import {PULSE_TOPICS,cleanPulseTags,pulseGradient,pulseTitle,pulseTags,type PulseTopic} from "../lib/pulse";

type Story={id:string;title:string;date:string};
type TopicPost={id:string;title:string;topic:PulseTopic};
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
function publicPulseRows(rows:unknown,owner:string):TopicPost[]{
 if(!Array.isArray(rows))return [];
 const result:TopicPost[]=[],seen=new Set<string>();
 for(const row of rows){
  if(!row||row.post_type!=="pulse"||!validId(row.id)||seen.has(row.id)||
   typeof row.author_id!=="string"||row.author_id===owner||typeof row.body!=="string"||!row.body.trim())continue;
  seen.add(row.id);
  const title=cleanTitle(row.pulse_title)||pulseTitle(row.body);
  const topic=cleanPulseTags(row.pulse_tags)[0]||pulseTags(row.body)[0]||"daily-life";
  result.push({id:row.id,title,topic});
  if(result.length===4)break;
 }
 return result;
}
const topicLabel=(topic:PulseTopic)=>PULSE_TOPICS.find(row=>row[1]===topic)?.[0]||"Daily life";

/** Mounted only inside the authenticated, explicitly opened Home profile.
 * The existing published newsroom and public PuLsE feed remain authoritative.
 * No fabricated cards, recommendations based on private history, or posting
 * side effects. Closing the profile aborts the fetch and removes the rail. */
export default function HudHudProfileDiscovery({memberId}:{memberId:string}){
 const [state,setState]=useState<Discovery>(()=>EMPTY(memberId));
 useEffect(()=>{
  const controller=new AbortController(),db=createClient();
  let active=true;
  setState(EMPTY(memberId));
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
 return <section className="hhProfileDiscovery" aria-label="Discover more within your profile">
  <div className="hhProfileDiscoverHeader"><span>YOUR WORLD · DISCOVER</span><h2>Explore what matters.</h2></div>
  <section className="hhProfileDiscoverCard" data-discovery="news" aria-label="Published 1News stories">
   <header><Link href="/qibla/newsroom" onClick={remember} prefetch={false} className="hhDiscoverBrand"><NewsLogo size={108}/></Link><Link href="/qibla/newsroom" onClick={remember} prefetch={false}>Read more ↗</Link></header>
   <p>Reporting, context and perspectives from 1Muslim.</p>
   {shown.news.length>0?<div className="hhDiscoverNewsRows">{shown.news.map(story=><Link href={"/qibla/newsroom/"+encodeURIComponent(story.id)} key={story.id} prefetch={false} onClick={remember}><strong>{story.title}</strong><span aria-hidden="true">↗</span></Link>)}</div>:
    <small role="status">{shown.loading?"Loading published stories…":"Explore published stories in the 1News newsroom."}</small>}
  </section>
  <section className="hhProfileDiscoverCard" data-discovery="pulse" aria-label="Discover community PuLsE topics">
   <header><Link href="/pulse" onClick={remember} prefetch={false} className="hhDiscoverBrand">PuLsE<span>.</span></Link><Link href="/pulse?latest=1" onClick={remember} prefetch={false}>Latest ↗</Link></header>
   <nav className="hhDiscoverTopics" aria-label="Explore public PuLsE topics">
    {PULSE_TOPICS.map(([label,id])=><Link key={id} href={"/pulse?q="+encodeURIComponent(label)} onClick={remember} prefetch={false}>{label}</Link>)}
   </nav>
   {shown.posts.length>0&&<div className="hhDiscoverPulseRail" aria-label="Recent public community posts">{shown.posts.map(post=><Link key={post.id} href={"/pulse?post="+encodeURIComponent(post.id)} onClick={remember} prefetch={false} style={{background:pulseGradient(post.topic)}}><small>{topicLabel(post.topic)}</small><strong>{post.title}</strong><span>Read post ↗</span></Link>)}</div>}
   <Link className="hhDiscoverPostPromo" href="/pulse?compose=1" onClick={remember} prefetch={false}>
    <div><small>YOUR VOICE ON PuLsE</small><strong>Start a conversation.</strong><span>Share an idea, ask a question or add a topic.</span></div><b aria-hidden="true">＋</b>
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
