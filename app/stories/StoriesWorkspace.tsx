"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import HudHudCreatorStudio from "../search/HudHudCreatorStudio";
import {readStoriesHandoff,storiesHandoffKey,type StoriesLaunch,type StoriesLaunchMode} from "../search/stories-launch";

export default function StoriesWorkspace({memberId,name,avatar,requestedMode,nonce}:{memberId:string;name:string;avatar:string;requestedMode:StoriesLaunchMode;nonce:string}){
 const router=useRouter();
 const [launch,setLaunch]=useState<StoriesLaunch|null>(null);
 const [night,setNight]=useState(false);
 useEffect(()=>{
  let handoff:StoriesLaunch|null=null;
  if(nonce){
   try{const key=storiesHandoffKey(memberId);handoff=readStoriesHandoff(sessionStorage.getItem(key),nonce,requestedMode,Date.now());if(handoff)sessionStorage.removeItem(key)}catch{}
   // Remove even the opaque one-time identifier from the visible URL.
   const url=new URL(window.location.href);url.searchParams.delete("draft");window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);
  }
  setLaunch(handoff??{mode:requestedMode,prompt:""});
 },[memberId,requestedMode,nonce]);
 useEffect(()=>{
  const root=document.documentElement;
  const sync=()=>setNight(root.dataset.oneChrome==="night");
  sync();const observer=new MutationObserver(sync);observer.observe(root,{attributes:true,attributeFilter:["data-one-chrome"]});
  return()=>observer.disconnect();
 },[]);
 return <main aria-label="Stories by HudHud" style={{padding:"max(12px,env(safe-area-inset-top)) 10px max(88px,env(safe-area-inset-bottom))"}}>
  {launch?<HudHudCreatorStudio memberId={memberId} name={name} avatar={avatar} night={night} initialCharacter={launch.mode==="character"} initialCharacterDescription={launch.mode==="character"?launch.prompt:""} initialStory={launch.mode==="video"?launch.prompt:""} startNewProject={launch.mode==="video"} onClose={()=>router.replace("/search")}/>:<p role="status">Opening your private studio…</p>}
 </main>;
}
