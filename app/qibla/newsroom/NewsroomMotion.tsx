"use client";
import Link from "next/link";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {createClient} from "../../../utils/supabase/client";
import SearchDraggableDisplayName from "../../search/SearchDraggableDisplayName";
import "../../search/search-member-home.css";
import {nextStoryIndex,matchesNewsTopic,newsTopics} from "./newsroom-motion.mjs";
import styles from "./news.module.css";
export {matchesNewsTopic,newsTopics};
export type NewsTopic=typeof newsTopics[number];
type Direction="horizontal"|"vertical";
type Item={id:string;href:string;title:string;cover?:string|null};
export function StoryArrow({direction="right"}:{direction?:"right"|"left"|"up"|"down"}){
 const rotation=direction==="left"?180:direction==="up"?-90:direction==="down"?90:0;
 return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{transform:"rotate("+rotation+"deg)",flexShrink:0}}><path d="M4 12h15m-6-6 6 6-6 6"/></svg>;
}
export function StoryCarousel<T extends Item>({items,label,direction,render,interactionPaused=false}:{items:T[];label:string;direction:Direction;render:(item:T)=>ReactNode;interactionPaused?:boolean}){
 const region=useRef<HTMLElement>(null);
 const gesture=useRef<{x:number;y:number}|null>(null),ignoreClick=useRef(false);
 const [frame,setFrame]=useState({index:0,previous:null as number|null,back:false});
 const [paused,setPaused]=useState(false),[hover,setHover]=useState(false),[focus,setFocus]=useState(false),[touch,setTouch]=useState(false),[inView,setInView]=useState(false),[pageVisible,setPageVisible]=useState(true),[reduced,setReduced]=useState(false);
 const current=items[frame.index];
 useEffect(()=>{
  const target=region.current,media=window.matchMedia("(prefers-reduced-motion: reduce)");
  const updateMotion=()=>setReduced(media.matches),updateVisibility=()=>setPageVisible(!document.hidden);
  updateMotion();updateVisibility();media.addEventListener("change",updateMotion);document.addEventListener("visibilitychange",updateVisibility);
  let observer:IntersectionObserver|undefined;
  if(target&&typeof IntersectionObserver!=="undefined"){observer=new IntersectionObserver(([entry])=>setInView(entry.isIntersecting),{threshold:.2});observer.observe(target)}else setInView(true);
  return()=>{observer?.disconnect();media.removeEventListener("change",updateMotion);document.removeEventListener("visibilitychange",updateVisibility)};
 },[]);
 const blocked=paused||hover||focus||touch||interactionPaused||!pageVisible||!inView||reduced;
 const advance=(step:number)=>setFrame(f=>({index:nextStoryIndex(f.index,step,items.length),previous:reduced?null:f.index,back:step<0}));
 useEffect(()=>{
  if(!inView||items.length<2||reduced)return;
  const cover=items[nextStoryIndex(frame.index,1,items.length)]?.cover;
  if(cover){const image=new Image();image.src=cover}
 },[inView,items,frame.index,reduced]);
 useEffect(()=>{
  if(blocked||items.length<2)return;
  const timer=window.setTimeout(()=>advance(1),4000);
  return()=>window.clearTimeout(timer);
 },[blocked,items.length,frame.index]);
 useEffect(()=>{
  if(frame.previous===null)return;
  const timer=window.setTimeout(()=>setFrame(f=>({...f,previous:null})),380);
  return()=>window.clearTimeout(timer);
 },[frame.previous,frame.index]);
 if(!current)return null;
 const previous=frame.previous===null?null:items[frame.previous];
 const moving=Boolean(previous&&!reduced);
 const active=<Link className={styles.storyAnchor} href={current.href} aria-label={"Read "+current.title}>{render(current)}</Link>;
 const old=previous?<div className={styles.oldSlide} aria-hidden="true">{render(previous)}</div>:null;
 return <section ref={region} aria-label={label} aria-roledescription="carousel" className={styles.carousel} onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocusCapture={()=>setFocus(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setFocus(false)}}>
 <div className={styles.viewport} data-direction={direction}
 onPointerDown={e=>{if(e.pointerType==="touch"){setTouch(true);gesture.current={x:e.clientX,y:e.clientY};ignoreClick.current=false}}}
 onPointerCancel={()=>{setTouch(false);gesture.current=null}}
 onPointerUp={e=>{setTouch(false);const g=gesture.current;gesture.current=null;if(direction!=="horizontal"||!g||items.length<2)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5){ignoreClick.current=true;advance(dx<0?1:-1)}}}
 onClickCapture={e=>{if(ignoreClick.current){ignoreClick.current=false;e.preventDefault();e.stopPropagation()}}}>
 <div key={current.id+":"+frame.previous+":"+frame.back} className={styles.slideTrack} data-moving={moving?"true":"false"} data-direction={direction} data-back={frame.back?"true":"false"}>
 {moving?(frame.back?<>{active}{old}</>:<>{old}{active}</>):active}
 </div></div>
 {items.length>1&&<div className={styles.carouselControls}><span aria-live="off">{frame.index+1} / {items.length}</span><button type="button" aria-label={"Previous "+label.toLowerCase()} onClick={()=>advance(-1)}><StoryArrow direction={direction==="vertical"?"up":"left"}/></button><button type="button" aria-label={paused?"Resume automatic rotation":"Pause automatic rotation"} aria-pressed={paused} onClick={()=>setPaused(v=>!v)}>{paused?"Play":"Pause"}</button><button type="button" aria-label={"Next "+label.toLowerCase()} onClick={()=>advance(1)}><StoryArrow direction={direction==="vertical"?"down":"right"}/></button></div>}
 </section>;
}
type Identity={id:string;name:string;avatar:string};
export function NewsroomSearch({value,onChange}:{value:string;onChange:(value:string)=>void}){
 const [identity,setIdentity]=useState<Identity|null>(null),[shownName,setShownName]=useState(""),[placeholder,setPlaceholder]=useState(""),[focused,setFocused]=useState(false),[arrived,setArrived]=useState(false),[motion,setMotion]=useState(false);
 const searchZone=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const db=createClient();let live=true,revision=0,timer:number|undefined;
  const refresh=async()=>{const token=++revision;try{
   const {data:{user}}=await db.auth.getUser();if(!live||token!==revision)return;if(!user){setIdentity(null);return}setIdentity(current=>current?.id===user.id?current:null);
   const {data}=await db.from("profiles").select("id,display_name,first_name,last_name,username,hide_1muslim_id,gender,avatar_gender,avatar_url,avatar_config").eq("id",user.id).maybeSingle();
   if(!live||token!==revision)return;
   const config=(data?.avatar_config||{}) as Record<string,unknown>;
   const candidate=[config.adminAvatarUrl,config.customAvatarUrl,config.selectedAvatarUrl,config.avatarUrl,data?.avatar_url].find(x=>typeof x==="string"&&(/^(https:\/\/|\/assets\/avatars\/)/).test(x));
   const avatar=typeof candidate==="string"?candidate:(data?.avatar_gender==="female"||data?.gender==="female")?"/assets/avatars/Default-women.png":"/assets/avatars/default-male.jpg";
   const name=data?.display_name?.trim()||[data?.first_name,data?.last_name].filter(Boolean).join(" ").trim()||(!data?.hide_1muslim_id?data?.username:null)||"Member";
   setIdentity({id:user.id,name,avatar});
  }catch{if(live&&token===revision)setIdentity(null)}};
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{if(timer!==undefined)window.clearTimeout(timer);revision++;if(event==="SIGNED_OUT"||!session){setIdentity(null)}else{setIdentity(current=>current?.id===session.user.id?current:null);timer=window.setTimeout(()=>void refresh(),0)}});
  void refresh();
  return()=>{live=false;revision++;subscription.unsubscribe();if(timer!==undefined)window.clearTimeout(timer)};
 },[]);
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");const sync=()=>setMotion(!media.matches);sync();media.addEventListener("change",sync);
  const target=searchZone.current;let observer:IntersectionObserver|undefined;
  if(target&&typeof IntersectionObserver!=="undefined"){observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){setArrived(true);observer?.disconnect()}},{threshold:.15});observer.observe(target)}else setArrived(true);
  return()=>{media.removeEventListener("change",sync);observer?.disconnect()};
 },[]);
 useEffect(()=>{
  const phrase="Search 1News",person=identity?.name||"";
  if(!arrived||!motion){setPlaceholder(phrase);setShownName(person);return}
  setPlaceholder("");setShownName("");
  let n=0,p=0;const letters=Array.from(person),id=window.setInterval(()=>{n++;p++;setShownName(letters.slice(0,n).join(""));setPlaceholder(phrase.slice(0,p));if(n>=letters.length&&p>=phrase.length)window.clearInterval(id)},55);
  return()=>window.clearInterval(id);
 },[arrived,motion,identity?.id,identity?.name]);
 return <div ref={searchZone} className={styles.newsSearchHome} data-arrived={arrived?"true":"false"}>
 {identity&&<div className={styles.newsIdentity}><SearchDraggableDisplayName key={identity.id} memberId={identity.id} displayName={identity.name} visibleName={shownName} showHudLabel={false} layoutScope="newsroom" onEdit={()=>{window.location.assign("/profile")}}/></div>}
 <form className="smhSearchForm" role="search" aria-label="Search published 1News stories" onSubmit={e=>e.preventDefault()}>
 <Link href={identity?"/profile":"/search"} className="smhAvatar" aria-label={identity?"Open my profile":"Open Search Home"}><img src={identity?.avatar||"/assets/hudhud-logo.PNG"} alt=""/></Link>
 <div className="smhInputWrap"><input type="search" aria-label="Search stories" value={value} autoComplete="off" maxLength={900} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} onChange={e=>onChange(e.target.value)} placeholder={focused?"Search stories":""}/>
 {!focused&&!value&&<span className="smhTypewriter" aria-hidden="true"><span>{placeholder}</span><i className="smhCaretOff"/></span>}</div>
 {value?<button type="button" className="smhSubmit" aria-label="Clear article search" onClick={()=>onChange("")}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>:<button type="submit" className="smhSubmit" aria-label="Search stories"><StoryArrow/></button>}
 </form></div>;
}
