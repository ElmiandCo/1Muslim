"use client";

import {useEffect,useRef,useState,type ReactNode,type CSSProperties,type PointerEvent} from "react";
import {createPortal} from "react-dom";
import FeaturedBadge from "./FeaturedBadge";
import Link from "next/link";
import {createClient} from "../../utils/supabase/client";
import {memberSince,ownMembershipLabels,type MemberConnectionFilter} from "../lib/member-profile-view";
import {announceMemberBlockChange,memberBlockCapability,MEMBER_BLOCK_CHANGED,type MemberBlockChange} from "../lib/member-blocking";
import ProfileSpotlightHero from "./ProfileSpotlightHero";
import ProfileHomeOrbitBackdrop from "./ProfileHomeOrbitBackdrop";
import {avatarDragPosition,snapAvatarPosition,type AvatarPosition} from "./profileAvatarPosition";
import styles from "./ProfileCinematicOverlay.module.css";

type PublicIdentity={
 id:string;display_name:string|null;username:string|null;hide_1muslim_id?:boolean|null;bio:string|null;
 city:string|null;state:string|null;country:string|null;
 xp_total:number;shahada_verified_at:string|null;created_at?:string|null;
};
type Props={
 profile:PublicIdentity; mainImage:string; avatar:string; accent:string;
 followers:number;following:number;isOwner:boolean;
 followAction?:ReactNode;viewerId?:string;onConnections?:(filter:Exclude<MemberConnectionFilter,"all">)=>void;onEdit?:()=>void;onClose:()=>void;
};
const fmt=(n:number)=>new Intl.NumberFormat("en-US").format(n);
export default function ProfileCinematicOverlay({profile,mainImage,avatar,accent,followers,following,isOwner,followAction,viewerId,onConnections,onEdit,onClose}:Props){
 const [mounted,setMounted]=useState(false);
 const [membership,setMembership]=useState<{owner:string;labels:ReturnType<typeof ownMembershipLabels>}|null>(null);
 const since=memberSince(profile.created_at);
 useEffect(()=>{if(!mounted||!isOwner)return;const controller=new AbortController();let alive=true;setMembership(null);void (async()=>{try{const {data:{user},error}=await createClient().auth.getUser();if(error||user?.id!==profile.id)return;const response=await fetch("/api/stripe/status",{cache:"no-store",credentials:"same-origin",signal:controller.signal});if(!response.ok)throw Error("Unavailable");const labels=ownMembershipLabels(await response.json());if(alive)setMembership({owner:profile.id,labels})}catch{if(alive)setMembership({owner:profile.id,labels:null})}})();return()=>{alive=false;controller.abort()}},[mounted,isOwner,profile.id]);
 const ownLabels=isOwner&&membership?.owner===profile.id?membership.labels:null;
 const [counts,setCounts]=useState<{posts:number;videos:number;articles:number}|null>(null);
 const scroller=useRef<HTMLDivElement>(null);
 const art=useRef<HTMLDivElement>(null);
 const closeButton=useRef<HTMLButtonElement>(null);
 const visitorCloseButton=useRef<HTMLButtonElement>(null);
 const frame=useRef<number|null>(null);
 const avatarTrack=useRef<HTMLDivElement>(null);
 const avatarElement=useRef<HTMLDivElement>(null);
 const avatarDrag=useRef<{id:number;startX:number;start:AvatarPosition;travel:number;position:number}|null>(null);
 const [avatarPosition,setAvatarPosition]=useState<AvatarPosition>(0);
 const [avatarPreview,setAvatarPreview]=useState<number|null>(null);
 const [avatarTravel,setAvatarTravel]=useState(0);
 const avatarStorageKey="1muslim:cinematic-avatar-position:"+profile.id;
 const moveAvatar=(position:AvatarPosition)=>{
  if(position!==avatarPosition){
   setAvatarPosition(position);
   try{localStorage.setItem(avatarStorageKey,String(position))}catch{}
   try{navigator.vibrate?.(8)}catch{}
  }
 };
 const startAvatarDrag=(event:PointerEvent<HTMLDivElement>)=>{
  if(!event.isPrimary||event.button!==0||avatarDrag.current)return;
  const track=avatarTrack.current;
  if(!track)return;
  const travel=Math.max(0,(track.clientWidth-event.currentTarget.offsetWidth)/2);
  if(!travel)return;
  avatarDrag.current={id:event.pointerId,startX:event.clientX,start:avatarPosition,travel,position:avatarPosition};
  event.currentTarget.setPointerCapture(event.pointerId);
  setAvatarPreview(avatarPosition);
 };
 const updateAvatarDrag=(event:PointerEvent<HTMLDivElement>)=>{
  const drag=avatarDrag.current;
  if(!drag||drag.id!==event.pointerId)return;
  drag.position=avatarDragPosition(drag.start,event.clientX-drag.startX,drag.travel);
  setAvatarPreview(drag.position);
 };
 const finishAvatarDrag=(event:PointerEvent<HTMLDivElement>,cancelled=false)=>{
  const drag=avatarDrag.current;
  if(!drag||drag.id!==event.pointerId)return;
  avatarDrag.current=null;
  setAvatarPreview(null);
  if(!cancelled)moveAvatar(snapAvatarPosition(drag.position));
 };
 useEffect(()=>{
  avatarDrag.current=null;setAvatarPreview(null);
  let saved:AvatarPosition=0;
  try{
   const value=localStorage.getItem(avatarStorageKey);
   if(value==="-1"||value==="0"||value==="1")saved=Number(value) as AvatarPosition;
  }catch{}
  setAvatarPosition(saved);
 },[avatarStorageKey]);
 useEffect(()=>{
  const track=avatarTrack.current,avatar=avatarElement.current;
  if(!mounted||!track||!avatar)return;
  const measure=()=>setAvatarTravel(Math.max(0,(track.clientWidth-avatar.offsetWidth)/2));
  measure();
  const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;
  observer?.observe(track);observer?.observe(avatar);
  window.addEventListener("resize",measure);
  return()=>{observer?.disconnect();window.removeEventListener("resize",measure)};
 },[mounted]);
 const [night,setNight]=useState(false);
 useEffect(()=>{
  if(!mounted)return;
  // Use the same route appearance state as Home and the Safari/PWA chrome.
  const root=document.documentElement;
  const sync=()=>setNight(root.dataset.oneChrome==="night");
  const observer=new MutationObserver(sync);
  observer.observe(root,{attributes:true,attributeFilter:["data-one-chrome"]});
  window.addEventListener("1muslim:appearance-updated",sync);
  window.addEventListener("1muslim:theme-changed",sync);
  sync();
  return()=>{
   observer.disconnect();
   window.removeEventListener("1muslim:appearance-updated",sync);
   window.removeEventListener("1muslim:theme-changed",sync);
  };
 },[mounted]);
 const [hint,setHint]=useState<"close"|"scroll"|null>(null);
 const hintTimers=useRef<Array<ReturnType<typeof setTimeout>>>([]);
 const hintDismissed=useRef(false);
 const dismissHints=()=>{
  if(hintDismissed.current)return;
  hintDismissed.current=true;
  hintTimers.current.forEach(clearTimeout);hintTimers.current=[];
  setHint(null);
  try{sessionStorage.setItem("1muslim:cinematic-hints-dismissed:"+profile.id,"1")}catch{}
 };
 // The visitor's close control always closes the cinematic view, including with Escape.
 const closeView=()=>{dismissHints();onClose()};
 const dialogTitle="Cinematic profile for "+(profile.display_name||"1Muslim member");
 const closeRef=useRef(onClose);
 closeRef.current=closeView;
 useEffect(()=>setMounted(true),[]);
 useEffect(()=>{
  if(!mounted)return;
  const previouslyFocused=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const formerOverflow=document.body.style.overflow;
  document.body.style.overflow="hidden";
  (isOwner?closeButton.current:visitorCloseButton.current)?.focus({preventScroll:true});
  const onKey=(e:KeyboardEvent)=>{
   if(e.key==="Escape"){e.preventDefault();closeRef.current();}
   // Keep keyboard focus inside the open profile instead of the page behind it.
   if(e.key==="Tab"&&scroller.current){
    const nodes=Array.from(scroller.current.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],summary,[tabindex]:not([tabindex="-1"])')).filter(node=>node.getClientRects().length>0);
    if(!nodes.length)return;
    const first=nodes[0],last=nodes[nodes.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
   }
  };
  window.addEventListener("keydown",onKey);
  return()=>{
   document.body.style.overflow=formerOverflow;
   window.removeEventListener("keydown",onKey);
   if(frame.current!==null)cancelAnimationFrame(frame.current);
   previouslyFocused?.focus({preventScroll:true});
  };
 },[mounted,isOwner]);

 // The two hints appear only once per member per browser session.
 // A visitor's first tap or scroll cancels all pending hints immediately.
 useEffect(()=>{
  if(!mounted||isOwner)return;
  hintDismissed.current=false;
  try{if(sessionStorage.getItem("1muslim:cinematic-hints-dismissed:"+profile.id)==="1"){hintDismissed.current=true;return}}catch{}
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  setHint("close");
  hintTimers.current=[
   setTimeout(()=>setHint(null),1000),
   setTimeout(()=>setHint("scroll"),5000),
   setTimeout(()=>{setHint(null);hintDismissed.current=true;
    try{sessionStorage.setItem("1muslim:cinematic-hints-dismissed:"+profile.id,"1")}catch{}
   },6000)
  ];
  return()=>{hintTimers.current.forEach(clearTimeout);hintTimers.current=[]};
 },[mounted,isOwner,profile.id]);

 useEffect(()=>{
  if(!mounted)return;
  let alive=true;
  // Read only currently displayed public counters, never private messages.
  void (async()=>{
   const {createClient}=await import("../../utils/supabase/client");
   const db=createClient();
   const [p,v,a]=await Promise.all([
    db.from("posts").select("id",{count:"exact",head:true}).eq("user_id",profile.id),
    db.from("post_media").select("id",{count:"exact",head:true}).eq("user_id",profile.id).like("mime_type","video/%"),
    db.from("newsletter_articles").select("id",{count:"exact",head:true}).eq("author_id",profile.id)
   ]);
   if(alive)setCounts({posts:p.count??0,videos:v.count??0,articles:a.count??0});
  })().catch(()=>{});
  return()=>{alive=false};
 },[mounted,profile.id]);

 const onScroll=()=>{
  if((scroller.current?.scrollTop??0)>12)dismissHints();
  if(frame.current!==null)return;
  frame.current=requestAnimationFrame(()=>{
   frame.current=null;
   const offset=scroller.current?.scrollTop??0;
   if(art.current&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
    art.current.style.transform=`translate3d(0,${Math.min(120,offset*.25)}px,0) scale(1.085)`;
   }
  });
 };
 const share=async()=>{
  const url=window.location.origin+"/profile/"+encodeURIComponent(profile.id);
  if(navigator.share){try{await navigator.share({title:profile.display_name||"1Muslim profile",url})}catch{}}
  else{try{await navigator.clipboard.writeText(url)}catch{window.prompt("Copy profile link",url)}}
 };
 if(!mounted)return null;
 return createPortal(
  <div className={styles.backdrop} role="presentation" data-theme={night?"night":"day"} style={{"--cm-accent":accent} as CSSProperties}>
   <div ref={scroller} className={styles.screen} role="dialog" aria-modal="true" aria-label={dialogTitle} onScroll={onScroll}>
    <div className={styles.scene} aria-hidden="true">
     <div ref={art} className={styles.art} style={{backgroundImage:`url(${JSON.stringify(mainImage)})`}}/>
     <div className={styles.vignette}/>
    </div>
    <div className={styles.ambientOrbit} aria-hidden="true"><ProfileHomeOrbitBackdrop/></div>
    <button ref={closeButton} type="button" className={styles.sceneExit} aria-label="Close full profile by tapping the background" title="Close full profile" onClick={closeView}/>
    {!isOwner&&hint&&<span className={`${styles.sceneHint} ${hint==="scroll"?styles.scrollHint:""}`} aria-hidden="true" key={hint}>{hint==="close"?"Tap Here To Close":"Scroll Down ↓"}</span>}
    <nav className={styles.topbar} aria-label="Full profile controls">
     <span className={styles.xpCrown} aria-label={fmt(profile.xp_total)+" XP"}>✦ <strong>{fmt(profile.xp_total)}</strong> <small>XP</small></span>
     <span className={styles.brand}>1MUSLIM · PROFILE</span>
     <div className={styles.topActions}><button type="button" onClick={()=>void share()} className={styles.round} aria-label="Share this profile">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" width="22" height="22" aria-hidden="true"><path d="M4 18.5C12 18.5 14.4 9.8 19 5"/><path d="M12 4.5h7.5V12"/></svg>
     </button>{!isOwner&&<button ref={visitorCloseButton} type="button" className={styles.round} onClick={closeView} aria-label="Close full profile">×</button>}</div>
    </nav>
    <main className={styles.body}>
     <div ref={avatarTrack} className={styles.avatarTrack}>
      <div ref={avatarElement} className={styles.avatarRing} role="slider" tabIndex={0} aria-label="Avatar horizontal position" aria-valuemin={-1} aria-valuemax={1} aria-valuenow={avatarPosition} aria-valuetext={avatarPosition===-1?"Left":avatarPosition===1?"Right":"Center"} title="Drag the avatar left or right" data-dragging={avatarPreview!==null} style={{transform:`translateX(calc(-50% + ${(avatarPreview??avatarPosition)*avatarTravel}px))`}} onPointerDown={startAvatarDrag} onPointerMove={updateAvatarDrag} onPointerUp={finishAvatarDrag} onPointerCancel={event=>finishAvatarDrag(event,true)} onLostPointerCapture={event=>finishAvatarDrag(event,true)} onKeyDown={event=>{if(event.key==="ArrowLeft"||event.key==="ArrowRight"){event.preventDefault();moveAvatar(Math.max(-1,Math.min(1,avatarPosition+(event.key==="ArrowLeft"?-1:1))) as AvatarPosition)}else if(event.key==="Home"){event.preventDefault();moveAvatar(-1)}else if(event.key==="End"){event.preventDefault();moveAvatar(1)}}}>
       <img src={avatar} draggable={false} alt={profile.display_name?profile.display_name+"'s avatar":"Member avatar"} />
      </div>
     </div>
     <div className={styles.identity}>
      <h1>{profile.display_name||"1Muslim member"}</h1>
      {profile.shahada_verified_at&&<span className={styles.verified} title="Shahada verified" aria-label="Shahada verified">✓</span>}
     </div>
     {!profile.hide_1muslim_id&&profile.username?.trim()&&<p className={styles.handle}>@{profile.username.trim()}</p>}
     {profile.shahada_verified_at&&<span className={styles.verifiedLabel}>✦ Shahada verified</span>}
     {profile.bio?.trim()&&<p className={styles.bio}>{profile.bio}</p>}
     {[profile.city,profile.state,profile.country].some(Boolean)&&<p className={styles.location}>⌖ {[profile.city,profile.state,profile.country].filter(Boolean).join(", ")}</p>}
     <div className={styles.stats} aria-label="Profile activity">
      {onConnections?<button type="button" onClick={()=>onConnections("followers")} aria-label={"View "+fmt(followers)+" followers"}><b>{fmt(followers)}</b><span>Followers</span></button>:<div><b>{fmt(followers)}</b><span>Followers</span></div>}
      {onConnections?<button type="button" onClick={()=>onConnections("following")} aria-label={"View "+fmt(following)+" following"}><b>{fmt(following)}</b><span>Following</span></button>:<div><b>{fmt(following)}</b><span>Following</span></div>}
      <div><b>{counts?fmt(counts.posts):"—"}</b><span>Posts</span></div>
      <div><b>{counts?fmt(counts.videos):"—"}</b><span>Videos</span></div>
      <div><b>{counts?fmt(counts.articles):"—"}</b><span>Articles</span></div>
     </div>
     <div className={styles.actions}>
      {isOwner?<button type="button" className={styles.mainAction} onClick={()=>{onClose();onEdit?.()}} aria-label="Edit profile" title="Edit profile"><svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m4 17 12-12 3 3L7 20l-4 1zM14 7l3 3"/></svg></button>
      :viewerId&&viewerId!==profile.id?<MemberContactActions key={viewerId+":"+profile.id} viewerId={viewerId} memberId={profile.id} followAction={followAction} onBlocked={closeView}/>:<div className={styles.followAction}>{followAction}</div>}
     </div>
     <ProfileSpotlightHero userId={profile.id}/>
     <section className={styles.badgeVault} aria-label="Membership and verifications">
      <div className={styles.badgeHeading}><span>✦ 1MUSLIM MEMBER</span><strong>Membership &amp; Verifications</strong></div>
      <div className={styles.badgeCollection}>
       <div className={styles.featured}><FeaturedBadge userId={profile.id} verifiedAt={profile.shahada_verified_at} compact /></div>
       <div className={styles.memberVerification}><strong>Membership</strong>{isOwner?(ownLabels?<><b>{ownLabels.tier}</b><small>Security Access · {ownLabels.security}{ownLabels.fee?" · "+ownLabels.fee:""}</small></>:<small>{membership?.owner===profile.id?"Membership unavailable":"Checking membership…"}</small>):<small>Membership status is private</small>}</div>
      </div>{since&&<div className={styles.memberSince}><span>Member since</span><strong>{since.date}</strong><small>{fmt(since.days)} {since.days===1?"day":"days"} on 1Muslim</small></div>}
     </section>
    </main>
   </div>
  </div>,document.body
 );
}


/** The legacy Messenger block and the platform upgrade share the same row. */
function MemberContactActions({viewerId,memberId,followAction,onBlocked}:{viewerId:string;memberId:string;followAction?:ReactNode;onBlocked:()=>void}){
 const [status,setStatus]=useState<"checking"|"ready"|"error">("checking"),[blocked,setBlocked]=useState(false),[canContact,setCanContact]=useState(false),[platformWide,setPlatformWide]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[revision,setRevision]=useState(0);
 const live=useRef(false);
 useEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
 useEffect(()=>{
  const refresh=(event:Event)=>{const detail=(event as CustomEvent<MemberBlockChange>).detail;if(detail?.ownerId===viewerId&&detail.memberId===memberId)setRevision(v=>v+1)};
  const focus=()=>setRevision(v=>v+1);
  window.addEventListener(MEMBER_BLOCK_CHANGED,refresh);window.addEventListener("focus",focus);
  return()=>{window.removeEventListener(MEMBER_BLOCK_CHANGED,refresh);window.removeEventListener("focus",focus)};
 },[viewerId,memberId]);
 useEffect(()=>{let active=true;setStatus("checking");setCanContact(false);setPlatformWide(false);const db=createClient();void (async()=>{try{
  const {data:{user},error}=await db.auth.getUser();if(error||user?.id!==viewerId||viewerId===memberId)throw Error("Sign in required");
  const [own,contact,global]=await Promise.all([db.from("dm_blocks").select("blocked_id").eq("blocker_id",viewerId).eq("blocked_id",memberId).maybeSingle(),db.rpc("dm_can_contact",{a:viewerId,b:memberId}),memberBlockCapability(db)]);
  if(own.error||contact.error||typeof contact.data!=="boolean")throw Error("Unavailable");
  if(active){setBlocked(Boolean(own.data));setCanContact(contact.data===true);setPlatformWide(global);setStatus("ready")}
 }catch{if(active)setStatus("error")}})();return()=>{active=false}},[viewerId,memberId,revision]);
 const toggle=async()=>{
  if(busy||status!=="ready")return;
  if(!blocked&&!window.confirm(platformWide?"Block this member? Neither of you can follow, message or interact with each other's posts while signed in. Existing follows will be removed. They won't be notified.":"Block direct messages from this member? They will not be notified. This does not yet hide their public posts."))return;
  setBusy(true);setNotice("");
  try{
   const db=createClient();const {data:{user},error}=await db.auth.getUser();if(error||user?.id!==viewerId||viewerId===memberId)throw Error("Sign in required");
   const global=await memberBlockCapability(db);if(global!==platformWide)throw Error("Member safety changed; retry");
   const result=blocked?await db.from("dm_blocks").delete().eq("blocker_id",viewerId).eq("blocked_id",memberId):await db.from("dm_blocks").insert({blocker_id:viewerId,blocked_id:memberId});
   if(result.error&&!(result.error.code==="23505"&&!blocked))throw Error("Unable to change block");
   if(live.current){
    const next=!blocked;setCanContact(false);setBlocked(next);
    setNotice(next?(global?"Member blocked.":"Direct messages blocked."):(global?"Block removed. Following is not restored automatically.":"Messages unblocked."));
    announceMemberBlockChange({ownerId:viewerId,memberId,blocked:next});
    if(global&&next)onBlocked();else setRevision(v=>v+1);
   }
  }catch{if(live.current){setNotice("Unable to change blocking. Please retry.");setRevision(v=>v+1)}}finally{if(live.current)setBusy(false)}
 };
 return <div className={styles.contactArea}><div className={styles.contactRow}>
 {status==="ready"&&canContact&&!blocked&&!busy?<><div className={styles.followAction}>{followAction}</div><Link href={"/messages?to="+encodeURIComponent(memberId)+"&from=profile"} className={styles.messageAction}>Message</Link></>:<span role="status" className={styles.contactStatus}>{status==="checking"?"Checking availability…":status==="error"?"Interaction status unavailable":blocked?(platformWide?"Member blocked":"Messages blocked"):"Interaction unavailable"}</span>}
 <details className={styles.contactMenu}><summary aria-label="More member actions">•••</summary><div><button type="button" disabled={busy||status!=="ready"} onClick={()=>void toggle()}>{busy?"Saving…":blocked?(platformWide?"Unblock member":"Unblock messages"):(platformWide?"Block member":"Block messages")}</button><small>{platformWide?"Signed-in member interactions. Manage blocks in Privacy & account.":"Direct messages only. Public feed blocking is not yet available."}</small></div></details>
 </div>{notice&&<p role="status">{notice}</p>}</div>;
}
