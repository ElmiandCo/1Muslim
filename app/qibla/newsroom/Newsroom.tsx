"use client";
import NewsLogo from "../../components/NewsLogo";
import Link from "next/link";
import {useEffect,useMemo,useState} from "react";
import {StoryCarousel,StoryArrow,NewsroomSearch,newsTopics,matchesNewsTopic,type NewsTopic} from "./NewsroomMotion";
import {createClient} from "../../../utils/supabase/client";
import {launchStory} from "./editorial";
import styles from "./news.module.css";

type Story={id:string;title:string;description:string;cover:string|null;date:string;kind:"news"|"features";href:string;launch?:boolean};
const feature:Story={...launchStory,cover:null,kind:"news",href:"/qibla/newsroom/"+launchStory.id,launch:true};
const filters=["All stories","News","Features"] as const;
type Filter=typeof filters[number];
const formatDate=(date:string)=>{const d=new Date(date);return Number.isNaN(d.getTime())?"":d.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"})};
export function NewsArt(){return <div className={styles.art} aria-hidden="true"><div className={styles.artGrid}/><div className={styles.paper}><i/><i/><i/><i/><i/><i/></div><div className={styles.scanLine}/><div className={styles.artLabel}>1NEWS / TECHNOLOGY<span>DOCUMENT RECONSTRUCTION</span></div></div>}
function Visual({story,eager=false}:{story:Story;eager?:boolean}){return story.launch?<NewsArt/>:story.cover?<img className={styles.storyImage} src={story.cover} alt="" loading={eager?"eager":"lazy"}/>:<div className={styles.fallback} aria-hidden="true"><NewsLogo size={180} decorative/><small>THE EDITORIAL DESK</small></div>}
export default function Newsroom(){
 const [stories,setStories]=useState<Story[]>([feature]);
 const [filter,setFilter]=useState<Filter>("All stories"),[topic,setTopic]=useState<NewsTopic>("All topics"),[query,setQuery]=useState(""),[loading,setLoading]=useState(true),[error,setError]=useState(""),[contributor,setContributor]=useState(false);
 useEffect(()=>{let active=true;const db=createClient();void(async()=>{
  try{
   const [legacy,editorial,submissions]=await Promise.all([
    db.from("qibla_pages").select("id,title,template_type,hero_media_path,section_one,created_at").eq("published",true).order("created_at",{ascending:false}).limit(60),
    db.from("qibla_articles").select("id,title,subtitle,body,cover_url,published_at").eq("status","published").order("published_at",{ascending:false}).limit(60),
    db.from("qibla_submissions").select("published_page_id,kind").eq("status","published")
   ]);
   if(!active)return;
   const kinds=new Map((submissions.data??[]).map(p=>[p.published_page_id,p.kind]));
   const items:Story[]=[
    ...(legacy.data??[]).map(p=>({id:p.id,title:p.title,description:p.section_one?.text??"",cover:p.hero_media_path&&!String(p.template_type).includes("video")?p.hero_media_path:null,date:p.created_at??"",kind:(kinds.get(p.id)==="newsletter"||(!kinds.has(p.id)&&String(p.template_type??"").toLowerCase().includes("newsletter")))?"news" as const:"features" as const,href:"/qibla/newsroom/"+encodeURIComponent(p.id)})),
    ...(editorial.data??[]).map(p=>({id:p.id,title:p.title,description:p.subtitle||p.body||"",cover:p.cover_url||null,date:p.published_at??"",kind:kinds.get(p.id)==="newsletter"?"news" as const:"features" as const,href:"/qibla/newsroom/"+encodeURIComponent(p.id)}))
   ];
   const unique=new Map(items.map(s=>[s.id,s]));
   setStories([feature,...Array.from(unique.values()).sort((a,b)=>b.date.localeCompare(a.date))]);
   // Older deployments publish through qibla_pages; qibla_articles is an optional compatibility source.
   const optionalEditorialMissing=editorial.error?.code==="PGRST205"||editorial.error?.code==="42P01";
   if(legacy.error||(editorial.error&&!optionalEditorialMissing))setError("Some archived stories are temporarily unavailable.");
  }catch{if(active)setError("The archive is temporarily unavailable.");}finally{if(active)setLoading(false)}
 })();return()=>{active=false}},[]);
 useEffect(()=>{let active=true;const db=createClient();void(async()=>{try{const {data:{user}}=await db.auth.getUser();if(!user)return;const [staff,superAdmin,legacyAdmin]=await Promise.all([db.from("qibla_staff").select("role").eq("user_id",user.id).maybeSingle(),db.rpc("qibla_is_superadmin"),db.rpc("qibla_is_admin")]);if(active)setContributor(Boolean(staff.data?.role||superAdmin.data===true||legacyAdmin.data===true))}catch{}})();return()=>{active=false}},[]);
 const visible=useMemo(()=>stories.filter(s=>(filter==="All stories"||(filter==="News"?s.kind==="news":s.kind==="features"))&&(s.title+" "+s.description).toLowerCase().includes(query.trim().toLowerCase())&&matchesNewsTopic(s,topic)),[stories,filter,query,topic]);
 const [lead,...rest]=visible;
 const featured=visible.slice(0,5);
 const storyKey=visible.map(s=>s.id).join("|");
 const [browseAll,setBrowseAll]=useState(false);
 const [searchFocus,setSearchFocus]=useState(false),[searchTouch,setSearchTouch]=useState(false);
 const interactionPaused=searchFocus||searchTouch;
 const renderFeature=(s:Story)=> <div className={styles.feature}><div className={styles.featureVisual}><Visual story={s} eager/></div><div className={styles.featureCopy}><span className={styles.kicker}>{s.launch?"TOP STORY · TECHNOLOGY":s.kind==="news"?"NEWS REPORT":"FEATURE STORY"}</span><h2>{s.title}</h2><p>{s.description.slice(0,180)}</p><div className={styles.meta}><span>{formatDate(s.date)}</span><span>1News Editorial</span></div><span className={styles.readButton}>Read full story <StoryArrow/></span></div></div>;
 const renderCard=(s:Story,eager=true)=><div className={styles.card}><div className={styles.cardVisual}><Visual story={s} eager={eager}/></div><div className={styles.cardCopy}><span className={styles.kicker}>{s.kind==="news"?"NEWS":"FEATURE"} · {formatDate(s.date)}</span><h3>{s.title}</h3><p>{s.description.slice(0,150)}</p><span className={styles.cardLink}>Read story <StoryArrow/></span></div></div>;
 return <main className={styles.root}>
 <header className={styles.top}><div className={styles.topInner}><Link href="/" className={styles.parent}><StoryArrow direction="left"/> 1Muslim</Link><Link href="/qibla/newsroom" className={styles.logo} aria-label="1News home"><NewsLogo size={176}/></Link><Link className={styles.contribute} href={contributor?"/qibla/studio":"/qibla/newsroom/apply"}>{contributor?"Editorial studio":"Contribute"} <StoryArrow/></Link></div></header>
 <div className={styles.shell}>
 <div className={styles.edition}><span><b className={styles.signal}/> THE 1MUSLIM EDITORIAL DESK</span><span>NEWS · CONTEXT · PERSPECTIVE</span></div>
 <section className={styles.intro}><div><p className={styles.kicker}>THE WORLD, IN PERSPECTIVE.</p><h1>Stay informed.<br/><em>Think deeper.</em></h1></div><p>Reporting and thoughtful perspectives on technology, global affairs, faith and the communities shaping our world.</p></section>
 {lead?<StoryCarousel key={"feature:"+storyKey} label="Featured stories" direction="horizontal" items={featured} interactionPaused={interactionPaused} render={renderFeature}/>:<p role="status" className={styles.notice}>No stories match your search. Try another keyword or category.</p>}
 <div className={styles.lower}><section aria-label="More stories" className={styles.more}><div className={styles.sectionHead}><h2>More from One Muslim News</h2><span>{rest.length} {rest.length===1?"story":"stories"}</span></div>
 <div onFocusCapture={()=>setSearchFocus(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setSearchFocus(false)}} onPointerDown={()=>setSearchTouch(true)} onPointerUp={()=>setSearchTouch(false)} onPointerCancel={()=>setSearchTouch(false)} onLostPointerCapture={()=>setSearchTouch(false)}>
 <NewsroomSearch value={query} onChange={setQuery}/>
 <nav aria-label="Story categories" className={styles.filters}>{filters.map(f=><button key={f} type="button" aria-pressed={f===filter} onClick={()=>setFilter(f)}>{f}</button>)}</nav>
 <nav aria-label="Article topics" className={styles.filters}>{newsTopics.map(t=><button key={t} type="button" aria-pressed={t===topic} onClick={()=>setTopic(t)}>{t}</button>)}</nav></div>
 {loading&&<p role="status" className={styles.notice}>Loading published stories…</p>}{error&&<p role="status" className={styles.notice}>{error}</p>}
 {rest.length>0&&<><StoryCarousel key={"gallery:"+storyKey} label="More stories gallery" direction="vertical" items={rest} interactionPaused={interactionPaused||browseAll} render={renderCard}/>
 <button className={styles.browse} type="button" aria-expanded={browseAll} onClick={()=>setBrowseAll(v=>!v)}>{browseAll?"Hide story list":"Browse all matching stories"} <StoryArrow direction={browseAll?"up":"down"}/></button>
 {browseAll&&<div className={styles.cards}>{visible.map(s=><Link className={styles.storyAnchor} key={s.id} href={s.href}>{renderCard(s,false)}</Link>)}</div>}</>}
 {!loading&&!rest.length&&lead&&<p className={styles.notice}>Explore more categories or check back for new published stories.</p>}
 </section><aside className={styles.rail}><span className={styles.kicker}>OUR STANDARD</span><h2>Evidence before speculation.</h2><p>We distinguish reported claims from established facts, respect privacy and link to reporting sources where available.</p><Link href="/qibla/newsroom/about">About the editorial desk <StoryArrow/></Link><Link href="/qibla/newsletters">Newsletter archive <StoryArrow/></Link><Link href={contributor?"/qibla/studio":"/qibla/newsroom/apply"}>Write for 1News <StoryArrow/></Link></aside></div>
 <footer className={styles.footer}><Link href="/qibla/newsroom" className={styles.logo}><NewsLogo size={176}/></Link><span>A publication of 1Muslim</span><Link href="/">Return to 1Muslim <StoryArrow/></Link></footer>
 </div></main>
}
