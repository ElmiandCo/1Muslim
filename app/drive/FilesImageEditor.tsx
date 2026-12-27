"use client";
import {useEffect,useState,type FormEvent} from "react";
import {createClient} from "../../utils/supabase/client";
import styles from "./FilesImageEditor.module.css";

type FilePhoto={id:string;name:string;storage_path:string;mime_type:string};
type Filter="Original"|"Glow"|"Cinematic"|"Warm"|"Cool"|"Mono";
type Frame="None"|"Gallery"|"Polaroid"|"Aurora"|"Midnight";
type Suggestion={prompts:string[];visibleText:string};
const FILTERS:Record<Filter,string>={
 Original:"none",Glow:"contrast(1.07) saturate(1.22) brightness(1.06)",
 Cinematic:"contrast(1.18) saturate(.85) brightness(.92)",
 Warm:"sepia(.17) saturate(1.25) brightness(1.04)",
 Cool:"hue-rotate(12deg) saturate(1.14) contrast(1.06)",
 Mono:"grayscale(1) contrast(1.23)"
};
const FRAMES:Frame[]=["None","Gallery","Polaroid","Aurora","Midnight"];
const PRESETS=["Improve lighting and clarity","Add an elegant hat","Replace the sky with a colorful sunset","Make the background more cinematic"];

export async function renderPng(blob:Blob,filter:Filter,frame:Frame):Promise<Blob>{
 const url=URL.createObjectURL(blob);
 try{
  const img=new Image();img.src=url;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>40_000_000)throw Error("Image dimensions are too large.");
  const scale=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight));
  const w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
  const margin=frame==="None"?0:Math.max(14,Math.round(Math.min(w,h)*.075));
  const bottom=frame==="Polaroid"?margin*2:margin;
  const canvas=document.createElement("canvas");canvas.width=w+margin*2;canvas.height=h+margin+bottom;
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas editor is unavailable.");
  if(frame!=="None"){
   if(frame==="Aurora"){const g=ctx.createLinearGradient(0,0,canvas.width,canvas.height);g.addColorStop(0,"#5c89ee");g.addColorStop(.4,"#60dfc2");g.addColorStop(.7,"#f29bd5");g.addColorStop(1,"#6469d9");ctx.fillStyle=g}
   else ctx.fillStyle=frame==="Midnight"?"#121829":frame==="Gallery"?"#f2eadf":"#fffdf7";
   ctx.fillRect(0,0,canvas.width,canvas.height);
  }
  ctx.filter=FILTERS[filter];ctx.drawImage(img,margin,margin,w,h);ctx.filter="none";
  if(frame==="Gallery"){ctx.strokeStyle="#ad977b";ctx.lineWidth=Math.max(2,margin*.12);ctx.strokeRect(margin*.55,margin*.55,canvas.width-margin*1.1,canvas.height-margin*1.1)}
  if(frame==="Midnight"){ctx.strokeStyle="#d4b56e";ctx.lineWidth=Math.max(2,margin*.12);ctx.strokeRect(margin*.55,margin*.55,canvas.width-margin*1.1,canvas.height-margin*1.1)}
  return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(Error("Image export failed.")),"image/png"));
 }finally{URL.revokeObjectURL(url)}
}
export default function FilesImageEditor({file,onSave,onMakeAvatar,onClose}:{
 file:FilePhoto;onSave:(blob:Blob,replace:boolean)=>Promise<void>;onMakeAvatar:(blob:Blob)=>Promise<void>;onClose:()=>void
}){
 const [source,setSource]=useState<Blob|null>(null),[src,setSrc]=useState("");
 const [aiImage,setAiImage]=useState(""),[filter,setFilter]=useState<Filter>("Original"),[frame,setFrame]=useState<Frame>("None");
 const [prompt,setPrompt]=useState(""),[suggestions,setSuggestions]=useState<Suggestion|null>(null);
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [aiOpen,setAiOpen]=useState(false),[consentRequired,setConsentRequired]=useState(false);
 const [signer,setSigner]=useState(""),[acknowledged,setAcknowledged]=useState(false);
 useEffect(()=>{
  let active=true,object="";
  setLoading(true);setError("");setSource(null);setSrc("");setAiImage("");setSuggestions(null);
  const db=createClient();
  void db.storage.from("one-files-private").download(file.storage_path).then(({data,error})=>{
   if(!active)return;
   if(error||!data){setError("Could not open the original image.");return}
   if(data.size>20*1024*1024){setError("Images above 20 MB cannot be edited here.");return}
   object=URL.createObjectURL(data);setSource(data);setSrc(object);
  }).catch(()=>{if(active)setError("Could not open the original image.")}).finally(()=>{if(active)setLoading(false)});
  return()=>{active=false;if(object)URL.revokeObjectURL(object)};
 },[file.id,file.storage_path]);
 useEffect(()=>{
  if(!aiOpen)return;
  const controller=new AbortController();
  void fetch("/api/hudhud/image-consent",{cache:"no-store",signal:controller.signal}).then(response=>response.json())
   .then(data=>{if(controller.signal.aborted)return;setConsentRequired(data.accepted===false);setSigner(data.name||"")})
   .catch(()=>{});
  return()=>controller.abort();
 },[aiOpen]);
 const acceptAdvisory=async(event:FormEvent)=>{
  event.preventDefault();if(!acknowledged||signer.trim().length<2)return;
  setBusy(true);setError("");
  try{
   const response=await fetch("/api/hudhud/image-consent",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({name:signer.trim(),accepted:true}),cache:"no-store"
   });
   const data=await response.json() as {accepted?:boolean;error?:string};
   if(!response.ok||!data.accepted)throw Error(data.error||"Could not save the advisory.");
   setConsentRequired(false);
  }catch(e){setError(e instanceof Error?e.message:"Could not save the advisory.")}
  finally{setBusy(false)}
 };
 const current=aiImage||src;
 const makeBlob=async()=>{
  if(!source)throw Error("Image is not ready.");
  const input=aiImage?await (await fetch(aiImage)).blob():source;
  return renderPng(input,filter,frame);
 };
 const scan=async()=>{
  setBusy(true);setError("");
  try{
   const response=await fetch("/api/drive/image-assist",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:file.id,action:"suggest"}),cache:"no-store"});
   const data=await response.json() as {prompts?:string[];visibleText?:string;error?:string;consentRequired?:boolean};
   if(data.consentRequired)setConsentRequired(true);
   if(!response.ok||!Array.isArray(data.prompts))throw Error(data.error||"Image scan is unavailable.");
   setSuggestions({prompts:data.prompts.slice(0,4),visibleText:data.visibleText||""});
  }catch(e){setError(e instanceof Error?e.message:"Image scan failed.")}
  finally{setBusy(false)}
 };
 const improve=async()=>{
  if(prompt.trim().length<8){setError("Describe your edit in at least 8 characters.");return}
  setBusy(true);setError("");
  try{
   const response=await fetch("/api/drive/image-assist",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:file.id,action:"edit",prompt:prompt.trim()}),cache:"no-store"});
   const data=await response.json() as {image?:string;error?:string;consentRequired?:boolean};
   if(data.consentRequired)setConsentRequired(true);
   if(!response.ok||!data.image?.startsWith("data:image/png;base64,"))throw Error(data.error||"AI edit is unavailable.");
   setAiImage(data.image);setFilter("Original");setFrame("None");
  }catch(e){setError(e instanceof Error?e.message:"AI edit failed.")}
  finally{setBusy(false)}
 };
 const save=async(replace:boolean)=>{
  setBusy(true);setError("");
  try{await onSave(await makeBlob(),replace)}
  catch(e){setError(e instanceof Error?e.message:"Image could not be saved.")}
  finally{setBusy(false)}
 };
 const avatar=async()=>{
  if(!window.confirm("Make this image your public profile avatar? People will be able to see it."))return;
  setBusy(true);setError("");
  try{await onMakeAvatar(await makeBlob())}
  catch(e){setError(e instanceof Error?e.message:"Avatar could not be saved.")}
  finally{setBusy(false)}
 };
 return <section className={styles.studio} aria-label="Edit selected photo">
  <header className={styles.head}><div><strong>Image studio</strong><span>Original stays private until you choose to share or replace it.</span></div><button type="button" onClick={onClose} disabled={busy} aria-label="Close image editor">×</button></header>
  {loading?<p role="status">Opening your photo…</p>:source&&current?<div className={styles.imageStage}>
    <div className={styles.frame} data-frame={frame}><img src={current} alt={"Editing "+file.name} style={{filter:FILTERS[filter]}}/></div>
   </div>:null}
  <div className={styles.controls}><strong>Filters</strong><div className={styles.choices}>{(Object.keys(FILTERS) as Filter[]).map(name=><button key={name} type="button" aria-pressed={filter===name} disabled={busy||!source} onClick={()=>setFilter(name)}>{name}</button>)}</div></div>
  <div className={styles.controls}><strong>Frames</strong><div className={styles.choices}>{FRAMES.map(name=><button key={name} type="button" aria-pressed={frame===name} disabled={busy||!source} onClick={()=>setFrame(name)}>{name}</button>)}</div></div>
  <div className={styles.ai}>
   <button className={styles.aiToggle} type="button" disabled={!source||busy} aria-expanded={aiOpen} onClick={()=>{setAiOpen(value=>!value);setError("")}}>✦ Improve with AI {aiOpen?"−":"+"}</button>
   {aiOpen&&<div className={styles.aiContent}><p>Your private image is sent to the AI provider only when you tap <b>Scan image</b> or <b>Generate edit</b>. AI requests may use image credits.</p>
    {consentRequired&&<form className={styles.advisory} onSubmit={event=>void acceptAdvisory(event)}>
     <strong>Before using AI images</strong>
     <p>The Prophet ﷺ warned against image-making (<a href="https://sunnah.com/bukhari:5950" target="_blank" rel="noreferrer">Sahih al-Bukhari 5950</a>). Scholars differ on digital imagery. HudHud avoids depictions of Allah and the prophets and encourages respectful artwork.</p>
     <p>I understand HudHud's Islamic image-making advisory and take responsibility for my request and use of the result. 1Muslim remains responsible for its own safeguards.</p>
     <label>Your name<input type="text" value={signer} maxLength={90} required autoComplete="name" onChange={e=>setSigner(e.target.value)} placeholder="Enter your name"/></label>
     <label><input type="checkbox" required checked={acknowledged} onChange={e=>setAcknowledged(e.target.checked)}/> I understand and agree to continue creating AI images.</label>
     <p className={styles.fine}>One-time acknowledgement saved to your account. No purchase required.</p>
     <button className={styles.generate} type="submit" disabled={busy||!acknowledged||signer.trim().length<2}>Agree & continue</button>
    </form>}
    <button type="button" className={styles.scan} disabled={busy||consentRequired} onClick={()=>void scan()}>{busy?"Working…":"Scan image for suggestions"}</button>
    <div className={styles.choices}>{(suggestions?.prompts?.length?suggestions.prompts:PRESETS).map(text=><button type="button" key={text} disabled={busy} onClick={()=>setPrompt(text)}>{text}</button>)}</div>
    {suggestions?.visibleText&&<p className={styles.ocr}><strong>Text seen in photo:</strong> {suggestions.visibleText}</p>}
    <label className={styles.prompt}>What should change?<textarea maxLength={600} value={prompt} onChange={event=>setPrompt(event.target.value)} placeholder="e.g. Add a hat, keep the person's pose and background the same" rows={3}/></label>
    <button type="button" className={styles.generate} disabled={busy||consentRequired||prompt.trim().length<8} onClick={()=>void improve()}>{busy?"Working…":"Generate edit ✦"}</button>
    {aiImage&&<button type="button" className={styles.reset} onClick={()=>setAiImage("")} disabled={busy}>Return to original photo</button>}
   </div>}
  </div>
  {error&&<p className={styles.error} role="alert">{error}</p>}
  <div className={styles.actions}>
   <button className={styles.save} type="button" disabled={busy||!source} onClick={()=>void save(false)}>Save as new</button>
   <button type="button" disabled={busy||!source} onClick={()=>void save(true)}>Replace</button>
   <button type="button" disabled={busy||!source} onClick={()=>void avatar()}>Make avatar</button>
   <button type="button" disabled={busy} onClick={onClose}>Cancel</button>
  </div>
 </section>;
}
