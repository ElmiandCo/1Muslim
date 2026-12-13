"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {cleanPulseTags,pulseGradient,pulseTags} from "../lib/pulse";

type WorldTile={id:string;title:string;subtitle:string;art?:string;glyph?:string;href?:string;analytics?:boolean};
// First-party artwork only. Static subtitles deliberately avoid fabricated activity or counts.
// Shop, Regions and Game World are preview-only until their in-place destinations are coordinated.
const WORLD:ReadonlyArray<WorldTile>=[
 {id:"messages",title:"Messages",subtitle:"Your conversations",art:"/assets/hudhud-messages.PNG",glyph:"message",href:"/messages"},
 {id:"notifications",title:"Notifications",subtitle:"Your latest activity",glyph:"bell",href:"/notifications"},
 {id:"deepwatch",title:"DeepWatch",subtitle:"Watch & discover",art:"/assets/deepwatch-icon-2.PNG",glyph:"play",href:"/deepwatch"},
 {id:"quran",title:"Qur’an Analytics",subtitle:"Your reading journey",art:"/assets/HudHud-Quran.png",glyph:"chart",analytics:true},
 {id:"shop",title:"Shop",subtitle:"Explore products",glyph:"bag"},
 {id:"prayer",title:"Prayer & Qibla",subtitle:"Prayer times & direction",art:"/assets/decorations/background-mosque-day.PNG",glyph:"compass",href:"/widget-tools/prayer"},
 {id:"regions",title:"Regions",subtitle:"Explore the Ummah",glyph:"globe"},
 {id:"game",title:"Game World",subtitle:"Play, learn & grow",glyph:"game"}
];

function WorldGlyph({name}:{name:string}){
 const shapes:Record<string,React.ReactNode>={
  message:<><path d="M5 8h38v25H23l-9 8v-8H5z"/><path d="m5 9 19 15L43 9"/></>,
  bell:<><path d="M9 33h30l-5-7V17a10 10 0 0 0-20 0v9zM20 39a4 4 0 0 0 8 0"/><path d="M24 5V2M7 10 3 7M41 10l4-3"/></>,
  play:<><rect x="4" y="7" width="40" height="31" rx="5"/><path d="m20 15 12 8-12 8zM17 44h14"/></>,
  chart:<><path d="M6 42V6M6 42h37M13 36V25h7v11M24 36V17h7v19M35 36V9h7v27"/></>,
  bag:<><path d="M9 16h30l4 28H5zM16 16V12a8 8 0 0 1 16 0v4"/><path d="M30 25a7 7 0 1 0 2 10 8 8 0 0 1-2-10Z"/></>,
  compass:<><circle cx="24" cy="24" r="20"/><path d="m32 15-5 13-12 5 5-13zM24 4v5M44 24h-5M24 44v-5M4 24h5"/></>,
  globe:<><circle cx="24" cy="24" r="20"/><ellipse cx="24" cy="24" rx="10" ry="20"/><path d="M4 24h40M8 13h32M8 35h32"/></>,
  game:<><path d="M15 11h18c8 0 13 21 11 25-2 5-8 3-16-5h-8C12 39 6 41 4 36 2 32 7 11 15 11Z"/><path d="M14 18v10M9 23h10"/><circle cx="32" cy="20" r="1.5"/><circle cx="38" cy="25" r="1.5"/></>
 };
 return <svg className="hhWorldGlyph" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;
}

function WorldArtwork({tile}:{tile:WorldTile}){
 const [failed,setFailed]=useState(false);
 return <div className="hhWorldArt" aria-hidden="true">
  <WorldGlyph name={tile.glyph||"chart"}/>
  {tile.art&&!failed&&<img src={tile.art} alt="" loading="lazy" decoding="async" onError={()=>setFailed(true)}/>}
 </div>;
}
function WorldCard({tile,onOpenAnalytics}:{tile:WorldTile;onOpenAnalytics:()=>void}){
 const content=<><WorldArtwork tile={tile}/><div className="hhWorldCaption"><strong>{tile.title}</strong><small>{tile.subtitle}</small>{(tile.href||tile.analytics)&&<span aria-hidden="true">›</span>}</div></>;
 if(tile.href)return <Link href={tile.href} className="hhWorldTile" data-tile={tile.id}>{content}</Link>;
 if(tile.analytics)return <button type="button" className="hhWorldTile" data-tile={tile.id} onClick={onOpenAnalytics}>{content}</button>;
 return <article className="hhWorldTile" data-tile={tile.id}>{content}</article>;
}
type PostRow={id:string;body:string|null;created_at:string;post_type?:"pulse"|"community"|null;pulse_title?:string|null;pulse_tags?:string[]|null};
type PreviewPost=PostRow&{thumbnail?:string};
type PreviewState={owner:string;status:"loading"|"ready"|"error";posts:PreviewPost[]};
type MediaRow={post_id:string;storage_path:string|null};
function PostCard({post}:{post:PreviewPost}){
 const [broken,setBroken]=useState(false);
 const body=(post.body||"").replace(/\\r\\n|\\n/g,"\n").trim();
 const isPulse=post.post_type==="pulse";
 const title=(isPulse?post.pulse_title?.trim():"")||body.split(/\r?\n/).find(line=>line.trim())?.trim()||"View your post";
 const image=post.thumbnail&&!broken;
 const date=new Date(post.created_at);
 const art=isPulse?pulseGradient(cleanPulseTags(post.pulse_tags)[0]||pulseTags(body)[0]):undefined;
 return <Link href={(isPulse?"/pulse?post=":"/posts/")+encodeURIComponent(post.id)} className="hhMyPost">
  <div className={"hhMyPostArt"+(image?" hhMyPostHasImage":"")} style={art?{background:art}:undefined} aria-hidden="true">
   {image&&<img src={post.thumbnail} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setBroken(true)}/>}
  </div>
  <div className="hhMyPostCaption"><strong>{title}</strong><div className="hhMyPostMeta"><span>{isPulse?"PuLsE":"Post"}</span>{!Number.isNaN(date.getTime())&&<time dateTime={post.created_at}>{date.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}</time>}</div></div>
 </Link>;
}
export default function HudHudProfileWorld({memberId,onOpenAnalytics}:{memberId:string;onOpenAnalytics:()=>void}){
 const [expanded,setExpanded]=useState(false);
 const [state,setState]=useState<PreviewState>({owner:memberId,status:"loading",posts:[]});
 useEffect(()=>{
  const db=createClient();let active=true;
  setState({owner:memberId,status:"loading",posts:[]});
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
   if(event!=="INITIAL_SESSION"&&session?.user.id!==memberId){active=false;setState({owner:memberId,status:"error",posts:[]});}
  });
  void(async()=>{
   try{
    const {data:{user},error:authError}=await db.auth.getUser();
    if(!active)return;
    if(authError||user?.id!==memberId){setState({owner:memberId,status:"error",posts:[]});return;}
    // Preserve legacy reads if the PuLsE schema has not reached this environment.
    const typed=await db.from("posts").select("id,body,created_at,post_type,pulse_title,pulse_tags").eq("user_id",memberId).order("created_at",{ascending:false}).limit(3);
    if(!active)return;
    let posts:PostRow[];
    if(typed.error){
     if(!["42703","PGRST204"].includes(typed.error.code))throw typed.error;
     const result=await db.from("posts").select("id,body,created_at").eq("user_id",memberId).order("created_at",{ascending:false}).limit(3);
     if(!active)return;
     if(result.error)throw result.error;
     posts=(result.data||[]) as PostRow[];
    }else posts=(typed.data||[]) as PostRow[];
    setState({owner:memberId,status:"ready",posts});
    if(!posts.length)return;
    const attachments=await db.from("post_media").select("post_id,storage_path").eq("user_id",memberId).in("post_id",posts.map(post=>post.id)).like("mime_type","image/%").order("created_at",{ascending:true}).limit(24);
    if(!active||attachments.error)return;
    const firstByPost=new Map<string,string>();
    for(const file of (attachments.data||[]) as MediaRow[]){
     if(file.storage_path&&!firstByPost.has(file.post_id))firstByPost.set(file.post_id,file.storage_path);
    }
    const paths=[...new Set(firstByPost.values())];
    if(!paths.length)return;
    const signed=await db.storage.from("community-media").createSignedUrls(paths,600);
    if(!active||signed.error)return;
    const urls=new Map((signed.data||[]).flatMap(item=>item.path&&item.signedUrl?[[item.path,item.signedUrl] as const]:[]));
    setState({owner:memberId,status:"ready",posts:posts.map(post=>({...post,thumbnail:urls.get(firstByPost.get(post.id)||"")}))});
   }catch{
    if(active)setState(previous=>previous.owner===memberId&&previous.status==="ready"?previous:{owner:memberId,status:"error",posts:[]});
   }
  })();
  return()=>{active=false;subscription.unsubscribe();};
 },[memberId]);
 const current=state.owner===memberId?state:{status:"loading",posts:[]};
 return <>
  <section className="hhMyPosts" aria-label="Recent posts">
   <div className="hhWorldHead"><h2>Recent posts</h2><Link href="/profile?section=posts">View all <span aria-hidden="true">›</span></Link></div>
   {current.posts.length?<div className="hhMyPostRail" role="region" aria-label="Your latest posts">{current.posts.map(post=><PostCard key={post.id} post={post}/>)}</div>:
    current.status==="loading"?<p role="status" className="hhMyPostEmpty">Loading your posts…</p>:
    current.status==="error"?<p role="status" className="hhMyPostEmpty">Posts are unavailable right now. <Link href="/profile?section=posts">Open your posts</Link></p>:
    <div className="hhMyPostEmpty"><strong>Create your first post</strong><p>Share something meaningful with the community.</p><Link href="/create">＋ Create a post</Link></div>}
  </section>
  <details className="hhWorldDisclosure"><summary>Your World <span aria-hidden="true">›</span></summary>
  <section className="hhWorldSection" aria-label="Your World">
   <div className="hhWorldHead"><h2>Your World</h2><button type="button" aria-expanded={expanded} onClick={()=>setExpanded(value=>!value)}>{expanded?"Show less":"Show all"} <span aria-hidden="true">›</span></button></div>
   <div className={"hhWorldRail"+(expanded?" hhWorldExpanded":"")} tabIndex={0} role="region" aria-label="Explore your apps">
    {WORLD.map(tile=><WorldCard key={tile.id} tile={tile} onOpenAnalytics={onOpenAnalytics}/>)}
   </div>
  </section>
  </details>
 </>;
}
