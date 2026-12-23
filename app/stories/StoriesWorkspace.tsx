"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "../../utils/supabase/client";
import HudHudCreatorStudio from "../search/HudHudCreatorStudio";
import PrivateFileIntake from "../components/PrivateFileIntake";
import {privateVisualPayload} from "../lib/private-file-handoff.mjs";
import type {HudHudVisualAttachment} from "../lib/hudhud-visual-media";
import {hudHudResponseLanguage} from "../lib/hudhud-language-preference";
import {readStoriesHandoff,storiesHandoffKey,type StoriesLaunch,type StoriesLaunchMode} from "../search/stories-launch";

export default function StoriesWorkspace({memberId,name,avatar,requestedMode,nonce}:{memberId:string;name:string;avatar:string;requestedMode:StoriesLaunchMode;nonce:string}){
 const router=useRouter();
 const [launch,setLaunch]=useState<StoriesLaunch|null>(null);
 const [night,setNight]=useState(false);
 const [authorized,setAuthorized]=useState(false);
 const [referenceDraft,setReferenceDraft]=useState(""),[referenceVersion,setReferenceVersion]=useState(0);
 const consumed=useRef<{key:string;launch:StoriesLaunch}|null>(null);
 useEffect(()=>{
  // React's development effect replay must not consume the one-time prompt twice.
  const launchKey=memberId+":"+requestedMode+":"+nonce;
  if(consumed.current?.key===launchKey){setLaunch(consumed.current.launch);return}
  let handoff:StoriesLaunch|null=null;
  if(nonce){
   try{const key=storiesHandoffKey(memberId);handoff=readStoriesHandoff(sessionStorage.getItem(key),nonce,requestedMode,Date.now());if(handoff)sessionStorage.removeItem(key)}catch{}
  }
  // The URL contains only an opaque, expiring identifier, never the creative prompt.
  const resolved=handoff??{mode:requestedMode,prompt:""};
  consumed.current={key:launchKey,launch:resolved};setLaunch(resolved);
 },[memberId,requestedMode,nonce]);
 useEffect(()=>{
  let live=true,epoch=0;const client=createClient();
  const verify=async()=>{const ticket=++epoch;try{const {data:{user},error}=await client.auth.getUser();if(!live||ticket!==epoch)return;if(error||!user||user.is_anonymous||user.id!==memberId){setAuthorized(false);router.replace("/auth?next=%2Fstories&login=1");return}setAuthorized(true)}catch{if(live&&ticket===epoch)setAuthorized(false)}};
  void verify();
  const {data:{subscription}}=client.auth.onAuthStateChange((event,session)=>{if(!live)return;if(event==="SIGNED_OUT"||!session||session.user.id!==memberId||session.user.is_anonymous){epoch++;setAuthorized(false);router.replace("/auth?next=%2Fstories&login=1");return}if(event==="SIGNED_IN"||event==="USER_UPDATED")void Promise.resolve().then(verify)});
  const resume=()=>{if(document.visibilityState!=="hidden")void verify()};const hide=()=>{epoch++;setAuthorized(false)};
  window.addEventListener("pagehide",hide);window.addEventListener("pageshow",resume);window.addEventListener("focus",resume);
  return()=>{live=false;epoch++;subscription.unsubscribe();window.removeEventListener("pagehide",hide);window.removeEventListener("pageshow",resume);window.removeEventListener("focus",resume)};
 },[memberId,router]);
 useEffect(()=>{
  const root=document.documentElement;
  const sync=()=>setNight(root.dataset.oneChrome==="night");
  sync();const observer=new MutationObserver(sync);observer.observe(root,{attributes:true,attributeFilter:["data-one-chrome"]});
  return()=>observer.disconnect();
 },[]);
 useEffect(()=>{if(!authorized)setReferenceDraft("");const hide=()=>setReferenceDraft("");const visibility=()=>{if(document.hidden)hide()};window.addEventListener("pagehide",hide);document.addEventListener("visibilitychange",visibility);return()=>{window.removeEventListener("pagehide",hide);document.removeEventListener("visibilitychange",visibility)}},[authorized]);
 const analyzeReference=async(direction:string,media:HudHudVisualAttachment,owner:string,signal:AbortSignal)=>{
  if(!authorized||owner!==memberId||signal.aborted)return false;
  try{
   const message=("Draft a concise editable story direction based on the visible reference. Do not invent identities or claim actual rendering. User direction: "+direction).slice(0,1800);
   const res=await fetch("/api/discover/ask",{method:"POST",headers:{"Content-Type":"application/json","x-hudhud-private-media":"1"},body:JSON.stringify(privateVisualPayload(owner,message,media,hudHudResponseLanguage())),cache:"no-store",credentials:"same-origin",signal});
   const data=await res.json();const {data:{user},error}=await createClient().auth.getUser();
   if(signal.aborted||document.hidden||error||user?.id!==memberId||user.is_anonymous||!res.ok||typeof data.reply!=="string"||!data.reply.trim())return false;
   setReferenceDraft(data.reply.trim().slice(0,1200));return true;
  }catch{return false}
 };
 return <main aria-label="Stories by HudHud" style={{padding:"max(12px,env(safe-area-inset-top)) 10px max(16px,env(safe-area-inset-bottom))"}}>
  {authorized&&<PrivateFileIntake key={memberId} ownerId={memberId} destination="stories" onSubmit={analyzeReference} successNotice="Reference analysis ready. Review the suggested story direction below."/>}
  {authorized&&referenceDraft&&<section aria-label="Reference story direction" style={{padding:14,margin:"8px 0",border:"1px solid #8eb1b5",borderRadius:14}}><h2>Reference story direction</h2><p>Review and edit this suggested direction. The attached visual remains local except for frames explicitly sent for analysis; reference-conditioned rendering is not connected here.</p><textarea aria-label="Edit reference story direction" rows={5} maxLength={1200} style={{width:"100%"}} value={referenceDraft} onChange={event=>setReferenceDraft(event.target.value)}/><button type="button" disabled={!referenceDraft.trim()} onClick={()=>{if(window.confirm("Open a new Stories draft from this direction? Existing saved drafts are not deleted.")){setLaunch({mode:"video",prompt:referenceDraft.trim()});setReferenceVersion(v=>v+1);setReferenceDraft("")}}}>Use direction in Stories</button><button type="button" onClick={()=>setReferenceDraft("")}>Discard direction</button></section>}
  {launch&&authorized?<HudHudCreatorStudio key={memberId+":"+requestedMode+":"+nonce+":"+referenceVersion} memberId={memberId} name={name} avatar={avatar} night={night} initialCharacter={launch.mode==="character"} initialCharacterDescription={launch.mode==="character"?launch.prompt:""} initialStory={launch.mode==="video"?launch.prompt:""} startNewProject={launch.mode==="video"} onClose={()=>router.replace("/search")}/>:<p role="status">Opening your private studio…</p>}
 </main>;
}
