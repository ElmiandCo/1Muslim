"use client";
import {useEffect,useRef,useState} from "react";
import {createClient} from "../../../utils/supabase/client";
import {PRIVATE_UPLOAD_MAX_BYTES,privateMediaType} from "../../lib/private-collection-media.mjs";
import {parseDriveSnapshot} from "../../lib/drive-browser-model";
import DriveFolderBrowser from "../DriveFolderBrowser";
import SavedPresentations from "./SavedPresentations";
import styles from "../FilesWorkspace.module.css";

export default function CloudFilesWorkspace({ownerId}:{ownerId:string}){
 const [presentationsOpen,setPresentationsOpen]=useState(false);
 const [authorized,setAuthorized]=useState(false),[ready,setReady]=useState(false),[file,setFile]=useState<File|null>(null),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 const operation=useRef<string|null>(null);
 // Only an explicitly attempted selection survives backgrounding, in memory and for this owner.
 const pendingSelection=useRef<{ownerId:string;operationId:string;file:File}|null>(null);
 const epoch=useRef(0),request=useRef<AbortController|null>(null),active=useRef(false),verifyRef=useRef<()=>void>(()=>{}),revokeRef=useRef<(preserve:boolean)=>void>(()=>{});
 useEffect(()=>{
  const db=createClient();let disposed=false,ticket=0,verification:AbortController|null=null,authTimer:number|undefined;
  const clear=(preservePending=false)=>{active.current=false;epoch.current++;request.current?.abort();request.current=null;verification?.abort();verification=null;setAuthorized(false);setReady(false);operation.current=null;setFile(null);setBusy(false);if(!preservePending||pendingSelection.current?.ownerId!==ownerId)pendingSelection.current=null};
  const verify=async()=>{const t=++ticket;let authVerified=false;try{
   const {data:{user},error}=await db.auth.getUser();
   if(disposed||t!==ticket||document.hidden)return;
   if(error){clear(true);setNotice("Private access could not be verified.");return}
   if(!user||user.is_anonymous||user.id!==ownerId){clear();setNotice("");return}
   authVerified=true;active.current=true;setAuthorized(true);verification?.abort();const controller=new AbortController();verification=controller;
   const res=await fetch("/api/drive/snapshot",{cache:"no-store",credentials:"same-origin",headers:{"x-drive-owner":ownerId},signal:controller.signal});
   if(!disposed&&t===ticket&&!controller.signal.aborted&&(res.status===401||res.status===403)){clear(true);setNotice("Private access could not be verified.");return}
   const data=res.ok?await res.json():null;
   if(!disposed&&t===ticket&&!controller.signal.aborted&&active.current){
    const available=Boolean(res.ok&&parseDriveSnapshot(data?.snapshot,null,0));
    setReady(available);if(!available)setNotice("Private cloud backend is unavailable. Your device files are unchanged.");
    else if(!operation.current&&pendingSelection.current?.ownerId===ownerId){const pending=pendingSelection.current;operation.current=pending.operationId;setFile(pending.file);setNotice("Previous save not confirmed. Retry the same selection to check its receipt.")}
   }
  }catch{if(!disposed&&t===ticket){if(!authVerified){clear(true);setNotice("Private access could not be verified.")}else{setReady(false);setNotice("Private cloud is unavailable.")}}}};
  verifyRef.current=()=>void verify();
  revokeRef.current=(preserve)=>{ticket++;clear(preserve);setNotice("Private access could not be verified.")};
  const hide=()=>{ticket++;clear(true);setNotice("")};
  const visible=()=>{if(document.hidden)hide();else void verify()};
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{if(disposed)return;window.clearTimeout(authTimer);if(event==="SIGNED_OUT"||session?.user?.id!==ownerId||session?.user?.is_anonymous){ticket++;clear();setNotice("");return}authTimer=window.setTimeout(()=>void verify(),0)});
  window.addEventListener("pagehide",hide);window.addEventListener("pageshow",visible);document.addEventListener("visibilitychange",visible);void verify();
  return()=>{disposed=true;revokeRef.current=()=>{};active.current=false;ticket++;epoch.current++;request.current?.abort();verification?.abort();pendingSelection.current=null;operation.current=null;window.clearTimeout(authTimer);subscription.unsubscribe();window.removeEventListener("pagehide",hide);window.removeEventListener("pageshow",visible);document.removeEventListener("visibilitychange",visible)};
 },[ownerId]);
 const choose=(selected:File|undefined)=>{
  if(!selected||!active.current||!ready||request.current||pendingSelection.current)return;const type=privateMediaType(selected.type);
  if(!type||!selected.size||selected.size>PRIVATE_UPLOAD_MAX_BYTES){operation.current=null;setFile(null);setNotice("Choose PNG, JPEG, MP4, TXT or supported M4A/WebM/Ogg/WAV audio up to 3 MB.");return}
  operation.current=crypto.randomUUID();setFile(selected);setNotice("");
 };
 const save=async()=>{
  if(!file||busy||request.current||!active.current||!ready)return;
  const selected=file,type=privateMediaType(selected.type),operationId=operation.current;if(!type||!operationId)return;
  const controller=new AbortController(),token=epoch.current;request.current=controller;pendingSelection.current={ownerId,operationId,file:selected};setBusy(true);setNotice("Saving privately…");
  let verified=false;
  try{
   const {data:{user},error}=await createClient().auth.getUser();
   if(controller.signal.aborted||token!==epoch.current||!active.current)return;
   if(error){revokeRef.current(true);return}
   if(!user||user.is_anonymous||user.id!==ownerId){revokeRef.current(false);return}
   verified=true;
   const res=await fetch("/api/drive/upload",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":type,"x-drive-owner":ownerId,"x-drive-operation":operationId,"x-drive-name":encodeURIComponent(Array.from(selected.name).slice(0,120).join(""))},body:selected,signal:controller.signal});
   if(controller.signal.aborted||token!==epoch.current||!active.current)return;
   if(res.status===401||res.status===403){revokeRef.current(true);return}
   const body=await res.json();
   if(controller.signal.aborted||token!==epoch.current||!active.current)return;
   if(!res.ok||body.ok!==true||body.item?.id!==operationId){setNotice(typeof body.error==="string"?body.error:"Cloud save was not confirmed.");return}
   setNotice("Saved privately to your cloud Files.");pendingSelection.current=null;operation.current=null;setFile(null);setRevision(v=>v+1);
  }catch{if(!controller.signal.aborted&&token===epoch.current&&active.current){if(!verified)revokeRef.current(true);else setNotice("Save not confirmed. Retry the same selection to check its receipt.")}}
  finally{if(request.current===controller){request.current=null;setBusy(false)}}
 };
 return <main className={styles.page}><section className={styles.hero}><div><small>1MUSLIM · ONLY YOU</small><h1>Private cloud</h1><p>Keep files and folders across signed-in sessions.</p></div></section>
 <p className={styles.scope}>Explicit uploads only. Initial cloud uploads support PNG, JPEG, MP4, TXT and supported audio up to 3 MB, with 50 uploaded files and 64 MB total per account. Larger existing generated presentations use their own reviewed pipeline.</p>
 {notice&&<p role="status" className={styles.notice}>{notice}</p>}
 {authorized&&<><div className={styles.actions}><button type="button" aria-expanded={presentationsOpen} onClick={()=>setPresentationsOpen(v=>!v)}>Presentations</button></div>{presentationsOpen&&<SavedPresentations key={ownerId} ownerId={ownerId}/>}</>}
 {!authorized?<>{notice?<button type="button" onClick={()=>verifyRef.current()}>Retry private access</button>:<p role="status">Verifying private access…</p>}</>:!ready?<><p>Private storage is not available. This is not an empty-library claim.</p><button type="button" onClick={()=>verifyRef.current()}>Retry private cloud</button></>:<>
 <section className={styles.editor} aria-label="Upload a private file"><h2>Save to cloud</h2><input type="file" aria-label="Select private file" accept="image/png,image/jpeg,video/mp4,text/plain,audio/mp4,audio/webm,audio/ogg,audio/wav" disabled={busy||Boolean(pendingSelection.current)} onChange={e=>{choose(e.target.files?.[0]);e.target.value=""}}/>
 {file&&<><p>{file.name} · {file.size.toLocaleString()} bytes</p><p>Save this file to your private account? No AI service receives it.</p><div className={styles.actions}><button type="button" disabled={busy} onClick={()=>void save()}>{busy?"Saving…":"Yes, save privately"}</button><button type="button" disabled={busy} onClick={()=>{const attempted=Boolean(pendingSelection.current);pendingSelection.current=null;operation.current=null;setFile(null);setNotice(attempted?"The save may already have completed. Check your private Files before selecting it again.":"")}}>{pendingSelection.current?"Dismiss pending save":"No"}</button></div></>}
 </section><DriveFolderBrowser key={revision} ownerSessionKey={ownerId}/></>}
 </main>;
}
