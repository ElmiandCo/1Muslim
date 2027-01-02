"use client";
import {useEffect,useLayoutEffect,useState,useRef,type CSSProperties} from "react";
import {createClient} from "../../utils/supabase/client";
import "./liverecents-3.css";
import {ACCOUNT_RECENTS_CHANGED,groupAccountRecents,readAccountRecents,recentStorageKey,type AccountRecent,recentTargetView} from "../lib/account-recents.mjs";
import {RECENTS_PAUSE_SUFFIX,RECENTS_CONSENT_SUFFIX,RECENTS_CONSENT_VALUE,hasDeviceRecentConsent} from "../lib/account-recents-client";
type RecentGroup=ReturnType<typeof groupAccountRecents>[number];
const definitiveAuthError=(error:unknown)=>Boolean(error&&typeof error==="object"&&(("status" in error&&(error.status===401||error.status===403))||("name" in error&&error.name==="AuthSessionMissingError")));
/** The preview rotates only real, already-authorized device activity metadata.
 * It is not an unread message or notification feed. */
function RecentGroupCard({group,groupKey,expanded,toggle,onNavigate,index}:{group:RecentGroup;groupKey:string;expanded:boolean;toggle:()=>void;onNavigate:(id:string,href:string)=>void;index:number}){
 const [preview,setPreview]=useState(0),[hovered,setHovered]=useState(false),[focused,setFocused]=useState(false),[reduced,setReduced]=useState(true);
 const latest=group.items[0]?.id;
 useEffect(()=>{const media=window.matchMedia("(prefers-reduced-motion: reduce)");const sync=()=>setReduced(media.matches);sync();media.addEventListener("change",sync);return()=>media.removeEventListener("change",sync)},[]);
 useEffect(()=>{setPreview(0)},[latest]);
 useEffect(()=>{if(reduced||expanded||hovered||focused||group.items.length<2)return;const timer=window.setInterval(()=>setPreview(i=>(i+1)%group.items.length),1000);return()=>window.clearInterval(timer)},[reduced,expanded,hovered,focused,group.items.length,latest]);
 const item=group.items[preview%group.items.length];
 return <div className="smhRecentGroup smhRecentCard" data-recent-group={groupKey} style={{"--smh-recent-delay":Math.min(index,9)*45+"ms"} as CSSProperties}
  onPointerEnter={e=>{if(e.pointerType==="mouse")setHovered(true)}} onPointerLeave={()=>setHovered(false)}
  onFocusCapture={()=>setFocused(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setFocused(false)}}>
  <button className="smhRecentGroupToggle" type="button" aria-expanded={expanded} onClick={toggle}>
   <span className="smhRecentCardSummary"><strong>{group.group}</strong>{!expanded&&item&&<small aria-hidden="true" key={item.id} className="smhRecentPreview">{item.label}</small>}</span>
   <span className="smhRecentCount" aria-label={group.items.length+" recent activities"}>{group.items.length}</span><i aria-hidden="true">{expanded?"⌄":"›"}</i>
  </button>
  {expanded&&<div className="smhRecentGroupRows">{group.items.map(row=><button key={row.id} type="button" onClick={()=>onNavigate(row.id,row.href)}><span><strong>{row.label}</strong><small>{new Date(row.at).toLocaleDateString(undefined,{month:"short",day:"numeric"})} · {new Date(row.at).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})}</small></span><i aria-hidden="true">›</i></button>)}</div>}
 </div>
}
export default function AccountRecentGroups({ownerId,onNavigate}:{ownerId:string;onNavigate:(href:string)=>void}){
 const [query,setQuery]=useState("");
 const [rows,setRows]=useState<AccountRecent[]>([]),[phase,setPhase]=useState<"loading"|"ready"|"unavailable">("loading"),[paused,setPaused]=useState(true),[consented,setConsented]=useState(false);
 const live=useRef(false),verified=useRef(false),actionEpoch=useRef(0),retireAuth=useRef<(definitive:boolean)=>void>(()=>{}),[open,setOpen]=useState<string[]>([]),[notice,setNotice]=useState("");
 useEffect(()=>{
  live.current=true;verified.current=false;setRows([]);setConsented(false);setPaused(true);setPhase("loading");setOpen([]);
  let disposed=false,epoch=0,pageSuspended=false,authAllowed=true;const key=recentStorageKey(ownerId),db=createClient();
  const clear=()=>{actionEpoch.current++;verified.current=false;setRows([]);setConsented(false);setPaused(true);setPhase("loading")};
  // Mutation authorization must retire the same read lease and queued verification.
  retireAuth.current=definitive=>{if(disposed)return;if(definitive)authAllowed=false;epoch++;clear();setPhase("unavailable")};
  const load=()=>{if(disposed||pageSuspended||!verified.current||!key||document.visibilityState==="hidden")return;
   try{const allowed=hasDeviceRecentConsent(key);setConsented(allowed);setRows(allowed?readAccountRecents(localStorage.getItem(key)):[]);setPaused(!allowed||localStorage.getItem(key+RECENTS_PAUSE_SUFFIX)!=="0");setPhase("ready")}catch{setRows([]);setConsented(false);setPaused(true);setPhase("unavailable")}};
  const verify=async()=>{if(disposed||pageSuspended||document.hidden||!authAllowed)return;const ticket=++epoch;clear();try{const {data:{user},error}=await db.auth.getUser();if(disposed||pageSuspended||document.hidden||!authAllowed||ticket!==epoch)return;
   // A definitive denial or different account requires a new matching auth event; a transport error is retryable.
   if(definitiveAuthError(error)||(!error&&(!user||user.id!==ownerId||user.is_anonymous)))authAllowed=false;
   verified.current=Boolean(key&&!error&&user?.id===ownerId&&!user.is_anonymous);if(verified.current)load();else{clear();setPhase("unavailable")}
  }catch(error){if(!disposed&&ticket===epoch){retireAuth.current(definitiveAuthError(error))}}};
  const change=(event:Event)=>{if((event as CustomEvent).detail?.ownerId===ownerId)load()};
  const storage=(event:StorageEvent)=>{if(event.key===null||event.key===key||event.key===key+RECENTS_PAUSE_SUFFIX||event.key===key+RECENTS_CONSENT_SUFFIX)load()};
  // pagehide can precede visibilitychange; auth events must not reopen the cached drawer.
  const hide=()=>{epoch++;clear()},visibility=()=>{if(document.hidden)hide();else void verify()};
  const pagehide=()=>{pageSuspended=true;hide()},pageshow=()=>{pageSuspended=false;visibility()};
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{if(disposed)return;
   authAllowed=Boolean(event!=="SIGNED_OUT"&&session?.user?.id===ownerId&&!session?.user?.is_anonymous);
   epoch++;clear();if(!authAllowed)return;
   const ticket=epoch;void Promise.resolve().then(()=>{if(!disposed&&authAllowed&&ticket===epoch)void verify()});
  });
  window.addEventListener(ACCOUNT_RECENTS_CHANGED,change);window.addEventListener("storage",storage);window.addEventListener("pagehide",pagehide);window.addEventListener("pageshow",pageshow);document.addEventListener("visibilitychange",visibility);void verify();
  return()=>{disposed=true;live.current=false;verified.current=false;actionEpoch.current++;epoch++;subscription.unsubscribe();window.removeEventListener(ACCOUNT_RECENTS_CHANGED,change);window.removeEventListener("storage",storage);window.removeEventListener("pagehide",pagehide);window.removeEventListener("pageshow",pageshow);document.removeEventListener("visibilitychange",visibility)};
 },[ownerId]);
 const update=async(action:"clear"|"pause"|"enable")=>{
  const db=createClient(),key=recentStorageKey(ownerId);
  if(!key||!verified.current||document.hidden)return;
  const lease=actionEpoch.current;let authPending=true;
  try{const {data:{user},error}=await db.auth.getUser();authPending=false;if(!live.current||!verified.current||document.hidden||actionEpoch.current!==lease)return;
   if(error||user?.id!==ownerId||user.is_anonymous){retireAuth.current(error?definitiveAuthError(error):true);return}
   if(action==="clear"){
    if(!window.confirm("Stop and clear this device's recent activity? Your messages, posts and saved conversations will not be deleted."))return;
    localStorage.setItem(key+RECENTS_PAUSE_SUFFIX,"1");localStorage.removeItem(key+RECENTS_CONSENT_SUFFIX);localStorage.removeItem(key);
    setRows([]);setConsented(false);setPaused(true);setNotice("Device activity stopped and cleared.");
   }else if(action==="enable"){
    if(hasDeviceRecentConsent(key))return;
    // Never adopt old rows collected without this exact choice.
    localStorage.setItem(key+RECENTS_PAUSE_SUFFIX,"1");localStorage.removeItem(key);
    localStorage.setItem(key+RECENTS_CONSENT_SUFFIX,RECENTS_CONSENT_VALUE);localStorage.setItem(key+RECENTS_PAUSE_SUFFIX,"0");
    setConsented(true);setPaused(false);setNotice("Device activity enabled.");
   }else{
    if(!hasDeviceRecentConsent(key))return;
    const next=localStorage.getItem(key+RECENTS_PAUSE_SUFFIX)==="0";
    localStorage.setItem(key+RECENTS_PAUSE_SUFFIX,next?"1":"0");setPaused(next);setNotice(next?"Device activity paused.":"Device activity resumed.");
   }
   window.dispatchEvent(new CustomEvent(ACCOUNT_RECENTS_CHANGED,{detail:{ownerId}}));
  }catch(error){if(live.current&&actionEpoch.current===lease&&!document.hidden){if(authPending)retireAuth.current(definitiveAuthError(error));setNotice("Could not update device history.")}}
 };
 const navigateRecent=async(id:string,href:string)=>{
  const key=recentStorageKey(ownerId);
  if(!key||!live.current||!verified.current||document.hidden)return;
  const lease=actionEpoch.current;
  let authPending=true;
  try{
   const {data:{user},error}=await createClient().auth.getUser();authPending=false;
   if(!live.current||!verified.current||document.hidden||actionEpoch.current!==lease)return;
   if(error||user?.id!==ownerId||user.is_anonymous){retireAuth.current(error?definitiveAuthError(error):true);return}
   // A row can be removed or consent revoked while authorization is pending.
   if(!hasDeviceRecentConsent(key)||!readAccountRecents(localStorage.getItem(key)).some(row=>row.id===id&&recentTargetView(row.target)?.href===href))return;
   actionEpoch.current++;
   onNavigate(href);
  }catch(error){
   if(live.current&&actionEpoch.current===lease&&!document.hidden){if(authPending)retireAuth.current(definitiveAuthError(error));setNotice("Could not open device activity.")}
  }
 };
 // One visible entry per destination within the current week; older activity
 // remains discoverable in its own Prior Week section.
 const now=Date.now(),weekStart=new Date(now);
 weekStart.setHours(0,0,0,0);
 weekStart.setDate(weekStart.getDate()-((weekStart.getDay()+6)%7));
 const cutoff=weekStart.getTime();
 const seen=new Set<string>();
 const unique=rows.filter(row=>{
  const view=recentTargetView(row.target);
  if(!view)return false;
  const key=(row.at<cutoff?"prior:":"current:")+view.key;
  if(seen.has(key))return false;
  seen.add(key);return true;
 });
 const needle=query.trim().toLocaleLowerCase();
 const matching=unique.filter(row=>{
  const view=recentTargetView(row.target);
  return !needle||Boolean(view&&(view.group+" "+view.label).toLocaleLowerCase().includes(needle));
 });
 const current=matching.filter(row=>row.at>=cutoff),prior=matching.filter(row=>row.at<cutoff);
 const groups=groupAccountRecents(current);
 const priorGroups=groupAccountRecents(prior);
 const root=useRef<HTMLElement>(null),previous=useRef(new Map<string,number>());
 const order=[...groups.map(g=>"current:"+g.group),...priorGroups.map(g=>"prior:"+g.group)].join("\u001f");
 useLayoutEffect(()=>{
  const node=root.current;if(!node||phase!=="ready"){previous.current.clear();return}
  const candidates=Array.from(node.querySelectorAll<HTMLElement>("[data-recent-group]")).slice(0,10);
  const next=new Map(candidates.map(el=>[el.dataset.recentGroup!,el.offsetTop]));
  const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const animate=!reduce&&!open.length&&!node.contains(document.activeElement);
  const animations:Animation[]=[];
  if(animate)candidates.forEach((el,index)=>{const old=previous.current.get(el.dataset.recentGroup!);const delta=old===undefined?0:old-el.offsetTop;if(delta&&typeof el.animate==="function")animations.push(el.animate([{transform:"translateY("+delta+"px)"},{transform:"translateY(0)"}],{duration:360,delay:Math.min(index,9)*45,easing:"cubic-bezier(.2,.8,.2,1)",fill:"backwards"}))});
  previous.current=next;return()=>animations.forEach(animation=>animation.cancel());
 },[order,phase,open.length]);
 // A pending owner check is not an activity row. Do not create a stack of
 // placeholder cards or imply that unknown/failed history is empty.
 if(phase==="loading")return <span className="smhRecentScreenReader" role="status">Checking device activity</span>;
 if(phase==="unavailable")return <details className="smhRecentPrivacy"><summary>Device activity unavailable</summary><p>Try reopening the menu. Current-session HudHud activity remains separate.</p></details>;
 return <section ref={root} className="smhRecentGroups" aria-label="Recent app activity">
  <label className="smhLrcSearch"><span className="smhRecentScreenReader">Search recent activity</span><input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search your activity" autoComplete="off" aria-label="Search recent activity"/></label>
  {groups.length>0&&<div className="smhRecentGroupIntro"><strong>This Week</strong><span>{current.length} topics</span></div>}
  {groups.map((group,index)=>{const groupKey="current:"+group.group;return <RecentGroupCard key={groupKey} groupKey={groupKey} group={group} index={index} expanded={open.includes(groupKey)} toggle={()=>setOpen(v=>v.includes(groupKey)?v.filter(x=>x!==groupKey):[...v,groupKey])} onNavigate={(id,href)=>void navigateRecent(id,href)}/>})}
  {priorGroups.length>0&&<div className="smhRecentGroupIntro"><strong>Prior Week</strong><span>{prior.length} topics</span></div>}
  {priorGroups.map((group,index)=>{const groupKey="prior:"+group.group;return <RecentGroupCard key={groupKey} groupKey={groupKey} group={group} index={groups.length+index} expanded={open.includes(groupKey)} toggle={()=>setOpen(v=>v.includes(groupKey)?v.filter(x=>x!==groupKey):[...v,groupKey])} onNavigate={(id,href)=>void navigateRecent(id,href)}/>})}
  {needle&&!matching.length&&<p role="status">No matching recent activity.</p>}
  <details className="smhRecentPrivacy"><summary>Activity privacy{!consented?" · off":paused?" · paused":""}</summary><p>If enabled, keeps up to 50 supported app activities for up to 30 days on this device, including supported page visits and links to opened profiles, posts and conversations. Separate from AI memory. No passwords, form values, message content or deleted text.</p>{consented?<button type="button" onClick={()=>void update("pause")}>{paused?"Resume activity":"Pause activity"}</button>:<button type="button" onClick={()=>void update("enable")}>Enable device activity</button>}<button type="button" onClick={()=>void update("clear")}>Stop &amp; clear activity</button></details>
  {notice&&<p role="status">{notice}</p>}
 </section>;
}
