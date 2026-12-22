import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
const exec=promisify(execFile);
const PIXELS=64*36,MAX_FRAMES=240,MAX_BYTES=32*1024*1024;
const hash=b=>createHash('sha256').update(b).digest('hex');
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const token=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(s);

// Trusted isolated offline worker only. Technical measurements are not proof of
// identity, action, story meaning, rights or consent. No external provider call.
export async function inspectBestCutTake(take,binding,{ffmpeg,ffprobe}={}){
 if(!isAbsolute(ffmpeg??'')||!isAbsolute(ffprobe??''))throw Error('quality-worker-unavailable');
 if(!token(binding?.ownerId)||!token(binding?.jobId)||!int(binding?.revision,1,Number.MAX_SAFE_INTEGER)||!token(take?.id)||take.ownerId!==binding.ownerId||take.jobId!==binding.jobId||take.revision!==binding.revision||!Buffer.isBuffer(take.bytes)||!int(take.bytes.length,16,MAX_BYTES)||!int(take.frames,1,MAX_FRAMES))throw Error('invalid-quality-binding');
 const bytes=Buffer.from(take.bytes),sha256=hash(bytes),frames=take.frames,id=take.id;
 if(sha256!==take.sha256)throw Error('invalid-quality-binding');
 const dir=await mkdtemp(join(tmpdir(),'stories-quality-'));
 try{
  const path=join(dir,'take.mp4');await writeFile(path,bytes,{mode:0o600,flag:'wx'});
  const probe=async(args)=>{
   const {stdout,stderr}=await exec(ffprobe,['-v','error','-protocol_whitelist','file,pipe','-f','mov',...args,'-of','json',path],{timeout:30000,maxBuffer:128*1024});
   if(stderr.trim())throw Error('decode');return JSON.parse(stdout);
  };
  const meta=await probe(['-show_entries','stream=codec_type,width,height,duration,r_frame_rate']);
  const v=meta.streams?.[0];
  if(meta.streams?.length!==1||v?.codec_type!=='video'||!int(v.width,240,1920)||!int(v.height,240,1920)||v.r_frame_rate!=='24/1'||!Number.isFinite(Number(v.duration))||Math.abs(Number(v.duration)-frames/24)>0.05)throw Error('metadata');
  const decoded=await probe(['-select_streams','v:0','-show_frames','-show_entries','frame=best_effort_timestamp_time']);
  if(decoded.frames?.length!==frames||decoded.frames.some((f,i)=>!Number.isFinite(Number(f.best_effort_timestamp_time))||Math.abs(Number(f.best_effort_timestamp_time)-Number(decoded.frames[0].best_effort_timestamp_time)-i/24)>0.001))throw Error('timing');
  const {stdout:raw,stderr}=await exec(ffmpeg,['-nostdin','-v','error','-xerror','-threads','2','-filter_threads','1','-protocol_whitelist','file,pipe','-f','mov','-i',path,'-map','0:v:0','-an','-sn','-dn','-vf','scale=64:36:flags=area,format=gray','-fps_mode','passthrough','-frames:v',String(frames+1),'-f','rawvideo','-pix_fmt','gray','pipe:1'],{encoding:'buffer',timeout:30000,maxBuffer:(MAX_FRAMES+1)*PIXELS+4096});
  if(stderr.length||raw.length!==frames*PIXELS)throw Error('decode');
  const observations=[];
  for(let i=0;i<frames;i++){
   const off=i*PIXELS;let sum=0,dark=0,delta=0;
   for(let j=0;j<PIXELS;j++){
    const p=raw[off+j];sum+=p;dark+=Number(p<=12);
    if(i)delta+=Math.abs(p-raw[off-PIXELS+j]);
   }
   observations.push(Object.freeze({mean:sum/PIXELS,dark:dark/PIXELS,delta:i?delta/PIXELS:null}));
  }
  return Object.freeze({version:'decoded-gray-v1',takeId:id,sha256,frames,observations:Object.freeze(observations)});
 }catch{throw Error('best-cut-quality-decode-failed')}
 finally{await rm(dir,{recursive:true,force:true})}
}

// A trusted semantic evaluator must supply the beat, range, entry/exit, original
// quality and explicit visibility/motion expectations. Never infer story from luma.
export function scoreBestCutRange(evidence,candidate,{visible,motion}={}){
 if(evidence?.version!=='decoded-gray-v1'||candidate?.takeId!==evidence.takeId||candidate.sha256!==evidence.sha256||!int(candidate.start,0,evidence.frames-1)||!int(candidate.end,candidate.start+1,evidence.frames)||!int(candidate.quality,0,100)||typeof visible!=='boolean'||typeof motion!=='boolean'||evidence.observations?.length!==evidence.frames)throw Error('invalid-quality-range');
 const frames=evidence.observations.slice(candidate.start,candidate.end);
 const pairs=frames.slice(1);
 if(motion&&pairs.length===0)throw Error('insufficient-motion-evidence');
 const darkFraction=frames.filter(f=>f.dark>=0.98).length/frames.length;
 const nearStaticFraction=pairs.length?pairs.filter(f=>f.delta<1).length/pairs.length:0;
 const abruptLumaFraction=pairs.length?pairs.filter((f,i)=>Math.abs(f.mean-frames[i].mean)>45).length/pairs.length:0;
 // Conservative defect screen only, with explicit scene expectations. A static
 // portrait or intentional dark scene is not automatically a failed shot.
 const rejected=(visible&&darkFraction>0.25)||(motion&&nearStaticFraction>0.9);
 const quality=Math.max(0,Math.round(candidate.quality*(1-(visible?darkFraction:0)*0.6-(motion?nearStaticFraction:0)*0.25)));
 return Object.freeze({candidate:Object.freeze({...candidate,quality}),rejected,metrics:Object.freeze({darkFraction,nearStaticFraction,abruptLumaFraction})});
}
