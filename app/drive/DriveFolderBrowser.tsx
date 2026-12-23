"use client";
import PrivateFileUse from "../components/PrivateFileUse";
import {useEffect,useRef,useState} from "react";
import type {PointerEvent as ReactPointerEvent,DragEvent as ReactDragEvent} from "react";
import type {DriveCommand} from "../lib/drive-metadata-command";
import {parseDriveSnapshot,folderEdit,folderReorder,fileReorder,drivePointerDrop,folderMove,initialRootPlacement,drivePreviewExtension,parseDrivePreviewLink,driveGalleryPage,DRIVE_GALLERY_CATEGORIES} from "../lib/drive-browser-model";
import type {DriveSnapshot,DriveFolder,DriveItem,DriveGalleryCategory} from "../lib/drive-browser-model";
import styles from "./DriveFolderBrowser.module.css";

/** Review-only metadata browser. Mount only after reviewed shared migration and
 * authenticated integration. The caller must supply its current verified owner
 * session key, or null at logout; no private state survives a key change. */
export default function DriveFolderBrowser({ownerSessionKey}:{ownerSessionKey:string|null}){
 return ownerSessionKey?<OwnerBrowser key={ownerSessionKey} ownerId={ownerSessionKey}/>:null;
}
function OwnerBrowser({ownerId}:{ownerId:string}){
 const [trail,setTrail]=useState<DriveFolder[]>([]);
 const folderId=trail[trail.length-1]?.id??null;
 const [snapshot,setSnapshot]=useState<DriveSnapshot|null>(null);
 const [offset,setOffset]=useState(0);
 const [epoch,setEpoch]=useState(0),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false),[name,setName]=useState("");
 const [rename,setRename]=useState<DriveFolder|null>(null);
 const [newFolderOpen,setNewFolderOpen]=useState(false);
 const [organizing,setOrganizing]=useState(false);
 const [moving,setMoving]=useState<string|null>(null);
 const request=useRef<AbortController|null>(null);
 const inFlight=useRef(false);
 const dragging=useRef<{kind:"folder"|"file";id:string;revision:string;folderId:string|null}|null>(null);
 const [movingFolder,setMovingFolder]=useState<string|null>(null);
 const [previewId,setPreviewId]=useState<string|null>(null);
 const [view,setView]=useState<"files"|"gallery">("files");
 const [category,setCategory]=useState<DriveGalleryCategory>("all");
 const changeView=(next:"files"|"gallery")=>{if(inFlight.current||next===view)return;setPreviewId(null);cancelPointer();dragging.current=null;setMoving(null);setMovingFolder(null);setRename(null);setName("");setView(next);setCategory("all");setNewFolderOpen(false);setOrganizing(false);};
 const changeCategory=(next:DriveGalleryCategory)=>{if(inFlight.current||next===category)return;setPreviewId(null);setCategory(next);};
 const browser=useRef<HTMLElement|null>(null);
 const pointerDrag=useRef<{pointer:number;kind:"folder"|"file";id:string;revision:string;folderId:string|null;x:number;y:number}|null>(null);
 function cancelPointer(){pointerDrag.current=null;}
 function startPointer(e:ReactPointerEvent<HTMLButtonElement>,kind:"folder"|"file",id:string){
  if(e.pointerType==="mouse"||!e.isPrimary||inFlight.current||!current||pointerDrag.current)return;
  e.stopPropagation();
  try{e.currentTarget.setPointerCapture(e.pointerId);}catch{return;}
  pointerDrag.current={pointer:e.pointerId,kind,id,revision:current.revision,folderId:current.folderId,x:e.clientX,y:e.clientY};
 }
 function endPointer(e:ReactPointerEvent<HTMLButtonElement>){
  const drag=pointerDrag.current;if(!drag||drag.pointer!==e.pointerId)return;
  cancelPointer();e.stopPropagation();
  if(!current||inFlight.current||drag.revision!==current.revision||drag.folderId!==current.folderId||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<12)return;
  const card=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>("[data-drive-drop-kind]");
  if(!card||!browser.current?.contains(card))return;
  const kind=card.dataset.driveDropKind,id=card.dataset.driveDropId;
  if((kind!=="folder"&&kind!=="file")||!id)return;
  void mutate(drivePointerDrop(current,drag,{kind,id}));
 }
 function desktopStart(e:ReactDragEvent<HTMLElement>,kind:"folder"|"file",id:string){
  if(!current||inFlight.current){e.preventDefault();return;}
  dragging.current={kind,id,revision:current.revision,folderId:current.folderId};
  e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain","One Muslim Drive item");
 }
 function desktopCommand(kind:"folder"|"file",id:string){
  const drag=dragging.current;
  if(!drag||!current||inFlight.current||drag.revision!==current.revision||drag.folderId!==current.folderId)return null;
  return drivePointerDrop(current,drag,{kind,id});
 }
 function desktopOver(e:ReactDragEvent<HTMLElement>,kind:"folder"|"file",id:string){
  if(desktopCommand(kind,id)){e.preventDefault();e.dataTransfer.dropEffect="move";}
 }
 function desktopDrop(e:ReactDragEvent<HTMLElement>,kind:"folder"|"file",id:string){
  const command=desktopCommand(kind,id);if(!command)return;
  e.preventDefault();dragging.current=null;void mutate(command);
 }
 function touchHandle(kind:"folder"|"file",id:string){
  return <button type="button" className={styles.touchHandle} aria-label={kind==="folder"?"Touch drag folder; or use the move up and down buttons":"Touch drag file; or use the Move and order buttons"} disabled={busy} draggable={false} onDragStart={e=>e.preventDefault()} onPointerDown={e=>startPointer(e,kind,id)} onPointerUp={endPointer} onPointerCancel={cancelPointer} onLostPointerCapture={cancelPointer}>↕ Drag</button>;
 }
 useEffect(()=>{
  const controller=new AbortController();setSnapshot(null);setError("");
  const params=new URLSearchParams({offset:String(offset)});if(folderId)params.set("folder",folderId);
  const query="?"+params.toString();
  void (async()=>{try{
   const response=await fetch("/api/drive/snapshot"+query,{credentials:"same-origin",cache:"no-store",headers:{"x-drive-owner":ownerId},signal:controller.signal});
   if(!response.ok)throw new Error("Unavailable");
   const body=await response.json(),data=parseDriveSnapshot(body.snapshot,folderId,offset);
   if(!data)throw new Error("Invalid snapshot");
   if(!controller.signal.aborted){if(offset>0&&data.items.length===0){setOffset(0);setNotice("Files changed. Returned to the first page.");}else setSnapshot(data);}
  }catch{if(!controller.signal.aborted)setError("Your private files are unavailable. Refresh to try again.");}})();
  return ()=>controller.abort();
 },[folderId,epoch,offset]);
 useEffect(()=>()=>request.current?.abort(),[]);
 const current=snapshot?.folderId===folderId?snapshot:null;
 const refresh=()=>{setPreviewId(null);cancelPointer();dragging.current=null;setMoving(null);setMovingFolder(null);setSnapshot(null);setOffset(0);setEpoch(v=>v+1);};
 function page(next:number){if(inFlight.current||next<0||next>1000000||next===offset)return;setPreviewId(null);cancelPointer();dragging.current=null;setMoving(null);setMovingFolder(null);setRename(null);setName("");setNotice("");setSnapshot(null);setOffset(next);}
 function open(next:DriveFolder[]){if(inFlight.current)return;setPreviewId(null);cancelPointer();dragging.current=null;if((next[next.length-1]?.id??null)===folderId)return;setSnapshot(null);setOffset(0);setTrail(next);setMoving(null);setMovingFolder(null);setRename(null);setName("");setNewFolderOpen(false);setNotice("");}
 async function mutate(command:DriveCommand|null){
  if(!command||!current||inFlight.current)return;
  inFlight.current=true;setPreviewId(null);cancelPointer();dragging.current=null;setBusy(true);setError("");setNotice("");
  const controller=new AbortController();request.current=controller;
  try{
   const result=await fetch("/api/drive/metadata",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json","x-drive-owner":ownerId},body:JSON.stringify(command),signal:controller.signal});
   if(controller.signal.aborted)return;
   const payload=await result.json();
   if(!result.ok||payload.ok!==true||typeof payload.id!=="string"){setNotice(result.status===409?"Drive changed. Review the refreshed order and try again.":"Change was not confirmed. Refreshing your private files.");}
   else {setNotice("Change saved.");setName("");setRename(null);setNewFolderOpen(false);setMoving(null);}
   refresh();
  }catch{if(!controller.signal.aborted){setNotice("Change was not confirmed. Refreshing your private files.");refresh();}}
  finally{inFlight.current=false;if(!controller.signal.aborted)setBusy(false);}
 }
 const canCreate=folderId!==null||(current?.folders.length??3)<3;
 const previewItem=current?.items.find(item=>item.id===previewId);
 const gallery=driveGalleryPage(current?.items??[],category);
 const categoryLabels={all:"All files",photos:"Photos",videos:"Videos",other:"Other files"};
 return <section ref={browser} className={styles.browser} aria-label="Private files">
  <header className={`${styles.header} ${styles.privateHeader}`}><div><small>1MUSLIM.LIVE · ONLY YOU</small><h2>Private</h2><p>{folderId?trail[trail.length-1]?.name:"Your files and folders"}</p></div><button type="button" className={styles.add} aria-label="New folder" aria-expanded={newFolderOpen} disabled={busy||!current||!canCreate} onClick={()=>{setView("files");setRename(null);setName("");setNewFolderOpen(v=>!v)}}>+</button></header>
  <nav className={`${styles.actions} ${styles.viewSwitch}`} aria-label="Drive view"><button type="button" aria-pressed={view==="files"} disabled={busy} onClick={()=>changeView("files")}>Files</button><button type="button" aria-pressed={view==="gallery"} disabled={busy} onClick={()=>changeView("gallery")}>Gallery</button>{view==="files"&&<button type="button" aria-pressed={organizing} disabled={busy} onClick={()=>{setOrganizing(v=>!v);setMoving(null);setMovingFolder(null);setRename(null);setNewFolderOpen(false);setName("")}}>{organizing?"Done":"Organize"}</button>}<button type="button" disabled={busy} onClick={refresh} aria-label="Refresh private files">↻</button></nav>
  <nav className={styles.crumbs} aria-label="Folder path"><button type="button" disabled={busy} onClick={()=>open([])}>Files</button>{trail.map((f,i)=><button type="button" key={f.id} disabled={busy} onClick={()=>open(trail.slice(0,i+1))}>{f.name}</button>)}</nav>
  {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
  {!current&&!error&&<p role="status">Loading private files…</p>}
  {current&&<>
   {view==="files"&&<>
   {(newFolderOpen||rename)&&<form className={`${styles.form} ${styles.newFolder}`} onSubmit={e=>{e.preventDefault();void mutate(rename?folderEdit(current,rename,name):{kind:"folder",id:null,parent:folderId,name,before:null,revision:current.revision});}}>
    <label>{rename?"Rename folder":"New folder"}<input value={name} maxLength={160} required onChange={e=>setName(e.target.value)} disabled={busy||(!rename&&!canCreate)}/></label>
    <button type="submit" disabled={busy||!name.trim()||(!rename&&!canCreate)}>{rename?"Save name":"Create"}</button>
    <button type="button" disabled={busy} onClick={()=>{setRename(null);setNewFolderOpen(false);setName("");}}>Cancel</button>
   </form>}
   {!canCreate&&<p>Three top-level folders are allowed. Open a folder to create a nested folder.</p>}
   <h3>Folders</h3>
   {movingFolder&&<div className={styles.actions}><span role="status">Choose a destination for the selected folder.</span>{folderId&&<button type="button" disabled={busy} onClick={()=>void mutate(folderMove(current,movingFolder,{kind:"parent",id:trail[trail.length-2]?.id??null}))}>Move folder to parent</button>}<button type="button" disabled={busy} onClick={()=>setMovingFolder(null)}>Cancel folder move</button></div>}
   {current.folders.length===0&&<p>No folders here.</p>}
   <div key={(folderId??"root")+":folders"} className={`${styles.grid} ${styles.fileRows}`}>{current.folders.map((f,i)=><article key={f.id} data-drive-drop-kind="folder" data-drive-drop-id={f.id} className={styles.card} draggable={organizing&&!busy} onDragStart={e=>desktopStart(e,"folder",f.id)} onDragEnd={()=>{dragging.current=null;}} onDragOver={e=>desktopOver(e,"folder",f.id)} onDrop={e=>desktopDrop(e,"folder",f.id)}>
    <button type="button" className={styles.folder} disabled={busy} onClick={()=>open([...trail,f])}><span aria-hidden="true">▰</span><strong>{f.name}</strong></button>
    {organizing&&<div className={styles.actions}>{touchHandle("folder",f.id)}<button type="button" disabled={busy} onClick={()=>{setRename(f);setName(f.name);}}>Rename</button>
    <button type="button" aria-label={"Move "+f.name+" up"} disabled={busy||i===0} onClick={()=>void mutate(folderReorder(current,f.id,-1))}>↑</button>
    <button type="button" aria-label={"Move "+f.name+" down"} disabled={busy||i===current.folders.length-1} onClick={()=>void mutate(folderReorder(current,f.id,1))}>↓</button>
    <button type="button" disabled={busy} aria-pressed={movingFolder===f.id} onClick={()=>{setMoving(null);setMovingFolder(f.id);}}>Move folder</button>
    {movingFolder&&movingFolder!==f.id&&<button type="button" disabled={busy} onClick={()=>void mutate(folderMove(current,movingFolder,{kind:"sibling",id:f.id}))}>Move selected folder here</button>}
    {moving&&<button type="button" disabled={busy} onClick={()=>void mutate({kind:"place",item:moving,folder:f.id,before:null,revision:current.revision})}>Move file here</button>}</div>}
   </article>)}</div>
   <h3>Files <small>{current.totalItems}</small></h3>
   {previewItem&&<PrivateDrivePreview key={previewItem.id} item={previewItem} ownerId={ownerId} onClose={()=>setPreviewId(null)}/> }
   {folderId===null&&current.items.some(item=>item.position===null)&&<p>New files appear after your custom order. Add them to the order, or drag them before an already ordered file. Ordering is saved to your private library.</p>}
   {moving&&<div className={styles.actions}><span role="status">Choose a folder for the selected file.</span>{folderId&&<button disabled={busy} type="button" onClick={()=>void mutate({kind:"place",item:moving,folder:trail[trail.length-2]?.id??null,before:null,revision:current.revision})}>Move to parent</button>}<button type="button" disabled={busy} onClick={()=>setMoving(null)}>Cancel move</button></div>}
   {!current.items.length&&<p>No files here.</p>}
   {(offset>0||current.nextOffset!==null)&&<p>Showing {offset+1}–{offset+current.items.length} of {current.totalItems} files. Pages reflect the latest available files; refresh after changes. File ordering requires a single complete page.</p>}
   {(offset>0||current.nextOffset!==null)&&<nav className={styles.actions} aria-label="File pages"><button type="button" disabled={busy||offset===0} onClick={()=>page(offset-100)}>Previous</button><button type="button" disabled={busy||current.nextOffset===null||current.nextOffset>1000000} onClick={()=>{if(current.nextOffset!==null)page(current.nextOffset);}}>Next</button></nav>}
   <div key={(folderId??"root")+":files"} className={`${styles.grid} ${styles.fileRows}`}>{current.items.map(item=><article key={item.id} data-drive-drop-kind="file" data-drive-drop-id={item.id} className={styles.card} draggable={organizing&&!busy} onDragStart={e=>desktopStart(e,"file",item.id)} onDragEnd={()=>{dragging.current=null;}} onDragOver={e=>desktopOver(e,"file",item.id)} onDrop={e=>desktopDrop(e,"file",item.id)}>
    <button type="button" className={styles.file} disabled={busy||!drivePreviewExtension(item.mediaType)} onClick={()=>setPreviewId(item.id)} aria-label={"Open "+item.mediaType+" private file"}><span aria-hidden="true">{item.mediaType.startsWith("image/")?"▧":item.mediaType.startsWith("video/")?"▷":"▤"}</span><strong>{item.displayName||item.mediaType}</strong><small>{item.bytes.toLocaleString()} bytes · {new Date(item.createdAt).toLocaleDateString()}</small><span className={styles.disclosure} aria-hidden="true">›</span></button>
    {organizing&&<div className={styles.actions}>{touchHandle("file",item.id)}<button type="button" disabled={busy} aria-pressed={moving===item.id} onClick={()=>{setMovingFolder(null);setMoving(item.id);}}>Move</button>
    {item.position===null&&folderId===null&&<button type="button" disabled={busy||!initialRootPlacement(current,item.id)} onClick={()=>void mutate(initialRootPlacement(current,item.id))}>Add to order</button>}
    <button type="button" aria-label="Move file up" disabled={busy||!fileReorder(current,item.id,-1)} onClick={()=>void mutate(fileReorder(current,item.id,-1))}>↑</button>
    <button type="button" aria-label="Move file down" disabled={busy||!fileReorder(current,item.id,1)} onClick={()=>void mutate(fileReorder(current,item.id,1))}>↓</button></div>}
   </article>)}</div>
   </>}
   {view==="gallery"&&<>
    <h3>Albums / folders</h3>
    <div className={styles.galleryRail} aria-label="Albums and folders">{current.folders.map(f=><button type="button" key={f.id} disabled={busy} onClick={()=>open([...trail,f])}><span aria-hidden="true">▰</span><strong>{f.name}</strong></button>)}</div>
    {!current.folders.length&&<p>No folders here.</p>}
    <h3>Browse by category</h3>
    <div className={styles.galleryRail} role="group" aria-label="Current page categories">{DRIVE_GALLERY_CATEGORIES.map(c=><button key={c} type="button" aria-pressed={category===c} onClick={()=>changeCategory(c)}><strong>{categoryLabels[c]}</strong><small>{gallery.counts[c]} on this page</small></button>)}</div>
    <p className={styles.note}>Categories describe this loaded page, not the entire library. Switch to Files to move or reorder items.</p>
    {previewItem&&<PrivateDrivePreview key={previewItem.id} item={previewItem} ownerId={ownerId} onClose={()=>setPreviewId(null)}/>}
    <div className={`${styles.grid} ${styles.galleryGrid}`}>{gallery.items.map(item=><article key={item.id} className={styles.card}><div className={styles.galleryTile}><span aria-hidden="true">{item.mediaType.startsWith("image/")?"▧":item.mediaType==="video/mp4"?"▷":"▤"}</span><strong>{item.displayName||item.mediaType}</strong><small>{item.bytes.toLocaleString()} bytes · {new Date(item.createdAt).toLocaleDateString()}</small></div>{drivePreviewExtension(item.mediaType)&&<button type="button" aria-pressed={previewId===item.id} onClick={()=>setPreviewId(v=>v===item.id?null:item.id)}>Open private preview</button>}</article>)}</div>
    {!gallery.items.length&&<p>No matching files on this page.</p>}
    {(offset>0||current.nextOffset!==null)&&<nav className={styles.actions} aria-label="Gallery pages"><button type="button" disabled={offset===0} onClick={()=>page(offset-100)}>Previous</button><span>{offset+1}–{offset+current.items.length} of {current.totalItems} files</span><button type="button" disabled={current.nextOffset===null||current.nextOffset>1000000} onClick={()=>{if(current.nextOffset!==null)page(current.nextOffset);}}>Next</button></nav>}
   </>}
   <p className={styles.note}>Private previews use a short-lived owner-authorized link. Documents download to your device; no cloud file is public.</p>
  </>}
 </section>;
}

/** Unmounted review candidate: a selected item receives one short-lived link.
 * Close, scope change, mutation, tab hide and expiry clear the media element.
 * No background signing, persistent URLs, autoplay, or automatic renewal. */
function PrivateDrivePreview({item,ownerId,onClose}:{item:DriveItem;ownerId:string;onClose:()=>void}){
 const [link,setLink]=useState<string|null>(null);
 const [status,setStatus]=useState("Opening private preview…");
 const dialog=useRef<HTMLDialogElement|null>(null);
 const request=useRef<AbortController|null>(null);
 const objectUrl=useRef<string|null>(null);
 const [download,setDownload]=useState<string|null>(null);
 const [downloading,setDownloading]=useState(false);
 const [downloadStatus,setDownloadStatus]=useState("");
 const clearDownload=()=>{request.current?.abort();request.current=null;if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current=null;};
 useEffect(()=>{const node=dialog.current;if(node&&!node.open){if(typeof node.showModal==="function")node.showModal();else node.setAttribute("open","");}return()=>{if(node?.open)node.close();};},[]);
 useEffect(()=>{
  const controller=new AbortController();
  const started=Date.now();
  let timer:ReturnType<typeof setTimeout>|undefined;
  const expire=()=>{
   controller.abort();if(timer!==undefined)clearTimeout(timer);
   clearDownload();setDownload(null);setDownloading(false);setLink(null);setStatus("Preview closed or expired. Close and reopen to request a fresh link.");
  };
  const visibility=()=>{if(document.visibilityState!=="visible")expire();};
  document.addEventListener("visibilitychange",visibility);
  if(document.visibilityState!=="visible")expire();
  else void (async()=>{try{
   const response=await fetch("/api/drive/media/"+encodeURIComponent(item.id),{credentials:"same-origin",cache:"no-store",headers:{"x-drive-owner":ownerId},referrerPolicy:"no-referrer",signal:controller.signal});
   if(!response.ok)throw Error("Unavailable");
   const url=parseDrivePreviewLink(await response.json(),item,process.env.NEXT_PUBLIC_SUPABASE_URL,ownerId);
   const remaining=55000-(Date.now()-started);
   if(controller.signal.aborted)return;
   if(!url||remaining<=0)throw Error("Unavailable");
   setLink(url);setStatus("");timer=setTimeout(expire,remaining);
  }catch{if(!controller.signal.aborted){setLink(null);setStatus("Private preview is unavailable. Close and reopen to try again.");}}})();
  return ()=>{controller.abort();clearDownload();if(timer!==undefined)clearTimeout(timer);document.removeEventListener("visibilitychange",visibility);};
 },[item,ownerId]);
 const failed=()=>{clearDownload();setDownload(null);setDownloading(false);setLink(null);setStatus("Private preview could not load. Close and reopen to try again.");};
 async function prepareDownload(){
  if(!link||request.current||item.bytes<1||item.bytes>67108863)return;
  const controller=new AbortController();request.current=controller;setDownloading(true);setDownloadStatus("");
  try{
   const response=await fetch(link,{signal:controller.signal,cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",redirect:"error"});
   if(!response.ok)throw Error("Unavailable");
   const declared=response.headers.get("content-length");if(declared!==null&&Number(declared)!==item.bytes)throw Error("Unexpected size");
   const reader=response.body?.getReader();if(!reader)throw Error("Unavailable");
   const chunks:ArrayBuffer[]=[];let size=0;
   try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>item.bytes){await reader.cancel();throw Error("Unexpected size");}chunks.push(Uint8Array.from(value).buffer);}}finally{reader.releaseLock();}
   if(controller.signal.aborted)return;
   if(size!==item.bytes||response.headers.get("content-type")?.split(";")[0]?.trim()!==item.mediaType)throw Error("Unexpected file");
   const url=URL.createObjectURL(new Blob(chunks,{type:item.mediaType}));objectUrl.current=url;setDownload(url);setDownloadStatus("Ready to save to your device.");
  }catch{if(!controller.signal.aborted)setDownloadStatus("Download unavailable. Reopen the file and try again.");}
  finally{if(request.current===controller){request.current=null;setDownloading(false);}}
 }
 return <dialog ref={dialog} className={styles.preview} aria-label="Private file preview" onCancel={event=>{event.preventDefault();event.stopPropagation();onClose()}} onKeyDown={event=>{if(event.key==="Escape")event.stopPropagation()}} onClick={event=>{if(event.target===event.currentTarget)onClose()}}><div className={styles.previewInner}>
  <div className={styles.header}><strong>Private preview</strong><button type="button" onClick={onClose}>Close preview</button></div>
  {status&&<p role="status">{status}</p>}
  {link&&(item.mediaType==="video/mp4"?<video src={link} controls playsInline preload="metadata" disablePictureInPicture disableRemotePlayback onError={failed}/>:item.mediaType.startsWith("audio/")?<audio src={link} controls preload="metadata" onError={failed}/>:item.mediaType.startsWith("image/")?<img src={link} alt="Selected private file" referrerPolicy="no-referrer" onError={failed}/>:<p>{item.displayName||"Private document"} · Download to open on your device.</p>)}
  {link&&<div className={styles.downloadActions}>{download?<a href={download} download={item.displayName||"1Muslim-"+item.id+(drivePreviewExtension(item.mediaType)??"")} className={styles.saveFile}>Save to device</a>:<button type="button" onClick={()=>void prepareDownload()} disabled={downloading}>{downloading?"Preparing…":"Download"}</button>}{downloadStatus&&<p role="status">{downloadStatus}</p>}</div>}
  {link&&<PrivateFileUse source={{kind:"cloud",item}} ownerId={ownerId}/>}
  <p className={styles.note}>Access expires shortly. Close and reopen for a new link. Your browser controls where downloaded files are saved.</p>
 </div></dialog>;
}
