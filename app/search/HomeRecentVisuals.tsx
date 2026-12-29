"use client";
import {useEffect,useMemo,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {hudHudFamilyPhotoMetadataAllowed,hudHudPhotoIsSuitableDisplayFormat} from "../lib/hudhud-family-visual-safety";
import {selectSavedTopicVisual,uniqueSavedTopics} from "./home-recent-visuals.mjs";
import type {RecentSavedTopicVisual} from "./home-recent-visuals.mjs";
type Title={id:string;title:string};
type Photo={imageUrl:string;thumbnailUrl:string;pageUrl:string;title:string;source:string};
type Topic={id:string;title:string;photos:Photo[]};
/** Read original saved image metadata only from existing private HudHud sessions.
 * The caller restores the canonical Home conversation; this is not a new player. */
export default function HomeRecentVisuals({ownerId,sessions,onSelect,onOpenVisuals,onTopics,inline=false}:{
 ownerId:string;sessions:Title[];onSelect:(id:string)=>Promise<boolean>;
 onOpenVisuals?:(topic:RecentSavedTopicVisual)=>void;
 onTopics?:(topics:RecentSavedTopicVisual[])=>void;inline?:boolean;
}){
 const [topics,setTopics]=useState<Topic[]>([]);
 const [unavailable,setUnavailable]=useState<string[]>([]);
 const [opening,setOpening]=useState("");
 const [notice,setNotice]=useState("");
 const candidates=useMemo(()=>sessions.slice(0,12),[sessions]);
 const ids=candidates.map(item=>item.id).join("|");
 useEffect(()=>{
  let disposed=false;
  const controller=new AbortController(),db=createClient();
  setTopics([]);onTopics?.([]);setUnavailable([]);setNotice("");
  const clear=()=>{controller.abort();if(!disposed){setTopics([]);onTopics?.([]);setUnavailable([]);setNotice("");setOpening("")}};
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
   if(event==="SIGNED_OUT"||(session?.user&&(session.user.id!==ownerId||session.user.is_anonymous)))clear();
  });
  const visibility=()=>{if(document.hidden)clear()};
  window.addEventListener("pagehide",clear);
  document.addEventListener("visibilitychange",visibility);
  void (async()=>{
   try{
    const first=await db.auth.getUser();
    if(disposed||controller.signal.aborted||first.error||first.data.user?.id!==ownerId||
     first.data.user.is_anonymous)return;
    const found:Topic[]=[];
    for(const row of candidates){
     if(disposed||controller.signal.aborted||document.hidden||found.length>=6)break;
     const response=await fetch("/api/hudhud/memory?session="+encodeURIComponent(row.id),{
      cache:"no-store",credentials:"same-origin",headers:{"x-hudhud-owner":ownerId},
      signal:controller.signal
     });
     if(!response.ok)continue;
     const reply=await response.json();
     const candidate=selectSavedTopicVisual(reply,ownerId,row.id,row.title) as Topic|null;
     if(!candidate)continue;
     const photos=candidate.photos.filter(photo=>
      hudHudFamilyPhotoMetadataAllowed(photo)&&hudHudPhotoIsSuitableDisplayFormat(photo,candidate.title));
     if(photos.length){
      // Count DISTINCT topics before taking the six-tile cutoff.
      const next=uniqueSavedTopics([...found,{...candidate,photos}],6) as Topic[];
      found.splice(0,found.length,...next);
     }
    }
    const last=await db.auth.getUser();
    if(!disposed&&!controller.signal.aborted&&!document.hidden&&!last.error&&
     last.data.user?.id===ownerId&&!last.data.user.is_anonymous)
     {const foundTopics=uniqueSavedTopics(found,6) as Topic[];setTopics(foundTopics);onTopics?.(foundTopics)}
   }catch{/* No imaginary photos or replacement image searches. */}
  })();
  return()=>{disposed=true;controller.abort();subscription.unsubscribe();
   window.removeEventListener("pagehide",clear);
   document.removeEventListener("visibilitychange",visibility)};
 },[ownerId,ids]);
 const visible=topics.filter(topic=>!unavailable.includes(topic.id));
 if(inline||!visible.length)return null;
 return <section className="smhSavedVisuals" aria-label="Recent saved topic images">
  <h3>Recent visuals</h3>
  <div className="smhSavedVisualGrid">{visible.map(topic=>
   <button key={topic.id} type="button" disabled={Boolean(opening)}
    aria-label={"Open saved topic and original visuals: "+topic.title}
    onClick={()=>{setOpening(topic.id);setNotice("");
     void onSelect(topic.id).then(opened=>{if(opened)onOpenVisuals?.(topic);else setNotice("Could not restore that saved topic.")})
      .catch(()=>setNotice("Could not restore that saved topic."))
      .finally(()=>setOpening(""))}}>
    <img src={topic.photos[0].thumbnailUrl} alt="" loading="lazy" decoding="async"
     referrerPolicy="no-referrer" onError={()=>setUnavailable(old=>[...old,topic.id])}/>
    <span>{topic.title}</span>
   </button>)}</div>
  {notice&&<p role="status">{notice}</p>}
 </section>;
}
