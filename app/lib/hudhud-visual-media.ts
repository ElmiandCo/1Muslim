import {visualFileAllowed} from "./private-file-handoff.mjs";
/** User-selected photo and chronological video stills, processed locally.
 * Only compressed JPEG frames leave the device after the visitor presses Send.
 * No upload on selection, no storage, no audio transcription from videos. */
export type HudHudVisualAttachment=
 | {kind:"image";frames:string[]}
 | {kind:"video";frames:string[];durationSeconds:number};
export const HUDHUD_MAX_PHOTO_BYTES=10*1024*1024;
export const HUDHUD_MAX_VIDEO_BYTES=45*1024*1024;
const MAX_FRAME_CHARS=900000;
const MAX_TOTAL_CHARS=2700000;
const MAX_VIDEO_DURATION=120;

const eventOnce=(node:HTMLVideoElement|HTMLImageElement,ok:string,bad:string,signal?:AbortSignal,timeoutMs=13000)=>new Promise<void>((resolve,reject)=>{
 if(signal?.aborted){reject(new DOMException("Cancelled","AbortError"));return}
 let done=false;let timer:number|undefined;
 const cleanup=()=>{node.removeEventListener(ok,good);node.removeEventListener(bad,fail);signal?.removeEventListener("abort",abort);if(timer!==undefined)window.clearTimeout(timer)};
 const finish=(error?:Error)=>{if(done)return;done=true;cleanup();if(error)reject(error);else resolve()};
 const good=()=>finish(),fail=()=>finish(new Error("Media cannot be read on your device.")),abort=()=>finish(new DOMException("Cancelled","AbortError"));
 timer=window.setTimeout(()=>finish(new Error("Media preview timed out.")),timeoutMs);
 node.addEventListener(ok,good,{once:true});node.addEventListener(bad,fail,{once:true});signal?.addEventListener("abort",abort,{once:true});
});

function jpegFrame(source:CanvasImageSource,width:number,height:number,maxDimension:number):string{
 const ratio=Math.min(1,maxDimension/Math.max(width,height));
 const canvas=document.createElement("canvas");
 canvas.width=Math.max(1,Math.round(width*ratio));
 canvas.height=Math.max(1,Math.round(height*ratio));
 const context=canvas.getContext("2d");
 if(!context)throw new Error("Your browser cannot process this image.");
 context.drawImage(source,0,0,canvas.width,canvas.height);
 let data=canvas.toDataURL("image/jpeg",.68);
 if(data.length>MAX_FRAME_CHARS){
  const mini=document.createElement("canvas");
  const rescale=Math.min(1,620/Math.max(canvas.width,canvas.height));
  mini.width=Math.max(1,Math.round(canvas.width*rescale));
  mini.height=Math.max(1,Math.round(canvas.height*rescale));
  const painter=mini.getContext("2d");
  if(!painter)throw new Error("Could not compress this media.");
  painter.drawImage(canvas,0,0,mini.width,mini.height);
  data=mini.toDataURL("image/jpeg",.44);
 }
 if(!data.startsWith("data:image/jpeg;base64,")||data.length>MAX_FRAME_CHARS)
  throw new Error("This media is too detailed to send safely. Try a smaller file.");
 return data;
}
export async function hudHudPrepareVisualFile(file:File,signal?:AbortSignal):Promise<HudHudVisualAttachment>{
 if(typeof document==="undefined")throw new Error("Media selection needs a browser.");
 if(!file||!visualFileAllowed(file.type,file.size))throw new Error("Choose a supported photo or video within the file limit.");
 if(signal?.aborted)throw new DOMException("Cancelled","AbortError");
 const isImage=file.type.startsWith("image/");
 const isVideo=/^video\/(?:mp4|webm|quicktime|x-m4v)$/i.test(file.type);
 if(!isImage&&!isVideo)throw new Error("Choose a photo or MP4, MOV, or WebM video.");
 if(isImage&&file.size>HUDHUD_MAX_PHOTO_BYTES)throw new Error("Use a photo smaller than 10 MB.");
 if(isVideo&&file.size>HUDHUD_MAX_VIDEO_BYTES)throw new Error("Use a video smaller than 45 MB.");
 const localUrl=URL.createObjectURL(file);
 let video:HTMLVideoElement|null=null;
 try{
  if(isImage){
   const photo=new Image();
   const ready=eventOnce(photo,"load","error",signal);
   photo.src=localUrl;
   await ready;
   if(!photo.naturalWidth||!photo.naturalHeight)throw new Error("This photo cannot be read.");
   return {kind:"image",frames:[jpegFrame(photo,photo.naturalWidth,photo.naturalHeight,1200)]};
  }
  video=document.createElement("video");
  video.muted=true;video.playsInline=true;video.preload="auto";
  const ready=eventOnce(video,"loadedmetadata","error",signal);
  video.src=localUrl;video.load();
  await ready;
  const duration=video.duration;
  if(!Number.isFinite(duration)||duration<=0||duration>MAX_VIDEO_DURATION)
   throw new Error("Choose a video up to two minutes long.");
  if(!video.videoWidth||!video.videoHeight)throw new Error("No readable video frames.");
  const times=duration<3?[duration/2]:[.08,.34,.63,.90].map(n=>duration*n);
  const frames:string[]=[];
  for(const time of times){
   const frameReady=eventOnce(video,"seeked","error",signal);
   video.currentTime=Math.min(Math.max(0,time),Math.max(0,duration-.05));
   await frameReady;
   frames.push(jpegFrame(video,video.videoWidth,video.videoHeight,810));
   if(frames.reduce((sum,frame)=>sum+frame.length,0)>MAX_TOTAL_CHARS)
    throw new Error("Video frames exceed the safe limit. Try a shorter clip.");
  }
  video.pause();video.removeAttribute("src");video.load();
  return {kind:"video",frames,durationSeconds:duration};
 }finally{
  if(video){video.pause();video.removeAttribute("src");video.load()}
  URL.revokeObjectURL(localUrl);
 }
}
