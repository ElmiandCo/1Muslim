"use client";
import {useEffect,useRef,useState,type ChangeEvent,type PointerEvent as ReactPointerEvent} from "react";
import Link from "next/link";
import styles from "./FilesWorkspace.module.css";
import DeviceVoiceRecorder from "./DeviceVoiceRecorder";
type Kind="Photos"|"Videos"|"Audio"|"Documents";
type Entry={id:string;file:File;url:string;kind:Kind};
const CATEGORIES=["All","Photos","Videos","Audio","Documents"] as const;
type Category=typeof CATEGORIES[number];
const safeImage=new Set(["image/png","image/jpeg","image/webp","image/gif","image/avif"]);
function kindFor(file:File):Kind{if(safeImage.has(file.type))return "Photos";if(file.type.startsWith("video/"))return "Videos";if(file.type.startsWith("audio/"))return "Audio";return "Documents";}
function fileSize(bytes:number){return bytes<1024?bytes+" B":bytes<1048576?Math.round(bytes/1024)+" KB":(bytes/1048576).toFixed(1)+" MB"}
/** Device-only creation workspace. Do not mount the review-only private
 * collection browser until its hosted RPC and permission gates are verified. */
export default function FilesWorkspace(){
 const [files,setFiles]=useState<Entry[]>([]),[category,setCategory]=useState<Category>("All"),[search,setSearch]=useState(""),[selected,setSelected]=useState<string|null>(null),[note,setNote]=useState(""),[notice,setNotice]=useState("");
 const [tool,setTool]=useState<"files"|"notes"|"drawing"|"voice">("files");
 const entries=useRef<Entry[]>([]),input=useRef<HTMLInputElement>(null);
 useEffect(()=>()=>{for(const entry of entries.current)URL.revokeObjectURL(entry.url);entries.current=[]},[]);
 function addFiles(incoming:File[]){
  const next=[...entries.current],before=next.length;let skipped=0;
  for(const file of incoming){if(next.length>=30||file.size>50*1024*1024){skipped++;continue}next.unshift({id:crypto.randomUUID(),file,url:URL.createObjectURL(file),kind:kindFor(file)})}
  entries.current=next;setFiles(next);setCategory("All");setSearch("");setNotice(skipped?"Some files exceed the 30-file or 50 MB limit.":"Added to this session. Nothing was uploaded.");return next.length-before;
 }
 function choose(event:ChangeEvent<HTMLInputElement>){addFiles(Array.from(event.target.files??[]));event.target.value=""}
 function remove(id:string){const entry=entries.current.find(item=>item.id===id);if(entry)URL.revokeObjectURL(entry.url);const next=entries.current.filter(item=>item.id!==id);entries.current=next;setFiles(next);if(selected===id)setSelected(null)}
 const shown=files.filter(item=>(category==="All"||item.kind===category)&&item.file.name.toLowerCase().includes(search.trim().toLowerCase()));
 const active=files.find(entry=>entry.id===selected);
 const makeNote=()=>{if(!note.trim())return;addFiles([new File([note],"Note-"+Date.now()+".txt",{type:"text/plain"})]);setTool("files")};
 return <main className={styles.page}>
  <header className={styles.header}><Link href="/search" aria-label="Back to HudHud Home">‹ Home</Link><span>1Muslim.Live</span></header>
  <section className={styles.hero}><div><small>CREATE · DISCOVER · ORGANIZE</small><h1>Files</h1><p>Your private library and a place to make something new.</p></div><button type="button" onClick={()=>{setTool("files");input.current?.click()}} aria-label="Choose device files">+</button></section>
  <p className={styles.scope}>Device workspace · files stay in this session unless you download them. The private cloud library is not connected here yet.</p>
  <nav className={styles.tools} aria-label="Workspace tools">
   <button aria-pressed={tool==="files"} type="button" onClick={()=>setTool("files")}><span aria-hidden="true">▱</span>Gallery</button>
   <button aria-pressed={tool==="notes"} type="button" onClick={()=>setTool("notes")}><span aria-hidden="true">▤</span>Notepad</button>
   <button aria-pressed={tool==="drawing"} type="button" onClick={()=>setTool("drawing")}><span aria-hidden="true">✎</span>Drawing pad</button>
   <button aria-pressed={tool==="voice"} type="button" onClick={()=>setTool("voice")}><span aria-hidden="true">♫</span>Voice recorder</button>
   <Link href="/hudhud"><span aria-hidden="true">✦</span>HudHud</Link>
   <Link href="/stories"><span aria-hidden="true">▷</span>Stories</Link>
  </nav>
  <input className={styles.fileInput} ref={input} type="file" multiple aria-label="Select local files" onChange={choose}/>
  {notice&&<p className={styles.notice} role="status">{notice}</p>}
  {tool==="files"&&<section aria-label="Device gallery"><div className={styles.sectionTitle}><h2>Gallery</h2><span>{files.length} in this session</span></div>
   <label className={styles.search}><span aria-hidden="true">⌕</span><input type="search" placeholder="Find a file" aria-label="Find a file" value={search} onChange={event=>setSearch(event.target.value)}/></label>
   <nav className={styles.filters} aria-label="File categories">{CATEGORIES.map(value=><button type="button" key={value} aria-pressed={category===value} onClick={()=>setCategory(value)}>{value}</button>)}</nav>
   {!files.length?<button type="button" className={styles.empty} onClick={()=>input.current?.click()}><span className={styles.emptyPlus}>+</span><strong>Add device files</strong><small>Photos, video, audio or documents</small></button>:shown.length===0?<p className={styles.scope}>No files match this filter.</p>:<div className={styles.grid}>{shown.map(item=><article key={item.id} className={styles.card}><button type="button" className={styles.previewButton} onClick={()=>setSelected(item.id)}>{item.kind==="Photos"?<img src={item.url} alt=""/>:<span className={styles.fileGlyph} aria-hidden="true">{item.kind==="Videos"?"▶":item.kind==="Audio"?"♫":"▤"}</span>}<strong>{item.file.name}</strong><small>{item.kind} · {fileSize(item.file.size)}</small></button></article>)}</div>}
   {active&&<section className={styles.detail} aria-label="Selected device file"><div className={styles.sectionTitle}><h2>{active.file.name}</h2><button type="button" onClick={()=>setSelected(null)} aria-label="Close file preview">×</button></div>
    {active.kind==="Photos"?<img src={active.url} alt={active.file.name}/>:active.kind==="Videos"?<video src={active.url} controls playsInline preload="metadata"/>:active.kind==="Audio"?<audio src={active.url} controls preload="metadata"/>:<p>{active.file.type||"Document"} · {fileSize(active.file.size)}</p>}
    <div className={styles.actions}><a href={active.url} download={active.file.name}>Download</a><button type="button" onClick={()=>remove(active.id)}>Remove from session</button></div>
   </section>}
  </section>}
  {tool==="notes"&&<section aria-label="Notepad" className={styles.editor}><div className={styles.sectionTitle}><h2>Notepad</h2><span>{note.length.toLocaleString()} characters</span></div><textarea value={note} onChange={e=>setNote(e.target.value)} placeholder="Write an idea, plan or note…" aria-label="Your note" maxLength={200000}/><div className={styles.actions}><button type="button" disabled={!note.trim()} onClick={makeNote}>Add TXT to session</button><button type="button" onClick={()=>{if(!note||window.confirm("Clear this note?"))setNote("")}}>Clear</button></div><p className={styles.scope}>Your note is not sent to HudHud or saved to the cloud.</p></section>}
  <section hidden={tool!=="drawing"} aria-label="Drawing pad"><DrawingPad onExport={file=>{addFiles([file]);setTool("files")}}/></section>
  {tool==="voice"&&<DeviceVoiceRecorder onAdd={file=>{if(!addFiles([file]))return false;setTool("files");return true}}/>}
  <footer className={styles.scope}>Private cloud folders and selected-file HudHud processing require their connected services. No automatic uploads or AI requests run from this workspace.</footer>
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
 return <div className={styles.editor}><div className={styles.sectionTitle}><h2>Drawing pad</h2><span>Device only</span></div><div className={styles.drawTools}><label>Color <input type="color" value={color} onChange={e=>{setColor(e.target.value);setEraser(false)}}/></label><label>Brush <input type="range" min={2} max={40} value={size} onChange={e=>setSize(Number(e.target.value))}/></label><button type="button" aria-pressed={eraser} onClick={()=>setEraser(v=>!v)}>Eraser</button><button type="button" disabled={!undoCount} onClick={undo}>Undo</button><button type="button" onClick={clear}>Clear</button></div><canvas className={styles.canvas} ref={canvas} width={900} height={540} aria-label="Draw with touch, pen or mouse" onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}/><div className={styles.actions}><button type="button" onClick={exportDrawing}>Add PNG to session</button></div></div>
}
