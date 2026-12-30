"use client";
import {useEffect,useRef} from "react";
import {usePathname,useSearchParams} from "next/navigation";
import {createClient} from "../../utils/supabase/client";
import {ACCOUNT_RECENTS_ACTION,decodeRecentTarget,recentTargetForLocation,validRecentId,type RecentTarget} from "../lib/account-recents.mjs";
import {writeDeviceRecent} from "../lib/account-recents-client";
/** Existing first-party, on-device history. No global keystroke, click, submit,
 * speech or fetch interception; only known routes and successful action events. */
export default function AccountRecentCapture(){
 const pathname=usePathname(),search=useSearchParams();
 const current=useRef<RecentTarget|null>(null),owner=useRef<string|null>(null),last=useRef<string|null>(null),verified=useRef(false),blockedRoute=useRef<string|null>(null);
 const route=recentTargetForLocation(pathname||"/",search?.toString()||"");current.current=route;
 const key=route?JSON.stringify(route):"";
 useEffect(()=>{
  let disposed=false,epoch=0,pageSuspended=false;let expectedOwner:string|null|undefined;let identityVerified=false;let lastVerifiedOwner:string|null=null;const db=createClient();
  const record=()=>{const target=current.current,id=owner.current;if(disposed||pageSuspended||!verified.current||!id||!target||document.visibilityState==="hidden")return;
   const signature=JSON.stringify(target);if(signature===blockedRoute.current||signature===last.current)return;last.current=signature;writeDeviceRecent(id,target)};
  // Read current visibility through a function: it can change while auth is pending.
  const isHidden=()=>document.visibilityState==="hidden";
  const verify=async()=>{if(disposed||pageSuspended||isHidden()||expectedOwner===null)return;const ticket=++epoch;verified.current=false;try{const {data:{user},error}=await db.auth.getUser();if(disposed||pageSuspended||isHidden()||ticket!==epoch)return;
    // Definitive denial retires the owner until a fresh auth event; network errors remain retryable.
    if((error&&(error.status===401||error.status===403||error.name==="AuthSessionMissingError"))||(!error&&(!user||user.is_anonymous)))expectedOwner=null;
    // Bind the initial verified identity, even before the auth subscription emits.
    // A different identity after successful verification cannot silently take over.
    if(!error&&user&&!user.is_anonymous&&validRecentId(user.id)){
     if(identityVerified&&expectedOwner!==user.id)expectedOwner=null;
     else if(expectedOwner===undefined)expectedOwner=user.id;
    }
    const next=!error&&user&&!user.is_anonymous&&validRecentId(user.id)&&expectedOwner===user.id?user.id:null;
    verified.current=Boolean(next);if(next){identityVerified=true;lastVerifiedOwner=next}
    if(next!==owner.current){owner.current=next;last.current=null}record();
   }catch(error){if(!disposed&&ticket===epoch){if(error&&typeof error==="object"&&(("status" in error&&(error.status===401||error.status===403))||("name" in error&&error.name==="AuthSessionMissingError")))expectedOwner=null;owner.current=null;last.current=null}}};
  const action=(event:Event)=>{const detail=(event as CustomEvent<{ownerId?:unknown;target?:unknown}>).detail;
   if(disposed||pageSuspended||!verified.current||!owner.current||detail?.ownerId!==owner.current||document.visibilityState==="hidden")return;
   const target=decodeRecentTarget(detail.target);if(target)writeDeviceRecent(owner.current,target)};
  const onFocus=()=>{void verify()},retire=()=>{epoch++;verified.current=false;owner.current=null;last.current=null};
  const pagehide=()=>{pageSuspended=true;retire()},pageshow=()=>{pageSuspended=false;void verify()};
  const visibility=()=>{if(document.visibilityState==="hidden")retire();else void verify()};
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
   if(disposed)return;
   // Bind fresh verification to the announced account and retire queued work on sign-out.
   const announced=event!=="SIGNED_OUT"&&session&&!session.user.is_anonymous&&validRecentId(session.user.id)?session.user.id:null;
   if(expectedOwner!==announced)identityVerified=false;
   // Do not copy a still-mounted private entity URL into another account's history.
   if(announced&&lastVerifiedOwner&&announced!==lastVerifiedOwner&&current.current&&"targetId" in current.current)blockedRoute.current=JSON.stringify(current.current);
   expectedOwner=announced;verified.current=false;epoch++;
   if(!announced||announced!==owner.current){owner.current=null;last.current=null}
   const ticket=epoch;
   if(announced)void Promise.resolve().then(()=>{if(!disposed&&ticket===epoch&&expectedOwner===announced)void verify()});
  });
  window.addEventListener(ACCOUNT_RECENTS_ACTION,action);window.addEventListener("focus",onFocus);window.addEventListener("pagehide",pagehide);window.addEventListener("pageshow",pageshow);document.addEventListener("visibilitychange",visibility);void verify();
  return()=>{disposed=true;epoch++;verified.current=false;owner.current=null;last.current=null;subscription.unsubscribe();window.removeEventListener(ACCOUNT_RECENTS_ACTION,action);window.removeEventListener("focus",onFocus);window.removeEventListener("pagehide",pagehide);window.removeEventListener("pageshow",pageshow);document.removeEventListener("visibilitychange",visibility)};
 },[]);
 useEffect(()=>{
  const id=owner.current,target=current.current;if(blockedRoute.current!==key)blockedRoute.current=null;if(!target){last.current=null;return}
  if(!verified.current||!id||document.visibilityState==="hidden"||blockedRoute.current===key||last.current===key)return;
  last.current=key;writeDeviceRecent(id,target);
 },[key]);
 return null;
}
