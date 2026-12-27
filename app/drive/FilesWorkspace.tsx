"use client";
import {useEffect,useRef,useState,type ChangeEvent,type PointerEvent as ReactPointerEvent} from "react";
import Link from "next/link";
import {createClient} from "../../utils/supabase/client";
import styles from "./FilesWorkspace.module.css";
import FilesImageEditor,{renderPng} from "./FilesImageEditor";
import {equipStoriesAvatar} from "../search/stories-avatar";
import DeviceVoiceRecorder from "./DeviceVoiceRecorder";
import {canKeepDeviceRecording} from "./device-voice-recorder.mjs";
import {createFilesViewLease,DEVICE_FILES_REVOKED_EVENT} from "./device-files-owner.mjs";
type Kind="Photos"|"Videos"|"Audio"|"Documents";
type Entry={id:string;name:string;byte_size:number;storage_path:string;kind:Kind;mime_type:string;created_at:string};
type LocalRecording={id:string;file:File;url:string};
type PreviewView={ticket:NonNullable<ReturnType<ReturnType<typeof createFilesViewLease>["startPreview"]>>;item:Entry;url:string;renewed:boolean;downloading:boolean};
const CATEGORIES=["All","Photos","Videos","Audio","Documents"] as const;
type Category=typeof CATEGORIES[number];
const MAX_THUMB_BYTES=4*1024*1024;
const safeImage=new Set(["image/png","image/jpeg","image/webp","image/gif","image/avif"]);
function thumbnailEligible(item:Entry){return item.kind==="Photos"&&safeImage.has(item.mime_type)&&Number.isSafeInteger(item.byte_size)&&item.byte_size>0&&item.byte_size<=MAX_THUMB_BYTES;}
/** Only visible small private originals are fetched; larger images retain a glyph until opened. */
function PrivateThumbnail({item,hero=false,sign}:{item:Entry;hero?:boolean;sign:(item:Entry)=>Promise<string|null>}){
 const node=useRef<HTMLSpanElement>(null),signRef=useRef(sign),retry=useRef<()=>void>(()=>{});
 const [url,setUrl]=useState("");
 useEffect(()=>{signRef.current=sign},[sign]);
 useEffect(()=>{
  const el=node.current;if(!el||!thumbnailEligible(item)||typeof IntersectionObserver==="undefined")return;
  let alive=true,visible=false,sequence=0,retried=false;
  const load=async()=>{const request=++sequence;const result=await signRef.current(item);if(alive&&visible&&request===sequence)setUrl(result??"");};
  retry.current=()=>{if(!alive||!visible||retried)return;retried=true;setUrl("");void load()};
  const observer=new IntersectionObserver(entries=>{const next=entries.some(entry=>entry.isIntersecting);if(next===visible)return;visible=next;sequence++;if(next){retried=false;void load()}else setUrl("")});
  observer.observe(el);
  return()=>{alive=false;sequence++;retry.current=()=>{};observer.disconnect()};
 },[item.id,item.storage_path,item.byte_size,item.mime_type,item.kind]);
 return <span ref={node} className={hero?styles.collageThumb:styles.galleryThumb}>{url?<img src={url} alt={hero?"":item.name} loading="lazy" decoding="async" onError={()=>retry.current()}/>:<span className={styles.fileGlyph} aria-hidden="true">▧</span>}</span>;
}
function kindFor(file:File):Kind{if(safeImage.has(file.type))return "Photos";if(file.type.startsWith("video/"))return "Videos";if(file.type.startsWith("audio/"))return "Audio";return "Documents";}
function fileSize(bytes:number){return bytes<1024?bytes+" B":bytes<1048576?Math.round(bytes/1024)+" KB":(bytes/1048576).toFixed(1)+" MB"}
/** Existing cloud Files view plus an explicit device-only voice recorder.
 * Canonical storage reconciliation remains a separate reviewed release. */
export default function FilesWorkspace({ownerId}:{ownerId:string}){
 const [files,setFiles]=useState<Entry[]>([]),[category,setCategory]=useState<Category>("All"),[search,setSearch]=useState(""),[selected,setSelected]=useState<string|null>(null),[note,setNote]=useState(""),[notice,setNotice]=useState("");
 const [tool,setTool]=useState<"files"|"notes"|"drawing"|"voice">("files");
 const [editing,setEditing]=useState(false),[fileText,setFileText]=useState(""),[failedFiles,setFailedFiles]=useState<File[]>([]);
 const input=useRef<HTMLInputElement>(null);
 const [client]=useState(()=>createClient());
 const [signedIn,setSignedIn]=useState(false),[busy,setBusy]=useState(false),[preview,setPreview]=useState("");
 const [lease]=useState(()=>createFilesViewLease(ownerId));
 const [loading,setLoading]=useState(true),[uploadProgress,setUploadProgress]=useState({done:0,total:0});
 const [localRecordings,setLocalRecordings]=useState<LocalRecording[]>([]);
 const localRef=useRef<LocalRecording[]>([]),refreshSequence=useRef(0),mutationBusy=useRef(false);
 function releaseLocal(){for(const entry of localRef.current)URL.revokeObjectURL(entry.url);localRef.current=[];}
 const previewView=useRef<PreviewView|null>(null);
 function clearPreview(){lease.clearPreview();previewView.current=null;setSelected(null);setPreview("");setEditing(false);setFileText("");}
 function clearPrivateView(){
  lease.revoke();refreshSequence.current++;mutationBusy.current=false;
  releaseLocal();setLocalRecordings([]);setFiles([]);setSignedIn(false);setBusy(false);setNote("");setSearch("");setNotice("");setLoading(false);setUploadProgress({done:0,total:0});setFailedFiles([]);clearPreview();
 }
 async function verifyOwner(ticket:number|null){
  if(!lease.current(ticket))return false;
  try{
   const {data:{user},error}=await client.auth.getUser();
   if(!lease.current(ticket))return false;
   if(error||!lease.owns(user)){clearPrivateView();return false;}
   return true;
  }catch{if(lease.current(ticket))clearPrivateView();return false;}
 }
 const ownedPath=(path:string)=>typeof path==="string"&&path.startsWith(ownerId+"/");
 async function refresh(){
  const ticket=lease.begin(),sequence=++refreshSequence.current;
  if(!await verifyOwner(ticket)||!lease.current(ticket)||sequence!==refreshSequence.current)return;
  setSignedIn(true);setLoading(true);
  try{
   const {data,error}=await client.from("one_files").select("id,name,byte_size,storage_path,kind,mime_type,created_at").eq("owner_id",ownerId).order("created_at",{ascending:false}).limit(500);
   if(!lease.current(ticket)||sequence!==refreshSequence.current)return;
   if(error){setFiles([]);clearPreview();setNotice("Unable to load saved files. Retry.");}
   else setFiles(((data??[]) as Entry[]).filter(item=>ownedPath(item.storage_path)));
  }catch{if(lease.current(ticket)&&sequence===refreshSequence.current){setFiles([]);clearPreview();setNotice("Unable to load saved files. Retry.");}}
  finally{if(lease.current(ticket)&&sequence===refreshSequence.current)setLoading(false);}
 }
 async function signThumbnail(item:Entry){
  const ticket=lease.begin();if(!thumbnailEligible(item)||!ownedPath(item.storage_path)||!lease.current(ticket)||document.hidden)return null;
  try{if(!await verifyOwner(ticket)||!lease.current(ticket)||document.hidden)return null;
   const {data,error}=await client.storage.from("one-files-private").createSignedUrl(item.storage_path,60);
   return !error&&lease.current(ticket)&&!document.hidden?data?.signedUrl??null:null;
  }catch{return null;}
 }
 useEffect(()=>{
  lease.activate();void refresh();
  const hide=()=>{clearPreview()};
  const visibility=()=>{if(document.hidden)hide();else void refresh()};
  window.addEventListener(DEVICE_FILES_REVOKED_EVENT,clearPrivateView);
  window.addEventListener("pagehide",hide);
  document.addEventListener("visibilitychange",visibility);
  return()=>{lease.revoke();refreshSequence.current++;mutationBusy.current=false;releaseLocal();window.removeEventListener(DEVICE_FILES_REVOKED_EVENT,clearPrivateView);window.removeEventListener("pagehide",hide);document.removeEventListener("visibilitychange",visibility)};
 },[client,lease]);
 useEffect(()=>{if(tool!=="files")clearPreview()},[tool]);
 function addRecording(file:File){
  if(!signedIn||lease.begin()===null||!canKeepDeviceRecording(localRef.current.map(entry=>entry.file.size),file.size))return false;
  const entry={id:crypto.randomUUID(),file,url:URL.createObjectURL(file)};
  localRef.current=[entry,...localRef.current];setLocalRecordings(localRef.current);setTool("files");return true;
 }
 function removeRecording(id:string){
  const entry=localRef.current.find(item=>item.id===id);if(entry)URL.revokeObjectURL(entry.url);
  localRef.current=localRef.current.filter(item=>item.id!==id);setLocalRecordings(localRef.current);
 }
 async function addFiles(incoming:File[]):Promise<number>{
  const ticket=lease.begin();if(mutationBusy.current||ticket===null)return 0;
  mutationBusy.current=true;setBusy(true);setUploadProgress({done:0,total:incoming.length});
  let saved=0,failed=0;const retry:File[]=[],reasons=new Set<string>();
  try{
   if(!await verifyOwner(ticket))return 0;
   for(const file of incoming){
    if(!await verifyOwner(ticket))return saved;
    let path="";
    try{
     if(!file.size||file.size>50*1024*1024)throw Error("Files must be between 1 byte and 50 MB.");
     const id=crypto.randomUUID();
     path=ownerId+"/"+id+"/"+file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,100);
     const uploaded=await client.storage.from("one-files-private").upload(path,file,{contentType:file.type||"application/octet-stream",upsert:false});
     if(!lease.current(ticket))return saved;
     if(uploaded.error)throw Error("Storage upload: "+uploaded.error.message.slice(0,100));
     if(!await verifyOwner(ticket))return saved;
     const inserted=await client.from("one_files").insert({id,owner_id:ownerId,name:file.name,kind:kindFor(file),mime_type:file.type||"application/octet-stream",byte_size:file.size,storage_path:path});
     if(!lease.current(ticket))return saved;
     if(inserted.error){
      await client.storage.from("one-files-private").remove([path]);
      throw Error("File listing: "+inserted.error.message.slice(0,100));
     }
     saved++;
    }catch(error){
     if(!lease.current(ticket))return saved;
     failed++;retry.push(file);
     reasons.add(error instanceof Error?error.message:"Upload error");
    }finally{if(lease.current(ticket))setUploadProgress({done:saved+failed,total:incoming.length})}
   }
   await refresh();if(!lease.current(ticket))return saved;
   setFailedFiles(retry);setCategory("All");setSearch("");
   setNotice(saved+" file(s) saved to your private cloud library."+(failed?" "+failed+" failed: "+[...reasons].slice(0,2).join(" · "):""));
   return saved;
  }catch{if(lease.current(ticket))setNotice("Unable to complete the upload. Retry your failed files.");return saved}
  finally{if(lease.current(ticket)){mutationBusy.current=false;setBusy(false);setUploadProgress({done:0,total:0})}}
 }
 function choose(event:ChangeEvent<HTMLInputElement>){void addFiles(Array.from(event.target.files??[]));event.target.value=""}
 function viewCurrent(view:PreviewView){
  return previewView.current===view&&lease.previewCurrent(view.ticket)&&!document.hidden&&ownedPath(view.item.storage_path);
 }
 async function signSelected(view:PreviewView,download=false){
  const {item,ticket}=view;
  if(!viewCurrent(view)||!await verifyOwner(ticket.generation)||!viewCurrent(view))return null;
  try{
   const {data,error}=await client.storage.from("one-files-private").createSignedUrl(item.storage_path,60,download?{download:item.name}:undefined);
   if(!viewCurrent(view))return null;
   return error?null:data?.signedUrl??null;
  }catch{return null;}
 }
 async function loadSelected(view:PreviewView){
  const url=await signSelected(view);
  if(!viewCurrent(view))return;
  view.url=url??"";setPreview(view.url);
  if(!url)setNotice("Unable to open file. Try opening it again.");
 }
 async function openFile(item:Entry){
  if(!ownedPath(item.storage_path)||document.hidden)return;
  const ticket=lease.startPreview();if(!ticket)return;
  const view:PreviewView={ticket,item,url:"",renewed:false,downloading:false};
  previewView.current=view;setSelected(item.id);setPreview("");setNotice("");setEditing(false);setFileText("");
  await loadSelected(view);
  if(!viewCurrent(view))return;
  const textSupported=item.kind==="Documents"&&item.byte_size>0&&item.byte_size<=512000&&
   (item.mime_type.startsWith("text/")||item.mime_type==="application/json"||/\.(txt|md|csv|json)$/i.test(item.name));
  if(textSupported){
   try{
    if(!await verifyOwner(ticket.generation)||!viewCurrent(view))return;
    const {data,error}=await client.storage.from("one-files-private").download(item.storage_path);
    if(!viewCurrent(view))return;
    if(error||!data){setNotice("Could not read the file text.");return;}
    const text=(await data.text()).slice(0,30000);
    if(viewCurrent(view))setFileText(text+(data.size>30000?"\n\n[Preview truncated]":""));
   }catch{if(viewCurrent(view))setNotice("Could not read the file text.")}
  }
 }
 function renewMedia(item:Entry,failedUrl:string){
  const view=previewView.current;
  if(!view||view.item.id!==item.id||view.item.storage_path!==item.storage_path||view.url!==failedUrl||!viewCurrent(view))return;
  view.url="";setPreview("");
  if(view.renewed){setNotice("Unable to play or display this file. Reopen it to try again.");return;}
  view.renewed=true;void loadSelected(view);
 }
 async function downloadSelected(item:Entry){
  const view=previewView.current;
  if(!view||view.item.id!==item.id||view.item.storage_path!==item.storage_path||view.downloading||!viewCurrent(view))return;
  view.downloading=true;
  try{
   const url=await signSelected(view,true);
   if(!viewCurrent(view))return;
   if(!url){setNotice("Unable to download file. Try again.");return;}
   const link=document.createElement("a");link.href=url;link.download=item.name;link.rel="noreferrer";
   document.body.appendChild(link);try{link.click()}finally{link.remove()}
  }finally{view.downloading=false}
 }
 async function remove(id:string){
  const entry=files.find(item=>item.id===id),ticket=lease.begin();
  if(!entry||!ownedPath(entry.storage_path)||ticket===null||mutationBusy.current||!window.confirm("Permanently delete this file?"))return;
  mutationBusy.current=true;setBusy(true);
  try{
   if(!await verifyOwner(ticket))return;
   const deleted=await client.storage.from("one-files-private").remove([entry.storage_path]);
   if(!lease.current(ticket))return;
   if(deleted.error){setNotice("Delete failed.");return;}
   if(!await verifyOwner(ticket))return;
   const metadata=await client.from("one_files").delete().eq("owner_id",ownerId).eq("id",id);
   if(!lease.current(ticket))return;
   setNotice(metadata.error?"File removed but its listing needs repair.":"File deleted.");
   clearPreview();await refresh();
  }catch{if(lease.current(ticket))setNotice("Unable to complete deletion. Refresh the library before retrying.");}
  finally{if(lease.current(ticket)){mutationBusy.current=false;setBusy(false);}}
 }
 async function saveEditedImage(blob:Blob,replace:boolean){
  const entry=files.find(item=>item.id===selected),view=previewView.current,ticket=lease.begin();
  if(!entry||entry.kind!=="Photos"||!view||!viewCurrent(view)||ticket===null||mutationBusy.current||!ownedPath(entry.storage_path))
   throw Error("Reopen your private photo before saving.");
  if(blob.type!=="image/png"||!blob.size||blob.size>50*1024*1024)throw Error("Edited PNG exceeds the file limit.");
  if(!await verifyOwner(ticket))throw Error("Session changed; reopen your photo.");
  const name=entry.name.replace(/\.[^.]+$/,"")+(replace?"":"-edited-"+Date.now())+".png";
  if(!replace){
   const saved=await addFiles([new File([blob],name,{type:"image/png"})]);
   if(saved!==1)throw Error("Could not save the new image. Original remains intact.");
   if(lease.current(ticket)){setEditing(false);setNotice("Edited image saved as a new private file.");}
   return;
  }
  mutationBusy.current=true;setBusy(true);
  const nextId=crypto.randomUUID();
  const path=ownerId+"/"+nextId+"/"+name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,100);
  try{
   const uploaded=await client.storage.from("one-files-private").upload(path,blob,{contentType:"image/png",upsert:false});
   if(uploaded.error)throw Error("Edited photo could not be uploaded; original is unchanged.");
   if(!await verifyOwner(ticket))return;
   const inserted=await client.from("one_files").insert({
    id:nextId,owner_id:ownerId,storage_path:path,name,kind:"Photos",
    mime_type:"image/png",byte_size:blob.size,created_at:entry.created_at
   });
   if(inserted.error){await client.storage.from("one-files-private").remove([path]);throw Error("Edited file metadata could not be saved; original is unchanged.")}
   if(!await verifyOwner(ticket))return;
   const removed=await client.from("one_files").delete().eq("owner_id",ownerId).eq("id",entry.id).select("id").maybeSingle();
   if(removed.error||!removed.data){
    setNotice("New image saved, but the original remains. You can delete the duplicate manually.");
    clearPreview();await refresh();return;
   }
   if(!await verifyOwner(ticket))return;
   const cleanup=await client.storage.from("one-files-private").remove([entry.storage_path]);
   clearPreview();await refresh();
   setNotice(cleanup.error?"Image replaced; old storage cleanup is pending.":"Image replaced in your private gallery.");
   if(lease.current(ticket))await openFile({...entry,id:nextId,name,storage_path:path,byte_size:blob.size,mime_type:"image/png"});
  }finally{
   if(lease.current(ticket)){mutationBusy.current=false;setBusy(false)}
  }
 }
 async function makeEditedAvatar(blob:Blob){
  const ticket=lease.begin();
  if(ticket===null||!await verifyOwner(ticket))throw Error("Reopen your photo to change your avatar.");
  if(blob.type!=="image/png"||blob.size>15*1024*1024)throw Error("Avatar PNG exceeds the limit.");
  const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error("Could not prepare avatar."));reader.readAsDataURL(blob)});
  if(!lease.current(ticket))throw Error("Account changed. Reopen your photo.");
  await equipStoriesAvatar(ownerId,data,new AbortController().signal);
  if(lease.current(ticket)){setEditing(false);setNotice("Your public profile avatar was updated.")}
 }
 async function makeOriginalAvatar(entry:Entry){
  if(!window.confirm("Make this private photo your PUBLIC profile avatar? Everyone can see it."))return;
  const ticket=lease.begin();
  if(ticket===null||!await verifyOwner(ticket))return;
  setBusy(true);
  try{
   const {data,error}=await client.storage.from("one-files-private").download(entry.storage_path);
   if(error||!data||!lease.current(ticket))throw Error("Could not open the private photo.");
   await makeEditedAvatar(await renderPng(data,"Original","None"));
  }catch(error){if(lease.current(ticket))setNotice(error instanceof Error?error.message:"Could not update avatar.")}
  finally{if(lease.current(ticket))setBusy(false)}
 }
 const shown=files.filter(item=>(category==="All"||item.kind===category)&&item.name.toLowerCase().includes(search.trim().toLowerCase()));
 const active=files.find(entry=>entry.id===selected);
 const makeNote=()=>{if(!note.trim())return;addFiles([new File([note],"Note-"+Date.now()+".txt",{type:"text/plain"})]);setTool("files")};
 return <main className={styles.page}>
  <header className={styles.header}><Link href="/search" aria-label="Back to HudHud Home">‹ Home</Link><span>1Muslim.Live</span></header>
  <section className={styles.hero}><div className={styles.heroCollage} aria-hidden="true">{files.filter(thumbnailEligible).slice(0,5).map(item=><PrivateThumbnail key={item.id} item={item} hero sign={signThumbnail}/>)}{!files.some(thumbnailEligible)&&<span className={styles.heroCollageFallback}>✦ ◇ ✧</span>}</div><div className={styles.heroText}><h1>Files</h1><small>Your private collection</small></div><button type="button" disabled={busy||!signedIn} onClick={()=>{setTool("files");input.current?.click()}} aria-label="Choose device files">+</button></section>
  <p className={styles.scope}>{signedIn?"Private cloud · Files saved across sessions.":"Sign in to save files permanently."}</p>
  <nav className={styles.tools} aria-label="Workspace tools">
   <button aria-pressed={tool==="files"} type="button" onClick={()=>setTool("files")}>Gallery</button>
   <button aria-pressed={tool==="notes"} type="button" onClick={()=>setTool("notes")}>Notepad</button>
   <button aria-pressed={tool==="drawing"} type="button" onClick={()=>setTool("drawing")}>Drawing pad</button>
   <button aria-pressed={tool==="voice"} type="button" disabled={!signedIn} onClick={()=>setTool("voice")}>Voice recorder</button>
  </nav>
  <input className={styles.fileInput} ref={input} type="file" multiple aria-label="Select local files" onChange={choose}/>
  {busy&&uploadProgress.total>0&&<div className={styles.uploadStatus} role="status" aria-live="polite"><span className={styles.loadingOrb} aria-hidden="true"/><span>Securing your files · {uploadProgress.done} of {uploadProgress.total}</span><div className={styles.progressTrack} role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={uploadProgress.total||1} aria-valuenow={uploadProgress.done}><span style={{width:(uploadProgress.total?uploadProgress.done/uploadProgress.total*100:0)+"%"}}/></div></div>}{notice&&<p className={styles.notice} role="status">{notice}</p>}{failedFiles.length>0&&<button type="button" className={styles.retry} disabled={busy} onClick={()=>void addFiles(failedFiles)}>Retry {failedFiles.length} failed upload{failedFiles.length===1?"":"s"}</button>}
  {tool==="files"&&<section aria-label="Private cloud gallery"><div className={styles.sectionTitle}><h2>Gallery</h2><span>{files.length} saved files</span></div>
   <label className={styles.search}><span aria-hidden="true">⌕</span><input type="search" placeholder="Find a file" aria-label="Find a file" value={search} onChange={event=>setSearch(event.target.value)}/></label>
   <nav className={styles.filters} aria-label="File categories">{CATEGORIES.map(value=><button type="button" key={value} aria-pressed={category===value} onClick={()=>setCategory(value)}>{value}</button>)}</nav>
   {loading?<div className={styles.loadingGallery} role="status" aria-label="Loading private gallery"><div className={styles.loadingTitle}><span className={styles.loadingOrb} aria-hidden="true"/>Gathering your collection…</div><div className={styles.skeletonGrid}>{Array.from({length:6},(_,i)=><span key={i} className={styles.skeletonTile}/>)}</div></div>:!files.length?<button type="button" className={styles.empty} disabled={busy||!signedIn} onClick={()=>input.current?.click()}><span className={styles.emptyPlus}>+</span><strong>Upload files</strong><small>Photos, video, audio or documents</small></button>:shown.length===0?<p className={styles.scope}>No files match this filter.</p>:<div className={styles.grid}>{shown.map(item=><article key={item.id} className={styles.card}><button type="button" className={styles.previewButton} onClick={()=>void openFile(item)} aria-label={"Open "+item.name}>{thumbnailEligible(item)?<PrivateThumbnail item={item} sign={signThumbnail}/>:<span className={styles.fileGlyph} aria-hidden="true">{item.kind==="Photos"?"▧":item.kind==="Videos"?"▶":item.kind==="Audio"?"♫":"▤"}</span>}<span className={styles.cardCaption}><strong>{item.name}</strong><small>{item.kind} · {fileSize(item.byte_size)}</small></span></button></article>)}</div>}
   {active&&<section className={styles.detail} aria-label="Selected device file"><div className={styles.sectionTitle}><h2>{active.name}</h2><button type="button" onClick={clearPreview} aria-label="Close file preview">×</button></div>
    {active.kind==="Photos"&&preview?<img src={preview} alt={active.name} onError={()=>renewMedia(active,preview)}/>:active.kind==="Videos"&&preview?<video src={preview} controls playsInline preload="metadata" onError={()=>renewMedia(active,preview)}/>:active.kind==="Audio"&&preview?<audio src={preview} controls preload="metadata" onError={()=>renewMedia(active,preview)}/>:<p>{active.mime_type||"Document"} · {fileSize(active.byte_size)}</p>}
    {active.kind==="Documents"&&fileText&&<div className={styles.textWrap}><strong>File text</strong><pre className={styles.textPreview}>{fileText}</pre></div>}
    <div className={styles.actions}>
     <button type="button" disabled={!preview||busy} onClick={()=>void downloadSelected(active)}>Download</button>
     {active.kind==="Photos"&&<button type="button" disabled={!preview||busy} onClick={()=>setEditing(value=>!value)}>{editing?"Close editor":"✦ Edit image"}</button>}
     {active.kind==="Photos"&&<button type="button" disabled={!preview||busy} onClick={()=>void makeOriginalAvatar(active)}>Make avatar</button>}
     <button type="button" className={styles.deleteAction} disabled={busy} onClick={()=>void remove(active.id)}>Delete</button>
    </div>
    {active.kind==="Photos"&&editing&&<FilesImageEditor key={active.id} file={active} onSave={saveEditedImage} onMakeAvatar={makeEditedAvatar} onClose={()=>setEditing(false)}/>}

   </section>}
   {localRecordings.length>0&&<section className={styles.localRecordings} aria-label="Recordings on this device"><h2>On this device</h2><p className={styles.scope}>These recordings are temporary, not cloud-saved. Download a copy before leaving Files.</p>{localRecordings.map(item=><article key={item.id}><strong>{item.file.name}</strong><audio src={item.url} controls preload="metadata" aria-label="Play local recording"/><div className={styles.actions}><a href={item.url} download={item.file.name}>Download recording</a><button type="button" onClick={()=>removeRecording(item.id)}>Remove from session</button></div></article>)}</section>}
  </section>}
  {tool==="notes"&&<section aria-label="Notepad" className={styles.editor}><div className={styles.sectionTitle}><h2>Notepad</h2><span>{note.length.toLocaleString()} characters</span></div><textarea value={note} onChange={e=>setNote(e.target.value)} placeholder="Write an idea, plan or note…" aria-label="Your note" maxLength={200000}/><div className={styles.actions}><button type="button" disabled={!note.trim()||busy||!signedIn} onClick={makeNote}>Save TXT to Files</button><button type="button" onClick={()=>{if(!note||window.confirm("Clear this note?"))setNote("")}}>Clear</button></div><p className={styles.scope}>Save your note to Files to preserve it.</p></section>}
  <section hidden={tool!=="drawing"} aria-label="Drawing pad"><DrawingPad onExport={file=>{void addFiles([file]);setTool("files")}}/></section>
  {tool==="voice"&&signedIn&&<DeviceVoiceRecorder onAdd={addRecording}/>} 
 </main>;
}
function DrawingPad({onExport}:{onExport:(file:File)=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),active=useRef<{pointer:number;x:number;y:number}|null>(null),history=useRef<ImageData[]>([]);
 const [color,setColor]=useState("#173249"),[size,setSize]=useState(7),[eraser,setEraser]=useState(false),[undoCount,setUndoCount]=useState(0);
 useEffect(()=>{const c=canvas.current,ctx=c?.getContext("2d");if(c&&ctx){ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height)}},[]);
 function snapshot(){const c=canvas.current,ctx=c?.getContext("2d");if(!c||!ctx)return;history.current=[...history.current.slice(-7),ctx.getImageData(0,0,c.width,c.height)];setUndoCount(history.current.length)}
 function point(e:ReactPointerEvent<HTMLCanvasElement>){const c=e.currentTarget,r=c.getBoundingClientRect();return{x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height}}
 function draw(x:number,y:number,fromX:number,fromY:number){const ctx=canvas.current?.getContext("2d");if(!ctx)return;ctx.strokeStyle=eraser?"#ffffff":color;ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=size;ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();ctx.moveTo(fromX,fromY);ctx.lineTo(x,y);ctx.stroke();ctx.beginPath();ctx.arc(x,y,size/2,0,Math.PI*2);ctx.fill()}
 function down(e:ReactPointerEvent<HTMLCanvasElement>){if(active.current||e.button!==0||!e.isPrimary)return;e.preventDefault();snapshot();const p=point(e);active.current={pointer:e.pointerId,...p};e.currentTarget.setPointerCapture(e.pointerId);draw(p.x,p.y,p.x,p.y)}
 function move(e:ReactPointerEvent<HTMLCanvasElement>){const from=active.current;if(!from||from.pointer!==e.pointerId)return;e.preventDefault();const p=point(e);draw(p.x,p.y,from.x,from.y);active.current={pointer:e.pointerId,...p}}
 function end(e:ReactPointerEvent<HTMLCanvasElement>){if(active.current?.pointer===e.pointerId)active.current=null}
 function undo(){const image=history.current.pop();if(image)canvas.current?.getContext("2d")?.putImageData(image,0,0);setUndoCount(history.current.length)}
 function clear(){const c=canvas.current,ctx=c?.getContext("2d");if(!c||!ctx)return;snapshot();ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height)}
 function exportDrawing(){canvas.current?.toBlob(blob=>{if(blob)onExport(new File([blob],"Drawing-"+Date.now()+".png",{type:"image/png"}))},"image/png")}
 return <div className={styles.editor}><div className={styles.sectionTitle}><h2>Drawing pad</h2><span>Cloud save</span></div><div className={styles.drawTools}><label>Color <input type="color" value={color} onChange={e=>{setColor(e.target.value);setEraser(false)}}/></label><label>Brush <input type="range" min={2} max={40} value={size} onChange={e=>setSize(Number(e.target.value))}/></label><button type="button" aria-pressed={eraser} onClick={()=>setEraser(v=>!v)}>Eraser</button><button type="button" disabled={!undoCount} onClick={undo}>Undo</button><button type="button" onClick={clear}>Clear</button></div><canvas className={styles.canvas} ref={canvas} width={900} height={540} aria-label="Draw with touch, pen or mouse" onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}/><div className={styles.actions}><button type="button" onClick={exportDrawing}>Save PNG to Files</button></div></div>
}
