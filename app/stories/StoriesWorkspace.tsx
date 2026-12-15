"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import HudHudCreatorStudio from "../search/HudHudCreatorStudio";
import {readStoriesHandoff,storiesHandoffKey,type StoriesLaunch,type StoriesLaunchMode} from "../search/stories-launch";

export default function StoriesWorkspace({memberId,name,avatar,requestedMode,nonce}:{memberId:string;name:string;avatar:string;requestedMode:StoriesLaunchMode;nonce:string}){
 const router=useRouter();
 const [launch,setLaunch]=useState<StoriesLaunch|null>(null);
 const [night,setNight]=useState(false);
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
  const root=document.documentElement;
  const sync=()=>setNight(root.dataset.oneChrome==="night");
  sync();const observer=new MutationObserver(sync);observer.observe(root,{attributes:true,attributeFilter:["data-one-chrome"]});
  return()=>observer.disconnect();
 },[]);
 return <main aria-label="Stories by HudHud" style={{padding:"max(12px,env(safe-area-inset-top)) 10px max(88px,env(safe-area-inset-bottom))"}}>
  {launch?<HudHudCreatorStudio key={memberId+":"+requestedMode+":"+nonce} memberId={memberId} name={name} avatar={avatar} night={night} initialCharacter={launch.mode==="character"} initialCharacterDescription={launch.mode==="character"?launch.prompt:""} initialStory={launch.mode==="video"?launch.prompt:""} startNewProject={launch.mode==="video"} onClose={()=>router.replace("/search")}/>:<p role="status">Opening your private studio…</p>}
 </main>;
}
