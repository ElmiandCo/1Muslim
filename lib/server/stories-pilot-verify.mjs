import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {isAbsolute,join} from 'node:path';
const exec=promisify(execFile),maxBytes=32*1024*1024;
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

// Trusted, isolated offline worker configuration only, never a request parameter.
// Validates actual decoded H.264 frames, not identity, motion quality or sandbox isolation.
export function createStoriesPilotVideoVerifier({ffprobe}={}){
 if(typeof ffprobe!=='string'||!isAbsolute(ffprobe))throw Error('video-verifier-unavailable');
 return async ({bytes,seconds,sha256}={})=>{
  const rejected=()=>({kind:'rejected'});
  if(!Buffer.isBuffer(bytes)||bytes.length<16||bytes.length>maxBytes||!Number.isInteger(seconds)||seconds<2||seconds>10||!/^[a-f0-9]{64}$/.test(sha256??''))return rejected();
  const invalid=()=>digest(bytes)===sha256?{kind:'invalid',sha256}:rejected();
  const snapshot=Buffer.from(bytes);
  if(digest(snapshot)!==sha256||snapshot.subarray(4,8).toString()!=='ftyp')return rejected();
  let dir;
  try{
   dir=await mkdtemp(join(tmpdir(),'stories-verify-'));
   const path=join(dir,'shot.mp4');
   await writeFile(path,snapshot,{mode:0o600,flag:'wx'});
   const probe=async count=>{
    const {stdout,stderr}=await exec(ffprobe,['-v','error',...(count?['-count_frames']:[]),'-protocol_whitelist','file,pipe','-f','mov','-show_entries','stream=codec_type,codec_name,width,height,duration,nb_read_frames:format=duration','-of','json',path],{timeout:90000,maxBuffer:128*1024,windowsHide:true});
    if(stderr.trim())throw Error('decode-error');
    const info=JSON.parse(stdout),videos=info.streams?.filter(s=>s.codec_type==='video'),video=videos?.[0];
    const duration=Number(video?.duration),containerDuration=Number(info.format?.duration);
    if(videos?.length!==1||video.codec_name!=='h264'||![duration,containerDuration].every(d=>Number.isFinite(d)&&Math.abs(d-seconds)<=0.12)||![video.width,video.height].every(d=>Number.isInteger(d)&&d>=240&&d<=1920))return null;
    return video;
   };
   // Only successful probe results proving invalid media permit a terminal rejection.
   // Tool errors, timeouts, missing counts and mutated bytes remain unresolved.
   if(!await probe(false))return invalid();
   const video=await probe(true);if(!video)return invalid();
   const rawFrames=video.nb_read_frames;
   if(typeof rawFrames!=='number'&&!(typeof rawFrames==='string'&&/^(0|[1-9][0-9]*)$/.test(rawFrames)))return rejected();
   const frames=Number(rawFrames);
   if(!Number.isSafeInteger(frames)||frames<0||digest(bytes)!==sha256)return rejected();
   if(frames<seconds*12)return invalid();
   return {kind:'verified',sha256};
  }catch{return rejected();}
  finally{if(dir)await rm(dir,{recursive:true,force:true});}
 };
}
