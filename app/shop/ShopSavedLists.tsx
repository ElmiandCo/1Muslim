"use client";
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {createClient} from "../../utils/supabase/client";
import {hudHudOwnAvatar,type HudHudOwnAvatar,type HudHudOwnProfileRow} from "../lib/hudhud-member-actions";
import {changeSavedList,parseSavedList,type SavedEntry,type SavedKind,type SavedReference} from "./saved-list.mjs";
import "./shop-save-actions.css";
type Scope={key:string;member:boolean};
type Snapshot={scope:Scope;rows:SavedEntry[]};
type SavedContext={snapshot:Snapshot|null;avatar:HudHudOwnAvatar|null;notice:string;inlineNotice:boolean;setSaved:(product:SavedReference,kind:SavedKind,enabled:boolean)=>boolean};
const Context=createContext<SavedContext|null>(null);
const storageFor=(scope:Scope)=>scope.member?window.localStorage:window.sessionStorage;
const SAVED_CHANGED="1muslim:shop:saved-changed";
export function ShopSavedProvider({children,includeAvatar=true}:{children:ReactNode;includeAvatar?:boolean}){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[avatar,setAvatar]=useState<HudHudOwnAvatar|null>(null),[notice,setNotice]=useState("");
 const live=useRef<Snapshot|null>(null);
 useEffect(()=>{
  const client=createClient();let disposed=false,version=0,expected:string|null|undefined=undefined;
  const publish=(next:Snapshot|null)=>{live.current=next;setSnapshot(next)};
  const load=(scope:Scope)=>{
   let rows:SavedEntry[]=[];
   try{rows=parseSavedList(storageFor(scope).getItem(scope.key))}catch{setNotice("Saved items storage is unavailable on this device.")}
   publish({scope,rows});
  };
  const activate=(id:string|null)=>{
   if(disposed||id===expected)return;expected=id;const run=++version;
   publish(null);setAvatar(null);setNotice("");
   if(!id){load({key:"1muslim:shop:saved:guest:v1",member:false});return}
   // Auth callbacks must not await Supabase calls while holding its lock.
   window.setTimeout(()=>{void(async()=>{
    try{
     const {data:{user},error}=await client.auth.getUser();
     if(disposed||run!==version)return;
     if(error||!user||user.id!==id){setNotice("Unable to verify your account. Reopen 1Shop to try again.");return}
     load({key:"1muslim:shop:saved:member:"+user.id+":v1",member:true});
     if(!includeAvatar)return;
     const {data,error:profileError}=await client.from("profiles").select("id,display_name,first_name,last_name,username,avatar_url,avatar_config").eq("id",user.id).maybeSingle();
     if(disposed||run!==version)return;
     if(!profileError&&data?.id===user.id)setAvatar(hudHudOwnAvatar(data as HudHudOwnProfileRow,String(user.user_metadata?.full_name||"Member")));
     else setAvatar(hudHudOwnAvatar({},String(user.user_metadata?.display_name||user.user_metadata?.full_name||"Member")));
    }catch{if(!disposed&&run===version)setNotice("Could not load your account details.")}
   })()},0);
  };
  const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>activate(session?.user.id??null));
  const sync=(event:StorageEvent)=>{
   const current=live.current;
   if(current?.scope.member&&event.key===current.scope.key&&event.storageArea===window.localStorage)publish({...current,rows:parseSavedList(event.newValue)});
  };
  // Storage events do not fire in their originating tab. Reread only the
  // existing verified account scope of each mounted shop surface.
  const syncLocal=()=>{const current=live.current;if(!current)return;
   try{const rows=parseSavedList(storageFor(current.scope).getItem(current.scope.key));publish({...current,rows})}catch{setNotice("Saved items storage is unavailable on this device.")}
  };
  window.addEventListener("storage",sync);window.addEventListener(SAVED_CHANGED,syncLocal);
  return()=>{disposed=true;version++;live.current=null;subscription.unsubscribe();window.removeEventListener("storage",sync);window.removeEventListener(SAVED_CHANGED,syncLocal)};
 },[includeAvatar]);
 const setSaved=(product:SavedReference,kind:SavedKind,enabled:boolean)=>{
  const current=live.current;if(!current){setNotice("Saved items are not ready yet.");return false}
  try{
   const storage=storageFor(current.scope),rows=parseSavedList(storage.getItem(current.scope.key));
   const next=changeSavedList(rows,product,kind,enabled);
   if(!next){setNotice("This item cannot be saved, or your list has reached 100 products.");return false}
   storage.setItem(current.scope.key,JSON.stringify(next));
   const updated={scope:current.scope,rows:next};live.current=updated;setSnapshot(updated);setNotice("");window.dispatchEvent(new Event(SAVED_CHANGED));return true;
  }catch{setNotice("Could not save this change. Your list has not been changed.");return false}
 };
 return <Context.Provider value={{snapshot,avatar,notice,inlineNotice:!includeAvatar,setSaved}}>{children}</Context.Provider>
}
export function useShopSaved(){return useContext(Context)}
// One existing saved-list provider per mounted product region, not per card.
export function ShopSavedBoundary({children}:{children:ReactNode}){
 const existing=useShopSaved();
 return existing?<>{children}</>:<ShopSavedProvider includeAvatar={false}>{children}</ShopSavedProvider>;
}
export function ShopSaveNotice(){
 const list=useShopSaved();
 return list?.inlineNotice&&list.notice?<p role="status" className="oneShopSaveNotice">{list.notice}</p>:null;
}
function SaveIcon({kind,active}:{kind:SavedKind;active:boolean}){
 return <svg viewBox="0 0 24 24" width="22" height="22" fill={active?"currentColor":"none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
  {kind==="liked"?<path d="M20.8 5.9a5 5 0 0 0-7.1 0L12 7.6l-1.7-1.7a5 5 0 0 0-7.1 7.1l1.7 1.7L12 21l7.1-6.3 1.7-1.7a5 5 0 0 0 0-7.1Z"/>:<path d="M6 4h12v16l-6-4-6 4V4Z"/>}
 </svg>;
}
export function ShopSaveButtons({product}:{product:SavedReference}){
 const list=useShopSaved();if(!list)return null;
 const entry=list.snapshot?.rows.find(row=>row.productUrl===product.productUrl);
 const liked=!!entry?.liked,toBuy=!!entry?.toBuy;
 return <div className="oneShopSaveActions" role="group" aria-label={"Save "+product.title}>
  <button className="oneShopSaveIcon" type="button" disabled={!list.snapshot} aria-pressed={liked} aria-label={"Like "+product.title} title={liked?"Unlike":"Like"} onClick={()=>list.setSaved(product,"liked",!liked)}><SaveIcon kind="liked" active={liked}/></button>
  <button className="oneShopSaveIcon" type="button" disabled={!list.snapshot} aria-pressed={toBuy} aria-label={"Add to To-Buy List: "+product.title} title={toBuy?"Remove from To-Buy List":"Add to To-Buy List"} onClick={()=>list.setSaved(product,"toBuy",!toBuy)}><SaveIcon kind="toBuy" active={toBuy}/></button>
 </div>
}
