"use client";
import {useEffect,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {decodeIncomingView,type IncomingGroup} from "../lib/recents-incoming.mjs";
function IncomingCard({group,onNavigate}:{group:IncomingGroup;onNavigate:(href:string)=>void}){
 const [expanded,setExpanded]=useState(false),[index,setIndex]=useState(0),[focused,setFocused]=useState(false),[hovered,setHovered]=useState(false),[reduced,setReduced]=useState(true);
 const label=group.kind==="messages"?"Messages":"Notifications",latest=group.rows[0]?.id;
 useEffect(()=>{const m=window.matchMedia("(prefers-reduced-motion: reduce)");const sync=()=>setReduced(m.matches);sync();m.addEventListener("change",sync);return()=>m.removeEventListener("change",sync)},[]);
 useEffect(()=>setIndex(0),[latest]);
 useEffect(()=>{if(expanded||focused||hovered||reduced||group.rows.length<2)return;const id=window.setInterval(()=>setIndex(v=>(v+1)%group.rows.length),1000);return()=>window.clearInterval(id)},[expanded,focused,hovered,reduced,group.rows.length,latest]);
 const preview=group.rows.length?group.rows[index%group.rows.length]:undefined;
 const someUnread=(group.unread??0)>0||group.rows.some(row=>row.unread);
 const avatar=(url:string|null,title:string)=>url?<img className="smhIncomingAvatar" src={url} alt="" loading="lazy" referrerPolicy="no-referrer"/>:<span className="smhIncomingAvatar smhIncomingInitial" aria-hidden="true">{title.slice(0,1).toUpperCase()||"•"}</span>;
 return <div className="smhRecentGroup smhIncomingCard" onPointerEnter={event=>{if(event.pointerType==="mouse")setHovered(true)}} onPointerLeave={()=>setHovered(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setFocused(false)}}>
  <button className="smhRecentGroupToggle" type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>
   <span className="smhIncomingGlyph" aria-hidden="true">{group.kind==="messages"?"▤":"◇"}</span>
   <span className="smhRecentCardSummary"><strong>{label}</strong>{!expanded&&preview&&<small className="smhRecentPreview" key={preview.id} aria-hidden="true">{preview.title}</small>}</span>
   {someUnread&&<span className="smhIncomingUnread" aria-label={group.unread!==null?group.unread+" unread":"Unread activity in preview"}>{group.unread!==null&&group.unread>0?group.unread:"•"}</span>}
   <i aria-hidden="true">{expanded?"⌄":"›"}</i>
  </button>
  {expanded&&<div className="smhRecentGroupRows">
   {group.rows.map(row=><button className="smhIncomingRow" key={row.id} type="button" onClick={()=>onNavigate(row.href)}>{avatar(row.avatar,row.title)}<span><strong>{row.title}{row.unread&&<i className="smhIncomingSmallDot" aria-label="Unread"/>}</strong><small>{row.body||new Date(row.at).toLocaleString()}</small></span><i aria-hidden="true">›</i></button>)}
   {group.unread===null&&<p>Unread total unavailable; showing verified recent activity.</p>}
   <button type="button" onClick={()=>onNavigate(group.kind==="messages"?"/messages":"/notifications")}>View all {label.toLowerCase()} <i aria-hidden="true">›</i></button>
  </div>}
 </div>;
}
/** Only mounted inside the open verified owner's drawer. No private content
 * enters device history, storage, speech, analytics, or the guest experience. */
export default function AccountIncomingRecents({ownerId,onNavigate}:{ownerId:string;onNavigate:(href:string)=>void}){
 const [groups,setGroups]=useState<IncomingGroup[]>([]),[unavailable,setUnavailable]=useState(false);
 const live=useRef(0);
 useEffect(()=>{
  const db=createClient();let disposed=false,authorized=false,pageSuspended=false,authAllowed=true,request:AbortController|null=null,verifyEpoch=0,authTimer:number|undefined;
  let retryAuth=false;
  const clear=()=>{live.current++;request?.abort();request=null;setGroups([]);setUnavailable(false)};
  const refresh=async()=>{
   if(disposed||pageSuspended||!authorized||document.hidden||request)return;
   const epoch=live.current,controller=new AbortController();request=controller;
   // A stalled fetch or response body must not leave private previews visible indefinitely.
   const deadline=window.setTimeout(()=>{
    if(disposed||epoch!==live.current||request!==controller)return;
    clear();setUnavailable(true);
   },10000);
   try{
    const res=await fetch("/api/recents/incoming",{credentials:"same-origin",cache:"no-store",headers:{"x-recents-owner":ownerId},signal:controller.signal});
    // A definitive server authorization rejection revokes the current owner lease.
    // Do not let a focus/poll retry restore rows from a stale local session.
    if(res.status===401||res.status===403){
     if(!disposed&&!controller.signal.aborted&&epoch===live.current&&request===controller){authAllowed=false;hide();setUnavailable(true)}
     return;
    }
    if(!res.ok)throw Error("Unavailable");
    const value=await res.json(),next=decodeIncomingView(value,ownerId,process.env.NEXT_PUBLIC_SUPABASE_URL);
    if(!next)throw Error("Invalid response");
    if(!disposed&&!pageSuspended&&authorized&&!document.hidden&&epoch===live.current&&request===controller){setGroups(next);setUnavailable(value.partial===true)}
   }catch{if(!disposed&&!controller.signal.aborted&&epoch===live.current&&request===controller){setGroups([]);setUnavailable(true)}}
   finally{window.clearTimeout(deadline);if(request===controller)request=null}
  };
  // Retire prior authorization before awaiting Auth; late results cannot refill private rows.
  const verify=async()=>{if(disposed||pageSuspended||document.hidden||!authAllowed)return;const ticket=++verifyEpoch;authorized=false;retryAuth=false;clear();try{
   const {data:{user},error}=await db.auth.getUser();
   if(disposed||pageSuspended||!authAllowed||ticket!==verifyEpoch||document.hidden)return;
   authorized=Boolean(!error&&user?.id===ownerId&&!user.is_anonymous);
   if(!authorized){
    retryAuth=Boolean(error&&(error.name==="AuthRetryableFetchError"||error.status===0||error.status===408||error.status===429||(typeof error.status==="number"&&error.status>=500&&error.status<=599)));
    if(!retryAuth)authAllowed=false;
    clear();setUnavailable(true);return
   }
   void refresh();
  }catch{if(!disposed&&ticket===verifyEpoch){authorized=false;retryAuth=true;clear();setUnavailable(true)}}};
  const hide=()=>{authorized=false;retryAuth=false;verifyEpoch++;window.clearTimeout(authTimer);clear()};
  // pagehide can precede visibilitychange; only pageshow releases this latch.
  const suspend=()=>{pageSuspended=true;hide()};
  const visible=()=>{if(document.hidden)hide();else if(!pageSuspended)void verify()};
  const resume=()=>{pageSuspended=false;visible()};
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
   if(disposed)return;
   // Even while suspended, remember sign-out or an announced different owner.
   authAllowed=Boolean(event!=="SIGNED_OUT"&&session?.user?.id===ownerId&&!session?.user?.is_anonymous);
   hide(); // retire synchronously, including same-owner token/session changes
   if(!authAllowed||pageSuspended)return;
   const ticket=verifyEpoch;
   authTimer=window.setTimeout(()=>{if(ticket===verifyEpoch&&authAllowed)void verify()},0);
  });
  const interval=window.setInterval(()=>{if(retryAuth)void verify();else void refresh()},15000);
  window.addEventListener("pagehide",suspend);window.addEventListener("pageshow",resume);window.addEventListener("focus",visible);document.addEventListener("visibilitychange",visible);
  void verify();
  return()=>{disposed=true;authorized=false;verifyEpoch++;live.current++;request?.abort();window.clearInterval(interval);window.clearTimeout(authTimer);subscription.unsubscribe();window.removeEventListener("pagehide",suspend);window.removeEventListener("pageshow",resume);window.removeEventListener("focus",visible);document.removeEventListener("visibilitychange",visible)};
 },[ownerId]);
 return <section className="smhIncomingGroups" aria-label="Incoming activity">
  {groups.map(group=><IncomingCard key={group.kind} group={group} onNavigate={onNavigate}/>)}
  {unavailable&&<p className="smhRecentScreenReader" role="status">Some incoming activity is unavailable. Open Messages or Notifications to check.</p>}
 </section>;
}
