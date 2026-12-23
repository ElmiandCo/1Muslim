"use client";
import {useEffect,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {parseDrivePreviewLink} from "../lib/drive-browser-model";
import {privateMediaName,privateMediaType} from "../lib/private-collection-media.mjs";
import {privateFileHandoff,validFileSource,visualFileAllowed,type PrivateFileDestination,type PrivateFileSource} from "../lib/private-file-handoff.mjs";
import {hudHudPrepareVisualFile,type HudHudVisualAttachment} from "../lib/hudhud-visual-media";
import styles from "./private-file-use.module.css";
async function resolveFile(source:PrivateFileSource,owner:string,signal:AbortSignal){
 if(!validFileSource(source))throw Error("Unsupported attachment");
 if(source.kind==="device")return source.file;
 const item=source.item;
 const response=await fetch("/api/drive/media/"+encodeURIComponent(item.id),{cache:"no-store",credentials:"same-origin",headers:{"x-drive-owner":owner},signal,referrerPolicy:"no-referrer"});
 if(!response.ok)throw Error("Private file unavailable");
 const url=parseDrivePreviewLink(await response.json(),item,process.env.NEXT_PUBLIC_SUPABASE_URL,owner);
 if(!url)throw Error("Private file unavailable");
 const bytes=await fetch(url,{cache:"no-store",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal});
 if(!bytes.ok||privateMediaType(bytes.headers.get("content-type"))!==item.mediaType)throw Error("Unexpected file");
 const length=bytes.headers.get("content-length");if(length!==null&&Number(length)!==item.bytes)throw Error("Unexpected file size");
 const reader=bytes.body?.getReader();if(!reader)throw Error("Private file unavailable");
 const chunks:ArrayBuffer[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>item.bytes){await reader.cancel();throw Error("Unexpected file size")}chunks.push(Uint8Array.from(value).buffer)}}finally{reader.releaseLock()}
 if(signal.aborted||size!==item.bytes)throw Error("Private file unavailable");
 return new File(chunks,privateMediaName(item.displayName||"Private file",item.mediaType)||"Private file",{type:item.mediaType});
}
type Props={ownerId:string;destination:PrivateFileDestination;disabled?:boolean;onSubmit:(message:string,media:HudHudVisualAttachment,ownerId:string,signal:AbortSignal)=>boolean|Promise<boolean>;successNotice?:string};
export default function PrivateFileIntake({ownerId,destination,disabled,onSubmit,successNotice}:Props){
 const [file,setFile]=useState<File|null>(null),[preview,setPreview]=useState(""),[draft,setDraft]=useState(""),[notice,setNotice]=useState(""),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false);
 const request=useRef<AbortController|null>(null),prepare=useRef<AbortController|null>(null),epoch=useRef(0),live=useRef(false),selected=useRef<File|null>(null);
 selected.current=file;
 const clear=()=>{epoch.current++;request.current?.abort();prepare.current?.abort();request.current=null;prepare.current=null;selected.current=null;setFile(null);setDraft("");setNotice("");setLoading(false);setBusy(false)};
 useEffect(()=>{
  live.current=true;const db=createClient();let disposed=false;
  const hide=()=>{privateFileHandoff.clear();clear()};const visibility=()=>{if(document.hidden)hide()};
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{if(disposed)return;if(event==="SIGNED_OUT"||(session&&(session.user.id!==ownerId||session.user.is_anonymous)))hide()});
  window.addEventListener("pagehide",hide);document.addEventListener("visibilitychange",visibility);
  const url=new URL(window.location.href),nonce=url.searchParams.get("driveFile");
  if(nonce){
   const ticket=++epoch.current,controller=new AbortController();request.current=controller;setLoading(true);
   void (async()=>{try{
    const {data:{user},error}=await db.auth.getUser();if(disposed||ticket!==epoch.current||controller.signal.aborted)return;
    if(error||!user||user.is_anonymous||user.id!==ownerId){privateFileHandoff.clear();throw Error("Sign in again")}
    const source=privateFileHandoff.take(ownerId,destination,nonce);
    url.searchParams.delete("driveFile");history.replaceState(history.state,"",url.pathname+url.search+url.hash);
    if(!source)throw Error("File selection expired");
    const next=await resolveFile(source,ownerId,controller.signal);
    const {data:{user:confirmed},error:verifyError}=await db.auth.getUser();
    if(disposed||ticket!==epoch.current||controller.signal.aborted||document.hidden)return;
    if(verifyError||confirmed?.id!==ownerId||confirmed?.is_anonymous||!visualFileAllowed(next.type,next.size))throw Error("Private file unavailable");
    selected.current=next;setFile(next);setNotice("File attached privately. What would you like to do with it?");
   }catch{if(!disposed&&ticket===epoch.current&&!controller.signal.aborted)setNotice("File could not be attached. Return to Files and select it again. Nothing was sent.")}
   finally{if(!disposed&&request.current===controller){request.current=null;setLoading(false)}}})();
  }
  return()=>{disposed=true;live.current=false;epoch.current++;request.current?.abort();prepare.current?.abort();subscription.unsubscribe();window.removeEventListener("pagehide",hide);document.removeEventListener("visibilitychange",visibility)};
 },[ownerId,destination]);
 useEffect(()=>{if(!file){setPreview("");return}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url)},[file]);
 const send=async()=>{
  const current=file,message=draft.trim();
  if(!current||!message||busy||disabled||prepare.current)return;
  const controller=new AbortController(),ticket=epoch.current;prepare.current=controller;setBusy(true);setNotice("Preparing the selected file on this device…");
  try{
   const media=await hudHudPrepareVisualFile(current,controller.signal);
   const {data:{user},error}=await createClient().auth.getUser();
   if(!live.current||ticket!==epoch.current||controller.signal.aborted||document.hidden||selected.current!==current)return;
   if(error||user?.id!==ownerId||user.is_anonymous)throw Error("Sign in again");
   if(!await onSubmit(message,media,ownerId,controller.signal))throw Error("File request was not accepted");
   if(live.current&&ticket===epoch.current&&!controller.signal.aborted){setDraft("");setNotice(successNotice||"File question submitted. HudHud is processing your request.")}
  }catch{if(live.current&&ticket===epoch.current&&!controller.signal.aborted)setNotice("The file request could not be completed. No answer was confirmed.")}
  finally{if(prepare.current===controller){prepare.current=null;setBusy(false)}}
 };
 if(!file&&!loading&&!notice)return null;
 return <section className={styles.intake} aria-label="Selected private file"><h3>{destination==="stories"?"Story reference":"Private file · HudHud"}</h3>
  {loading&&<p role="status">Opening your selected file…</p>}
  {file&&<><div className={styles.preview}>{preview&&(file.type.startsWith("image/")?<img src={preview} alt="Selected private photo"/>:<video src={preview} controls playsInline preload="metadata"/>)}<strong>{file.name}</strong></div>
   <label><span>What would you like to do with this file?</span><textarea value={draft} maxLength={900} placeholder={destination==="stories"?"Describe how to use this reference in a story…":"Ask about the photo or video…"} onChange={e=>setDraft(e.target.value)} disabled={busy||disabled}/></label>
   <p>Send shares compressed visual frames with the configured AI service for this request. Video audio is not sent. No automatic image or video generation.</p>
   <div className={styles.actions}><button type="button" disabled={busy||disabled||!draft.trim()} onClick={()=>void send()}>{busy?"Preparing / processing…":destination==="stories"?"Analyze reference for story":"Send to HudHud"}</button><button type="button" onClick={clear}>Remove file</button></div>
  </>}{notice&&<p role="status" className={styles.notice}>{notice}</p>}{!file&&!loading&&<button type="button" onClick={clear}>Close</button>}
 </section>;
}
