"use client";
import Link from "next/link";
import {useRouter,useSearchParams} from "next/navigation";
import {useEffect,useMemo,useRef,useState,type FormEvent,type TouchEvent} from "react";
import {createClient} from "../../utils/supabase/client";
import UnifiedPostMedia from "../components/UnifiedPostMedia";
import PostAuthorFollow from "../components/PostAuthorFollow";
import HudHudImageStudio,{type HudHudCreatedImage} from "../components/HudHudImageStudio";
import {PULSE_TOPICS,pulseBody,pulseGradient,pulseTags,pulseTitle,pulsePostTags,pulsePostTitle,pulseToggleExpanded,pulseImageTeaser,pulseDisplayCopy,uniquePulsePosts,pulseAuthorProfileHref,rankPulse,validPulseTopic,type PulsePost} from "../lib/pulse";
import PulseTopicArtwork from "./PulseTopicArtwork";
import PulseViewCounter from "./PulseViewCounter";
import PulseDictation from "./PulseDictation";
import PulseIcon from "./PulseIcon";
import PulseBrand from "./PulseBrand";
import AnimatedMuslimBrand from "../components/AnimatedMuslimBrand";
import PulseLiveDiscovery from "./PulseLiveDiscovery";
import {pulseScrollReveal} from "./pulse-live-discovery.mjs";
import styles from "./pulse.module.css";

type View="discover"|"feed"|"search"|"detail"|"compose";
type Person={id:string;name:string;handle:string|null};
type Draft={title:string;body:string;imagePrompt:string};
const DRAFT="1muslim:pulse-draft-v2",HANDOFF="1muslim:pulse-handoff-v1",GUEST_INTERESTS="1muslim:pulse-guest-interests-v2";
const imageType=(p:PulsePost)=>p.media_type?.startsWith("image/")&&p.media_url?p.media_url:null;
const pretty=(id:string)=>PULSE_TOPICS.find(t=>t[1]===id)?.[0]||"Daily life";
const safeFile=(file:File)=>["image/png","image/jpeg","image/webp","image/gif"].includes(file.type)&&file.size>0&&file.size<=6*1024*1024;
async function generatedImageFile(image:HudHudCreatedImage){
 if(!image.src.startsWith("data:image/png;base64,"))throw Error("Invalid generated image. Please create it again.");
 const response=await fetch(image.src);if(!response.ok)throw Error("Could not read the generated image.");
 const blob=await response.blob();if(blob.type!=="image/png")throw Error("Unsupported generated image.");
 const file=new File([blob],"hudhud-pulse.png",{type:blob.type});
 if(!safeFile(file))throw Error("Generated image is empty or exceeds 6 MB. Please choose a smaller image.");
 return file;
}
const dateLabel=(date:string)=>{const d=new Date(date);return Number.isNaN(d.getTime())?"":d.toLocaleDateString(undefined,{month:"short",day:"numeric"})};
const readDraft=(key:string):Draft=>{try{const d=JSON.parse(sessionStorage.getItem(key)||"{}");return {title:typeof d.title==="string"?d.title.slice(0,84):"",body:typeof d.body==="string"?d.body.slice(0,1900):"",imagePrompt:typeof d.imagePrompt==="string"?d.imagePrompt.slice(0,300):""}}catch{return {title:"",body:"",imagePrompt:""}}};
/** Shared attachment treatment for expanded posts and the private draft preview. */
function PulseImageCard({src,title,body,topic}:{src:string;title:string;body:string;topic:string}){
 const [failed,setFailed]=useState("");
 const teaser=pulseImageTeaser(body);
 return <figure className={styles.imageCard} style={{background:pulseGradient(topic)}}>
  {failed!==src?<img src={src} alt="Post attachment" onError={()=>setFailed(src)} decoding="async"/>:<span className={styles.imageUnavailable}>Image unavailable</span>}
  <figcaption className={styles.imageCaption}><strong>{title}</strong>{teaser&&<span>{teaser}</span>}</figcaption>
 </figure>
}
function PulseThumbnail({src,topic}:{src:string|null;topic:string}){
 const [failed,setFailed]=useState("");
 return <span className={styles.thumbnail} style={{background:pulseGradient(topic)}} aria-hidden="true">{src&&failed!==src&&<img src={src} alt="" loading="lazy" decoding="async" onError={()=>setFailed(src)}/>}</span>
}
function VisibleEngagement({postId,night,detail}:{postId:string;night:boolean;detail:boolean}){
 const root=useRef<HTMLDivElement>(null),[near,setNear]=useState(detail);
 useEffect(()=>{if(detail||typeof IntersectionObserver==="undefined"){setNear(true);return}if(!root.current)return;const o=new IntersectionObserver(([e])=>setNear(e.isIntersecting),{rootMargin:"350px 0px"});o.observe(root.current);return()=>o.disconnect()},[detail,postId]);
 return <div ref={root} style={{minHeight:48}}>{near&&<UnifiedPostMedia postId={postId} showVideo={false} sheetMode nightMode={night} shareSurface="pulse"/>}</div>
}
export default function PulseExperience({embedded=false,onClose}:{embedded?:boolean;onClose?:()=>void}={}){
 const router=useRouter(),params=useSearchParams();
 const [view,setView]=useState<View>(embedded?"compose":"discover"),[backView,setBackView]=useState<View>("discover"),[posts,setPosts]=useState<PulsePost[]>([]),[viewer,setViewer]=useState<string|null>(null),[loading,setLoading]=useState(!embedded),[error,setError]=useState(""),[night,setNight]=useState(false);
 const [query,setQuery]=useState(""),[submitted,setSubmitted]=useState(""),[author,setAuthor]=useState(""),[authorId,setAuthorId]=useState(""),[topic,setTopic]=useState(""),[mode,setMode]=useState<"for-you"|"latest"|"following">("for-you"),[offset,setOffset]=useState(0),[more,setMore]=useState(false),[selected,setSelected]=useState<PulsePost|null>(null),[postId,setPostId]=useState("");
 const [expandedPostId,setExpandedPostId]=useState(""),[allTopicsOpen,setAllTopicsOpen]=useState(false);
 const [people,setPeople]=useState<Person[]>([]),[authorMatches,setAuthorMatches]=useState<Person[]>([]);
 const [interests,setInterests]=useState<string[]>([]),[following,setFollowing]=useState<string[]>([]),[saved,setSaved]=useState<string[]>([]);
 const [title,setTitle]=useState(""),[body,setBody]=useState(""),[file,setFile]=useState<File|null>(null),[preview,setPreview]=useState(""),[imagePrompt,setImagePrompt]=useState(""),[studioPrompt,setStudioPrompt]=useState(""),[generated,setGenerated]=useState<HudHudCreatedImage|null>(null),[generatedFile,setGeneratedFile]=useState(false);
 const [busy,setBusy]=useState(false),[assistBusy,setAssistBusy]=useState(false),[notice,setNotice]=useState(""),[assist,setAssist]=useState<{title:string;body:string;method:string}|null>(null),[incoming,setIncoming]=useState<Draft|null>(null),[publishedId,setPublishedId]=useState("");
 const [editing,setEditing]=useState<{id:string;title:string;body:string}|null>(null),[editSaving,setEditSaving]=useState(false),[editError,setEditError]=useState("");
 const editInFlight=useRef(false);
 const [savedEdit,setSavedEdit]=useState<{viewer:string|null;post:Partial<PulsePost>&{id:string}}|null>(null);
 const [hydrated,setHydrated]=useState(false);
 const shellRef=useRef<HTMLElement>(null),topBarRef=useRef<HTMLDivElement>(null);
 const [searchRevealed,setSearchRevealed]=useState(true);
 const liveSearching=!embedded&&view!=="compose"&&view!=="detail"&&!!query.trim();
 useEffect(()=>{if(embedded)return;let state={anchor:Math.max(0,window.scrollY),revealed:true},frame=0;const measure=()=>{const h=topBarRef.current?.getBoundingClientRect().height;if(h&&shellRef.current)shellRef.current.style.setProperty("--pulse-header-height",h+"px")};const onScroll=()=>{if(frame)return;frame=requestAnimationFrame(()=>{frame=0;state=pulseScrollReveal(state,window.scrollY);setSearchRevealed(state.revealed)})};measure();const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;if(topBarRef.current)observer?.observe(topBarRef.current);window.addEventListener("resize",measure);window.addEventListener("scroll",onScroll,{passive:true});return()=>{cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener("resize",measure);window.removeEventListener("scroll",onScroll)}},[embedded]);
 const prevScroll=useRef(0),loadedOffset=useRef(0),revision=useRef(0),queryVersion=useRef(0),posting=useRef(false),topicPending=useRef(new Set<string>()),touch=useRef<{x:number;y:number}|null>(null),mounted=useRef(true);
 const [db]=useState(()=>createClient());
 const clearDraft=()=>{setTitle("");setBody("");setFile(null);setGeneratedFile(false);setImagePrompt("");setAssist(null);setIncoming(null);try{sessionStorage.removeItem(DRAFT);sessionStorage.removeItem(HANDOFF)}catch{}};
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 useEffect(()=>{
  const draft=readDraft(DRAFT),handoff=readDraft(HANDOFF);
  setTitle(draft.title);setBody(draft.body);setImagePrompt(draft.imagePrompt);
  try{sessionStorage.removeItem(HANDOFF)}catch{}
  if(handoff.title||handoff.body||handoff.imagePrompt){if(draft.title||draft.body||draft.imagePrompt)setIncoming(handoff);else{setTitle(handoff.title);setBody(handoff.body);setImagePrompt(handoff.imagePrompt)}}
  setHydrated(true);
  const mq=window.matchMedia("(prefers-color-scheme: dark)");
  const sync=()=>{try{const mode=localStorage.getItem("1muslim-theme-mode")||"auto",theme=localStorage.getItem("1muslim-theme");setNight(mode==="night"||(mode!=="day"&&(theme==="dark"||(theme!=="light"&&mq.matches))))}catch{setNight(mq.matches)}};
  sync();mq.addEventListener("change",sync);window.addEventListener("1muslim:theme-changed",sync);return()=>{mq.removeEventListener("change",sync);window.removeEventListener("1muslim:theme-changed",sync)};
 },[]);
 useEffect(()=>{
  if(embedded){setView("compose");return}
  const q=(params.get("q")||"").slice(0,100),a=(params.get("author")||"").slice(0,100),id=params.get("post")||"";
  const topicParam=params.get("topic"),selectedTopic=validPulseTopic(topicParam)?topicParam:"";
  setQuery(q);setSubmitted(q);setAuthor(a);setAuthorId("");setPostId(id);setTopic(selectedTopic);
  if(params.get("compose")==="1")setView("compose");else if(id)setView("detail");else if(selectedTopic||topicParam==="all"){setQuery("");setSubmitted("");setAuthor("");setMode("for-you");setView("feed")}else if(q||a||params.get("latest")==="1"){setMode("latest");setView(q||a?"search":"feed")}else{setMode("for-you");setView("discover")}setOffset(0)
 },[params,embedded]);
 useEffect(()=>{if(hydrated)try{sessionStorage.setItem(DRAFT,JSON.stringify({title,body,imagePrompt}))}catch{}},[title,body,imagePrompt,hydrated]);
 useEffect(()=>{if(!file){setPreview("");return}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url)},[file]);
 useEffect(()=>{
  let active=true,version=0;
  const sync=async()=>{const n=++version;const {data:{user}}=await db.auth.getUser();if(!active||n!==version)return;setViewer(user?.id||null);
   if(!user){setFollowing([]);setSaved([]);try{const p=JSON.parse(localStorage.getItem(GUEST_INTERESTS)||"[]");setInterests(Array.isArray(p)?p.filter(validPulseTopic):[])}catch{setInterests([])}return}
   const [f,s,t]=await Promise.all([db.from("profile_follows").select("following_id").eq("follower_id",user.id).limit(500),db.from("ummah_post_reactions").select("post_id").eq("user_id",user.id).eq("kind","save").limit(500),db.from("pulse_topic_follows").select("topic").eq("user_id",user.id).limit(21)]);
   if(active&&n===version){setFollowing((f.data||[]).map(x=>x.following_id));setSaved((s.data||[]).map(x=>x.post_id));if(!t.error)setInterests((t.data||[]).map(x=>x.topic).filter(validPulseTopic));else setInterests([])}
  };
  void sync();const refresh=()=>void sync();window.addEventListener("1muslim:follow-changed",refresh);window.addEventListener("ummah-post-engagement-changed",refresh);window.addEventListener("1muslim:community-post-published",refresh);window.addEventListener("focus",refresh);
  return()=>{active=false;window.removeEventListener("1muslim:follow-changed",refresh);window.removeEventListener("ummah-post-engagement-changed",refresh);window.removeEventListener("1muslim:community-post-published",refresh);window.removeEventListener("focus",refresh)};
 },[db]);
 async function load(page=0,refresh=false){
  if(embedded)return;
  const version=++queryVersion.current;if(!refresh)setLoading(true);setError("");
  try{const p=new URLSearchParams({pulse:"1",limit:"24",offset:String(page)});if(submitted)p.set("q",submitted);if(author)p.set("author",author);if(authorId)p.set("authorId",authorId);if(topic)p.set("topic",topic);if(mode==="following")p.set("feed","following");
   const response=await fetch("/api/community-posts?"+p,{cache:"no-store"}),j=await response.json();if(!response.ok)throw Error(j.error||"Could not load PuLsE");if(version!==queryVersion.current)return;
   const rows:PulsePost[]=uniquePulsePosts(Array.isArray(j.posts)?j.posts:[]);setAuthorMatches(Array.isArray(j.author_matches)?j.author_matches:[]);
   const preserveLoadedPages=refresh&&loadedOffset.current>0;
   setPosts(old=>page===0?(!preserveLoadedPages?rows:uniquePulsePosts([...rows,...old.filter(p=>!rows.some(row=>row.id===p.id))])):uniquePulsePosts([...old,...rows]));
   if(!preserveLoadedPages){loadedOffset.current=page;setMore(Boolean(j.has_more));setOffset(page)}setViewer(j.viewer_id||null);
  }catch(e){if(version===queryVersion.current)setError(e instanceof Error?e.message:"Could not load PuLsE")}finally{if(version===queryVersion.current)setLoading(false)}
 }
 useEffect(()=>{if(embedded)return;setPosts([]);loadedOffset.current=0;setOffset(0);setMore(false);void load();const refresh=()=>{if(document.visibilityState==="visible")void load(0,true)};const timer=setInterval(refresh,60000);window.addEventListener("1muslim:community-post-published",refresh);return()=>{++queryVersion.current;clearInterval(timer);window.removeEventListener("1muslim:community-post-published",refresh)}},[submitted,author,authorId,topic,mode,embedded]);
 useEffect(()=>{if(!submitted||embedded){setPeople([]);return}let live=true;const controller=new AbortController();void fetch("/api/pulse/people?q="+encodeURIComponent(submitted),{cache:"no-store",signal:controller.signal}).then(async r=>r.ok?r.json():{people:[]}).then(j=>{if(live)setPeople(Array.isArray(j.people)?j.people:[])}).catch(()=>{if(live)setPeople([])});return()=>{live=false;controller.abort()}},[submitted,embedded]);
 useEffect(()=>{if(!postId||embedded)return;let live=true;setSelected(null);void fetch("/api/community-posts?pulse=1&postId="+encodeURIComponent(postId),{cache:"no-store"}).then(async r=>{if(!r.ok)throw Error("Post unavailable");return r.json()}).then(j=>{if(live){setSelected(j.posts?.[0]||null);if(!j.posts?.[0])setError("Post unavailable")}}).catch(()=>{if(live)setError("Post unavailable")});return()=>{live=false}},[postId,embedded]);
 const ranked=useMemo(()=>mode==="following"||mode==="latest"?[...posts].sort((a,b)=>b.created_at.localeCompare(a.created_at)):rankPulse(posts,interests,following,saved),[posts,mode,interests,following,saved]);
 useEffect(()=>{setExpandedPostId("")},[view,submitted,author,authorId,topic,mode]);
 const orderedTopics=useMemo(()=>[...PULSE_TOPICS].sort((a,b)=>Number(interests.includes(b[1]))-Number(interests.includes(a[1]))),[interests]);
 const go=(next:View)=>{setBackView(view);prevScroll.current=window.scrollY;setView(next);setNotice("");window.scrollTo(0,0)};
 const back=()=>{if(embedded){onClose?.();return}if(expandedPostId&&view!=="detail"){setExpandedPostId("");return}if(view==="discover"){router.push("/search");return}if(view==="detail"||view==="compose"){setView(backView);setSelected(null);setPostId("");setNotice("");requestAnimationFrame(()=>window.scrollTo(0,prevScroll.current));return}setTopic("");setQuery("");setSubmitted("");setAuthor("");setAuthorId("");setMode("for-you");setView("discover");setNotice("");window.scrollTo(0,0)};
 const toggleTopic=async(id:string)=>{if(!validPulseTopic(id)||topicPending.current.has(id))return;topicPending.current.add(id);const exists=interests.includes(id);
  try{const {data:{user}}=await db.auth.getUser();if(user){const result=exists?await db.from("pulse_topic_follows").delete().eq("user_id",user.id).eq("topic",id):await db.from("pulse_topic_follows").insert({user_id:user.id,topic:id});if(result.error&&result.error.code!=="23505")throw Error("Could not update your topic preferences.");setInterests(old=>exists?old.filter(t=>t!==id):[...new Set([...old,id])])}else setInterests(old=>{const next=exists?old.filter(t=>t!==id):[...new Set([...old,id])];try{localStorage.setItem(GUEST_INTERESTS,JSON.stringify(next))}catch{}return next})}catch(e){setNotice(e instanceof Error?e.message:"Could not update topic")}finally{topicPending.current.delete(id)}
 };
 const openTopic=(id:string)=>{setAllTopicsOpen(false);setExpandedPostId("");setTopic(id);setSubmitted("");setAuthor("");setAuthorId("");setQuery("");setMode("for-you");go("feed")};
 const openFeed=(next:"for-you"|"latest"|"following")=>{setAllTopicsOpen(false);setExpandedPostId("");setTopic("");setAuthor("");setAuthorId("");setSubmitted("");setQuery("");setMode(next);go("feed")};
 const updateQuery=(value:string)=>{setQuery(value.slice(0,100));if(!value.trim()&&submitted){setSubmitted("");setAuthor("");setAuthorId("");setTopic("");setMode("latest");setView("feed")}};
 const search=(e:FormEvent)=>{e.preventDefault();updateQuery(query.trim())};
 const showPerson=(p:Person)=>{setTopic("");setQuery("");setSubmitted("");setAuthor(p.name);setAuthorId(p.id);setMode("latest");setView("search");window.scrollTo(0,0)};
 const openPost=(p:PulsePost)=>{setSelected(p);setPostId("");go("detail")};
 const movePost=(step:number)=>{if(!selected)return;const at=ranked.findIndex(p=>p.id===selected.id),next=at>=0?ranked[at+step]:undefined;if(next){setSelected(next);setPostId("");window.scrollTo(0,0)}else if(step<0)back()};
 const swipeStart=(e:TouchEvent)=>{if((e.target as HTMLElement).closest("button,a,input,textarea,summary,video,[contenteditable]")){touch.current=null;return}const t=e.touches[0];touch.current=t?{x:t.clientX,y:t.clientY}:null};
 const swipeEnd=(e:TouchEvent)=>{const start=touch.current,t=e.changedTouches[0];touch.current=null;if(!start||!t||embedded||view==="compose")return;const x=t.clientX-start.x,y=t.clientY-start.y;if(Math.abs(x)<75||Math.abs(x)<Math.abs(y)*1.6)return;if(view==="detail")movePost(x<0?1:-1);else if(x>0&&start.x<45)back()};
 const requireUser=()=>{onClose?.();router.push("/auth?next="+encodeURIComponent("/pulse?compose=1"))};
 const chooseFile=(f?:File)=>{if(!f)return;if(!safeFile(f)){setNotice("Choose a JPG, PNG, WebP or GIF under 6 MB.");return}setFile(f);setGenerated(null);setGeneratedFile(false);setNotice("")};
 const editBody=(value:string)=>{revision.current++;setBody(value.slice(0,1900));setAssist(null)};
 const useIncoming=()=>{if(!incoming)return;revision.current++;setTitle(incoming.title);setBody(incoming.body);setImagePrompt(incoming.imagePrompt);setAssist(null);setFile(null);setGenerated(null);setGeneratedFile(false);setIncoming(null)};
 const acceptGenerated=async()=>{if(!generated||busy)return;setBusy(true);try{const f=await generatedImageFile(generated);setFile(f);setGeneratedFile(true);setGenerated(null);setNotice("HudHud image attached. Review before publishing.")}catch(e){setNotice(e instanceof Error?e.message:"Could not attach generated image")}finally{setBusy(false)}};
 async function polish(){if(!body.trim()||assistBusy)return;setAssistBusy(true);setNotice("");setAssist(null);const rev=revision.current;try{const r=await fetch("/api/pulse/assist",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title,body})});const data=await r.json();if(!r.ok)throw Error(data.error||"HudHud is unavailable");if(revision.current===rev)setAssist(data);else setNotice("Your draft changed; request a new suggestion.")}catch(e){setNotice(e instanceof Error?e.message:"HudHud is unavailable")}finally{setAssistBusy(false)}}
 async function publish(e:FormEvent){
  e.preventDefault();if(!body.trim()||posting.current||busy||studioPrompt)return;const text=pulseBody(title||pulseTitle(body),body);
  if(text.length>2000){setNotice("Your title and post must total no more than 2,000 characters.");return}posting.current=true;setBusy(true);setNotice("");
  try{const {data:{user}}=await db.auth.getUser();if(!user){requireUser();return}
   let media:undefined|{storage_path:string;file_name:string;mime_type:string};
   // The latest generated preview is an attachment unless explicitly discarded.
   // A failed conversion or upload must never silently publish a text-only post.
   const attachment=generated?await generatedImageFile(generated):file;
   if(attachment){if(!safeFile(attachment))throw Error("Unsupported image");const ext=({"image/png":"png","image/jpeg":"jpg","image/webp":"webp","image/gif":"gif"} as Record<string,string>)[attachment.type],path=user.id+"/pulse/"+crypto.randomUUID()+"."+ext;const upload=await db.storage.from("community-media").upload(path,attachment,{contentType:attachment.type,upsert:false});if(upload.error)throw Error("Image upload failed. Your draft is safe.");media={storage_path:path,file_name:attachment.name,mime_type:attachment.type}}
   const response=await fetch("/api/community-posts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pulse:{title:title||pulseTitle(body),body},text,media})}),data=await response.json();
   if(!response.ok)throw Error(data.error||"Publishing failed");if(data.flagged){setNotice("This post was flagged for moderation and was not published.");return}
   clearDraft();setGenerated(null);if(Number(data.xp_awarded)>0)window.dispatchEvent(new CustomEvent("1muslim:xp-awarded",{detail:{xp_awarded:data.xp_awarded,xp_total:data.xp_total}}));window.dispatchEvent(new Event("1muslim:community-post-published"));
   if(embedded){setPublishedId(String(data.post?.id||""));setNotice("Your PuLsE post is published.");return}
   setAuthor("");setAuthorId("");setSubmitted("");setTopic("");setMode("latest");setView("feed");setNotice("Your PuLsE post is published.");window.scrollTo(0,0);
  }catch(e){setNotice(e instanceof Error?e.message:"Publishing failed. Your draft is safe.")}finally{posting.current=false;setBusy(false)}
 }
 function startEditing(p:PulsePost){
  if(!viewer||p.author_id!==viewer||p.post_type!=="pulse"||editInFlight.current)return;
  if(editing?.id===p.id)return;
  if(editing&&!window.confirm("Discard your unsaved changes to the other post?"))return;
  setEditError("");setEditing({id:p.id,title:p.pulse_title||pulseTitle(p.body),body:p.pulse_text??p.body});
 }
 async function saveEdit(e:FormEvent){
  e.preventDefault();if(!editing||editInFlight.current)return;
  const draft=editing,heading=draft.title.trim()||pulseTitle(draft.body),body=draft.body.trim();
  if(!body||pulseBody(heading,body).length>2000){setEditError("Write a post of no more than 2,000 characters.");return}
  editInFlight.current=true;setEditSaving(true);setEditError("");
  try{
   const response=await fetch("/api/community-posts",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:draft.id,pulse:{title:heading,body}})}),data=await response.json();
   if(!response.ok||!data.post||data.post.id!==draft.id)throw Error(data.error||"Could not save changes.");
   const updated=(p:PulsePost)=>p.id===draft.id?{...p,...data.post}:p;
   setPosts(old=>old.map(updated));setSelected(old=>old?updated(old):old);setSavedEdit({viewer,post:data.post});setEditing(null);setNotice("Your PuLsE post was updated.");
   window.dispatchEvent(new Event("1muslim:community-post-published"));
  }catch(e){setEditError(e instanceof Error?e.message:"Could not save changes. Your edit is safe.")}finally{editInFlight.current=false;setEditSaving(false)}
 }
 async function message(id:string,post?:string){try{const {data:{user}}=await db.auth.getUser();if(!user){router.push("/auth?next="+encodeURIComponent(post?"/pulse?post="+post:"/pulse"));return}if(user.id===id)return;const {data,error}=await db.rpc("dm_start_conversation",{other_user:id});if(error||!data)throw Error("Unable to open Messenger.");router.push("/messages?conversation="+encodeURIComponent(String(data)))}catch(e){setNotice(e instanceof Error?e.message:"Unable to open Messenger")}}
 function authorLink(p:PulsePost){return <Link className={styles.authorLink} href={pulseAuthorProfileHref(p.author_id)} aria-label={"View profile of "+(p.author_name||"Community member")}>{p.author_avatar_url?<img src={p.author_avatar_url} alt="" loading="lazy" onError={e=>{e.currentTarget.hidden=true}}/>:null}<span className={styles.authorInitial} aria-hidden="true">{p.author_name?.slice(0,1)||"M"}</span><strong>{p.author_name||"Community member"}</strong></Link>}
 function card(p:PulsePost,detail=false){
  const tags=pulsePostTags(p),image=imageType(p),heading=pulsePostTitle(p),copy=pulseDisplayCopy(p),expanded=detail||expandedPostId===p.id,region="pulse-post-"+p.id;
  const toggle=()=>setExpandedPostId(old=>pulseToggleExpanded(old,p.id));
  return <article key={p.id} className={styles.post} data-expanded={expanded?"true":"false"} data-detail={detail?"true":"false"}>
   <div className={styles.editorialRow}>
    {detail?<div className={styles.rowArt}><PulseThumbnail src={image} topic={tags[0]}/></div>:<button type="button" className={styles.rowArt} aria-label={(expanded?"Collapse ":"Expand ")+heading} aria-expanded={expanded} aria-controls={region} onClick={toggle}><PulseThumbnail src={image} topic={tags[0]}/></button>}
    <div className={styles.rowCopy}>
     {detail?<h2 className={styles.rowHeadline}>{copy.title}</h2>:<button type="button" className={styles.rowHeadline} aria-expanded={expanded} aria-controls={region} onClick={toggle}><span>{expanded?copy.title:heading}</span><PulseIcon name={expanded?"minus":"chevron-down"}/></button>}
     <div className={styles.summaryMeta}><button type="button" className={styles.rowTopic} onClick={()=>openTopic(tags[0])}>{pretty(tags[0])}</button><time dateTime={p.created_at}>{dateLabel(p.created_at)}</time></div>
     {authorLink(p)}
     <PulseViewCounter postId={p.id} viewerId={viewer} initial={p.view_count}/>
      {viewer===p.author_id&&p.post_type==="pulse"&&<button type="button" className={styles.editPost} disabled={editing?.id===p.id||editSaving} onClick={()=>startEditing(p)}>Edit post</button>}
    </div>
   </div>
   {editing?.id===p.id&&viewer===p.author_id&&<form className={styles.postEditForm} onSubmit={saveEdit}>
     <h3>Edit your post</h3>
     <label>Title<input value={editing.title} maxLength={84} disabled={editSaving} onChange={e=>setEditing(old=>old?{...old,title:e.target.value}:old)}/></label>
     <label>Post<textarea value={editing.body} maxLength={1900} rows={4} disabled={editSaving} onChange={e=>setEditing(old=>old?{...old,body:e.target.value}:old)}/></label>
     {image&&<div className={styles.editAttachment}><PulseThumbnail src={image} topic={tags[0]}/><small>Existing photo will be kept.</small></div>}
     <p className={styles.compactNotice}>Your existing media and engagement stay on this post. Topics update when you save.</p>
     {editError&&<p className={styles.notice} role="alert">{editError}</p>}
     <div className={styles.pulseActionRow}><button className={styles.assist} type="button" disabled={editSaving} onClick={()=>{setEditing(null);setEditError("")}}>Cancel</button><button className={styles.publish} type="submit" disabled={editSaving||!editing.body.trim()||pulseBody(editing.title||pulseTitle(editing.body),editing.body).length>2000}>{editSaving?"Saving…":"Save changes"}</button></div>
    </form>}
    <div id={region} hidden={!expanded} className={styles.expandedContent}>
    {expanded&&<>
     {copy.body&&<p className={styles.fullText}>{copy.body}</p>}
     {p.media_type?.startsWith("video/")&&p.media_url&&<video src={p.media_url} controls playsInline preload="metadata"/>}

     <div className={styles.expandedActions}>{viewer!==p.author_id&&<><button type="button" onClick={()=>void message(p.author_id,p.id)}>Message</button><PostAuthorFollow authorId={p.author_id} viewerId={viewer}/></>}{!detail&&<><button type="button" onClick={()=>openPost(p)}>Open full post <PulseIcon name="arrow-up-right"/></button><button type="button" onClick={toggle}>Collapse <PulseIcon name="arrow-up"/></button></>}</div>
    </>}
   </div>
   <div className={styles.collapsedEngagement} aria-label="Respond to this post"><VisibleEngagement postId={p.id} night={night} detail={detail}/></div>
  </article>
 }
 function categoryRail(){return <section className={styles.categoryArea} aria-label="Explore PuLsE categories">
  <div className={styles.categoryHeading}><span>Explore topics</span><button type="button" aria-expanded={allTopicsOpen} aria-controls="pulse-all-topics" onClick={()=>setAllTopicsOpen(old=>!old)}>{allTopicsOpen?"Close categories":"All categories"} <PulseIcon name={allTopicsOpen?"arrow-up":"chevron-down"}/></button></div>
  <nav className={styles.categoryRail} aria-label="Filter by topic">
   <button type="button" className={styles.categoryItem} aria-pressed={!topic} onClick={()=>openFeed("for-you")}><span className={styles.allArtwork} aria-hidden="true"><PulseIcon name="grid"/></span><span>All</span></button>
   {orderedTopics.map(t=><button type="button" key={t[1]} className={styles.categoryItem} aria-pressed={topic===t[1]} onClick={()=>topic===t[1]?openFeed("for-you"):openTopic(t[1])}><span className={styles.categoryArtwork} style={{background:pulseGradient(t[1])}}><PulseTopicArtwork topic={t[1]}/></span><span>{t[0]}</span></button>)}
  </nav>
 </section>}
 function peopleResults(items:Person[],label:string){return items.length>0&&<section className={styles.peopleList}><h3>{label}</h3>{items.map(p=><div className={styles.personResult} key={p.id}><Link href={pulseAuthorProfileHref(p.id)}><strong>{p.name}</strong>{p.handle&&<small> @{p.handle}</small>}</Link><button onClick={()=>showPerson(p)}>Posts</button>{viewer!==p.id&&<button onClick={()=>void message(p.id)}>Message</button>}</div>)}</section>}
 const topics=PULSE_TOPICS.filter(t=>!submitted||t[0].toLowerCase().includes(submitted.toLowerCase())||t[1].includes(submitted.toLowerCase()));
 return <main ref={shellRef} className={styles.shell} data-pulse-page={embedded?undefined:"true"} data-night={night?"true":"false"} onTouchStart={swipeStart} onTouchEnd={swipeEnd}>
 <div ref={topBarRef} className={styles.topBar}><header className={embedded?styles.header:styles.header+" "+styles.discoveryHeader}>{embedded?<><button className={styles.back} aria-label="Close Pulse composer" onClick={back}><PulseIcon name="close"/></button><strong className={styles.logo}><PulseBrand compact/></strong></>:<><button type="button" className={styles.pulseHomeBrand} aria-label="Go back to 1Muslim" onClick={back}><AnimatedMuslimBrand/></button><Link className={styles.logo} href="/pulse" aria-label="Open 1PuLsE"><PulseBrand compact/></Link><button className={styles.create} onClick={()=>go("compose")} aria-label="Create a Pulse post"><PulseIcon name="plus"/> <span>Create</span></button></>}</header></div>
 {!embedded&&view!=="compose"&&view!=="detail"&&<form className={styles.search+" "+styles.liveSearchBar} data-revealed={searchRevealed} onSubmit={search}><PulseIcon name="search"/><input type="search" aria-label="Search Pulse" placeholder="Search topics, posts, people" value={query} maxLength={100} onChange={e=>updateQuery(e.target.value)}/><button>Search</button></form>}
 {!embedded&&view!=="compose"&&view!=="detail"&&(liveSearching?<PulseLiveDiscovery key={viewer||"guest"} query={query} viewer={viewer} posts={posts} savedEdit={savedEdit} onClear={()=>updateQuery("")} renderPost={(p,expanded)=>card(p,expanded)}/>:categoryRail())}
 {!embedded&&!liveSearching&&view!=="compose"&&view!=="detail"&&<section id="pulse-all-topics" hidden={!allTopicsOpen} className={styles.allTopics}><div className={styles.grid}>{orderedTopics.map(t=><button type="button" className={styles.tile} key={t[1]} onClick={()=>openTopic(t[1])} style={{background:pulseGradient(t[1])}}><PulseTopicArtwork topic={t[1]}/><span className={styles.tileLabel}>{t[0]}</span><span className={styles.arrow} aria-hidden="true"><PulseIcon name="arrow-up-right"/></span></button>)}</div></section>}
 {notice&&<p className={styles.notice} role="status">{notice}</p>}
 {publishedId&&embedded?<section className={styles.compose}><p className={styles.kicker}>PUBLISHED</p><h1>Your voice is now part of PuLsE.</h1><div className={styles.pulseActionRow}><button className={styles.publish} onClick={()=>{onClose?.();router.push("/pulse?post="+encodeURIComponent(publishedId))}}>View post <PulseIcon name="arrow-up-right"/></button><button className={styles.assist} onClick={()=>onClose?.()}>Back to HudHud</button></div></section>:<>
 {view==="discover"&&!embedded&&!liveSearching&&<><section className={styles.intro}><p>YOUR WORLD. YOUR CONVERSATIONS.</p><h1>Follow your curiosity.</h1><p>Find the conversations that matter to you.</p></section><nav className={styles.tabs} aria-label="Feed choices"><button className={styles.active} onClick={()=>openFeed("for-you")}>For You</button><button onClick={()=>openFeed("latest")}>Latest</button><button onClick={()=>openFeed("following")}>Following</button></nav><div className={styles.sectionHead}><h2>For You</h2><button onClick={()=>openFeed("for-you")}>See all <PulseIcon name="arrow-up-right"/></button></div><div className={styles.forYouPreview}>{ranked.slice(0,8).map(p=>card(p))}</div></>}
 {(view==="feed"||view==="search")&&!embedded&&!liveSearching&&<><div className={styles.sectionHead}><h1>{author?"Posts from "+author:topic?pretty(topic):view==="search"?"Search results":mode==="following"?"Following":mode==="latest"?"Latest":"For You"}</h1>{topic&&<button onClick={()=>void toggleTopic(topic)} aria-pressed={interests.includes(topic)}><PulseIcon name={interests.includes(topic)?"check":"plus"}/> {interests.includes(topic)?"Following topic":"Follow topic"}</button>}</div>{view==="search"&&submitted&&topics.length>0&&<div className={styles.chips}>{topics.map(t=><button key={t[1]} onClick={()=>openTopic(t[1])}>{t[0]}</button>)}</div>}{view==="search"&&peopleResults(authorMatches,"Which member did you mean?")}{view==="search"&&peopleResults(people,"People")}{ranked.map(p=>card(p))}{!loading&&!ranked.length&&!error&&!authorMatches.length&&<p className={styles.empty}>No matching posts. {more?"Load more to keep exploring.":"Start a conversation or explore another topic."}</p>}{more&&<button className={styles.more} disabled={loading} onClick={()=>void load(offset+24)}>Load more</button>}</>}
 {view==="detail"&&!embedded&&(selected?<>{card(selected,true)}{ranked.length>1&&<div className={styles.pulseActionRow}><button className={styles.assist} onClick={()=>movePost(-1)}><PulseIcon name="chevron-left"/> Previous</button><button className={styles.assist} onClick={()=>movePost(1)}>Next <PulseIcon name="chevron-right"/></button></div>}</>:!error&&<p role="status">Opening post…</p>)}
 {view==="compose"&&<section className={styles.compose}><p className={styles.kicker}>CREATE WITH HUDHUD</p><h1>Start a conversation.</h1>{incoming&&<div className={styles.suggestion}><strong>New draft from HudHud</strong><p>{incoming.title||incoming.body||incoming.imagePrompt}</p><button onClick={useIncoming}>Use new draft</button><button onClick={()=>setIncoming(null)}>Keep existing draft</button></div>}<form onSubmit={publish}>
 <label>Title<input value={title} maxLength={84} placeholder={body.trim()?pulseTitle(body):"Give your topic a title"} onChange={e=>{revision.current++;setTitle(e.target.value);setAssist(null)}} disabled={busy}/></label>
 <label>Post<textarea value={body} maxLength={1900} placeholder="What is on your mind?" onChange={e=>editBody(e.target.value)} rows={6} disabled={busy}/></label>
 <p className={styles.charCount}>{pulseBody(title||pulseTitle(body),body).length}/2,000</p>
 <div className={styles.pulseActionRow}><PulseDictation disabled={busy||!!studioPrompt} onText={text=>{revision.current++;setAssist(null);setBody(old=>(old+(old?" ":"")+text).slice(0,1900))}}/><button type="button" disabled={assistBusy||busy||!body.trim()} className={styles.assist} onClick={()=>void polish()}><PulseIcon name="sparkles"/> {assistBusy?"HudHud is drafting…":"Help me write"}</button></div>
 <div className={styles.chips} aria-label="Suggested topics">{pulseTags(title+" "+body).map(t=><span key={t}>{pretty(t)}</span>)}</div>
 {assist&&<div className={styles.suggestion}><strong>{assist.method==="ai"?"HudHud suggestion":"Suggested title"}</strong><h3>{assist.title}</h3><p>{assist.body}</p><button type="button" onClick={()=>{setTitle(assist.title);setBody(assist.body);setAssist(null);revision.current++}}>Use suggestion</button><button type="button" onClick={()=>setAssist(null)}>Keep my draft</button></div>}
 {preview&&!generated&&<section className={styles.livePreview} aria-label="Live post preview"><div className={styles.previewLabel}>Attached image <small>Compact preview · original image is preserved</small></div><PulseImageCard src={preview} title={title.trim()||pulseTitle(body)} body={body} topic={pulseTags(title+" "+body)[0]}/></section>}
 <label className={preview||generated?styles.changePhoto:styles.attach} style={preview||generated?undefined:{background:pulseGradient(pulseTags(title+" "+body)[0])}}>{preview||generated?<span>Replace photo</span>:<span><PulseIcon name="image"/> Add a photo <small>Optional · gradient if no photo</small></span>}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={busy} onChange={e=>chooseFile(e.target.files?.[0])}/></label>
 {file&&!generated&&<><p className={styles.generatedTag}>{generatedFile?"HudHud-generated artwork":"Your uploaded image"}</p><button type="button" className={styles.assist} disabled={busy} onClick={()=>{setFile(null);setGenerated(null);setGeneratedFile(false)}}>Remove image</button></>}
 <label>Or create an image with HudHud<div className={styles.imagePrompt}><input value={imagePrompt} maxLength={300} placeholder="e.g. an elephant in a green landscape" onChange={e=>setImagePrompt(e.target.value)}/><button type="button" disabled={busy||imagePrompt.trim().length<8} onClick={()=>{setStudioPrompt(imagePrompt.trim())}}>Create</button></div></label>
 {generated&&<div className={styles.imagePreview}><div className={styles.previewLabel}>HudHud image attached <small>Included when you publish unless removed</small></div><PulseImageCard src={generated.src} title={title.trim()||pulseTitle(body)} body={body} topic={pulseTags(title+" "+body)[0]}/><button type="button" disabled={busy} onClick={()=>void acceptGenerated()}>Use this image</button><button type="button" disabled={busy} onClick={()=>{setGenerated(null);setFile(null);setGeneratedFile(false)}}>Remove image</button></div>}
 <p className={styles.compactNotice}>HudHud categorizes the post when you publish. Nothing is posted until you press Publish.</p>
 <button className={styles.publish} type="submit" disabled={busy||!!studioPrompt||!body.trim()||pulseBody(title||pulseTitle(body),body).length>2000}>{busy?"Publishing…":"Publish to PuLsE"} {!busy&&<PulseIcon name="arrow-up-right"/>}</button></form>
 {studioPrompt&&<HudHudImageStudio request={studioPrompt} onClose={()=>setStudioPrompt("")} onCreated={image=>setGenerated(image)}/>}
 </section>}
 </>}
 {loading&&!embedded&&!liveSearching&&view!=="compose"&&view!=="detail"&&<p className={styles.empty} role="status">Loading conversations…</p>}{error&&view!=="compose"&&!embedded&&!liveSearching&&<p className={styles.notice} role="alert">{error} <button onClick={()=>void load()}>Try again</button></p>}
 </main>
}
