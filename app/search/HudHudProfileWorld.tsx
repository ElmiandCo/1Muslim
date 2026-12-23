"use client";
import Link from "next/link";
import OneShopLogo from "../components/OneShopLogo";
import {useEffect,useRef,useState} from "react";
import {homeProfileDestination,rememberHomeProfile,readHomeProfileSnapshot,wantsHomeProfile} from "../lib/home-profile-navigation";
import {createClient} from "../../utils/supabase/client";
import {cleanPulseTags,pulseGradient,pulseTags} from "../lib/pulse";
import {profileVerificationChecklist} from "../lib/profile-verification-checklist";

type WorldTile={id:string;title:string;subtitle:string;art?:string;glyph?:string;href?:string;analytics?:boolean;action?:"game"};
// Compact first-party launcher; static labels never imply fabricated activity.
const WORLD:ReadonlyArray<WorldTile>=[
 {id:"messages",title:"Messages",subtitle:"Conversations",glyph:"message",href:"/messages"},
 {id:"notifications",title:"Notifications",subtitle:"Latest activity",glyph:"bell",href:"/notifications"},
 {id:"deepwatch",title:"DeepWatch",subtitle:"Watch & discover",glyph:"play",href:"/deepwatch"},
 {id:"shop",title:"1Shop",subtitle:"Books & essentials",glyph:"bag",href:"/shop"},
 {id:"prayer",title:"Prayer & Qibla",subtitle:"Times & direction",glyph:"compass",href:"/widget-tools/prayer"},
 {id:"regions",title:"Regions",subtitle:"Explore the Ummah",glyph:"globe",href:"/profile?section=muslimeen&filter=regions"},
 {id:"quran",title:"Qur’an Analytics",subtitle:"Reading journey",glyph:"chart",analytics:true},
 {id:"game",title:"Game World",subtitle:"Play & learn",glyph:"game",action:"game"}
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
  {tile.id==="shop"?<span className="hhWorldShopLogo"><OneShopLogo size={56} decorative/></span>:<WorldGlyph name={tile.glyph||"chart"}/>}
  {tile.art&&!failed&&<img src={tile.art} alt="" loading="lazy" decoding="async" onError={()=>setFailed(true)}/>}
 </div>;
}
function WorldCard({tile,onOpenAnalytics,onOpenGame,memberId}:{tile:WorldTile;onOpenAnalytics:()=>void;onOpenGame:()=>void;memberId:string}){
 const content=<><WorldArtwork tile={tile}/><div className="hhWorldCaption"><strong>{tile.title}</strong><small>{tile.subtitle}</small>{(tile.href||tile.analytics||tile.action)&&<span aria-hidden="true">›</span>}</div></>;
 if(tile.href)return <Link href={homeProfileDestination(tile.href)} onClick={()=>rememberHomeProfile(memberId)} className="hhWorldTile" data-tile={tile.id}>{content}</Link>;
 if(tile.action==="game")return <button type="button" className="hhWorldTile" data-tile={tile.id} onClick={onOpenGame}>{content}</button>;
 if(tile.analytics)return <button type="button" className="hhWorldTile" data-tile={tile.id} onClick={onOpenAnalytics}>{content}</button>;
 return <article className="hhWorldTile" data-tile={tile.id}>{content}</article>;
}
type PostRow={id:string;body:string|null;created_at:string;post_type?:"pulse"|"community"|null;pulse_title?:string|null;pulse_tags?:string[]|null};
type PreviewPost=PostRow&{thumbnail?:string;community?:boolean;origin?:"legacy"|"feed"};
type PreviewState={owner:string;status:"loading"|"ready"|"error";posts:PreviewPost[];suggestVerification?:boolean};
type MediaRow={post_id:string;storage_path:string|null};
type PulseSuggestion={id:string;title:string;detail:string;label:string;href:string;glyph:string};
const LEARNING:PulseSuggestion[]=[
 {id:"space",title:"Explore the universe",detail:"Discover how galaxies form.",label:"Learn with HudHud",href:"/search?q="+encodeURIComponent("How do galaxies form?"),glyph:"globe"},
 {id:"nature",title:"Discover nature",detail:"Learn how forests support life.",label:"Learn with HudHud",href:"/search?q="+encodeURIComponent("How do forests support life?"),glyph:"globe"},
 {id:"animals",title:"The animal kingdom",detail:"Discover how animals communicate.",label:"Learn with HudHud",href:"/search?q="+encodeURIComponent("How do animals communicate?"),glyph:"globe"},
 {id:"science",title:"A moment of science",detail:"Find out how light travels.",label:"Learn with HudHud",href:"/search?q="+encodeURIComponent("How does light travel?"),glyph:"chart"}
];
const SUGGESTIONS:PulseSuggestion[]=[
 {id:"messages",title:"Check your messages",detail:"Open your private conversations.",label:"Messenger",href:"/messages",glyph:"message"},
 {id:"deepwatch",title:"Discover something to watch",detail:"Explore movies, series and more in DeepWatch.",label:"DeepWatch",href:"/deepwatch",glyph:"play"},
 {id:"search",title:"Keep exploring",detail:"Return to HudHud and your search experience.",label:"Search",href:"/search",glyph:"globe"},
 ...(process.env.NEXT_PUBLIC_HUDHUD_CREATOR_STUDIO==="true"?[{id:"stories",title:"Create your own AI story",detail:"Explore AI characters, portraits and stories.",label:"Stories by HudHud",href:"/stories",glyph:"chart"}]:[]),
 ...LEARNING
];
function ExpandButton({open,onClick,title}:{open:boolean;onClick:()=>void;title:string}){
 return <button type="button" className="hhPulseChevron" aria-label={(open?"Collapse ":"Expand ")+title} aria-expanded={open} onClick={onClick}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>;
}
function SuggestionCard({item,open,onToggle,onOpenVerification}:{item:PulseSuggestion;open:boolean;onToggle:()=>void;onOpenVerification:()=>void}){
 const verification=item.id==="profile";
 const contents=<><div className="hhMyPostArt hhPulseIcon"><WorldGlyph name={item.glyph}/></div><div className="hhMyPostCaption"><strong>{item.title}</strong><div className="hhMyPostMeta"><span>{item.label}</span></div></div></>;
 return <article className="hhPulseRow">{verification?<button type="button" className="hhMyPost hhPulseCompact" style={{background:"none",border:0,color:"inherit",font:"inherit",textAlign:"left",width:"100%",cursor:"pointer"}} onClick={onOpenVerification}>{contents}</button>:<Link href={item.href} className="hhMyPost hhPulseCompact">{contents}</Link>}<ExpandButton open={open} onClick={onToggle} title={item.title}/>{open&&<div className="hhPulseDetail">{item.detail} {verification?<button type="button" className="hhPulseNext" onClick={onOpenVerification}>Open checklist</button>:<Link href={item.href}>Open</Link>}</div>}</article>;
}
function PostCard({post,open,onToggle,onAsk,removing,busy}:{post:PreviewPost;open:boolean;onToggle:()=>void;onAsk:()=>void;removing:boolean;busy:boolean}){
 const [broken,setBroken]=useState(false);
 const [engagement,setEngagement]=useState<{likes:number|null;comments:number|null}|null>(null);
 useEffect(()=>{if(!open)return;let live=true;const db=createClient();void Promise.all([
  db.from(post.post_type==="pulse"?"ummah_post_reactions":"post_likes").select("*",{count:"exact",head:true}).eq("post_id",post.id).match(post.post_type==="pulse"?{kind:"like"}:{}),
  db.from(post.post_type==="pulse"?"ummah_post_comments":"comments").select("*",{count:"exact",head:true}).eq("post_id",post.id)
 ]).then(([likes,comments])=>{if(live)setEngagement({likes:likes.error?null:likes.count,comments:comments.error?null:comments.count})}).catch(()=>{});return()=>{live=false}},[open,post.id,post.post_type]);
 const body=(post.body||"").replace(/\\r\\n|\\n/g,"\n").trim();
 const isPulse=post.post_type==="pulse";
 const title=(isPulse?post.pulse_title?.trim():"")||body.split(/\r?\n/).find(line=>line.trim())?.trim()||"View post";
 const image=post.thumbnail&&!broken;
 const date=new Date(post.created_at);
 const art=isPulse?pulseGradient(cleanPulseTags(post.pulse_tags)[0]||pulseTags(body)[0]):undefined;
 const href=(isPulse?"/pulse?post=":"/posts/")+encodeURIComponent(post.id);
 return <article className="hhPulseRow" data-removing={removing?"true":"false"}><Link href={href} className="hhMyPost hhPulseCompact">
  <div className={"hhMyPostArt"+(image?" hhMyPostHasImage":"")} style={art?{background:art}:undefined} aria-hidden="true">
   {image&&<img src={post.thumbnail} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setBroken(true)}/>}
  </div>
  <div className="hhMyPostCaption"><strong>{title}</strong><div className="hhMyPostMeta"><span>{post.community?"Community":"Your post"} · {isPulse?"PuLsE":"Post"}</span>{!Number.isNaN(date.getTime())&&<time dateTime={post.created_at}>{date.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}</time>}</div></div>
 </Link><div className="hhPulseRowActions"><ExpandButton open={open} onClick={onToggle} title={title}/>{!post.community&&<button type="button" className="hhMyPostRemove" onClick={onAsk} disabled={busy||removing} aria-label={"Delete "+title.slice(0,70)}>×</button>}</div>{open&&<div className="hhPulseDetail">{body&&<p>{body}</p>}{engagement&&<div>{engagement.likes!==null&&<span>{engagement.likes} likes · </span>}{engagement.comments!==null&&<span>{engagement.comments} comments</span>}</div>}<Link href={href}>Open post</Link></div>}</article>;
}
export default function HudHudProfileWorld({memberId,onOpenAnalytics,onOpenGame,onOpenVerification}:{memberId:string;onOpenAnalytics:()=>void;onOpenGame:()=>void;onOpenVerification:()=>void}){
 const [expanded,setExpanded]=useState(false);
 const [ask,setAsk]=useState<PreviewPost|null>(null),[removing,setRemoving]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const pending=useRef(false),mounted=useRef(true),timer=useRef<number|undefined>(undefined);
 useEffect(()=>{mounted.current=true;const snapshot=wantsHomeProfile()?readHomeProfileSnapshot(memberId):null;if(snapshot)setExpanded(snapshot.expanded);return()=>{mounted.current=false;if(timer.current!==undefined)clearTimeout(timer.current)}},[memberId]);
 const [pulseOpen,setPulseOpen]=useState<string|null>(null);
 const [offset,setOffset]=useState(0);
 const [paused,setPaused]=useState(false);
 const [interacting,setInteracting]=useState(false);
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
    const typed=await db.from("posts").select("id,body,created_at,post_type,pulse_title,pulse_tags").eq("user_id",memberId).order("created_at",{ascending:false}).limit(12);
    if(!active)return;
    let posts:PostRow[];
    if(typed.error){
     if(!["42703","PGRST204"].includes(typed.error.code))throw typed.error;
     const result=await db.from("posts").select("id,body,created_at").eq("user_id",memberId).order("created_at",{ascending:false}).limit(12);
     if(!active)return;
     if(result.error)throw result.error;
     posts=(result.data||[]) as PostRow[];
    }else posts=(typed.data||[]) as PostRow[];
    const pulse=await db.from("ummah_feed_posts").select("id,body,created_at,post_type,pulse_title,pulse_tags").eq("author_id",memberId).eq("post_type","pulse").order("created_at",{ascending:false}).limit(12);
    if(!active)return;
    const pulseRows=(pulse.error?[]:(pulse.data||[])) as PostRow[];
    const own:PreviewPost[]=[...posts.map(post=>({...post,origin:"legacy" as const})),...pulseRows.filter(post=>!posts.some(legacy=>legacy.id===post.id)).map(post=>({...post,origin:"feed" as const}))].sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,12);
    const [follows,profile]=await Promise.all([
     db.from("profile_follows").select("following_id").eq("follower_id",memberId).limit(100),
     db.from("profiles").select("display_name,username,bio,shahada_verified_at").eq("id",memberId).maybeSingle()
    ]);
    if(!active)return;
    const ids=(follows.data||[]).map(row=>row.following_id).filter(id=>id!==memberId);
    let community:PreviewPost[]=[];
    if(ids.length){
     const feed=await db.from("posts").select("id,body,created_at,post_type,pulse_title,pulse_tags").in("user_id",ids).order("created_at",{ascending:false}).limit(6);
     if(!active)return;
     if(!feed.error)community=((feed.data||[]) as PostRow[]).map(post=>({...post,community:true}));
    }
    const suggestVerification=!profile.error&&!!profile.data&&profileVerificationChecklist(profile.data,user).some(item=>!item.complete);
    const mixed:PreviewPost[]=[];
    for(let i=0;i<Math.max(own.length,community.length);i++){if(own[i])mixed.push(own[i]);if(community[i])mixed.push(community[i]);}
    setState({owner:memberId,status:"ready",posts:mixed,suggestVerification});
    if(!own.length)return;
    const legacyIds=own.filter(post=>post.origin==="legacy").map(post=>post.id),pulseIds=own.filter(post=>post.origin==="feed").map(post=>post.id);
    const [attachments,pulseAttachments]=await Promise.all([legacyIds.length?db.from("post_media").select("post_id,storage_path").eq("user_id",memberId).in("post_id",legacyIds).like("mime_type","image/%").order("created_at",{ascending:true}).limit(48):Promise.resolve({data:[],error:null}),pulseIds.length?db.from("post_media").select("community_post_id,storage_path").eq("user_id",memberId).in("community_post_id",pulseIds).like("mime_type","image/%").order("created_at",{ascending:true}).limit(48):Promise.resolve({data:[],error:null})]);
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
    setState(previous=>previous.owner===memberId&&previous.status==="ready"?{...previous,posts:previous.posts.map(post=>({...post,thumbnail:post.community?undefined:urls.get(firstByPost.get(post.id)||"")}))}:previous);
   }catch{
    if(active)setState(previous=>previous.owner===memberId&&previous.status==="ready"?previous:{owner:memberId,status:"error",posts:[]});
   }
  })();
  return()=>{active=false;subscription.unsubscribe();};
 },[memberId]);
 const remove=async()=>{
  if(!ask||ask.community||pending.current)return;
  const target=ask;pending.current=true;setBusy(true);setNotice("");
  try{
   const db=createClient();const {data:{user}}=await db.auth.getUser();
   if(user?.id!==memberId)throw Error("Please sign in as the post owner.");
   const response=await fetch(target.origin==="feed"?"/api/community-posts":"/api/moderation",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify(target.origin==="feed"?{id:target.id}:{targetType:"post",targetId:target.id,confirmation:"DELETE"})});
   const result=await response.json().catch(()=>null);
   if(!response.ok||result?.ok!==true)throw Error(result?.error||"Could not delete this post.");
   if(!mounted.current)return;
   setAsk(null);setRemoving(target.id);setNotice("Post deleted.");setPulseOpen(null);
   window.dispatchEvent(new CustomEvent("1muslim:home-profile-post-deleted",{detail:{owner:memberId,id:target.id}}));
   const finish=()=>{if(!mounted.current)return;setState(old=>old.owner===memberId?{...old,posts:old.posts.filter(p=>p.id!==target.id)}:old);setRemoving("");pending.current=false;setBusy(false)};
   if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)finish();else timer.current=window.setTimeout(finish,260);
  }catch(e){if(mounted.current){setNotice(e instanceof Error?e.message:"Could not delete this post.");setAsk(null);setBusy(false)}pending.current=false}
 };
 const current=state.owner===memberId?state:null;
 const suggestions:PulseSuggestion[]=current?.status==="ready"?[...(current.suggestVerification?[{id:"profile",title:"Complete your profile",detail:"See your account and profile checklist in Verification.",label:"Verification",href:"/profile?edit=shahada",glyph:"chart"}]:[]),...SUGGESTIONS]:[];
 const cards:Array<{key:string;post?:PreviewPost;item?:PulseSuggestion}>=[];
 const posts=current?.posts||[];
 for(let i=0;i<Math.max(posts.length,suggestions.length);i++){if(posts[i])cards.push({key:"post:"+posts[i].id,post:posts[i]});if(suggestions[i])cards.push({key:"suggestion:"+suggestions[i].id,item:suggestions[i]});}
 const count=cards.length;
 useEffect(()=>{if(count<=3||paused||interacting||pulseOpen||ask||busy||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;const timer=window.setInterval(()=>{if(!document.hidden)setOffset(n=>(n+1)%count)},6500);return()=>window.clearInterval(timer)},[count,paused,interacting,pulseOpen,ask,busy]);
 const visible=Array.from({length:Math.min(3,count)},(_,i)=>cards[(offset+i)%count]);
 const toggle=(key:string)=>setPulseOpen(value=>value===key?null:key);
 return <>
  <section className="hhMyPosts hhYourPulse" aria-label="Your Pulse" onPointerEnter={e=>{if(e.pointerType==="mouse")setInteracting(true)}} onPointerLeave={()=>setInteracting(false)} onTouchStart={()=>setPaused(true)} onFocusCapture={()=>setInteracting(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setInteracting(false)}}>
   <div className="hhWorldHead"><h2>Your Pulse</h2><button type="button" onClick={()=>setPaused(p=>!p)} aria-pressed={paused}>{paused?"Resume":"Pause"}</button><Link href="/profile?section=posts">View all <span aria-hidden="true">›</span></Link></div>
   {notice&&<p className="hhPostNotice" role="status">{notice}</p>}
   {ask&&<div className="hhPostConfirm" role="alertdialog" aria-label="Confirm post deletion"><span>Delete this post?</span><button type="button" disabled={busy} onClick={()=>setAsk(null)}>No</button><button type="button" disabled={busy} onClick={()=>void remove()}>{busy?"Deleting…":"Yes"}</button></div>}
   {visible.length>0?<div className="hhMyPostRail" role="region" aria-label="Personal and community activity">{visible.map(card=>card.post?<PostCard key={card.key} post={card.post} open={pulseOpen===card.key} onToggle={()=>toggle(card.key)} onAsk={()=>{if(card.post&&!card.post.community){setAsk(card.post);setNotice("")}}} removing={removing===card.post.id} busy={busy||!!ask}/>:card.item?<SuggestionCard key={card.key} item={card.item} open={pulseOpen===card.key} onToggle={()=>toggle(card.key)} onOpenVerification={onOpenVerification}/>:null)}</div>:
    !current||current.status==="loading"?<p role="status" className="hhMyPostEmpty">Loading your posts and activity…</p>:
    <p role="status" className="hhMyPostEmpty">Posts are unavailable right now. <Link href="/profile?section=posts">Open your posts</Link></p>}
   {current?.status==="ready"&&!posts.some(post=>!post.community)&&<Link href="/create" className="hhPulseCreate">Create your first post</Link>}
   {count>3&&<button type="button" disabled={busy||!!ask} className="hhPulseNext" onClick={()=>{setPulseOpen(null);setOffset(n=>(n+1)%count)}}>More activity <span aria-hidden="true">›</span></button>}
   <style>{`.hhYourPulse .hhMyPostRail{gap:5px;padding:2px 0 5px}.hhYourPulse .hhPulseRow{min-width:0;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:0 5px;border-bottom:1px solid var(--hp-rule);padding:4px 0;animation:hhPulseIn .25s ease both}.hhYourPulse .hhPulseCompact{grid-template-columns:46px minmax(0,1fr);gap:10px;min-height:49px}.hhYourPulse .hhMyPostArt{width:46px;height:46px;border-radius:8px}.hhYourPulse .hhMyPostCaption{gap:3px}.hhYourPulse .hhMyPostCaption strong{font-size:14px;line-height:1.2;-webkit-line-clamp:2}.hhYourPulse .hhMyPostMeta{font-size:11px;gap:4px}.hhYourPulse .hhPulseChevron,.hhYourPulse .hhPulseNext{border:0;background:transparent;color:var(--hp-ink);cursor:pointer;font:inherit}.hhYourPulse .hhPulseChevron{width:38px;height:44px;display:grid;place-items:center}.hhPulseChevron svg{transition:transform .2s}.hhPulseChevron[aria-expanded=true] svg{transform:rotate(90deg)}.hhYourPulse .hhPulseDetail{grid-column:1/-1;font-size:12px;line-height:1.5;padding:6px 9px 8px;color:var(--hp-ink);overflow-wrap:anywhere}.hhPulseDetail p{white-space:pre-wrap;margin:0 0 5px;max-height:150px;overflow:auto}.hhPulseDetail a,.hhPulseCreate{color:inherit;text-decoration:underline;font-weight:650}.hhPulseIcon{display:grid;place-items:center;color:white}.hhPulseIcon .hhWorldGlyph{width:25px;height:25px}.hhYourPulse .hhPulseNext,.hhPulseCreate{font-size:12px;padding:7px 3px}.hhYourPulse .hhWorldHead{margin-bottom:4px}.hhYourPulse .hhWorldHead h2{flex:1}@keyframes hhPulseIn{from{opacity:.5;transform:translateY(3px)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.hhYourPulse .hhPulseRow{animation:none}.hhPulseChevron svg{transition:none}}`}</style>
  </section>
  <section className="hhWorldSection" aria-label="Your World">
   <div className="hhWorldHead"><h2>Your World</h2><button type="button" aria-expanded={expanded} onClick={()=>setExpanded(value=>!value)}>{expanded?"Show less":"Show all"} <span aria-hidden="true">›</span></button></div>
   <div className={"hhWorldRail"+(expanded?" hhWorldExpanded":"")} role="region" aria-label="Explore your apps">
    {(expanded?WORLD:WORLD.slice(0,6)).map(tile=><WorldCard key={tile.id} tile={tile} onOpenAnalytics={onOpenAnalytics} onOpenGame={onOpenGame} memberId={memberId}/>)}
   </div>
  </section>
 </>;
}
