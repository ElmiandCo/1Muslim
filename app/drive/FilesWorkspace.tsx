"use client";
import {useEffect,useRef,useState,type ChangeEvent,type PointerEvent as ReactPointerEvent} from "react";
import Link from "next/link";
import {createClient} from "../../utils/supabase/client";
import styles from "./FilesWorkspace.module.css";
import FilesImageEditor,{renderPng} from "./FilesImageEditor";
import {equipStoriesAvatar} from "../search/stories-avatar";
type Kind="Photos"|"Videos"|"Audio"|"Documents";
type Entry={id:string;name:string;byte_size:number;storage_path:string;kind:Kind;mime_type:string;created_at:string};
const CATEGORIES=["All","Photos","Videos","Audio","Documents"] as const;
type Category=typeof CATEGORIES[number];
const safeImage=new Set(["image/png","image/jpeg","image/webp","image/gif","image/avif"]);
function kindFor(file:File):Kind{if(safeImage.has(file.type))return "Photos";if(file.type.startsWith("video/"))return "Videos";if(file.type.startsWith("audio/"))return "Audio";return "Documents";}
function fileSize(bytes:number){return bytes<1024?bytes+" B":bytes<1048576?Math.round(bytes/1024)+" KB":(bytes/1048576).toFixed(1)+" MB"}
/** Device-only creation workspace. Do not mount the review-only private
 * collection browser until its hosted RPC and permission gates are verified. */
export default function FilesWorkspace(){
 const [files,setFiles]=useState<Entry[]>([]),[category,setCategory]=useState<Category>("All"),[search,setSearch]=useState(""),[selected,setSelected]=useState<string|null>(null),[note,setNote]=useState(""),[notice,setNotice]=useState("");
 const [tool,setTool]=useState<"files"|"notes"|"drawing">("files");
 const [editing,setEditing]=useState(false),[fileText,setFileText]=useState("");
 const [failedFiles,setFailedFiles]=useState<File[]>([]);
 const opened=useRef(0);
 const input=useRef<HTMLInputElement>(null);
 const [client]=useState(()=>createClient());
 const [signedIn,setSignedIn]=useState(false),[busy,setBusy]=useState(false),[preview,setPreview]=useState("");
 const [loading,setLoading]=useState(true),[thumbs,setThumbs]=useState<Record<string,string>>({}),[uploadProgress,setUploadProgress]=useState({done:0,total:0});
 const refreshId=useRef(0);
 async function refresh(){
  const request=++refreshId.current;
  setLoading(true);
  try{
   const {data:{user}}=await client.auth.getUser();
   if(request!==refreshId.current)return;
   if(!user||user.is_anonymous){setSignedIn(false);setFiles([]);setThumbs({});return;}
   setSignedIn(true);
   const {data,error}=await client.from("one_files").select("id,name,byte_size,storage_path,kind,mime_type,created_at").order("created_at",{ascending:false}).limit(500);
   if(request!==refreshId.current)return;
   if(error){setNotice("Unable to load saved files. Retry.");return;}
   const entries=(data??[]) as Entry[];
   setFiles(entries);
   // Private bucket: only short-lived, owner-scoped signed image URLs.
   // Never expose public storage paths or reuse another account's thumbnails.
   const images=entries.filter(item=>item.kind==="Photos"&&safeImage.has(item.mime_type));
   const urls:Record<string,string>={};
   for(let i=0;i<images.length;i+=20){
    const batch=images.slice(i,i+20);
    const results=await Promise.all(batch.map(item=>client.storage.from("one-files-private").createSignedUrl(item.storage_path,900)));
    if(request!==refreshId.current)return;
    batch.forEach((item,j)=>{const url=results[j].data?.signedUrl;if(url)urls[item.id]=url;});
    setThumbs({...urls});
   }
   if(!images.length)setThumbs({});
  }catch{if(request===refreshId.current)setNotice("Unable to load saved files. Retry.");}
  finally{if(request===refreshId.current)setLoading(false);}
 }
 useEffect(()=>{void refresh();const {data:{subscription}}=client.auth.onAuthStateChange(()=>{void refresh()});return()=>{refreshId.current++;subscription.unsubscribe()}},[client]);
 async function addFiles(incoming:File[]){
  const {data:{user}}=await client.auth.getUser();
  if(!user||user.is_anonymous){setNotice("Sign in to save files permanently.");return 0;}
  setBusy(true);setUploadProgress({done:0,total:incoming.length});let saved=0,failed=0;
  const retry:File[]=[],reasons=new Set<string>();
  try{
   for(const file of incoming){
    try{
     if(file.size>50*1024*1024)throw Error("Files must be under 50 MB.");
     if(!file.size)throw Error("Empty files cannot be uploaded.");
     const id=crypto.randomUUID(),path=user.id+"/"+id+"/"+file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,100);
     const uploaded=await client.storage.from("one-files-private").upload(path,file,{contentType:file.type||"application/octet-stream",upsert:false});
     if(uploaded.error)throw Error("Storage: "+uploaded.error.message.slice(0,110));
     const inserted=await client.from("one_files").insert({id,owner_id:user.id,name:file.name,kind:kindFor(file),mime_type:file.type||"application/octet-stream",byte_size:file.size,storage_path:path});
     if(inserted.error){await client.storage.from("one-files-private").remove([path]);throw Error("Library: "+inserted.error.message.slice(0,110));}
     saved++;
    }catch(error){
     failed++;retry.push(file);
     reasons.add(error instanceof Error?error.message:"Network error during upload.");
    }finally{setUploadProgress({done:saved+failed,total:incoming.length})}
   }
   await refresh();setCategory("All");setSearch("");
   setFailedFiles(retry);
   const reason=[...reasons].slice(0,2).join(" · ");
   setNotice(saved+" file(s) saved to your private cloud library."+(failed?" "+failed+" failed. "+reason:""));
   return saved;
  }finally{setBusy(false)}
 }
 function choose(event:ChangeEvent<HTMLInputElement>){void addFiles(Array.from(event.target.files??[]));event.target.value=""}
 async function openFile(item:Entry){
  const request=++opened.current;
  setSelected(item.id);setPreview("");setFileText("");setEditing(false);
  const isText=item.kind==="Documents"&&item.byte_size<=512000&&(item.mime_type.startsWith("text/")||item.mime_type==="application/json"||/\.(txt|md|csv|json)$/i.test(item.name));
  const signed=await client.storage.from("one-files-private").createSignedUrl(item.storage_path,3600);
  if(request!==opened.current)return;
  if(signed.error||!signed.data?.signedUrl){setNotice("Unable to open file.");return}
  setPreview(signed.data.signedUrl);
  if(isText){
   const {data,error}=await client.storage.from("one-files-private").download(item.storage_path);
   if(request!==opened.current)return;
   if(error||!data){setNotice("Unable to read the file text.");return}
   const value=(await data.text()).slice(0,30000);
   if(request===opened.current)setFileText(value+(data.size>30000?"\n\n[Preview truncated]":""));
  }
 }
 async function remove(id:string){
  const entry=files.find(item=>item.id===id);if(!entry||!window.confirm("Permanently delete this file?"))return;
  setBusy(true);
  const deleted=await client.storage.from("one-files-private").remove([entry.storage_path]);
  if(deleted.error){setNotice("Delete failed.");setBusy(false);return;}
  const metadata=await client.from("one_files").delete().eq("id",id);
  setNotice(metadata.error?"File removed but its listing needs repair.":"File deleted.");
  setSelected(null);setPreview("");await refresh();setBusy(false);
 }
 async function saveEditedImage(blob:Blob,replace:boolean){
  const entry=files.find(item=>item.id===selected);
  if(!entry||entry.kind!=="Photos")throw Error("Reopen the photo before saving.");
  const {data:{user}}=await client.auth.getUser();
  if(!user||user.is_anonymous)throw Error("Sign in before saving.");
  if(blob.type!=="image/png"||!blob.size||blob.size>50*1024*1024)throw Error("Edited PNG exceeds the file limit.");
  const name=entry.name.replace(/\.[^.]+$/,"")+(replace?"":"-edited-"+Date.now())+".png";
  if(!replace){
   const saved=await addFiles([new File([blob],name,{type:"image/png"})]);
   if(saved!==1)throw Error("New image upload failed. Your original is unchanged.");
   setEditing(false);setNotice("Edited image saved as a new private file.");
   return;
  }
  // The live one_files table has owner INSERT and DELETE policies, but no
  // owner UPDATE policy. Commit a new private object/row first, then retire
  // the original; never delete the only working copy on a failed edit.
  setBusy(true);
  const nextId=crypto.randomUUID();
  const path=user.id+"/"+nextId+"/"+name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,100);
  let created=false;
  try{
   const upload=await client.storage.from("one-files-private").upload(path,blob,{contentType:"image/png",upsert:false});
   if(upload.error)throw Error("Edited image upload failed. Your original is unchanged.");
   const inserted=await client.from("one_files").insert({
    id:nextId,owner_id:user.id,storage_path:path,name,kind:"Photos",
    mime_type:"image/png",byte_size:blob.size,created_at:entry.created_at
   });
   if(inserted.error){
    await client.storage.from("one-files-private").remove([path]);
    throw Error("Could not save the new photo. Your original is unchanged.");
   }
   created=true;
   const deleted=await client.from("one_files").delete().eq("id",entry.id).eq("owner_id",user.id).select("id").maybeSingle();
   if(deleted.error||!deleted.data){
    // Roll back newly committed row; the old row/object remain untouched.
    await client.from("one_files").delete().eq("id",nextId).eq("owner_id",user.id);
    await client.storage.from("one-files-private").remove([path]);
    throw Error("Could not replace the previous photo. Your original is unchanged.");
   }
   const old=await client.storage.from("one-files-private").remove([entry.storage_path]);
   const signed=await client.storage.from("one-files-private").createSignedUrl(path,3600);
   if(signed.data?.signedUrl)setPreview(signed.data.signedUrl);
   setSelected(nextId);setEditing(false);await refresh();
   setNotice(old.error?"Image replaced. Old private storage cleanup is pending.":"Image replaced in its gallery position.");
  }catch(error){
   if(!created)await client.storage.from("one-files-private").remove([path]).catch(()=>{});
   throw error;
  }finally{setBusy(false)}
 }
 async function makeEditedAvatar(blob:Blob){
  const {data:{user}}=await client.auth.getUser();
  if(!user||user.is_anonymous)throw Error("Sign in before changing your avatar.");
  if(blob.type!=="image/png"||blob.size>15*1024*1024)throw Error("Avatar PNG is too large.");
  const url=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error("Could not prepare avatar."));reader.readAsDataURL(blob)});
  await equipStoriesAvatar(user.id,url,new AbortController().signal);
  setEditing(false);setNotice("Your public profile avatar has been updated.");
 }
 async function makeOriginalAvatar(entry:Entry){
  if(!window.confirm("Make this private photo your PUBLIC profile avatar? Everyone can see it."))return;
  setBusy(true);
  try{
   const {data,error}=await client.storage.from("one-files-private").download(entry.storage_path);
   if(error||!data)throw Error("Could not open the photo for avatar use.");
   await makeEditedAvatar(await renderPng(data,"Original","None"));
  }catch(error){setNotice(error instanceof Error?error.message:"Avatar could not be updated.")}
  finally{setBusy(false)}
 }
 const shown=files.filter(item=>(category==="All"||item.kind===category)&&item.name.toLowerCase().includes(search.trim().toLowerCase()));
 const active=files.find(entry=>entry.id===selected);
 const makeNote=()=>{if(!note.trim())return;addFiles([new File([note],"Note-"+Date.now()+".txt",{type:"text/plain"})]);setTool("files")};
 return <main className={styles.page}>
  <header className={styles.header}><Link href="/search" aria-label="Back to HudHud Home">‹ Home</Link><span>1Muslim.Live</span></header>
  <section className={styles.hero}><div className={styles.heroCollage} aria-hidden="true">{files.filter(item=>thumbs[item.id]).slice(0,5).map(item=><img key={item.id} src={thumbs[item.id]} alt="" loading="lazy"/>)}{!files.some(item=>thumbs[item.id])&&<span className={styles.heroCollageFallback}>✦ ◇ ✧</span>}</div><div className={styles.heroText}><h1>Files</h1><small>Your private collection</small></div><button type="button" disabled={busy||!signedIn} onClick={()=>{setTool("files");input.current?.click()}} aria-label="Add files">+</button></section>
  <p className={styles.scope}>{signedIn?"Private cloud · Files saved across sessions.":"Sign in to save files permanently."}</p>
  <nav className={styles.tools} aria-label="Workspace tools">
   <button aria-pressed={tool==="files"} type="button" onClick={()=>setTool("files")}>Gallery</button>
   <button aria-pressed={tool==="notes"} type="button" onClick={()=>setTool("notes")}>Notepad</button>
   <button aria-pressed={tool==="drawing"} type="button" onClick={()=>setTool("drawing")}>Drawing pad</button>
  </nav>
  <input className={styles.fileInput} ref={input} type="file" multiple aria-label="Select local files" onChange={choose}/>
  {busy&&<div className={styles.uploadStatus} role="status" aria-live="polite"><span className={styles.loadingOrb} aria-hidden="true"/><span>Securing your files · {uploadProgress.done} of {uploadProgress.total}</span><div className={styles.progressTrack} role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={uploadProgress.total||1} aria-valuenow={uploadProgress.done}><span style={{width:(uploadProgress.total?uploadProgress.done/uploadProgress.total*100:0)+"%"}}/></div></div>}{notice&&<p className={styles.notice} role="status">{notice}</p>}{failedFiles.length>0&&<button type="button" className={styles.retry} disabled={busy} onClick={()=>void addFiles(failedFiles)}>Retry {failedFiles.length} failed upload{failedFiles.length===1?"":"s"}</button>}
  {tool==="files"&&<section aria-label="Device gallery"><div className={styles.sectionTitle}><h2>Gallery</h2><span>{files.length} saved files</span></div>
   <label className={styles.search}><span aria-hidden="true">⌕</span><input type="search" placeholder="Find a file" aria-label="Find a file" value={search} onChange={event=>setSearch(event.target.value)}/></label>
   <nav className={styles.filters} aria-label="File categories">{CATEGORIES.map(value=><button type="button" key={value} aria-pressed={category===value} onClick={()=>setCategory(value)}>{value}</button>)}</nav>
   {loading?<div className={styles.loadingGallery} role="status" aria-label="Loading private gallery"><div className={styles.loadingTitle}><span className={styles.loadingOrb} aria-hidden="true"/>Gathering your collection…</div><div className={styles.skeletonGrid}>{Array.from({length:6},(_,i)=><span key={i} className={styles.skeletonTile}/>)}</div></div>:!files.length?<button type="button" className={styles.empty} disabled={busy||!signedIn} onClick={()=>input.current?.click()}><span className={styles.emptyPlus}>+</span><strong>Upload files</strong><small>Photos, video, audio or documents</small></button>:shown.length===0?<p className={styles.scope}>No files match this filter.</p>:<div className={styles.grid}>{shown.map((item,index)=><article key={item.id} className={styles.card}><button type="button" className={styles.previewButton} onClick={()=>void openFile(item)} aria-label={"Open "+item.name}>{item.kind==="Photos"&&thumbs[item.id]?<img src={thumbs[item.id]} alt={item.name} loading={index<6?"eager":"lazy"} decoding="async"/>:<span className={styles.fileGlyph} aria-hidden="true">{item.kind==="Photos"?"▧":item.kind==="Videos"?"▶":item.kind==="Audio"?"♫":"▤"}</span>}<span className={styles.cardCaption}><strong>{item.name}</strong><small>{item.kind} · {fileSize(item.byte_size)}</small></span></button></article>)}</div>}
   {active&&<section className={styles.detail} aria-label="Selected device file"><div className={styles.sectionTitle}><h2>{active.name}</h2><button type="button" onClick={()=>{opened.current++;setSelected(null);setEditing(false);setFileText("")}} aria-label="Close file preview">×</button></div>
    {active.kind==="Photos"&&preview?<img src={preview} alt={active.name}/>:active.kind==="Videos"?<video src={preview} controls playsInline preload="metadata"/>:active.kind==="Audio"?<audio src={preview} controls preload="metadata"/>:<p>{active.mime_type||"Document"} · {fileSize(active.byte_size)}</p>}
    {active.kind==="Documents"&&fileText&&<div className={styles.textWrap}><strong>File text</strong><pre className={styles.textPreview}>{fileText}</pre></div>}
    <div className={styles.actions}><a href={preview||undefined} download={active.name} aria-disabled={!preview}>Download</a>
     {active.kind==="Photos"&&<button type="button" disabled={busy||!preview} onClick={()=>setEditing(value=>!value)}>{editing?"Close editor":"✦ Edit image"}</button>}
     {active.kind==="Photos"&&<button type="button" disabled={busy||!preview} onClick={()=>void makeOriginalAvatar(active)}>Make avatar</button>}
     <button className={styles.deleteAction} type="button" disabled={busy} onClick={()=>void remove(active.id)}>Delete</button>
    </div>
    {active.kind==="Photos"&&editing&&<FilesImageEditor key={active.id} file={active} onSave={saveEditedImage} onMakeAvatar={makeEditedAvatar} onClose={()=>setEditing(false)}/>}

   </section>}
  </section>}
  {tool==="notes"&&<section aria-label="Notepad" className={styles.editor}><div className={styles.sectionTitle}><h2>Notepad</h2><span>{note.length.toLocaleString()} characters</span></div><textarea value={note} onChange={e=>setNote(e.target.value)} placeholder="Write an idea, plan or note…" aria-label="Your note" maxLength={200000}/><div className={styles.actions}><button type="button" disabled={!note.trim()||busy||!signedIn} onClick={makeNote}>Save TXT to Files</button><button type="button" onClick={()=>{if(!note||window.confirm("Clear this note?"))setNote("")}}>Clear</button></div><p className={styles.scope}>Save your note to Files to preserve it.</p></section>}
  <section hidden={tool!=="drawing"} aria-label="Drawing pad"><DrawingPad onExport={file=>{addFiles([file]);setTool("files")}}/></section>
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
