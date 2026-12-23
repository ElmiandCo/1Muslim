"use client";
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {createClient} from "../../utils/supabase/client";
import {hudHudOwnAvatar,type HudHudOwnAvatar,type HudHudOwnProfileRow} from "../lib/hudhud-member-actions";
import {changeSavedList,parseSavedList,type SavedEntry,type SavedKind,type SavedReference} from "./saved-list.mjs";
type Scope={key:string;member:boolean};
type Snapshot={scope:Scope;rows:SavedEntry[]};
type SavedContext={snapshot:Snapshot|null;avatar:HudHudOwnAvatar|null;notice:string;setSaved:(product:SavedReference,kind:SavedKind,enabled:boolean)=>boolean};
const Context=createContext<SavedContext|null>(null);
const storageFor=(scope:Scope)=>scope.member?window.localStorage:window.sessionStorage;
export function ShopSavedProvider({children}:{children:ReactNode}){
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
  window.addEventListener("storage",sync);
  return()=>{disposed=true;version++;live.current=null;subscription.unsubscribe();window.removeEventListener("storage",sync)};
 },[]);
 const setSaved=(product:SavedReference,kind:SavedKind,enabled:boolean)=>{
  const current=live.current;if(!current){setNotice("Saved items are not ready yet.");return false}
  try{
   const storage=storageFor(current.scope),rows=parseSavedList(storage.getItem(current.scope.key));
   const next=changeSavedList(rows,product,kind,enabled);
   if(!next){setNotice("This item cannot be saved, or your list has reached 100 products.");return false}
   storage.setItem(current.scope.key,JSON.stringify(next));
   const updated={scope:current.scope,rows:next};live.current=updated;setSnapshot(updated);setNotice("");return true;
  }catch{setNotice("Could not save this change. Your list has not been changed.");return false}
 };
 return <Context.Provider value={{snapshot,avatar,notice,setSaved}}>{children}</Context.Provider>
}
export function useShopSaved(){return useContext(Context)}
export function ShopSaveButtons({product}:{product:SavedReference}){
 const list=useShopSaved();if(!list)return null;
 const entry=list.snapshot?.rows.find(row=>row.productUrl===product.productUrl);
 return <div className="oneShopSaveActions" aria-label={"Save "+product.title}>
  <button type="button" disabled={!list.snapshot} aria-pressed={!!entry?.liked} aria-label={(entry?.liked?"Unlike ":"Like ")+product.title} onClick={()=>list.setSaved(product,"liked",!entry?.liked)}><span aria-hidden="true">{entry?.liked?"♥":"♡"}</span>{entry?.liked?"Liked":"Like"}</button>
  <button type="button" disabled={!list.snapshot} aria-pressed={!!entry?.toBuy} aria-label={(entry?.toBuy?"Remove from To-Buy List: ":"Add to To-Buy List: ")+product.title} onClick={()=>list.setSaved(product,"toBuy",!entry?.toBuy)}><span aria-hidden="true">{entry?.toBuy?"✓":"+"}</span>{entry?.toBuy?"In list":"Add to List"}</button>
 </div>
}
