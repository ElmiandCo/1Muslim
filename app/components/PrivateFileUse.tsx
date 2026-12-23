"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "../../utils/supabase/client";
import {GUEST_MAINTENANCE} from "../lib/guest-maintenance";
import {privateFileHandoff,validFileSource,type PrivateFileSource,type PrivateFileDestination} from "../lib/private-file-handoff.mjs";
import styles from "./private-file-use.module.css";
export default function PrivateFileUse({source,ownerId}:{source:PrivateFileSource;ownerId?:string}){
 const router=useRouter(),dialog=useRef<HTMLDialogElement>(null),epoch=useRef(0),live=useRef(true);
 const [destination,setDestination]=useState<PrivateFileDestination|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const close=()=>{epoch.current++;setDestination(null);setBusy(false);if(dialog.current?.open)dialog.current.close()};
 useEffect(()=>{live.current=true;const hide=()=>{epoch.current++;setDestination(null);setBusy(false);if(dialog.current?.open)dialog.current.close()};const visibility=()=>{if(document.hidden)hide()};window.addEventListener("pagehide",hide);document.addEventListener("visibilitychange",visibility);return()=>{live.current=false;epoch.current++;window.removeEventListener("pagehide",hide);document.removeEventListener("visibilitychange",visibility)}},[]);
 useEffect(()=>{if(destination&&dialog.current&&!dialog.current.open)dialog.current.showModal()},[destination]);
 if(GUEST_MAINTENANCE||!validFileSource(source))return null;
 const label=source.kind==="device"?source.file.name:source.item.displayName||"Private file";
 const confirm=async()=>{
  if(!destination||busy)return;const dest=destination,ticket=++epoch.current;setBusy(true);setNotice("");
  try{
   const {data:{user},error}=await createClient().auth.getUser();
   if(!live.current||ticket!==epoch.current||document.hidden)return;
   if(error||!user||user.is_anonymous||(ownerId&&user.id!==ownerId)){setNotice("Sign in to attach a private file. Nothing was transferred.");return}
   const nonce=crypto.randomUUID();
   if(!privateFileHandoff.stage(user.id,dest,nonce,source)){setNotice("This file is not available for attachment.");return}
   close();router.push(dest==="hudhud"?"/search?driveFile="+nonce:"/stories?mode=video&driveFile="+nonce);
  }catch{if(live.current&&ticket===epoch.current)setNotice("Could not prepare the file. Nothing was sent.")}
  finally{if(live.current&&ticket===epoch.current)setBusy(false)}
 };
 return <div className={styles.useButtons}>
  <button type="button" onClick={()=>{setNotice("");setDestination("hudhud")}}>Use with HudHud</button>
  <button type="button" onClick={()=>{setNotice("");setDestination("stories")}}>Use in Stories</button>
  <dialog ref={dialog} className={styles.confirm} aria-label="Confirm private file selection" onCancel={e=>{e.preventDefault();e.stopPropagation();close()}} onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)close()}} onClose={()=>{epoch.current++;setDestination(null);setBusy(false)}}>
   <div className={styles.confirmInner}><h3>Use this file in {destination==="stories"?"Stories":"HudHud"}?</h3><p>{label}</p><p>Attach it privately first. Nothing goes to an AI provider until you choose Send.</p>{notice&&<p role="status">{notice}</p>}
    <div className={styles.actions}><button type="button" disabled={busy} onClick={()=>void confirm()}>{busy?"Checking…":"Yes, attach"}</button><button type="button" onClick={close}>No</button></div>
   </div>
  </dialog>
 </div>;
}
