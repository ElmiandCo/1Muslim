"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "../../utils/supabase/client";
import HudHudCreatorStudio from "../search/HudHudCreatorStudio";
import {readStoriesHandoff,storiesHandoffKey,type StoriesLaunch,type StoriesLaunchMode} from "../search/stories-launch";

export default function StoriesWorkspace({memberId,name,avatar,requestedMode,nonce}:{memberId:string;name:string;avatar:string;requestedMode:StoriesLaunchMode;nonce:string}){
 const router=useRouter();
 const [launch,setLaunch]=useState<StoriesLaunch|null>(null);
 const [night,setNight]=useState(false);
 const [authorized,setAuthorized]=useState(false);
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
 return <main aria-label="Stories by HudHud" style={{padding:"max(12px,env(safe-area-inset-top)) 10px max(16px,env(safe-area-inset-bottom))"}}>
  {launch&&authorized&&<img src="/stories-by-hudhud-banner.PNG" alt="Stories by HudHud — Muslim Heroes, AI Characters, Your Stories" style={{display:"block",width:"100%",maxWidth:1000,aspectRatio:"16 / 9",objectFit:"cover",margin:"0 auto 14px",borderRadius:18}}/>}
  {launch&&authorized?<HudHudCreatorStudio key={memberId+":"+requestedMode+":"+nonce} memberId={memberId} name={name} avatar={avatar} night={night} initialCharacter={launch.mode==="character"} initialCharacterDescription={launch.mode==="character"?launch.prompt:""} initialStory={launch.mode==="video"?launch.prompt:""} startNewProject={launch.mode==="video"} onClose={()=>router.replace("/search")}/>:<p role="status">Opening your private studio…</p>}
 </main>;
}
