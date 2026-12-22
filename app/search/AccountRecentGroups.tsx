"use client";
import {useEffect,useState,useRef} from "react";
import {createClient} from "../../utils/supabase/client";
import {ACCOUNT_RECENTS_CHANGED,groupAccountRecents,readAccountRecents,recentStorageKey,type AccountRecent} from "../lib/account-recents.mjs";
import {RECENTS_PAUSE_SUFFIX,RECENTS_CONSENT_SUFFIX,RECENTS_CONSENT_VALUE,hasDeviceRecentConsent} from "../lib/account-recents-client";
export default function AccountRecentGroups({ownerId,onNavigate}:{ownerId:string;onNavigate:(href:string)=>void}){
 const [rows,setRows]=useState<AccountRecent[]>([]),[phase,setPhase]=useState<"loading"|"ready"|"unavailable">("loading"),[paused,setPaused]=useState(true),[consented,setConsented]=useState(false);
 const live=useRef(false),verified=useRef(false),[open,setOpen]=useState<string[]>([]),[notice,setNotice]=useState("");
 useEffect(()=>{
  live.current=true;verified.current=false;setRows([]);setConsented(false);setPaused(true);setPhase("loading");setOpen([]);
  let disposed=false,epoch=0;const key=recentStorageKey(ownerId),db=createClient();
  const clear=()=>{verified.current=false;setRows([]);setConsented(false);setPaused(true);setPhase("loading")};
  const load=()=>{if(disposed||!verified.current||!key||document.visibilityState==="hidden")return;
   try{const allowed=hasDeviceRecentConsent(key);setConsented(allowed);setRows(allowed?readAccountRecents(localStorage.getItem(key)):[]);setPaused(!allowed||localStorage.getItem(key+RECENTS_PAUSE_SUFFIX)!=="0");setPhase("ready")}catch{setRows([]);setConsented(false);setPaused(true);setPhase("unavailable")}};
  const verify=async()=>{const ticket=++epoch;try{const {data:{user},error}=await db.auth.getUser();if(disposed||ticket!==epoch)return;
   verified.current=Boolean(key&&!error&&user?.id===ownerId&&!user.is_anonymous);if(verified.current)load();else{clear();setPhase("unavailable")}
  }catch{if(!disposed&&ticket===epoch){clear();setPhase("unavailable")}}};
  const change=(event:Event)=>{if((event as CustomEvent).detail?.ownerId===ownerId)load()};
  const storage=(event:StorageEvent)=>{if(event.key===null||event.key===key||event.key===key+RECENTS_PAUSE_SUFFIX||event.key===key+RECENTS_CONSENT_SUFFIX)load()};
  const hide=()=>{epoch++;clear()},visibility=()=>{if(document.hidden)hide();else void verify()};
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{if(disposed)return;if(event==="SIGNED_OUT"||session?.user?.id!==ownerId||session?.user?.is_anonymous){epoch++;clear();return}void Promise.resolve().then(verify)});
  window.addEventListener(ACCOUNT_RECENTS_CHANGED,change);window.addEventListener("storage",storage);window.addEventListener("pagehide",hide);window.addEventListener("pageshow",visibility);document.addEventListener("visibilitychange",visibility);void verify();
  return()=>{disposed=true;live.current=false;verified.current=false;epoch++;subscription.unsubscribe();window.removeEventListener(ACCOUNT_RECENTS_CHANGED,change);window.removeEventListener("storage",storage);window.removeEventListener("pagehide",hide);window.removeEventListener("pageshow",visibility);document.removeEventListener("visibilitychange",visibility)};
 },[ownerId]);
 const update=async(action:"clear"|"pause"|"enable")=>{
  const db=createClient(),key=recentStorageKey(ownerId);
  if(!key||!verified.current)return;
  try{const {data:{user},error}=await db.auth.getUser();if(error||user?.id!==ownerId||user.is_anonymous||!live.current||!verified.current)return;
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
  }catch{setNotice("Could not update device history.")}
 };
 const groups=groupAccountRecents(rows);
 return <section className="smhRecentGroups" aria-label="Recent app activity">
  <div className="smhRecentGroupIntro"><strong>Activity</strong><span>{phase==="ready"?rows.length+" recent":""}</span></div>
  {phase==="loading"?<p role="status">Opening activity…</p>:phase==="unavailable"?<p role="status">Device history unavailable.</p>:<>
   {!groups.length&&<p>{!consented?"Device activity is off. Current-session HudHud ReCents remain available.":paused?"Activity history is paused.":"Your recent app activity will appear here."}</p>}
   {groups.map(({group,items})=><div className="smhRecentGroup" key={group}><button className="smhRecentGroupToggle" type="button" aria-expanded={open.includes(group)} onClick={()=>setOpen(v=>v.includes(group)?v.filter(x=>x!==group):[...v,group])}><strong>{group}</strong><span>{items.length}</span><i aria-hidden="true">{open.includes(group)?"⌄":"›"}</i></button>
    {open.includes(group)&&<div className="smhRecentGroupRows">{items.map(row=><button key={row.id} type="button" onClick={()=>onNavigate(row.href)}><span><strong>{row.label}</strong><small>{new Date(row.at).toLocaleDateString(undefined,{month:"short",day:"numeric"})} · {new Date(row.at).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})}</small></span><i aria-hidden="true">›</i></button>)}</div>}
   </div>)}
   <details className="smhRecentPrivacy" open={!consented||undefined}><summary>Activity privacy</summary><p>If enabled, keeps up to 50 supported app activities for up to 30 days on this device, including supported page visits and links to opened profiles, posts and conversations. Separate from AI memory. No passwords, form values, message content or deleted text.</p>{consented?<button type="button" onClick={()=>void update("pause")}>{paused?"Resume activity":"Pause activity"}</button>:<button type="button" onClick={()=>void update("enable")}>Enable device activity</button>}<button type="button" onClick={()=>void update("clear")}>Stop &amp; clear activity</button></details>
  </>}
  {notice&&<p role="status">{notice}</p>}
 </section>;
}
