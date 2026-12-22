"use client";
import {useEffect,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {decodeSavedChatTitles,type SavedChatView} from "./home-saved-chat-titles.mjs";

/** Mounted only for the open drawer's authenticated owner. Existing account
 * memory, not a second history store. No transcript or provider call. */
export default function HomeSavedChats({ownerId}:{ownerId:string}){
 const [view,setView]=useState<SavedChatView>({status:"loading",rows:[]});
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
     if(!disposed&&authorized&&pending===request&&!request.signal.aborted)
      setView(decodeSavedChatTitles(data,ownerId));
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
  document.addEventListener("visibilitychange",visibility);
  return()=>{
   disposed=true;authorized=false;pending?.abort();pending=null;
   subscription.unsubscribe();
   window.removeEventListener("focus",refresh);
   window.removeEventListener("pagehide",pagehide);
   window.removeEventListener("pageshow",refresh);
   document.removeEventListener("visibilitychange",visibility);
  };
 },[ownerId]);
 return <section className="smhSavedChats" aria-label="Saved chats">
  <h2>Saved Chats</h2>
  <small>Opt-in HudHud account memory · up to 20</small>
  {view.status==="loading"&&<p role="status">Checking saved chats…</p>}
  {view.status==="unavailable"&&<p role="status">Saved chats are unavailable.</p>}
  {view.status==="off"&&<p role="status">Account memory is off. Enable it in HudHud to see saved chats here.</p>}
  {view.status==="ready"&&(view.rows.length?<ul>{view.rows.map(row=><li key={row.id}>{row.title}</li>)}</ul>:<p role="status">No saved chats yet.</p>)}
  {(view.status==="off"||view.status==="ready")&&<a href="/hudhud" className="smhSavedChatsManage">Manage chats in HudHud <span aria-hidden="true">›</span></a>}
 </section>;
}
