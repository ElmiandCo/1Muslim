"use client";
import {useEffect,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {decodeSavedChatTitles,type SavedChatView} from "./home-saved-chat-titles.mjs";
import {HUDHUD_HISTORY_CHANGED} from "../lib/hudhud-account-history";
import HomeRecentVisuals from "./HomeRecentVisuals";
import type {RecentSavedTopicVisual} from "./home-recent-visuals.mjs";

/** Mounted only for the open drawer's authenticated owner. Existing account
 * memory, not a second history store. No transcript or provider call. */
export default function HomeSavedChats({ownerId,onSelect,onOpenVisuals}:{ownerId:string;onSelect?:(id:string)=>Promise<boolean>;
 onOpenVisuals?:(topic:RecentSavedTopicVisual)=>void;
}){
 const [view,setView]=useState<SavedChatView>({status:"loading",rows:[]});
 const [limit,setLimit]=useState(50),[hasMore,setHasMore]=useState(false),[opening,setOpening]=useState("");
 useEffect(()=>{
  let disposed=false,authorized=false;
  let pending:AbortController|null=null;
  const clear=(status:SavedChatView["status"])=>{
   pending?.abort();pending=null;
   if(!disposed)setView({status,rows:[]});
  };
  const refresh=()=>{
   if(disposed||!authorized||document.visibilityState==="hidden")return;
   clear("loading");
   const request=new AbortController();pending=request;
   void fetch("/api/hudhud/memory?view=titles",{cache:"no-store",credentials:"same-origin",headers:{"x-hudhud-owner":ownerId},signal:request.signal})
    .then(async response=>{if(!response.ok)throw Error("Saved chats unavailable");return response.json()})
    .then(data=>{
     if(!disposed&&authorized&&pending===request&&!request.signal.aborted){
      const first=decodeSavedChatTitles(data,ownerId);setView(first);setLimit(50);setHasMore(Number.isInteger(data.nextOffset));
    }
    })
    .catch(()=>{if(!disposed&&authorized&&pending===request&&!request.signal.aborted)setView({status:"unavailable",rows:[]})});
  };
  const client=createClient();
  const {data:{subscription}}=client.auth.onAuthStateChange((event,session)=>{
   if(disposed)return;
   authorized=event!=="SIGNED_OUT"&&session?.user?.id===ownerId&&session.user.is_anonymous!==true;
   if(!authorized){clear("unavailable");return}
   refresh();
  });
  const visibility=()=>{if(document.visibilityState==="hidden")clear("loading");else refresh()};
  // Clear private text before a browser stores this page in its back/forward cache.
  const pagehide=()=>clear("loading");
  window.addEventListener("pagehide",pagehide);
  window.addEventListener("pageshow",refresh);
  window.addEventListener("focus",refresh);
  window.addEventListener(HUDHUD_HISTORY_CHANGED,refresh);
  document.addEventListener("visibilitychange",visibility);
  return()=>{
   disposed=true;authorized=false;pending?.abort();pending=null;
   subscription.unsubscribe();
   window.removeEventListener("focus",refresh);
   window.removeEventListener(HUDHUD_HISTORY_CHANGED,refresh);
   window.removeEventListener("pagehide",pagehide);
   window.removeEventListener("pageshow",refresh);
   document.removeEventListener("visibilitychange",visibility);
  };
 },[ownerId]);
 useEffect(()=>{if(view.rows.length<50)setLimit(50)},[view.rows.length]);
 const more=async()=>{
  try{
   const response=await fetch("/api/hudhud/memory?view=titles&offset="+limit,{cache:"no-store",credentials:"same-origin",headers:{"x-hudhud-owner":ownerId}});
   if(!response.ok)return;
   const data=await response.json(),page=decodeSavedChatTitles(data,ownerId);
   if(page.status!=="ready"||document.visibilityState==="hidden")return;
   setView(old=>old.status==="ready"?{status:"ready",rows:[...old.rows,...page.rows.filter(row=>!old.rows.some(x=>x.id===row.id))]}:old);
   setLimit(limit+50);setHasMore(Number.isInteger(data.nextOffset));
  }catch{}
 };
 // Empty or non-authorized history is not a visible drawer section.
 // Saved chats remain accessible through Settings when history is disabled.
 if(view.status!=="ready"||(!view.rows.length&&!hasMore))return null;
 return <section className="smhSavedChats" aria-label="Saved chats">
  <h2>Conversations &amp; presentations</h2>
  {onSelect&&view.rows.length>0&&<HomeRecentVisuals ownerId={ownerId} sessions={view.rows} onSelect={onSelect} onOpenVisuals={onOpenVisuals}/>}
  {view.rows.length>0&&<ul>{view.rows.map(row=><li key={row.id}>{onSelect?<button type="button" className="smhDrawerRow" disabled={Boolean(opening)} onClick={()=>{setOpening(row.id);void onSelect(row.id).finally(()=>setOpening(""))}}><span>{row.title}</span><i aria-hidden="true">›</i></button>:<a href={"/hudhud?session="+encodeURIComponent(row.id)}>{row.title}</a>}</li>)}</ul>}
  {hasMore&&<button type="button" className="smhDrawerRow" onClick={()=>void more()}>Load older conversations</button>}
  <a href="/settings#hudhud-ai" className="smhSavedChatsManage">Manage history <span aria-hidden="true">›</span></a>
 </section>;
}
