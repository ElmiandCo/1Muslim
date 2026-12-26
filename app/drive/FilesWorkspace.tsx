"use client";
import {useEffect,useRef,useState,type ChangeEvent,type PointerEvent as ReactPointerEvent} from "react";
import Link from "next/link";
import {createClient} from "../../utils/supabase/client";
import styles from "./FilesWorkspace.module.css";
import DeviceVoiceRecorder from "./DeviceVoiceRecorder";
import {canKeepDeviceRecording} from "./device-voice-recorder.mjs";
import {createFilesViewLease,DEVICE_FILES_REVOKED_EVENT} from "./device-files-owner.mjs";
type Kind="Photos"|"Videos"|"Audio"|"Documents";
type Entry={id:string;name:string;byte_size:number;storage_path:string;kind:Kind;mime_type:string};
type LocalRecording={id:string;file:File;url:string};
const CATEGORIES=["All","Photos","Videos","Audio","Documents"] as const;
type Category=typeof CATEGORIES[number];
const safeImage=new Set(["image/png","image/jpeg","image/webp","image/gif","image/avif"]);
function kindFor(file:File):Kind{if(safeImage.has(file.type))return "Photos";if(file.type.startsWith("video/"))return "Videos";if(file.type.startsWith("audio/"))return "Audio";return "Documents";}
function fileSize(bytes:number){return bytes<1024?bytes+" B":bytes<1048576?Math.round(bytes/1024)+" KB":(bytes/1048576).toFixed(1)+" MB"}
/** Existing cloud Files view plus an explicit device-only voice recorder.
 * Canonical storage reconciliation remains a separate reviewed release. */
export default function FilesWorkspace({ownerId}:{ownerId:string}){
 const [files,setFiles]=useState<Entry[]>([]),[category,setCategory]=useState<Category>("All"),[search,setSearch]=useState(""),[selected,setSelected]=useState<string|null>(null),[note,setNote]=useState(""),[notice,setNotice]=useState("");
 const [tool,setTool]=useState<"files"|"notes"|"drawing"|"voice">("files");
 const input=useRef<HTMLInputElement>(null);
 const [client]=useState(()=>createClient());
 const [signedIn,setSignedIn]=useState(false),[busy,setBusy]=useState(false),[preview,setPreview]=useState("");
 const [lease]=useState(()=>createFilesViewLease(ownerId));
 const [localRecordings,setLocalRecordings]=useState<LocalRecording[]>([]);
 const localRef=useRef<LocalRecording[]>([]),refreshSequence=useRef(0),mutationBusy=useRef(false);
 function releaseLocal(){for(const entry of localRef.current)URL.revokeObjectURL(entry.url);localRef.current=[];}
 function clearPreview(){lease.clearPreview();setSelected(null);setPreview("");}
 function clearPrivateView(){
  lease.revoke();refreshSequence.current++;mutationBusy.current=false;
  releaseLocal();setLocalRecordings([]);setFiles([]);setSignedIn(false);setBusy(false);setNote("");setSearch("");setNotice("");clearPreview();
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
  setSignedIn(true);
  try{
   const {data,error}=await client.from("one_files").select("id,name,byte_size,storage_path,kind,mime_type").eq("owner_id",ownerId).order("created_at",{ascending:false}).limit(500);
   if(!lease.current(ticket)||sequence!==refreshSequence.current)return;
   if(error){setFiles([]);clearPreview();setNotice("Unable to load saved files. Retry.");}
   else setFiles(((data??[]) as Entry[]).filter(item=>ownedPath(item.storage_path)));
  }catch{if(lease.current(ticket)&&sequence===refreshSequence.current){setFiles([]);clearPreview();setNotice("Unable to load saved files. Retry.");}}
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
 async function addFiles(incoming:File[]){
  const ticket=lease.begin();if(mutationBusy.current||ticket===null)return;
  mutationBusy.current=true;setBusy(true);let saved=0,failed=0;
  try{
   if(!await verifyOwner(ticket))return;
   for(const file of incoming){
    if(!await verifyOwner(ticket))return;
    if(file.size>50*1024*1024){failed++;continue;}
    const id=crypto.randomUUID(),path=ownerId+"/"+id+"/"+file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,100);
    const uploaded=await client.storage.from("one-files-private").upload(path,file,{contentType:file.type||"application/octet-stream",upsert:false});
    if(!lease.current(ticket))return;
    if(uploaded.error){failed++;continue;}
    if(!await verifyOwner(ticket))return;
    const inserted=await client.from("one_files").insert({id,owner_id:ownerId,name:file.name,kind:kindFor(file),mime_type:file.type||"application/octet-stream",byte_size:file.size,storage_path:path});
    if(!lease.current(ticket))return;
    if(inserted.error){if(await verifyOwner(ticket))await client.storage.from("one-files-private").remove([path]);failed++;continue;}
    saved++;
   }
   await refresh();if(!lease.current(ticket))return;
   setCategory("All");setSearch("");setNotice(saved+" file(s) saved to your private cloud library."+(failed?" "+failed+" failed; retry upload.":""));
  }catch{if(lease.current(ticket))setNotice("Unable to complete the upload. Refresh the library before retrying.");}
  finally{if(lease.current(ticket)){mutationBusy.current=false;setBusy(false);}}
 }
 function choose(event:ChangeEvent<HTMLInputElement>){void addFiles(Array.from(event.target.files??[]));event.target.value=""}
 async function openFile(item:Entry){
  if(!ownedPath(item.storage_path))return;
  const ticket=lease.startPreview();if(!ticket)return;
  setSelected(item.id);setPreview("");
  if(!await verifyOwner(ticket.generation)||!lease.previewCurrent(ticket))return;
  try{
   const {data,error}=await client.storage.from("one-files-private").createSignedUrl(item.storage_path,60);
   if(!lease.previewCurrent(ticket))return;
   if(error||!data?.signedUrl)setNotice("Unable to open file.");else setPreview(data.signedUrl);
  }catch{if(lease.previewCurrent(ticket))setNotice("Unable to open file.");}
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
 const shown=files.filter(item=>(category==="All"||item.kind===category)&&item.name.toLowerCase().includes(search.trim().toLowerCase()));
 const active=files.find(entry=>entry.id===selected);
 const makeNote=()=>{if(!note.trim())return;addFiles([new File([note],"Note-"+Date.now()+".txt",{type:"text/plain"})]);setTool("files")};
 return <main className={styles.page}>
  <header className={styles.header}><Link href="/search" aria-label="Back to HudHud Home">‹ Home</Link><span>1Muslim.Live</span></header>
  <section className={styles.hero}><div><h1>Files</h1></div><button type="button" disabled={busy||!signedIn} onClick={()=>{setTool("files");input.current?.click()}} aria-label="Choose device files">+</button></section>
  <p className={styles.scope}>{signedIn?"Private cloud · Files saved across sessions.":"Sign in to save files permanently."}</p>
  <nav className={styles.tools} aria-label="Workspace tools">
   <button aria-pressed={tool==="files"} type="button" onClick={()=>setTool("files")}>Gallery</button>
   <button aria-pressed={tool==="notes"} type="button" onClick={()=>setTool("notes")}>Notepad</button>
   <button aria-pressed={tool==="drawing"} type="button" onClick={()=>setTool("drawing")}>Drawing pad</button>
   <button aria-pressed={tool==="voice"} type="button" disabled={!signedIn} onClick={()=>setTool("voice")}>Voice recorder</button>
  </nav>
  <input className={styles.fileInput} ref={input} type="file" multiple aria-label="Select local files" onChange={choose}/>
  {busy&&<p className={styles.notice} role="status">Saving…</p>}{notice&&<p className={styles.notice} role="status">{notice}</p>}
  {tool==="files"&&<section aria-label="Private cloud gallery"><div className={styles.sectionTitle}><h2>Gallery</h2><span>{files.length} saved files</span></div>
   <label className={styles.search}><span aria-hidden="true">⌕</span><input type="search" placeholder="Find a file" aria-label="Find a file" value={search} onChange={event=>setSearch(event.target.value)}/></label>
   <nav className={styles.filters} aria-label="File categories">{CATEGORIES.map(value=><button type="button" key={value} aria-pressed={category===value} onClick={()=>setCategory(value)}>{value}</button>)}</nav>
   {!files.length?<button type="button" className={styles.empty} disabled={busy||!signedIn} onClick={()=>input.current?.click()}><span className={styles.emptyPlus}>+</span><strong>Upload files</strong><small>Photos, video, audio or documents</small></button>:shown.length===0?<p className={styles.scope}>No files match this filter.</p>:<div className={styles.grid}>{shown.map(item=><article key={item.id} className={styles.card}><button type="button" className={styles.previewButton} onClick={()=>void openFile(item)}>{item.kind==="Photos"?<span className={styles.fileGlyph}>▧</span>:<span className={styles.fileGlyph} aria-hidden="true">{item.kind==="Videos"?"▶":item.kind==="Audio"?"♫":"▤"}</span>}<strong>{item.name}</strong><small>{item.kind} · {fileSize(item.byte_size)}</small></button></article>)}</div>}
   {active&&<section className={styles.detail} aria-label="Selected device file"><div className={styles.sectionTitle}><h2>{active.name}</h2><button type="button" onClick={clearPreview} aria-label="Close file preview">×</button></div>
    {active.kind==="Photos"&&preview?<img src={preview} alt={active.name}/>:active.kind==="Videos"?<video src={preview} controls playsInline preload="metadata"/>:active.kind==="Audio"?<audio src={preview} controls preload="metadata"/>:<p>{active.mime_type||"Document"} · {fileSize(active.byte_size)}</p>}
    <div className={styles.actions}>{preview&&<a href={preview} download={active.name}>Download</a>}<button type="button" onClick={()=>void remove(active.id)}>Delete permanently</button></div>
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
