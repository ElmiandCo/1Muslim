"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {animatePhoto} from "./photo-export";
import Link from "next/link";
import styles from "./creator-studio.module.css";
import {createClient} from "../../utils/supabase/client";
import {Upload} from "tus-js-client";
import {compressVideo} from "./video-compression";

type Mode="camera"|"create"|"live";
type StudioAsset={id:string;kind:"theme"|"filter"|"sound";slug:string;title:string;description:string;category:string;config:Record<string,unknown>;storage_path:string|null;attribution:string|null;license_name:string|null};
type Media={url:string;type:"image"|"video";name:string};
type PickedMedia=Media&{id:string;file:File};
type Step="select"|"edit"|"post"|"share";
type ContentKind="posts"|"story";
const stepNames=["Create","Enhance","Details","Share"] as const;
const stepNumbers:Record<Step,number>={select:1,edit:2,post:3,share:4};
function CreateIcon({name}:{name:string}){return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{name==="pulse"?<path d="M2 12h5l3-8 4 16 3-8h5"/>:name==="story"?<><circle cx="12" cy="12" r="9" strokeDasharray="4 3"/><path d="M12 8v8M8 12h8"/></>:name==="live"?<><circle cx="12" cy="12" r="3"/><path d="M6 6a8 8 0 0 0 0 12m12-12a8 8 0 0 1 0 12M3 3a12 12 0 0 0 0 18M21 3a12 12 0 0 1 0 18"/></>:name==="camera"?<><path d="M3 7h4l2-3h6l2 3h4v14H3z"/><circle cx="12" cy="13" r="4"/></>:name==="video"?<><rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 6-4v12l-6-4"/></>:name==="text"?<><path d="M3 19 9 5l6 14M5.5 13h7M17 11q5-4 5 3v5m0-4q-6-3-6 2 0 4 6 1"/></>:name==="effects"?<><path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2z"/></>:<><rect x="5" y="2" width="17" height="17" rx="3"/><rect x="2" y="5" width="17" height="17" rx="3" fill="var(--icon-fill,none)"/><circle cx="7" cy="10" r="1.5"/><path d="m3 19 6-6 3 3 3-3 4 5"/></>}</svg>}
type Transition="fade"|"slide"|"none";
async function bakedImageFilter(file:File,css:string):Promise<File>{
 if(css==="none"||!file.type.startsWith("image/"))return file;
 const bitmap=await createImageBitmap(file);
 try{
  const canvas=document.createElement("canvas");
  const scale=Math.min(1,2048/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext("2d");if(!context)throw Error("Unable to prepare image effects.");
  context.filter=css;context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(Error("Image processing failed.")),"image/jpeg",.9));
  return new File([blob],file.name.replace(/\.[^.]+$/,"")+"-effect.jpg",{type:"image/jpeg"});
 }finally{bitmap.close()}
}
const themes=[
 {id:"ramadan",title:"Ramadan Nights",subtitle:"Lantern glow · 12 sec",tone:"ramadan"},
 {id:"masjid",title:"Masjid Moments",subtitle:"Cinematic pan · 10 sec",tone:"masjid"},
 {id:"dua",title:"Du'a Reflection",subtitle:"Soft light · 8 sec",tone:"dua"},
 {id:"quran",title:"Qur'an Journey",subtitle:"Elegant typography · 15 sec",tone:"quran"},
 {id:"ummah",title:"Our Ummah",subtitle:"Photo memories · 12 sec",tone:"ummah"},
 {id:"art",title:"Islamic Geometry",subtitle:"Pattern motion · 10 sec",tone:"art"}
] as const;

export default function CreatorStudio(){
 const router=useRouter();
 const [mode,setMode]=useState<Mode>("create");
 const [step,setStep]=useState<Step>("select");
 const [kind,setKind]=useState<ContentKind>("posts");
 const [textOpen,setTextOpen]=useState(false);
 const stepNumber=stepNumbers[step];
 const [queue,setQueue]=useState<PickedMedia[]>([]);
 const [activeIndex,setActiveIndex]=useState(0);
 const [transition,setTransition]=useState<Transition>("fade");
 const queueRef=useRef<PickedMedia[]>([]);
 useEffect(()=>{queueRef.current=queue},[queue]);
 useEffect(()=>()=>queueRef.current.forEach(item=>URL.revokeObjectURL(item.url)),[]);
 const activePick=queue[Math.min(activeIndex,Math.max(0,queue.length-1))]||null;

 const [file,setFile]=useState<File|null>(null);
 const [caption,setCaption]=useState("");
 const [busy,setBusy]=useState(false);
 const [exportStatus,setExportStatus]=useState("");
 const [streamError,setStreamError]=useState("");
 const [cameraReady,setCameraReady]=useState(false);
 const [facing,setFacing]=useState<"user"|"environment">("user");
 const [media,setMedia]=useState<Media|null>(null);
 const [theme,setTheme]=useState<string>("ramadan");
 const [recording,setRecording]=useState(false);
 const [soundOpen,setSoundOpen]=useState(false);
 const [catalog,setCatalog]=useState<StudioAsset[]>([]);
 const [draftStatus,setDraftStatus]=useState("");
 const [draftId,setDraftId]=useState<string|null>(null);
 const [soundSlug,setSoundSlug]=useState<string|null>(null);
 const [filter,setFilter]=useState("original");
 const [toolsExpanded,setToolsExpanded]=useState(false);
 const [previewOnly,setPreviewOnly]=useState(false);
 const [toolTab,setToolTab]=useState<"themes"|"filters"|"sounds">("themes");
 const [soundPreview,setSoundPreview]=useState<string|null>(null);
 const [personalSound,setPersonalSound]=useState<{name:string;url:string;path:string}|null>(null);
 const [soundUploadStatus,setSoundUploadStatus]=useState("");
 const soundInputRef=useRef<HTMLInputElement>(null);
 const uploadPersonalSound=async(source?:File)=>{if(!source)return;setSoundUploadStatus("");if(!(/\.mp3$/i.test(source.name)&&["audio/mpeg","audio/mp3","application/octet-stream",""].includes(source.type))){setSoundUploadStatus("Choose an MP3 audio file.");return}if(source.size>20*1024*1024){setSoundUploadStatus("MP3 files must be 20 MB or smaller.");return}try{setSoundUploadStatus("Uploading your sound…");const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user)throw Error("Sign in to upload a sound.");const path=user.id+"/personal-sounds/"+crypto.randomUUID()+".mp3";const {error}=await db.storage.from("community-media").upload(path,source,{contentType:"audio/mpeg",upsert:false});if(error)throw error;const {data:signed,error:signError}=await db.storage.from("community-media").createSignedUrl(path,3600);if(signError||!signed?.signedUrl)throw signError||new Error("Unable to preview your upload.");setPersonalSound({name:source.name,url:signed.signedUrl,path});setSoundSlug(null);setSoundUploadStatus("Your MP3 is ready to preview. Only you can select it here.");}catch(e){setSoundUploadStatus(e instanceof Error?e.message:"Upload failed.")}};
 const audioRef=useRef<HTMLAudioElement>(null);
 const builtInFilters=[{slug:"original",title:"Original",css:"none"},{slug:"warm",title:"Warm",css:"sepia(.25) saturate(1.2)"},{slug:"noir",title:"Noir",css:"grayscale(1)"},{slug:"golden",title:"Golden Hour",css:"sepia(.35) saturate(1.35) contrast(1.05)"},{slug:"moonlight",title:"Moonlight",css:"hue-rotate(18deg) saturate(.75) brightness(.9)"},{slug:"soft",title:"Soft Glow",css:"brightness(1.12) contrast(.9) saturate(1.08)"}];
 const filterOptions=catalog.filter(a=>a.kind==="filter");
 const selectedFilter=filterOptions.find(a=>a.slug===filter||a.title===filter);
 const filterCss=selectedFilter&&typeof selectedFilter.config.css_filter==="string"?selectedFilter.config.css_filter:builtInFilters.find(f=>f.slug===filter||f.title===filter)?.css||"none";
 const sounds=catalog.filter(a=>a.kind==="sound"&&!!a.storage_path);
 const previewSound=async(a:StudioAsset)=>{if(!a.storage_path)return;const db=createClient();const {data}=await db.storage.from("creator-studio-audio").createSignedUrl(a.storage_path,60);if(!data?.signedUrl)return;setSoundPreview(a.slug);if(audioRef.current){audioRef.current.src=data.signedUrl;await audioRef.current.play().catch(()=>setSoundPreview(null))}};
 const videoRef=useRef<HTMLVideoElement>(null);
 const streamRef=useRef<MediaStream|null>(null);
 const recorderRef=useRef<MediaRecorder|null>(null);
 const chunksRef=useRef<Blob[]>([]);
 const inputRef=useRef<HTMLInputElement>(null);
 const photoInputRef=useRef<HTMLInputElement>(null);
 const videoInputRef=useRef<HTMLInputElement>(null);
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const cameraRequestRef=useRef(0);
 const capturePendingRef=useRef(false);
 const modeRef=useRef<Mode>("create");
 const mountedRef=useRef(true);
 const recordingWantedRef=useRef(false);
 const stopCamera=()=>{
  cameraRequestRef.current++;
  capturePendingRef.current=false;
  recordingWantedRef.current=false;
  const recorder=recorderRef.current;
  recorderRef.current=null;
  if(recorder?.state==="recording"){try{recorder.stop()}catch{}}
  streamRef.current?.getTracks().forEach(t=>t.stop());
  streamRef.current=null;
  if(videoRef.current)videoRef.current.srcObject=null;
  setCameraReady(false);setRecording(false);
 };
 useEffect(()=>{mountedRef.current=true;return()=>{mountedRef.current=false;cameraRequestRef.current++;recordingWantedRef.current=false;const recorder=recorderRef.current;recorderRef.current=null;if(recorder?.state==="recording"){try{recorder.stop()}catch{}}streamRef.current?.getTracks().forEach(t=>t.stop())}},[]);
 useEffect(()=>{let alive=true;const db=createClient();void db.from("creator_studio_assets").select("id,kind,slug,title,description,category,config,storage_path,attribution,license_name").eq("is_approved",true).eq("is_active",true).order("title").then(({data,error})=>{if(alive&&!error)setCatalog((data||[]) as StudioAsset[])});return()=>{alive=false}},[]);
 const uploadMedia=async(db:ReturnType<typeof createClient>,userId:string,source:File,prefix:string)=>{const path=userId+"/"+prefix+"/"+crypto.randomUUID()+"-"+source.name.replace(/[^a-zA-Z0-9._-]/g,"_");if(source.type.startsWith("video/")&&source.size>6*1024*1024){
 const {data:{session},error:sessionError}=await db.auth.getSession();
 if(sessionError||!session?.access_token)throw Error("Sign in again to upload your video.");
 const base=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!base||!key)throw Error("Video upload is not configured.");
 await new Promise<void>((resolve,reject)=>{
  const upload=new Upload(source,{
   endpoint:base.replace(/\/$/,"")+"/storage/v1/upload/resumable",
   headers:{authorization:"Bearer "+session.access_token,apikey:key},
   uploadDataDuringCreation:true,
   chunkSize:6*1024*1024,
   retryDelays:[0,3000,5000,10000,20000],
   removeFingerprintOnSuccess:true,
   metadata:{bucketName:"community-media",objectName:path,contentType:source.type||"video/mp4",cacheControl:"3600"},
   onError:(error)=>reject(error),
   onSuccess:()=>resolve()
  });
  void upload.findPreviousUploads().then(previous=>{if(previous.length)upload.resumeFromPreviousUpload(previous[0]);upload.start()}).catch(reject);
 });
 }else{
 const {error}=await db.storage.from("community-media").upload(path,source,{contentType:source.type,upsert:false});if(error)throw error;
 }return path};
 const saveDraft=async()=>{if(busy)return;setBusy(true);setDraftStatus("Saving…");try{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user){setDraftStatus("Sign in to save a draft.");return}let path:string|null=null;if(file)path=await uploadMedia(db,user.id,file,"studio-drafts");const payload={user_id:user.id,title:caption.trim().slice(0,120)||file?.name||"Untitled creation",theme_slug:theme,filter_slug:filter,sound_slug:soundSlug,settings:{mode,media_path:path,media_name:file?.name||null,caption:caption.slice(0,2000),personal_sound_path:personalSound?.path||null,personal_sound_name:personalSound?.name||null},updated_at:new Date().toISOString()};const result=draftId?await db.from("creator_studio_drafts").update(payload).eq("id",draftId).eq("user_id",user.id).select("id").single():await db.from("creator_studio_drafts").insert(payload).select("id").single();if(result.error){if(path)await db.storage.from("community-media").remove([path]);throw result.error}if(result.data?.id)setDraftId(result.data.id);setDraftStatus("Draft saved securely.");}catch(e){setDraftStatus(e instanceof Error?e.message:"Could not save draft.")}finally{setBusy(false)}};
 useEffect(()=>{let active=true;const restore=async()=>{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user||!active)return;const {data}=await db.from("creator_studio_drafts").select("id,theme_slug,filter_slug,sound_slug,settings").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(1).maybeSingle();if(!active||!data)return;setDraftId(data.id);setTheme(data.theme_slug||"ramadan");setFilter(data.filter_slug||"original");setSoundSlug(data.sound_slug||null);const settings=data.settings as {caption?:string;media_path?:string;media_name?:string;personal_sound_path?:string;personal_sound_name?:string}|null;setCaption(settings?.caption||"");if(settings?.personal_sound_path){const {data:audioSigned}=await db.storage.from("community-media").createSignedUrl(settings.personal_sound_path,3600);if(audioSigned?.signedUrl&&active)setPersonalSound({path:settings.personal_sound_path,name:settings.personal_sound_name||"My sound.mp3",url:audioSigned.signedUrl})}if(settings?.media_path){const {data:signed}=await db.storage.from("community-media").createSignedUrl(settings.media_path,120);if(signed?.signedUrl&&active){try{const response=await fetch(signed.signedUrl);if(!response.ok)throw Error("download failed");const blob=await response.blob();if(!active)return;const restored=new File([blob],settings.media_name||"studio-media",{type:blob.type});setFile(restored);const url=URL.createObjectURL(restored);const kind=blob.type.startsWith("video/")?"video":"image";setMedia({url,type:kind,name:restored.name});setQueue(old=>{old.forEach(item=>URL.revokeObjectURL(item.url));return [{id:crypto.randomUUID(),file:restored,url,type:kind,name:restored.name}]});setActiveIndex(0);modeRef.current="create";setMode("create");}catch{setDraftStatus("Draft settings restored; media unavailable.")}}}else setDraftStatus("Last draft restored.");};void restore();return()=>{active=false}},[]);

 const pendingUploadsRef=useRef<Map<string,{path:string;uploaded:File}>>(new Map());
 const compressedRef=useRef<Map<string,File>>(new Map());
 const publish=async()=>{
  if((!queue.length&&!caption.trim())||busy)return;
  if(kind==="story"&&(queue.length>1||caption.length>500)){setExportStatus("A story supports one photo or video and up to 500 characters.");return}
  setBusy(true);setExportStatus(kind==="story"?"Preparing your story…":"Preparing your post…");
  try{
   const db=createClient();
   const {data:{user}}=await db.auth.getUser();
   if(!user)throw Error("Sign in before publishing.");
   const items:{storage_path:string;file_name:string;mime_type:string}[]=[];
   for(let index=0;index<queue.length;index++){
    const picked=queue[index];const source=picked.file;
    const cacheKey=kind+"|"+picked.id+"|"+(picked.type==="image"?filter:"original");
    let cached=pendingUploadsRef.current.get(cacheKey);
    if(!cached){
     setExportStatus("Preparing "+(index+1)+" of "+queue.length+"…");
     let uploaded=source;
     if(picked.type==="image")uploaded=await bakedImageFilter(source,filterCss);
     if(picked.type==="video"&&source.size>8*1024*1024){
      uploaded=compressedRef.current.get(picked.id)||source;
      if(uploaded===source){
       try{
        setExportStatus("Optimizing video "+(index+1)+" of "+queue.length+"…");
        const encoded=await compressVideo(source,p=>{if(p%20===0)setExportStatus("Compressing video "+(index+1)+"… "+p+"%")});
        if(encoded.size<source.size){uploaded=encoded;compressedRef.current.set(picked.id,encoded)}
       }catch{setExportStatus("Uploading original video "+(index+1)+"…")}
      }
     }
     setExportStatus("Uploading "+(index+1)+" of "+queue.length+"…");
     const path=await uploadMedia(db,user.id,uploaded,kind==="story"?"stories":"studio-posts/"+String(index).padStart(2,"0"));
     cached={path,uploaded};pendingUploadsRef.current.set(cacheKey,cached);
    }
    items.push({storage_path:cached.path,file_name:cached.uploaded.name,mime_type:cached.uploaded.type});
   }
   if(kind==="story"){
    setExportStatus("Sharing your 24-hour story…");
    const attachment=items[0];
    const {error}=await db.from("stories").insert({user_id:user.id,body:caption.trim(),media_path:attachment?.storage_path||null,media_type:attachment?(attachment.mime_type.startsWith("video/")?"video":"image"):null});
    if(error)throw Error(error.message);
    pendingUploadsRef.current.clear();setExportStatus("Your story is live for 24 hours.");router.push("/community");return;
   }
   setExportStatus("Publishing to Ummah…");
   const response=await fetch("/api/community-posts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:caption.trim().slice(0,2000),media_items:items})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(result.error||"Publishing failed. Please retry.");
   if(result.flagged&&result.removed)throw Error("Your post was removed for review.");
   pendingUploadsRef.current.clear();
   window.dispatchEvent(new Event("1muslim:community-post-published"));
   setExportStatus("Published to Ummah Posts.");
   router.push("/posts");
  }catch(e){setExportStatus((e instanceof Error?e.message:"Publishing failed.")+" Your uploaded media remains saved; retry Post without re-uploading.");}
  finally{setBusy(false)}
 };
 const exportPhoto=async()=>{if(!file||!file.type.startsWith("image/")||busy)return;setBusy(true);setExportStatus("Animating photo…");try{const output=await animatePhoto(file,filterCss);setFile(output);const url=URL.createObjectURL(output);setMedia({url,type:"video",name:output.name});setQueue(old=>old.map((item,index)=>{if(index!==0)return item;URL.revokeObjectURL(item.url);return {...item,file:output,url,type:"video",name:output.name}}));setExportStatus("Animated video ready. Preview and publish it.");}catch(e){setExportStatus(e instanceof Error?e.message:"Animation unavailable on this device.")}finally{setBusy(false)}};


 const startCamera=async(face=facing)=>{
  stopCamera();const request=++cameraRequestRef.current;setStreamError("");
  if(!navigator.mediaDevices?.getUserMedia){setStreamError("Camera access is unavailable in this browser. Upload a photo or video instead.");return}
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:face}}});
   if(!mountedRef.current||request!==cameraRequestRef.current||modeRef.current!=="camera"){stream.getTracks().forEach(t=>t.stop());return}
   streamRef.current=stream;
   if(videoRef.current){videoRef.current.srcObject=stream;await videoRef.current.play().catch(()=>{})}
   if(!mountedRef.current||request!==cameraRequestRef.current||modeRef.current!=="camera"){stream.getTracks().forEach(t=>t.stop());return}
   setCameraReady(true);
  }catch{if(mountedRef.current&&request===cameraRequestRef.current)setStreamError("Camera access was blocked or unavailable. Enable camera permissions or upload media.")}
 };

 const addPickedFiles=(files?:FileList|File[]|null)=>{
  if(busy||!files?.length)return;
  const valid=Array.from(files).filter(item=>item.type.startsWith("image/")||item.type.startsWith("video/"));
  if(!valid.length){setStreamError("Choose photos or videos.");return}
  const limit=kind==="story"?1:10;
  const remaining=Math.max(0,limit-queue.length);
  if(!remaining){setStreamError(kind==="story"?"A story supports one photo or video. Remove it to add another.":"You can select up to 10 photos or videos.");return}
  const additions:PickedMedia[]=valid.slice(0,remaining).map(item=>({id:crypto.randomUUID(),file:item,url:URL.createObjectURL(item),type:item.type.startsWith("video/")?"video":"image",name:item.name}));
  if(!queue.length){setFile(additions[0].file);setMedia(additions[0]);setActiveIndex(0)}
  setQueue(old=>[...old,...additions]);
  setStreamError(valid.length>remaining?"Only the first "+remaining+" items were added ("+limit+" maximum).":"");
  setMode("create");modeRef.current="create";stopCamera();
 };
 const loadFile=(newFile?:File)=>{
  if(!newFile)return;
  if(!newFile.type.startsWith("image/")&&!newFile.type.startsWith("video/")){setStreamError("Choose a photo or video.");return}
  const item:PickedMedia={id:crypto.randomUUID(),file:newFile,url:URL.createObjectURL(newFile),type:newFile.type.startsWith("image/")?"image":"video",name:newFile.name};
  setQueue(old=>{old.forEach(previous=>URL.revokeObjectURL(previous.url));return [item]});
  setActiveIndex(0);setFile(newFile);setMedia(item);setStep("select");
  modeRef.current="create";setMode("create");stopCamera();setStreamError("");
 };
 const removePicked=(index:number)=>{
  if(busy||step==="share")return;
  const previous=queue[index];if(!previous)return;
  URL.revokeObjectURL(previous.url);
  const next=queue.filter((_,i)=>i!==index);
  setQueue(next);setActiveIndex(Math.min(activeIndex,next.length-1)<0?0:Math.min(activeIndex,next.length-1));
  setFile(next[0]?.file||null);setMedia(next[0]||null);if(!next.length&&!caption.trim())setStep("select");
 };
 const shiftPicked=(index:number,delta:number)=>{
  if(busy||step==="share")return;
  const nextIndex=index+delta;if(nextIndex<0||nextIndex>=queue.length)return;
  const next=[...queue];[next[index],next[nextIndex]]=[next[nextIndex],next[index]];
  setQueue(next);setActiveIndex(nextIndex);setFile(next[0]?.file||null);setMedia(next[0]||null);
 };
 const capture=()=>{
  if(!videoRef.current||!canvasRef.current||!cameraReady||capturePendingRef.current)return;
  const video=videoRef.current,canvas=canvasRef.current;
  if(!video.videoWidth||!video.videoHeight){setStreamError("Camera is still getting ready.");return}
  canvas.width=video.videoWidth;canvas.height=video.videoHeight;
  const context=canvas.getContext("2d");if(!context){setStreamError("Could not take photo. Try your device camera.");return}context.drawImage(video,0,0);
  capturePendingRef.current=true;
  const request=cameraRequestRef.current;
  canvas.toBlob(blob=>{if(request!==cameraRequestRef.current||!mountedRef.current)return;capturePendingRef.current=false;if(blob&&modeRef.current==="camera")addPickedFiles([new File([blob],"1muslim-photo.jpg",{type:"image/jpeg"})]);else if(!blob)setStreamError("Could not take photo. Please retry.")},"image/jpeg",.92);
 };
 const record=()=>{
  if(recording){const recorder=recorderRef.current;if(recorder?.state==="recording")recorder.stop();setRecording(false);return}
  const stream=streamRef.current;
  if(!stream||typeof MediaRecorder==="undefined"){setStreamError("Video recording is not supported in this browser.");return}
  try{
   const recorder=new MediaRecorder(stream);chunksRef.current=[];
   recorder.ondataavailable=e=>{if(e.data.size)chunksRef.current.push(e.data)};
   recordingWantedRef.current=true;
   recorder.onstop=()=>{if(recorderRef.current===recorder)recorderRef.current=null;if(mountedRef.current)setRecording(false);if(!recordingWantedRef.current||!mountedRef.current||modeRef.current!=="camera")return;recordingWantedRef.current=false;const blob=new Blob(chunksRef.current,{type:recorder.mimeType||"video/webm"});if(blob.size)loadFile(new File([blob],"1muslim-recording.webm",{type:blob.type}))};
   recorder.start();recorderRef.current=recorder;setRecording(true);
  }catch{setStreamError("Unable to record video on this device.")}
 };
 const mediaLimit=kind==="story"?1:10;
 const canContinue=queue.length>0||!!caption.trim();
 const captionLimit=kind==="story"?500:2000;
 const changeKind=(next:ContentKind)=>{if(busy||kind===next)return;if(next==="story"&&(queue.length>1||caption.length>500)){setStreamError("For a story, keep one photo or video and at most 500 characters.");return}stopCamera();modeRef.current="create";setMode("create");setKind(next);setStep("select");setStreamError("");setExportStatus("");};
 const openPulse=()=>{if(busy)return;if(canContinue&&!window.confirm("Leave this creation and open PuLsE? Unsaved changes will be lost."))return;stopCamera();router.push("/pulse?compose=1")};
 const openPhotoCamera=()=>{if(busy||queue.length>=mediaLimit)return;setStreamError("");if(window.matchMedia("(pointer: coarse)").matches||!navigator.mediaDevices?.getUserMedia){photoInputRef.current?.click();return}setMode("camera");modeRef.current="camera";void startCamera("environment")};
 const closeCamera=()=>{stopCamera();modeRef.current="create";setMode("create");setStreamError("")};
 return <main className={styles.studio+" "+styles.galleryStudio+" "+styles.lightCreator} data-creator-studio="light">
  <header className={styles.header}>
   <Link href="/posts" className={styles.close} aria-label="Close post creator" onClick={e=>{if(busy||(canContinue&&!window.confirm("Close Creator Studio? Unsaved changes will be lost."))){e.preventDefault();return}stopCamera()}}>‹</Link>
   <div className={styles.brand}><strong>{kind==="story"?"CREATE A STORY":"CREATE A POST"}</strong><small>{String(stepNumber).padStart(2,"0")} / {stepNames[stepNumber-1].toUpperCase()}</small></div>
   <span className={styles.privateLabel}>✦ Create & share</span>
  </header>
  <input ref={inputRef} type="file" accept="image/*,video/*" multiple={kind==="posts"} className={styles.hidden} onChange={e=>{addPickedFiles(e.target.files);e.currentTarget.value=""}}/>
  <input ref={photoInputRef} type="file" accept="image/*" capture="environment" className={styles.hidden} onChange={e=>{addPickedFiles(e.target.files);e.currentTarget.value=""}}/>
  <input ref={videoInputRef} type="file" accept="video/*" capture="environment" className={styles.hidden} onChange={e=>{addPickedFiles(e.target.files);e.currentTarget.value=""}}/>
  <nav className={styles.contentTypes} aria-label="Content type">
   <button type="button" aria-pressed={kind==="posts"} disabled={busy} onClick={()=>changeKind("posts")}><CreateIcon name="posts"/><strong>Posts</strong></button>
   <button type="button" disabled={busy} onClick={openPulse}><CreateIcon name="pulse"/><strong>PuLsE</strong></button>
   <button type="button" aria-pressed={kind==="story"} disabled={busy} onClick={()=>changeKind("story")}><CreateIcon name="story"/><strong>Story</strong></button>
   <button type="button" disabled aria-label="Live, coming soon"><CreateIcon name="live"/><strong>Live</strong><small>Coming soon</small></button>
  </nav>
  <div className={styles.creatorScroll}>
  <audio ref={audioRef} preload="none" onEnded={()=>setSoundPreview(null)}/>
  <section className={styles.galleryMain} aria-label="Post media preview">
   {mode==="camera"?<div className={styles.cameraPanel}><video ref={videoRef} autoPlay muted playsInline aria-label="Camera preview"/><canvas ref={canvasRef} hidden/><div className={styles.cameraActions}><button type="button" onClick={closeCamera}>Cancel</button><button type="button" disabled={!cameraReady} onClick={capture}>Take photo</button><button type="button" onClick={()=>{closeCamera();photoInputRef.current?.click()}}>Device camera</button></div></div>:activePick?<div className={styles.galleryFrame}>
     <div key={activePick.id+"-"+transition} className={styles.galleryVisual+" "+(transition==="fade"?styles.galleryFade:transition==="slide"?styles.gallerySlide:"")}>
      {activePick.type==="image"?<img src={activePick.url} alt={"Selected photo "+(activeIndex+1)} style={{filter:filterCss}}/>:<video src={activePick.url} controls playsInline preload="metadata" style={{filter:filterCss}}/>}
     </div>
     <div className={styles.gallerySideRail} aria-label="Preview of post engagement">
      <span title="Likes on your published post">♡<small>Likes</small></span>
      <span title="Comments on your published post">♧<small>Comments</small></span>
      <span title="Share your published post">↗<small>Share</small></span>
     </div>
     <div className={styles.galleryCounter}>{activeIndex+1} / {queue.length}</div>
     {queue.length>1&&<div className={styles.galleryArrows}><button type="button" onClick={()=>setActiveIndex(v=>(v-1+queue.length)%queue.length)} aria-label="Previous photo or video">‹</button><button type="button" onClick={()=>setActiveIndex(v=>(v+1)%queue.length)} aria-label="Next photo or video">›</button></div>}
    </div>:<div className={styles.galleryEmpty}>
     <span className={styles.heroArtwork}><CreateIcon name={kind==="story"?"story":"posts"}/></span><h1>{kind==="story"?"Your next Ummah story":"Your next Ummah post"}</h1>
     <p>{kind==="story"?"Share a moment for 24 hours.":"Share a moment, a memory or a thought with your Ummah."}</p>
     {step==="select"&&<div className={styles.captureChoices}><button type="button" onClick={()=>inputRef.current?.click()}><CreateIcon name="posts"/>Choose from gallery</button><button type="button" onClick={openPhotoCamera}><CreateIcon name="camera"/>Take a photo</button></div>}
    </div>}
   {streamError&&<p role="alert" className={styles.galleryError}>{streamError}</p>}
  </section>
  {step==="select"&&mode!=="camera"&&<section className={styles.quickTools} aria-label="Quick creative tools"><button type="button" disabled={queue.length>=mediaLimit} onClick={()=>videoInputRef.current?.click()}><CreateIcon name="video"/>Video</button><button type="button" aria-pressed={textOpen} onClick={()=>setTextOpen(v=>!v)}><CreateIcon name="text"/>Text</button><button type="button" disabled={!queue.length} onClick={()=>{setStep("edit");setToolTab("filters")}}><CreateIcon name="effects"/>Effects</button><button type="button" disabled={queue.length>=mediaLimit} onClick={()=>inputRef.current?.click()}><CreateIcon name="posts"/>Media</button></section>}
  {step==="select"&&textOpen&&<section className={styles.galleryCaption}><label htmlFor="quick-creator-text">Your words</label><textarea id="quick-creator-text" value={caption} maxLength={captionLimit} onChange={e=>setCaption(e.target.value)} placeholder="What would you like to share?" rows={3}/><span>{caption.length} / {captionLimit}</span></section>}
  {mode!=="camera"&&queue.length>0&&<section className={styles.galleryTray} aria-label={"Selected media ("+queue.length+")"}>
    <div className={styles.galleryTrayTitle}><span>Highlights & clips ({queue.length})</span>{step==="select"&&<div className={styles.trayActions}><button type="button" onClick={openPhotoCamera} disabled={busy||queue.length>=mediaLimit}>Camera</button><button type="button" onClick={()=>inputRef.current?.click()} disabled={busy||queue.length>=mediaLimit}>＋ Add</button></div>}</div>
    <div className={styles.galleryThumbs}>
     {queue.map((item,index)=><div className={styles.galleryThumbWrap} key={item.id}>
      <button type="button" onClick={()=>setActiveIndex(index)} aria-label={"Preview item "+(index+1)} className={styles.galleryThumb+(activeIndex===index?" "+styles.galleryThumbActive:"")}>
       {item.type==="image"?<img src={item.url} alt=""/>:<video src={item.url} muted playsInline preload="metadata"/>}
       <span>{index+1}{item.type==="video"?" ▶":""}</span>
      </button>
      {step!=="share"&&<button type="button" disabled={busy} className={styles.galleryRemove} onClick={()=>removePicked(index)} aria-label={"Remove "+item.name}>×</button>}
     </div>)}
    </div>
    {step!=="share"&&queue.length>1&&<div className={styles.galleryOrder}><button type="button" disabled={busy||activeIndex===0} onClick={()=>shiftPicked(activeIndex,-1)}>← Move earlier</button><span>Tap to preview · reorder your clips</span><button type="button" disabled={busy||activeIndex===queue.length-1} onClick={()=>shiftPicked(activeIndex,1)}>Move later →</button></div>}
   </section>}
  {step==="edit"&&queue.length>0&&<section className={styles.galleryEditor}>
   <nav className={styles.galleryTabs} aria-label="Creative tools">
    <button type="button" className={toolTab==="filters"?styles.galleryTabActive:""} onClick={()=>setToolTab("filters")}>✧ Effects</button>
    <button type="button" className={toolTab==="themes"?styles.galleryTabActive:""} onClick={()=>setToolTab("themes")}>⇄ Transitions</button>
    <button type="button" className={toolTab==="sounds"?styles.galleryTabActive:""} onClick={()=>setToolTab("sounds")}>♫ Media</button>
   </nav>
   {toolTab==="filters"&&<div className={styles.galleryOptionStrip}>{(filterOptions.length?filterOptions.map(a=>({slug:a.slug,title:a.title,css:typeof a.config.css_filter==="string"?a.config.css_filter:"none"})):builtInFilters).map(item=><button type="button" key={item.slug} className={filter===item.slug?styles.galleryOptionActive:""} onClick={()=>setFilter(item.slug)}><span style={{filter:item.css}}>◐</span><small>{item.title}</small></button>)}</div>}
   {toolTab==="themes"&&<div className={styles.galleryOptionStrip}>{([{slug:"fade",title:"Soft fade",glyph:"◐"},{slug:"slide",title:"Smooth slide",glyph:"⇄"},{slug:"none",title:"Clean cut",glyph:"▣"}] as const).map(item=><button type="button" key={item.slug} className={transition===item.slug?styles.galleryOptionActive:""} onClick={()=>setTransition(item.slug)}><span>{item.glyph}</span><small>{item.title}</small></button>)}</div>}
   {toolTab==="sounds"&&<div className={styles.gallerySoundTools}><p>{soundSlug?"Selected: "+(sounds.find(a=>a.slug===soundSlug)?.title||soundSlug):personalSound?"Your own audio selected":"Add audio to preview your post."}</p><button type="button" onClick={()=>setSoundOpen(true)}>♫ Choose sound</button></div>}
   <p className={styles.galleryHint}>Photo effects apply on publish. Video effects, selected sounds and transition styles are previews until export support is enabled.</p>
   {queue.length===1&&activePick?.type==="image"&&<button className={styles.galleryAnimate} type="button" disabled={busy} onClick={()=>void exportPhoto()}>✦ Animate photo into video</button>}
  </section>}
  {step==="edit"&&!queue.length&&<p className={styles.textReady}>Your text is ready. No media effects are required.</p>}
  {step==="post"&&<section className={styles.galleryCaption}>
    <label htmlFor="gallery-post-caption">Caption</label>
    <textarea id="gallery-post-caption" value={caption} onChange={event=>setCaption(event.target.value)} placeholder="Share your moment with the Ummah…" maxLength={captionLimit} rows={3}/>
    <span>{caption.length} / {captionLimit}</span>
    {kind==="posts"&&<div className={styles.galleryDraft}><button type="button" disabled={busy||!canContinue} onClick={()=>void saveDraft()}>Save draft</button><small>Draft saves the first selected media item and caption.</small></div>}
   </section>}
  {step==="share"&&<section className={styles.reviewCard}><small>READY TO SHARE</small><h2>{kind==="story"?"Share your story":"Share with the Ummah"}</h2><p>{queue.length?queue.length+" media item"+(queue.length===1?"":"s"):"Text only"} · {kind==="story"?"Visible for 24 hours":"Community post"}</p>{caption.trim()&&<p className={styles.reviewCaption}>{caption}</p>}<button type="button" disabled={busy} onClick={()=>setStep("post")}>Edit details</button></section>}
  {(exportStatus||draftStatus)&&<p role="status" className={styles.galleryStatus}>{exportStatus||draftStatus}</p>}
  </div>
  <footer className={styles.galleryFooter}>
   <div className={styles.footerActions}>
    {step!=="select"&&<button type="button" className={styles.galleryBack} disabled={busy} onClick={()=>setStep(step==="share"?"post":step==="post"?"edit":"select")}>Back</button>}
    <button type="button" className={styles.galleryPrimary} disabled={busy||!canContinue||mode==="camera"} onClick={()=>{if(step==="select"){setStep("edit");setToolTab("filters")}else if(step==="edit")setStep("post");else if(step==="post")setStep("share");else void publish()}}><span>{busy?"Sharing…":step==="select"?"Next · Effects & media →":step==="edit"?"Next · Details →":step==="post"?"Next · Review →":kind==="story"?"Share story":"Publish post"}</span><small>Step {stepNumber} of {stepNames.length}</small></button>
   </div>
   <ol className={styles.stepTracker} aria-label={"Step "+stepNumber+" of "+stepNames.length}>{stepNames.map((label,index)=><li key={label} data-state={index+1<stepNumber?"done":index+1===stepNumber?"current":"upcoming"} aria-current={index+1===stepNumber?"step":undefined}><span>{index+1<stepNumber?"✓":index+1}</span><small>{label}</small></li>)}</ol>
  </footer>
  {soundOpen&&<aside className={styles.notice} role="dialog" aria-label="Audio library">
   <div className={styles.toolHeader}><strong>Sounds</strong><button type="button" onClick={()=>{audioRef.current?.pause();setSoundPreview(null);setSoundOpen(false)}}>Close</button></div>
   <div className={styles.soundRow}><input ref={soundInputRef} type="file" accept=".mp3,audio/mpeg" className={styles.hidden} onChange={e=>{void uploadPersonalSound(e.target.files?.[0]);e.currentTarget.value=""}}/><button type="button" onClick={()=>soundInputRef.current?.click()}>＋ Upload MP3</button><span><strong>Your sound</strong><small>MP3 · up to 20 MB</small></span></div>
   {soundUploadStatus&&<p role="status">{soundUploadStatus}</p>}
   {personalSound&&<div className={styles.soundRow}><button type="button" onClick={()=>{if(audioRef.current){audioRef.current.src=personalSound.url;setSoundPreview("personal");void audioRef.current.play().catch(()=>setSoundPreview(null))}}}>{soundPreview==="personal"?"♫ Playing":"▶ Listen"}</button><span><strong>{personalSound.name}</strong><small>Personal MP3</small></span><button type="button" onClick={()=>{setSoundSlug(null);setSoundOpen(false)}}>Use</button></div>}
   {sounds.map(item=><div key={item.id} className={styles.soundRow}><button type="button" onClick={()=>void previewSound(item)}>{soundPreview===item.slug?"♫ Playing":"▶ Listen"}</button><span><strong>{item.title}</strong><small>{item.attribution||"Approved audio"}</small></span><button type="button" onClick={()=>{setSoundSlug(item.slug);audioRef.current?.pause();setSoundOpen(false)}}>Use</button></div>)}
   <button type="button" onClick={()=>{setSoundSlug(null);audioRef.current?.pause();setSoundOpen(false)}}>No sound</button>
  </aside>}
 </main>;
}
