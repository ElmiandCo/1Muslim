"use client";
import {useEffect,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {decodeSavedChatTitles,type SavedChatView} from "./home-saved-chat-titles.mjs";
import {HUDHUD_HISTORY_CHANGED} from "../lib/hudhud-account-history";
import HomeRecentVisuals from "./HomeRecentVisuals";
import type {RecentSavedTopicVisual} from "./home-recent-visuals.mjs";

/** Account memory is explicitly opt-in. Favorites are device-local IDs,
 * while destructive operations go through the existing owner-scoped API. */
export default function HomeSavedChats({ownerId,onSelect,onOpenVisuals}:{
 ownerId:string;onSelect?:(id:string)=>Promise<boolean>;
 onOpenVisuals?:(topic:RecentSavedTopicVisual)=>void;
}){
 const [view,setView]=useState<SavedChatView>({status:"loading",rows:[]});
 const [limit,setLimit]=useState(50),[hasMore,setHasMore]=useState(false);
 const [opening,setOpening]=useState(""),[menu,setMenu]=useState<string|null>(null);
 const [favorites,setFavorites]=useState<string[]>([]),[visuals,setVisuals]=useState<RecentSavedTopicVisual[]>([]);
 const [glowing,setGlowing]=useState(""),[notice,setNotice]=useState("");
 const glowTimer=useRef<number|null>(null);
 const favoriteKey=/^[0-9a-f-]{36}$/i.test(ownerId)?"1muslim:hudhud:favorite-ids:v1:"+ownerId:null;
 useEffect(()=>{
  const load=()=>{try{const raw=favoriteKey?JSON.parse(localStorage.getItem(favoriteKey)||"[]"):[];setFavorites(
   Array.isArray(raw)?raw.filter((id):id is string=>typeof id==="string"&&/^[a-zA-Z0-9-]{1,64}$/.test(id)).slice(0,100):[]
  )}catch{setFavorites([])}};
  load();const storage=(e:StorageEvent)=>{if(e.key===favoriteKey||e.key===null)load()};
  window.addEventListener("storage",storage);
  return()=>{window.removeEventListener("storage",storage);if(glowTimer.current!==null)clearTimeout(glowTimer.current)};
 },[favoriteKey]);
 useEffect(()=>{
  let disposed=false,authorized=false,pending:AbortController|null=null;
  const clear=(status:SavedChatView["status"])=>{
   pending?.abort();pending=null;
   if(!disposed){setView({status,rows:[]});setVisuals([]);setMenu(null)}
  };
  const refresh=()=>{
   if(disposed||!authorized||document.visibilityState==="hidden")return;
   clear("loading");const request=new AbortController();pending=request;
   void fetch("/api/hudhud/memory?view=titles",{cache:"no-store",credentials:"same-origin",
    headers:{"x-hudhud-owner":ownerId},signal:request.signal})
    .then(async res=>{if(!res.ok)throw Error("History unavailable");return res.json()})
    .then(data=>{if(!disposed&&authorized&&pending===request&&!request.signal.aborted){
     setView(decodeSavedChatTitles(data,ownerId));setLimit(50);
     setHasMore(Number.isInteger(data.nextOffset));
    }})
    .catch(()=>{if(!disposed&&authorized&&pending===request&&!request.signal.aborted)
     setView({status:"unavailable",rows:[]})});
  };
  const db=createClient(),{data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
   if(disposed)return;
   authorized=event!=="SIGNED_OUT"&&session?.user?.id===ownerId&&session.user.is_anonymous!==true;
   if(!authorized){clear("unavailable");setFavorites([]);return}
   refresh();
  });
  const visible=()=>{if(document.hidden)clear("loading");else refresh()};
  const pagehide=()=>clear("loading");
  window.addEventListener("pagehide",pagehide);
  window.addEventListener("focus",refresh);window.addEventListener("pageshow",refresh);
  window.addEventListener(HUDHUD_HISTORY_CHANGED,refresh);document.addEventListener("visibilitychange",visible);
  return()=>{disposed=true;authorized=false;pending?.abort();subscription.unsubscribe();
   window.removeEventListener("focus",refresh);window.removeEventListener("pagehide",pagehide);window.removeEventListener("pageshow",refresh);
   window.removeEventListener(HUDHUD_HISTORY_CHANGED,refresh);document.removeEventListener("visibilitychange",visible)};
 },[ownerId]);
 useEffect(()=>{if(view.rows.length<50)setLimit(50)},[view.rows.length]);
 useEffect(()=>{
  if(!menu)return;
  const outside=(event:PointerEvent)=>{if(event.target instanceof Element&&!event.target.closest(".smhSavedChatActions"))setMenu(null)};
  document.addEventListener("pointerdown",outside);return()=>document.removeEventListener("pointerdown",outside);
 },[menu]);
 const select=(id:string,photo?:RecentSavedTopicVisual)=>{
  setMenu(null);if(!onSelect)return;
  setOpening(id);void onSelect(id).then(yes=>{if(yes&&photo)onOpenVisuals?.(photo);
   else if(!yes)setNotice("Could not restore the saved topic.")})
   .catch(()=>setNotice("Could not restore the saved topic.")).finally(()=>setOpening(""));
 };
 const favorite=(id:string)=>{
  if(!favoriteKey)return;
  const next=favorites.includes(id)?favorites.filter(x=>x!==id):[id,...favorites].slice(0,100);
  try{localStorage.setItem(favoriteKey,JSON.stringify(next));setFavorites(next);
   setNotice(next.includes(id)?"Added to Favorites on this device.":"Removed from Favorites on this device.");
   if(glowTimer.current!==null)clearTimeout(glowTimer.current);
   setGlowing(id);glowTimer.current=window.setTimeout(()=>setGlowing(""),1100);
  }catch{setNotice("Could not save your favorite on this device.")}
  setMenu(null);
 };
 const remove=async(id:string)=>{
  setMenu(null);
  if(!window.confirm("Permanently delete this saved conversation? This cannot be undone."))return;
  setOpening(id);setNotice("");
  try{
   const db=createClient(),first=await db.auth.getUser();
   if(first.error||first.data.user?.id!==ownerId||first.data.user.is_anonymous)throw Error("Owner changed");
   const response=await fetch("/api/hudhud/memory",{method:"POST",credentials:"same-origin",
    headers:{"Content-Type":"application/json","x-hudhud-owner":ownerId},
    body:JSON.stringify({action:"delete",id})});
   if(!response.ok||(await response.json())?.deleted!==true)throw Error("Delete failed");
   const after=await db.auth.getUser();
   if(after.error||after.data.user?.id!==ownerId)return;
   setView(old=>old.status==="ready"?{...old,rows:old.rows.filter(row=>row.id!==id)}:old);
   setVisuals(old=>old.filter(topic=>topic.id!==id));
   const next=favorites.filter(x=>x!==id);
   if(favoriteKey)try{localStorage.setItem(favoriteKey,JSON.stringify(next))}catch{}
   setFavorites(next);setNotice("Saved conversation deleted.");
   window.dispatchEvent(new Event(HUDHUD_HISTORY_CHANGED));
  }catch{setNotice("Could not delete this saved conversation.")}
  finally{setOpening("")}
 };
 const more=async()=>{
  try{
   const response=await fetch("/api/hudhud/memory?view=titles&offset="+limit,{
    cache:"no-store",credentials:"same-origin",headers:{"x-hudhud-owner":ownerId}});
   if(!response.ok)return;
   const data=await response.json(),page=decodeSavedChatTitles(data,ownerId);
   if(page.status!=="ready"||document.hidden)return;
   setView(old=>old.status==="ready"?{status:"ready",rows:[...old.rows,
    ...page.rows.filter(row=>!old.rows.some(x=>x.id===row.id))]}:old);
   setLimit(limit+50);setHasMore(Number.isInteger(data.nextOffset));
  }catch{}
 };
 if(view.status!=="ready"||(!view.rows.length&&!hasMore))return null;
 const imageMap=new Map(visuals.map(item=>[item.id,item]));
 return <section className="smhSavedChats" aria-label="Saved chats">
  <h2>Recent Conversations</h2>
  {onSelect&&view.rows.length>0&&<HomeRecentVisuals ownerId={ownerId} sessions={view.rows}
   onSelect={onSelect} onOpenVisuals={onOpenVisuals} onTopics={setVisuals} inline/>}
  <ul>{view.rows.map((row,index)=>{
   const topic=imageMap.get(row.id),fav=favorites.includes(row.id);
   return <li key={row.id} className="smhSavedChatCard" data-glowing={glowing===row.id?"true":"false"}>
    <div className="smhSavedChatTitle">
     {onSelect?<button type="button" className="smhSavedChatOpen" disabled={Boolean(opening)}
      onClick={()=>select(row.id)}><span>{row.title}</span>{fav&&<span className="smhSavedChatStar" aria-label="Favorite">★</span>}</button>:
      <a href={"/hudhud?session="+encodeURIComponent(row.id)}>{row.title}</a>}
     <div className="smhSavedChatActions">
      <button type="button" className="smhSavedChatMore" aria-label={"More options for "+row.title}
       aria-haspopup="menu" aria-expanded={menu===row.id} disabled={Boolean(opening)}
       onClick={()=>setMenu(open=>open===row.id?null:row.id)}>⋯</button>
      {menu===row.id&&<div role="menu" className="smhSavedChatMenu"
       onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();setMenu(null)}}}>
       <button type="button" role="menuitem" onClick={()=>select(row.id)}>Open conversation</button>
       <button type="button" role="menuitem" onClick={()=>favorite(row.id)}>{fav?"Remove from Favorites":"Add to Favorites"}</button>
       <button type="button" role="menuitem" className="smhSavedChatDelete" onClick={()=>void remove(row.id)}>Delete…</button>
      </div>}
     </div>
    </div>
    {topic?.photos.length&&onSelect?<div className="smhSavedChatPhotoStrip"
     role="group" aria-label={"Saved presentation images for "+row.title}>
      {topic.photos.slice(0,3).map(photo=><button type="button" key={photo.imageUrl}
       disabled={Boolean(opening)} aria-label={"Open saved visual: "+photo.title}
       onClick={()=>select(row.id,topic)}><img src={photo.thumbnailUrl} alt=""
       decoding="async" loading="lazy" referrerPolicy="no-referrer"/></button>)}
     </div>:null}
   </li>})}</ul>
  {hasMore&&<button type="button" className="smhDrawerRow" onClick={()=>void more()}>Load older conversations</button>}
  {notice&&<p role="status">{notice}</p>}
  <a href="/settings#hudhud-ai" className="smhSavedChatsManage">Manage history <span aria-hidden="true">›</span></a>
 </section>;
}
