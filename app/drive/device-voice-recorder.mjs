/** Device-only MediaRecorder lifecycle. No upload, storage or AI side effects.
 * All callbacks are scoped to a single attempt; a late permission grant is closed. */
export const VOICE_MAX_MS=120000;
export const VOICE_MAX_BYTES=16*1024*1024;
/** Bound retained device recordings by both count and aggregate bytes. */
export function canKeepDeviceRecording(existingSizes,nextBytes){
 const valid=n=>Number.isSafeInteger(n)&&n>0&&n<=VOICE_MAX_BYTES;
 return valid(nextBytes)&&existingSizes.length<30&&existingSizes.every(valid)&&existingSizes.reduce((total,n)=>total+n,nextBytes)<=50*1024*1024;
}
export function voiceFileExtension(type){
 const mime=String(type||"").split(";")[0].trim().toLowerCase();
 return ({"audio/mp4":"m4a","audio/x-m4a":"m4a","audio/webm":"webm","audio/ogg":"ogg","audio/wav":"wav","audio/x-wav":"wav","audio/aac":"aac"})[mime]??null;
}
// A browser permission prompt cannot be canceled programmatically. Serialize
// pending requests across tool unmount/remount as well as within one controller.
let pendingDeviceMicRequest=null;
export function createDeviceVoiceRecorder({requestStream,makeRecorder,onState,onTake,
 now=Date.now,schedule=(fn,ms)=>setTimeout(fn,ms),unschedule=id=>clearTimeout(id),
 makeBlob=(chunks,type)=>new Blob(chunks,{type})}){
 let attempt=null,disposed=false,phase="idle";
 const current=a=>!disposed&&attempt===a;
 function publish(next,seconds=0,error=""){phase=next;if(!disposed)onState({phase:next,seconds,error});}
 function seconds(a){return a.started===null?0:Math.floor(Math.max(0,Math.min(VOICE_MAX_MS,now()-a.started))/1000)}
 function release(stream){try{for(const track of stream?.getTracks()??[]){try{track.stop()}catch{}}}catch{}}
 function clearTimer(a){if(a.timer!==null){unschedule(a.timer);a.timer=null}}
 function cleanup(a){
  if(!a)return;
  clearTimer(a);
  const rec=a.rec;
  if(rec){
   rec.ondataavailable=null;rec.onstop=null;rec.onerror=null;
   try{if(rec.state!=="inactive")rec.stop()}catch{}
  }
  release(a.stream);a.stream=null;a.rec=null;a.chunks.length=0;
 }
 function fail(a,message){
  if(!current(a))return;
  const elapsed=seconds(a);attempt=null;cleanup(a);publish("error",elapsed,message);
 }
 function finish(a){
  if(!current(a))return;
  const type=a.rec?.mimeType||a.chunks.find(chunk=>chunk.type)?.type||"";
  const extension=voiceFileExtension(type);
  if(!a.bytes||!extension){fail(a,"No supported audio recording was captured. Try again.");return}
  let blob;
  try{blob=makeBlob(a.chunks,type)}catch{fail(a,"Could not prepare the recording.");return}
  if(!blob.size||blob.size>VOICE_MAX_BYTES){fail(a,"The recording was empty or exceeded the size limit.");return}
  const elapsed=seconds(a);attempt=null;cleanup(a);publish("ready",elapsed);
  if(!disposed)onTake({blob,extension,seconds:elapsed});
 }
 function stop(){
  const a=attempt;if(!a?.rec||!current(a)||phase==="finishing")return;
  clearTimer(a);publish("finishing",seconds(a));
  try{
   if(a.rec.state!=="inactive")a.rec.stop();
   // The stop event delivers final bytes. Close the mic immediately, even
   // if the browser delays that event; timeout fails without a fake file.
   release(a.stream);a.stream=null;
   if(current(a))a.timer=schedule(()=>fail(a,"Recording could not be finalized. Try again."),5000);
  }catch{fail(a,"Could not stop the recording.")}
 }
 function tick(a){
  if(!current(a))return;
  const remaining=VOICE_MAX_MS-Math.max(0,now()-a.started);
  if(remaining<=0){stop();return}
  publish(phase,seconds(a));a.timer=schedule(()=>tick(a),Math.min(1000,remaining));
 }
 async function start(){
  if(disposed||attempt||phase==="ready")return false;
  if(pendingDeviceMicRequest){publish("error",0,"A previous microphone request is still pending. Respond to the browser permission prompt, then try again.");return false;}
  const permissionLease={};pendingDeviceMicRequest=permissionLease;
  const a={stream:null,rec:null,chunks:[],bytes:0,started:null,timer:null};
  attempt=a;publish("requesting");
  try{
   const stream=await requestStream();
   if(!current(a)){release(stream);return false}
   a.stream=stream;
   const rec=makeRecorder(stream);a.rec=rec;
   rec.ondataavailable=event=>{
    if(!current(a)||!event.data?.size)return;
    if(a.bytes+event.data.size>VOICE_MAX_BYTES){fail(a,"Recording exceeded 16 MB and was discarded.");return}
    a.bytes+=event.data.size;a.chunks.push(event.data);
   };
   rec.onstop=()=>finish(a);
   rec.onerror=()=>fail(a,"Recording was interrupted. Try again.");
   a.started=now();rec.start(1000);
   if(!current(a))return false;
   publish("recording");tick(a);return true;
  }catch{if(current(a))fail(a,"Microphone permission was denied or audio recording is unavailable.");return false}
  finally{if(pendingDeviceMicRequest===permissionLease)pendingDeviceMicRequest=null;}
 }
 function pause(){
  const a=attempt;if(!a?.rec||phase!=="recording"||!current(a))return;
  try{a.rec.pause();publish("paused",seconds(a))}catch{fail(a,"Could not pause the recording.")}
 }
 function resume(){
  const a=attempt;if(!a?.rec||phase!=="paused"||!current(a))return;
  try{a.rec.resume();publish("recording",seconds(a))}catch{fail(a,"Could not resume the recording.")}
 }
 function cancel(){
  if(disposed)return;const a=attempt;attempt=null;cleanup(a);publish("idle");
 }
 function dispose(){if(disposed)return;disposed=true;const a=attempt;attempt=null;cleanup(a)}
 return {start,stop,pause,resume,cancel,dispose};
}
