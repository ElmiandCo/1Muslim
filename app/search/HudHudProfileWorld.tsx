"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {homeProfileDestination,rememberHomeProfile,readHomeProfileSnapshot,wantsHomeProfile} from "../lib/home-profile-navigation";
import {createClient} from "../../utils/supabase/client";

type WorldTile={id:string;title:string;subtitle:string;art?:string;glyph?:string;href?:string;analytics?:boolean;action?:"shop"|"game"};
// First-party artwork only. Static subtitles deliberately avoid fabricated activity or counts.
// First-party destinations and the same Home shop/game launchers.
const WORLD:ReadonlyArray<WorldTile>=[
 {id:"messages",title:"Messages",subtitle:"Your conversations",art:"/assets/hudhud-messages.PNG",glyph:"message",href:"/messages"},
 {id:"notifications",title:"Notifications",subtitle:"Your latest activity",glyph:"bell",href:"/notifications"},
 {id:"deepwatch",title:"DeepWatch",subtitle:"Watch & discover",art:"/assets/deepwatch-icon-2.PNG",glyph:"play",href:"/deepwatch"},
 {id:"quran",title:"Qur’an Analytics",subtitle:"Your reading journey",art:"/assets/HudHud-Quran.png",glyph:"chart",analytics:true},
 {id:"shop",title:"Shop",subtitle:"Explore products",glyph:"bag",action:"shop"},
 {id:"prayer",title:"Prayer & Qibla",subtitle:"Prayer times & direction",art:"/assets/decorations/background-mosque-day.PNG",glyph:"compass",href:"/widget-tools/prayer"},
 {id:"regions",title:"Regions",subtitle:"Explore the Ummah",art:"/maps/ummah-world-light.svg",glyph:"globe",href:"/profile?section=muslimeen&filter=regions"},
 {id:"game",title:"Game World",subtitle:"Play, learn & grow",glyph:"game",action:"game"}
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
function WorldCard({tile,onOpenAnalytics,onOpenShop,onOpenGame,memberId}:{tile:WorldTile;onOpenAnalytics:()=>void;onOpenShop:()=>void;onOpenGame:()=>void;memberId:string}){
 const content=<><WorldArtwork tile={tile}/><div className="hhWorldCaption"><strong>{tile.title}</strong><small>{tile.subtitle}</small>{(tile.href||tile.analytics||tile.action)&&<span aria-hidden="true">›</span>}</div></>;
 if(tile.href)return <Link href={homeProfileDestination(tile.href)} onClick={()=>rememberHomeProfile(memberId)} className="hhWorldTile" data-tile={tile.id}>{content}</Link>;
 if(tile.action)return <button type="button" className="hhWorldTile" data-tile={tile.id} onClick={tile.action==="shop"?onOpenShop:onOpenGame}>{content}</button>;
 if(tile.analytics)return <button type="button" className="hhWorldTile" data-tile={tile.id} onClick={onOpenAnalytics}>{content}</button>;
 return <article className="hhWorldTile" data-tile={tile.id}>{content}</article>;
}
type PostRow={id:string;body:string|null;created_at:string};
type PreviewPost=PostRow&{thumbnail?:string;kind:"legacy"|"pulse";title?:string|null};
type PreviewState={owner:string;status:"loading"|"ready"|"error";posts:PreviewPost[]};
type MediaRow={post_id:string;storage_path:string|null};
function PostCard({post,onAsk,removing,busy}:{post:PreviewPost;onAsk:()=>void;removing:boolean;busy:boolean}){
 const [broken,setBroken]=useState(false);
 const title=post.title?.trim()||post.body?.trim()||"View your post";
 const image=post.thumbnail&&!broken;
 const date=new Date(post.created_at);
 return <div className="hhMyPostSlot" data-removing={removing?"true":"false"}><Link href={post.kind==="pulse"?"/pulse?post="+encodeURIComponent(post.id):"/posts/"+encodeURIComponent(post.id)} className="hhMyPost">
  <div className={"hhMyPostArt"+(image?" hhMyPostHasImage":"")}>
   {image?<img src={post.thumbnail} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setBroken(true)}/>:<span aria-hidden="true">✦</span>}
  </div>
  <div className="hhMyPostCaption"><strong>{title}</strong>{!Number.isNaN(date.getTime())&&<time dateTime={post.created_at}>{date.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}</time>}</div>
 </Link><button type="button" className="hhMyPostRemove" onClick={onAsk} disabled={busy||removing} aria-label={"Delete "+title.slice(0,70)} title="Delete post">×</button></div>;
}
export default function HudHudProfileWorld({memberId,onOpenAnalytics,onOpenShop,onOpenGame}:{memberId:string;onOpenAnalytics:()=>void;onOpenShop:()=>void;onOpenGame:()=>void}){
 const [expanded,setExpanded]=useState(false);
 const [ask,setAsk]=useState<PreviewPost|null>(null),[removing,setRemoving]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const pending=useRef(false),mounted=useRef(true),timer=useRef<number|undefined>(undefined);
 const postRail=useRef<HTMLDivElement>(null),restorePostX=useRef<number|null>(null);
 useEffect(()=>{mounted.current=true;const snapshot=wantsHomeProfile()?readHomeProfileSnapshot(memberId):null;if(snapshot){setExpanded(snapshot.expanded);restorePostX.current=snapshot.positions?.[3]?.[0]??0}return()=>{mounted.current=false;if(timer.current!==undefined)clearTimeout(timer.current)}},[memberId]);
 const [state,setState]=useState<PreviewState>({owner:memberId,status:"loading",posts:[]});
 useEffect(()=>{if(state.status!=="ready"||restorePostX.current===null||!postRail.current)return;postRail.current.scrollLeft=restorePostX.current;restorePostX.current=null},[state.status]);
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
    const [result,pulse]=await Promise.all([db.from("posts").select("id,body,created_at").eq("user_id",memberId).order("created_at",{ascending:false}).limit(12),db.from("ummah_feed_posts").select("id,body,created_at,pulse_title").eq("author_id",memberId).eq("post_type","pulse").order("created_at",{ascending:false}).limit(12)]);
    if(!active)return;
    if(result.error||pulse.error)throw result.error||pulse.error;
    const posts:PreviewPost[]=[...(result.data||[]).map(p=>({...p,kind:"legacy" as const})),...(pulse.data||[]).map(p=>({id:p.id,body:p.body,created_at:p.created_at,title:p.pulse_title,kind:"pulse" as const}))].sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,12);
    setState({owner:memberId,status:"ready",posts});
    if(!posts.length)return;
    const [attachments,pulseAttachments]=await Promise.all([db.from("post_media").select("post_id,storage_path").eq("user_id",memberId).in("post_id",posts.filter(p=>p.kind==="legacy").map(post=>post.id)).like("mime_type","image/%").order("created_at",{ascending:true}).limit(48),db.from("post_media").select("community_post_id,storage_path").eq("user_id",memberId).in("community_post_id",posts.filter(p=>p.kind==="pulse").map(post=>post.id)).like("mime_type","image/%").order("created_at",{ascending:true}).limit(48)]);
    if(!active)return;
    const firstByPost=new Map<string,string>();
    for(const file of (attachments.data||[]) as MediaRow[]){
     if(file.storage_path&&!firstByPost.has(file.post_id))firstByPost.set(file.post_id,file.storage_path);
    }
    for(const file of pulseAttachments.data||[]){if(file.community_post_id&&file.storage_path&&!firstByPost.has(file.community_post_id))firstByPost.set(file.community_post_id,file.storage_path)}
    const paths=[...new Set(firstByPost.values())];
    if(!paths.length)return;
    const signed=await db.storage.from("community-media").createSignedUrls(paths,600);
    if(!active||signed.error)return;
    const urls=new Map((signed.data||[]).flatMap(item=>item.path&&item.signedUrl?[[item.path,item.signedUrl] as const]:[]));
    setState(previous=>previous.owner!==memberId?previous:{...previous,posts:previous.posts.map(post=>({...post,thumbnail:urls.get(firstByPost.get(post.id)||"")}))});
   }catch{
    if(active)setState(previous=>previous.owner===memberId&&previous.status==="ready"?previous:{owner:memberId,status:"error",posts:[]});
   }
  })();
  return()=>{active=false;subscription.unsubscribe();};
 },[memberId]);
 const remove=async()=>{
  if(!ask||pending.current)return;
  const target=ask;pending.current=true;setBusy(true);setNotice("");
  try{
   const db=createClient();const {data:{user}}=await db.auth.getUser();
   if(user?.id!==memberId)throw Error("Please sign in as the post owner.");
   const response=await fetch(target.kind==="pulse"?"/api/community-posts":"/api/moderation",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify(target.kind==="pulse"?{id:target.id}:{targetType:"post",targetId:target.id,confirmation:"DELETE"})});
   const result=await response.json().catch(()=>null);
   if(!response.ok||result?.ok!==true)throw Error(result?.error||"Could not delete this post.");
   if(!mounted.current)return;
   setAsk(null);setRemoving(target.id);setNotice("Post deleted.");
   window.dispatchEvent(new CustomEvent("1muslim:home-profile-post-deleted",{detail:{owner:memberId,id:target.id,kind:target.kind}}));
   const finish=()=>{if(!mounted.current)return;setState(old=>old.owner===memberId?{...old,posts:old.posts.filter(p=>p.id!==target.id)}:old);setRemoving("");pending.current=false;setBusy(false)};
   if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)finish();else timer.current=window.setTimeout(finish,260);
  }catch(e){if(mounted.current){setNotice(e instanceof Error?e.message:"Could not delete this post.");setAsk(null);setBusy(false)}pending.current=false}
 };
 const current=state.owner===memberId?state:{status:"loading",posts:[]};
 return <>
  <section className="hhWorldSection" aria-label="Your World">
   <div className="hhWorldHead"><h2>Your World</h2><button type="button" aria-expanded={expanded} onClick={()=>setExpanded(value=>!value)}>{expanded?"Show less":"Show all"} <span aria-hidden="true">›</span></button></div>
   <div className={"hhWorldRail"+(expanded?" hhWorldExpanded":"")} tabIndex={0} role="region" aria-label="Explore your apps">
    {WORLD.map(tile=><WorldCard key={tile.id} tile={tile} onOpenAnalytics={onOpenAnalytics} onOpenShop={onOpenShop} onOpenGame={onOpenGame} memberId={memberId}/>)}
   </div>
  </section>
  <section className="hhMyPosts" aria-label="My Posts">
   <div className="hhWorldHead"><h2>My Posts</h2><Link href="/profile?section=posts">View all <span aria-hidden="true">›</span></Link></div>
   {notice&&<p className="hhPostNotice" role="status">{notice}</p>}
   {ask&&<div className="hhPostConfirm" role="alertdialog" aria-label="Confirm post deletion"><span>Delete this post?</span><button type="button" disabled={busy} onClick={()=>setAsk(null)}>No</button><button type="button" disabled={busy} onClick={()=>void remove()}>{busy?"Deleting…":"Yes"}</button></div>}
   {current.posts.length?<div ref={postRail} className="hhMyPostRail" tabIndex={0} role="region" aria-label="Your latest posts">{current.posts.map(post=><PostCard key={post.kind+":"+post.id} post={post} onAsk={()=>{setAsk(post);setNotice("")}} removing={removing===post.id} busy={busy||!!ask}/>)}</div>:
    current.status==="loading"?<p role="status" className="hhMyPostEmpty">Loading your posts…</p>:
    current.status==="error"?<p role="status" className="hhMyPostEmpty">Posts are unavailable right now. <Link href="/profile?section=posts">Open your posts</Link></p>:
    <div className="hhMyPostEmpty"><strong>Create your first post</strong><p>Share something meaningful with the community.</p><Link href="/create">＋ Create a post</Link></div>}
  </section>
 </>;
}
