"use client";
import {useEffect,useState,type ReactNode} from "react";
import Link from "next/link";
import {createClient} from "../../utils/supabase/client";
import {createDeviceFilesOwnerGuard,DEVICE_FILES_REVOKED_EVENT,type DeviceFilesAccess} from "./device-files-owner.mjs";

/** A lost or changed account clears the old workspace, including the mic.
 * Same-member resume verifies again without discarding the session gallery. */
export default function DeviceFilesOwnerBoundary({ownerId,children}:{ownerId:string;children:ReactNode}){
 const [access,setAccess]=useState<DeviceFilesAccess>({phase:"checking",opened:false});
 useEffect(()=>{
  const db=createClient();
  const guard=createDeviceFilesOwnerGuard(ownerId,setAccess,()=>window.dispatchEvent(new Event(DEVICE_FILES_REVOKED_EVENT)));
  const verify=async()=>{
   if(document.hidden)return;
   const ticket=guard.begin();if(ticket===null)return;
   try{const {data:{user},error}=await db.auth.getUser();guard.resolve(ticket,error?null:user)}
   catch{guard.resolve(ticket,null)}
  };
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>guard.observe(event,session?.user));
  const visibility=()=>{if(document.hidden)guard.begin();else void verify()};
  const pagehide=()=>{guard.begin()};
  const pageshow=()=>{void verify()};
  window.addEventListener("pagehide",pagehide);
  window.addEventListener("pageshow",pageshow);
  document.addEventListener("visibilitychange",visibility);
  void verify();
  return()=>{guard.dispose();subscription.unsubscribe();window.removeEventListener("pagehide",pagehide);window.removeEventListener("pageshow",pageshow);document.removeEventListener("visibilitychange",visibility)};
 },[ownerId]);
 if(access.phase==="revoked")return <main><h1>Private Files</h1><p>Your member session changed or could not be verified. Local workspace files and recordings have been cleared.</p><Link href="/auth?next=%2Fdrive">Sign in</Link></main>;
 return <>{access.phase==="checking"&&<p role="status">Verifying private access…</p>}{access.opened&&<div hidden={access.phase!=="ready"} inert={access.phase!=="ready"||undefined}>{children}</div>}</>;
}
