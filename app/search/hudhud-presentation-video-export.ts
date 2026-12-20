import type {HudHudTrackEntry} from "../lib/hudhud-independent-presentation-tracks";
import type {CreditPhoto} from "../lib/hudhud-slide-entry";

type Photo=CreditPhoto&{thumbnailUrl?:string};
type Scene={narration:string};
type Visual={title:string;src?:string;credit?:string;note?:string;image?:HTMLImageElement};
type Segment={text:string;visuals:Visual[];audio?:AudioBuffer;duration:number};
const EXPORT_NARRATION_LEAD_SECONDS=.15;
// Audio time is the only authority for rendered narration progress. Detect a
// frozen clock independently of the frame loop; never substitute wall time.
export function createHudHudExportClock(initialAudioTime:number,initialWallTime:number,stallMs=4000){
 let lastAudio=initialAudioTime,lastAdvance=initialWallTime;
 return (audioTime:number,wallTime:number)=>{
  if(audioTime>lastAudio+.001){lastAudio=audioTime;lastAdvance=wallTime;}
  return wallTime-lastAdvance>=stallMs;
 };
}
const abortError=()=>new DOMException("Export cancelled","AbortError");
const check=(signal:AbortSignal)=>{if(signal.aborted)throw abortError()};
// MediaRecorder.stop() and browser decoding callbacks are not guaranteed to settle.
// Keep cancel and timeout live after rendering, so a failed encoder cannot trap the controls.
export function awaitHudHudExportStep<T>(work:Promise<T>,signal:AbortSignal,timeoutMs:number,message:string):Promise<T>{
 return new Promise((resolve,reject)=>{
  let settled=false;
  const finish=(error:unknown,value?:T)=>{
   if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener("abort",abort);
   if(error!==null)reject(error);else resolve(value as T);
  };
  const abort=()=>finish(abortError());
  const timer=setTimeout(()=>finish(Error(message)),timeoutMs);
  signal.addEventListener("abort",abort,{once:true});
  work.then(value=>finish(null,value),error=>finish(error??Error(message)));
  if(signal.aborted)abort();
 });
}
// Bound both the network response and its body; abort the real request when cancelled or timed out.
export async function fetchHudHudNarration(text:string,signal:AbortSignal,fetcher:typeof fetch=fetch,timeoutMs=30000):Promise<ArrayBuffer>{
 check(signal);
 const request=new AbortController();
 const abort=()=>request.abort();
 signal.addEventListener("abort",abort,{once:true});
 try{
  return await awaitHudHudExportStep((async()=>{
   const response=await fetcher("/api/hudhud/speech",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({text,stream:false}),signal:request.signal});
   if(!response.ok||!response.headers.get("content-type")?.startsWith("audio/"))throw Error("HudHud narration is temporarily unavailable or has reached its voice allowance.");
   const data=await response.arrayBuffer();if(!data.byteLength||data.byteLength>8_000_000)throw Error("Invalid narration audio.");
   return data;
  })(),signal,timeoutMs,"Narration preparation timed out. Please retry the export.");
 }finally{request.abort();signal.removeEventListener("abort",abort)}
}
function https(value?:string){
 if(!value||value.length>300)return null;
 try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password?url:null}catch{return null}
}
export function hudHudExportCredit(photo?:Photo){
 if(!photo||photo.photographerUrl)return null; // provider-specific downloads require their own integration
 const source=https(photo.pageUrl),license=https(photo.licenseUrl);
 if(!source||!license||!["creativecommons.org","www.creativecommons.org"].includes(license.hostname))return null;
 const by=/^\/licenses\/by\/(1\.0|2\.0|2\.5|3\.0|4\.0)\/?$/.test(license.pathname);
 const zero=/^\/publicdomain\/zero\/1\.0\/?$/.test(license.pathname);
 if(!by&&!zero)return null; // no NC, ND, SA, unclear licenses or embedded videos
 if(by&&(!photo.attribution?.trim()||photo.attribution.length>120))return null;
 const title=photo.title?.trim()||"Photograph";
 if(title.length>150)return null;
 return [title,photo.attribution?.trim(),by?"CC BY":"CC0",source.href,license.href].filter(Boolean).join(" · ");
}
export function hudHudExportPlan(scenes:readonly Scene[],entries:readonly HudHudTrackEntry[],photos:readonly Photo[]){
 if(!scenes.length||scenes.length>12)throw Error("Video export supports 1–12 explanation sections.");
 const totalChars=scenes.reduce((sum,s)=>sum+s.narration.trim().length,0);
 if(!totalChars||totalChars>8000||scenes.some(s=>s.narration.trim().length>1800))throw Error("This explanation is too long or has no narratable text for video export.");
 const plan:Segment[]=scenes.map((scene,index)=>{
  const visuals:Visual[]=entries.filter(e=>e.sceneIndex===index&&e.kind!=="text").map(e=>{
   if(e.kind==="photo"){
    if(!e.src)return {title:e.title,note:"Image omitted: no permitted source available."};
    const photo=photos.find(p=>p.src===e.src||p.imageUrl===e.src||p.thumbnailUrl===e.src);
    const credit=hudHudExportCredit(photo);
    if(credit&&https(e.src))return {title:e.title,src:e.src,credit};
    return {title:e.title,note:"Image omitted: reuse rights unavailable."};
   }
   return {title:e.title,note:e.kind==="video"?"External video not included.":e.href||"Presentation reference"};
  });
  return {text:scene.narration.trim(),visuals:visuals.length?visuals:[{title:"Explanation"}],duration:0};
 });
 if(plan.reduce((sum,s)=>sum+s.visuals.length,0)>45)throw Error("Too many visual assets for a single video export.");
 return plan;
}
// A session can receive new scenes or updated rights while it stays mounted.
// Use only the actual export plan (not playback position or object identity) to invalidate cached exports.
export function hudHudExportPlanKey(scenes:readonly Scene[],entries:readonly HudHudTrackEntry[],photos:readonly Photo[]):string|null{
 try{return JSON.stringify(hudHudExportPlan(scenes,entries,photos))}catch{return null}
}
function loadImage(src:string,signal:AbortSignal):Promise<HTMLImageElement|null>{
 return new Promise((resolve,reject)=>{
  check(signal);
  const image=new Image();image.crossOrigin="anonymous";image.referrerPolicy="no-referrer";
  let done=false;const finish=(value:HTMLImageElement|null,error?:Error)=>{
   if(done)return;done=true;clearTimeout(timer);signal.removeEventListener("abort",abort);
   image.onload=image.onerror=null;if(!value)image.removeAttribute("src");
   if(error)reject(error);else resolve(value);
  };
  const abort=()=>finish(null,abortError());
  const timer=window.setTimeout(()=>finish(null),8000);
  signal.addEventListener("abort",abort,{once:true});
  image.onload=()=>finish(image.naturalWidth>0&&image.naturalHeight>0&&image.naturalWidth*image.naturalHeight<=24_000_000?image:null);
  image.onerror=()=>finish(null);image.src=src;
 });
}
// Resolve permitted visuals and require consent to omissions before narration requests.
export async function prepareHudHudExportVisuals(segments:readonly Pick<Segment,"visuals">[],signal:AbortSignal,load:(src:string,signal:AbortSignal)=>Promise<HTMLImageElement|null>,report:(message:string)=>void,confirmOmissions?:(message:string)=>boolean){
 const omissions:string[]=[];
 for(const segment of segments)for(const visual of segment.visuals){
  check(signal);
  if(visual.src){
   report("Preparing permitted visuals…");
   const image=await load(visual.src,signal);check(signal);
   if(image)visual.image=image;else visual.note="Image omitted: browser access unavailable.";
  }
  if(!visual.image&&(visual.note?.startsWith("Image omitted:")||visual.note==="External video not included.")){
   const title=visual.title.replace(/[\s\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g," ").trim().slice(0,120)||"Untitled visual";
   omissions.push(title+" — "+visual.note);
  }
 }
 check(signal);
 if(omissions.length){
  report("Review "+omissions.length+" media substitutions before export…");
  const message="This on-device export will replace "+omissions.length+" visual(s) with text cards:\n\n"+omissions.map((note,i)=>(i+1)+". "+note).join("\n")+"\n\nContinue with these substitutions? Cancel to change the presentation instead.";
  if(confirmOmissions?.(message)!==true)throw abortError();
  check(signal);
 }
 return omissions.length;
}
function lines(ctx:CanvasRenderingContext2D,text:string,width:number){
 const out:string[]=[];let row="";
 for(const word of text.split(/\s+/)){
  if(!word)continue;
  if(ctx.measureText(row+(row?" ":"")+word).width<=width){row+=(row?" ":"")+word;continue}
  if(row){out.push(row);row=""}
  for(const ch of Array.from(word)){
   if(row&&ctx.measureText(row+ch).width>width){out.push(row);row=""}
   row+=ch;
  }
 }
 if(row)out.push(row);return out;
}
function paint(ctx:CanvasRenderingContext2D,segment:Segment,visual:Visual,index:number,count:number){
 const w=1280,h=720;ctx.fillStyle="#101827";ctx.fillRect(0,0,w,h);
 if(visual.image){
  // Contain, rather than crop; the creator and license stay legible in a dedicated footer.
  ctx.font="18px system-ui,sans-serif";const credit=lines(ctx,visual.credit||"",w-60);
  const footer=Math.max(72,credit.length*24+36),available=h-footer;
  const scale=Math.min(w/visual.image.naturalWidth,available/visual.image.naturalHeight);
  const dw=visual.image.naturalWidth*scale,dh=visual.image.naturalHeight*scale;
  ctx.drawImage(visual.image,(w-dw)/2,(available-dh)/2,dw,dh);
  ctx.fillStyle="#101827";ctx.fillRect(0,available,w,footer);ctx.fillStyle="#e5e7eb";
  credit.forEach((row,i)=>ctx.fillText(row,30,available+25+i*24));
 }else{
  ctx.fillStyle="#f6d89e";ctx.font="bold 28px system-ui,sans-serif";ctx.fillText("1Muslim.Live  ·  HudHud",60,74);
  ctx.fillStyle="#fff";ctx.font="bold 46px system-ui,sans-serif";
  const title=lines(ctx,visual.title,w-120);title.slice(0,2).forEach((row,i)=>ctx.fillText(row,60,150+i*55));
  ctx.fillStyle="#e5e7eb";ctx.font="32px system-ui,sans-serif";
  const body=lines(ctx,segment.text,w-120);body.slice(0,7).forEach((row,i)=>ctx.fillText(row+(i===6&&body.length>7?"…":""),60,270+i*43));
  if(visual.note){ctx.font="20px system-ui,sans-serif";ctx.fillStyle="#f6d89e";lines(ctx,visual.note,w-120).slice(0,2).forEach((row,i)=>ctx.fillText(row,60,625+i*24))}
 }
 ctx.fillStyle="#fff";ctx.font="bold 18px system-ui,sans-serif";ctx.textAlign="right";
 ctx.fillText((index+1)+" / "+count,w-30,32);ctx.textAlign="left";
}
function hasAudibleSamples(audio:AudioBuffer,from=0,to=audio.duration){
 const start=Math.max(0,Math.floor(from*audio.sampleRate)),end=Math.ceil(to*audio.sampleRate);
 for(let channel=0;channel<audio.numberOfChannels;channel++){
  const samples=audio.getChannelData(channel);for(let i=start;i<Math.min(end,samples.length);i+=13)if(Math.abs(samples[i])>.001)return true;
 }return false;
}
// A few isolated peaks do not make a window sustained. Require audible evidence
// in at least three quarters of short, bounded subwindows before applying
// strict fixed-interior coverage; sparse speech keeps the wider timing tolerance.
function hasSustainedAudibleSamples(audio:AudioBuffer,from:number,to:number){
 const count=Math.max(4,Math.ceil((to-from)/.02)),step=(to-from)/count;
 let voiced=0;
 for(let i=0;i<count;i++)if(hasAudibleSamples(audio,from+i*step,from+(i+1)*step))voiced++;
 return voiced>=Math.ceil(count*.75);
}
// Check every source window containing audible narration, not just a single sample
// anywhere in the recording. Allow bounded encoder lead-in (scheduled .15s) and
// codec timing variation; intentionally silent source windows need no audible output.
// This detects substantial missing narration, not exact word-for-word equivalence.
export function hudHudExportNarrationCoverage(decoded:AudioBuffer,segments:readonly Pick<Segment,"audio"|"duration">[]){
 let offset=0,voiced=false;
 for(const segment of segments){
  const audio=segment.audio;
  if(audio){
   let sectionVoiced=false;
   for(let start=0;start<audio.duration;start+=.5){
    const end=Math.min(audio.duration,start+.5);
    if(!hasAudibleSamples(audio,start,end))continue;
    sectionVoiced=true;voiced=true;
    if(!hasAudibleSamples(decoded,offset+start-.2,offset+end+.5))return false;
   }
   if(!sectionVoiced)return false;
   // A short or medium-length sustained narration can otherwise be "verified"
   // entirely by neighboring speech inside the wide tolerance window. Sample
   // its own scheduled interior in quarters for sections up to 1.5 seconds.
   // This is an additional coverage guard, not word-for-word verification.
   // Overlapping interior windows catch substantial omissions in long, sustained sections.
   // Keep sparse narration on the broader bounded timing check above.
   if(audio.duration>1.5){
    for(let start=0;start+.5<=audio.duration+1e-9;start+=.25){
     if(hasSustainedAudibleSamples(audio,start,start+.5)&&!hasAudibleSamples(decoded,offset+EXPORT_NARRATION_LEAD_SECONDS+start+.1,offset+EXPORT_NARRATION_LEAD_SECONDS+start+.4))return false;
    }
   }
   if(audio.duration<=1.5){
    const inset=Math.min(.075,audio.duration/4),step=(audio.duration-2*inset)/4;
    let sourceVoiced=0,recordedVoiced=0;
    for(let i=0;i<4;i++){
     const from=inset+i*step,to=from+step;
     if(hasSustainedAudibleSamples(audio,from,to))sourceVoiced++;
     if(hasAudibleSamples(decoded,offset+EXPORT_NARRATION_LEAD_SECONDS+from,offset+EXPORT_NARRATION_LEAD_SECONDS+to))recordedVoiced++;
    }
    if(sourceVoiced>=3&&recordedVoiced<2)return false;
    // For very short sustained speech, two quarters can still contain only
    // adjacent sections. Inspect a central overlap protected against the
    // synthetic +/-100 ms lead variation. Only require it when the source
    // is voiced throughout the relevant small windows, retaining the broader
    // check for sparse or paused narration. Bound the minimum window size.
    const coreStart=.1,coreEnd=audio.duration-.1;
    if(audio.duration<=.5&&coreEnd-coreStart>=.02){
     const sustained=hasSustainedAudibleSamples(audio,0,audio.duration);
     if(sustained&&!hasAudibleSamples(decoded,offset+EXPORT_NARRATION_LEAD_SECONDS+coreStart,offset+EXPORT_NARRATION_LEAD_SECONDS+coreEnd))return false;
    }
   }
  }
  offset+=segment.duration;
 }
 return voiced;
}
// Container duration can be determined by audio even when the video track stops early.
// Seek and silently decode a real frame near the expected tail, including WebM with Infinity metadata.
export function verifyHudHudVideoTail(video:HTMLVideoElement,expected:number,signal:AbortSignal,timeoutMs=8000):Promise<void>{
 if(signal.aborted)return Promise.reject(abortError());
 if(typeof video.requestVideoFrameCallback!=="function"||typeof video.cancelVideoFrameCallback!=="function")return Promise.reject(Error("This browser cannot verify the final video frames."));
 const target=Math.max(0,expected-.5),minimum=Math.max(0,target-.25);
 return new Promise((resolve,reject)=>{
  let done=false,frame:number|null=null;
  const finish=(error?:Error)=>{if(done)return;done=true;clearTimeout(timer);signal.removeEventListener("abort",abort);if(frame!==null)video.cancelVideoFrameCallback(frame);video.removeEventListener("error",failed);video.removeEventListener("ended",failed);video.pause();error?reject(error):resolve()};
  const abort=()=>finish(abortError()),failed=()=>finish(Error("The encoded video ended before its final frames could be verified."));
  const timer=setTimeout(()=>finish(Error("Could not verify the final video frames. No incomplete video was downloaded.")),timeoutMs);
  const observe=()=>{frame=video.requestVideoFrameCallback((_,metadata)=>{if(done)return;if(!video.seeking&&video.currentTime>=minimum&&metadata.mediaTime>=minimum)finish();else observe()})};
  signal.addEventListener("abort",abort,{once:true});video.addEventListener("error",failed);video.addEventListener("ended",failed);video.muted=true;
  try{video.currentTime=target;observe();void video.play().catch(failed)}catch{failed()}
  if(signal.aborted)abort();
 });
}
async function verifyVideo(blob:Blob,context:AudioContext,expected:number,segments:readonly Segment[],signal:AbortSignal){
 const url=URL.createObjectURL(blob),video=document.createElement("video");video.preload="metadata";video.playsInline=true;
 try{
  await new Promise<void>((resolve,reject)=>{
   const finish=(error?:Error)=>{clearTimeout(timer);signal.removeEventListener("abort",abort);video.onloadedmetadata=video.onerror=null;error?reject(error):resolve()};
   const abort=()=>finish(abortError()),timer=window.setTimeout(()=>finish(Error("Could not verify the encoded video.")),8000);
   signal.addEventListener("abort",abort,{once:true});video.onloadedmetadata=()=>finish();video.onerror=()=>finish(Error("Encoded video could not be opened."));video.src=url;
  });
  check(signal);if(!video.videoWidth||!video.videoHeight||Number.isFinite(video.duration)&&video.duration<expected-.75)throw Error("The encoded video is incomplete.");
  await verifyHudHudVideoTail(video,expected,signal);check(signal);
  // Fail closed if this browser cannot demux the recorded audio. Safari can otherwise produce silent files.
  const decoded=await awaitHudHudExportStep(blob.arrayBuffer().then(data=>context.decodeAudioData(data).catch(()=>null)),signal,15000,"Narration verification timed out. No unverified video was downloaded.");
  if(!decoded||decoded.duration<expected-1||!hasAudibleSamples(decoded))throw Error("This browser could not verify narration in the exported file. No silent video was downloaded.");
  if(!hudHudExportNarrationCoverage(decoded,segments))throw Error("The exported video may be missing narration. No incomplete video was downloaded.");
 }finally{video.removeAttribute("src");video.load();URL.revokeObjectURL(url)}
}
export async function exportHudHudVideo(scenes:readonly Scene[],entries:readonly HudHudTrackEntry[],photos:readonly Photo[],signal:AbortSignal,report:(message:string)=>void,confirmOmissions?:(message:string)=>boolean){
 check(signal);const segments=hudHudExportPlan(scenes,entries,photos);
 const canvas=document.createElement("canvas");canvas.width=1280;canvas.height=720;
 const ctx=canvas.getContext("2d");
 if(!ctx||typeof canvas.captureStream!=="function"||typeof MediaRecorder==="undefined"||typeof MediaRecorder.isTypeSupported!=="function"||typeof AudioContext==="undefined")throw Error("Video export is not supported in this browser.");
 const mime=["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4;codecs=avc1,mp4a.40.2","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(type=>MediaRecorder.isTypeSupported(type));
 if(!mime)throw Error("No compatible video encoder is available.");
 const context=new AudioContext();let stream:MediaStream|null=null,recorder:MediaRecorder|null=null,frame=0,stopRender:(()=>void)|null=null;
 const sources:AudioBufferSourceNode[]=[];let total=0;
 try{
  await awaitHudHudExportStep(context.resume(),signal,10000,"Audio processing could not start. Please retry the export.");check(signal);
  const omitted=await prepareHudHudExportVisuals(segments,signal,loadImage,report,confirmOmissions);
  for(let index=0;index<segments.length;index++){
   const segment=segments[index];report("Preparing narration "+(index+1)+" / "+segments.length+"…");check(signal);
   if(segment.text){
    const data=await fetchHudHudNarration(segment.text,signal);
    segment.audio=await awaitHudHudExportStep(context.decodeAudioData(data),signal,15000,"Narration decoding timed out. Please retry the export.");check(signal);
    if(!hasAudibleSamples(segment.audio))throw Error("Narration audio is empty.");
    segment.duration=segment.audio.duration;
   }else segment.duration=1.5;
   total+=segment.duration;if(total>180)throw Error("Video export is limited to three minutes.");
  }
  check(signal);await awaitHudHudExportStep(context.resume(),signal,10000,"Audio processing could not resume. Please retry the export.");if(context.state!=="running")throw Error("Audio processing is unavailable.");
  report("Rendering video"+(omitted?" · "+omitted+" restricted/unavailable media replaced by text cards":"")+"…");
  const destination=context.createMediaStreamDestination(),canvasStream=canvas.captureStream(30);
  stream=new MediaStream([...canvasStream.getVideoTracks(),...destination.stream.getAudioTracks()]);
  if(!stream.getAudioTracks().length||!stream.getVideoTracks().length)throw Error("Unable to create both audio and video tracks.");
  recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2_500_000,audioBitsPerSecond:128_000});
  const active=recorder,chunks:Blob[]=[];
  const encoded=new Promise<Blob>((resolve,reject)=>{
   active.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   active.onerror=()=>reject(Error("Video encoding failed."));
   active.onstop=()=>resolve(new Blob(chunks,{type:(active.mimeType||mime).split(";")[0]}));
  });
  void encoded.catch(()=>{}); // cleanup also handles errors before the render race is installed
  paint(ctx,segments[0],segments[0].visuals[0],0,segments.length);
  active.start(250);const start=context.currentTime+EXPORT_NARRATION_LEAD_SECONDS;let offset=0;
  for(const segment of segments){
   if(segment.audio){const source=context.createBufferSource();source.buffer=segment.audio;source.connect(destination);source.start(start+offset);sources.push(source)}
   offset+=segment.duration;
  }
  const rendered=new Promise<void>((resolve,reject)=>{
   let last=-1,lastDraw=-100,done=false;
   const clockStalled=createHudHudExportClock(context.currentTime,performance.now());
   const clockGuard=window.setInterval(()=>{
    if(signal.aborted||document.hidden){finish(abortError());return}
    if(context.state!=="running"||clockStalled(context.currentTime,performance.now()))finish(Error("Video rendering stopped advancing. Please retry while this page is open."));
   },500);
   const finish=(error?:Error)=>{if(done)return;done=true;clearTimeout(timeout);clearInterval(clockGuard);signal.removeEventListener("abort",abort);cancelAnimationFrame(frame);error?reject(error):resolve()};
   stopRender=()=>finish(abortError());
   const abort=()=>finish(abortError());
   const timeout=window.setTimeout(()=>finish(Error("Video encoding timed out.")),(total+8)*1000);
   signal.addEventListener("abort",abort,{once:true});
   const tick=(now:number)=>{
    if(signal.aborted||document.hidden){finish(abortError());return}
    if(context.state!=="running"){finish(Error("Audio processing was interrupted."));return}
    const elapsed=Math.max(0,context.currentTime-start);
    if(elapsed>=total+.15){finish();return}
    let local=Math.min(elapsed,Math.max(0,total-.001)),index=0;
    while(index<segments.length-1&&local>=segments[index].duration){local-=segments[index].duration;index++}
    const segment=segments[index],vi=Math.min(segment.visuals.length-1,Math.floor(local/Math.max(.001,segment.duration)*segment.visuals.length));
    if(now-lastDraw>=30){paint(ctx,segment,segment.visuals[vi],index,segments.length);lastDraw=now}
    const percent=Math.min(99,Math.floor(elapsed/total*100));
    if(percent!==last){last=percent;report("Rendering "+percent+"%"+(omitted?" · "+omitted+" media substitutions":""))}
    frame=requestAnimationFrame(tick);
   };frame=requestAnimationFrame(tick);
  });
  await Promise.race([rendered,encoded.then(()=>{throw Error("Video encoder stopped early.")})]);check(signal);
  if(active.state!=="recording")throw Error("Video encoding was interrupted.");
  active.stop();const blob=await awaitHudHudExportStep(encoded,signal,10000,"Video encoder did not finish. Please retry the export.");check(signal);if(!blob.size)throw Error("Video encoding produced an empty file.");
  report("Verifying video and narration…");await verifyVideo(blob,context,total,segments,signal);check(signal);
  return {blob,omitted,extension:blob.type==="video/mp4"?"mp4":"webm"};
 }finally{
  (stopRender as (()=>void)|null)?.();cancelAnimationFrame(frame);for(const source of sources){try{source.stop()}catch{}source.disconnect()}
  if(recorder&&recorder.state!=="inactive")recorder.stop();
  stream?.getTracks().forEach(track=>track.stop());
  await awaitHudHudExportStep(context.close(),new AbortController().signal,3000,"Audio cleanup timed out.").catch(()=>{});
  for(const segment of segments)for(const visual of segment.visuals)visual.image?.removeAttribute("src");
 }
}
