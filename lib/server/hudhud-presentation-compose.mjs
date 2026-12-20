import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,readFile,stat,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,isAbsolute} from 'node:path';
import {hudHudNarrationMatches} from './hudhud-narration-verification.mjs';
const execute=promisify(execFile), FPS=24, RATE=24000, SAMPLES_PER_FRAME=RATE/FPS;
const MAX_INPUT=32*1024*1024, MAX_OUTPUT=64*1024*1024;
const formats=Object.freeze({landscape:[1280,720],story:[720,1280],square:[720,720]});
const options={timeout:120000,maxBuffer:128*1024,windowsHide:true};
const audible=(pcm,from=0,to=pcm.length/2)=>{let sum=0,n=0;for(let i=Math.max(0,from);i<Math.min(to,pcm.length/2);i++){const v=pcm.readInt16LE(i*2);sum+=v*v;n++;}return n>0&&sum/n>100;};
function pngAllowed(b){
 if(!Buffer.isBuffer(b)||b.length<33||b.length>8*1024*1024||b.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||b.readUInt32BE(8)!==13||b.toString('ascii',12,16)!=='IHDR')return false;
 const w=b.readUInt32BE(16),h=b.readUInt32BE(20);return w>0&&h>0&&w<=4096&&h<=4096&&w*h<=12000000;
}
const clipAllowed=b=>Buffer.isBuffer(b)&&b.length>=16&&b.length<=8*1024*1024&&b.toString('ascii',4,8)==='ftyp';
const movInput=['-protocol_whitelist','file,pipe','-enable_drefs','0','-use_absolute_path','0','-f','mov'];
// Like the Stories pilot, accept only a normalized local clip, not a provider URL.
async function verifyClip(path,frames,ffprobe,exec){
 for(const count of [false,true]){
  const {stdout,stderr}=await exec(ffprobe,['-v','error',...movInput,'-threads','1',...(count?['-count_frames']:[]),'-show_entries','stream=codec_type,codec_name,width,height,duration,start_time,avg_frame_rate,r_frame_rate,nb_read_frames','-of','json',path],{...options,timeout:15000});
  const streams=JSON.parse(stdout).streams,v=streams?.[0];
  if(stderr.trim()||streams?.length!==1||v?.codec_type!=='video'||v.codec_name!=='h264'||!Number.isInteger(v.width)||!Number.isInteger(v.height)||v.width<16||v.height<16||v.width>1920||v.height>1920||v.avg_frame_rate!=='24/1'||v.r_frame_rate!=='24/1'||!Number.isFinite(Number(v.start_time))||Math.abs(Number(v.start_time))>.001||!Number.isFinite(Number(v.duration))||Math.abs(Number(v.duration)-frames/FPS)>.002||(count&&Number(v.nb_read_frames)!==frames))throw Error('invalid-presentation-clip');
 }
}
// Only trusted, rights-approved normalized PNG or silent H.264 MP4 + mono signed 16-bit 24 kHz PCM.
// No browser routes, network fetches, provider calls, caller paths or shell commands.
// Offline worker slice: ordered stills and normalized clips with explicit frame durations.
// Transitions, attribution, ingestion and durable job/storage are separate.
export async function composeHudHudStillPresentation(scenes,{format='landscape',ffmpeg,ffprobe,signal}={}){
 const check=()=>{if(signal?.aborted)throw Error('presentation-composition-cancelled');};
 check();
 // Wait for the actual subprocess to close before deleting its temporary files.
 const exec=async(command,args,opts)=>{
  check();const pending=execute(command,args,{...opts,signal,killSignal:'SIGKILL'});
  const closed=new Promise(resolve=>pending.child.once('close',resolve));
  try{return await pending;}finally{await closed;}
 };
 if(!Object.hasOwn(formats,format)||typeof ffmpeg!=='string'||!isAbsolute(ffmpeg)||typeof ffprobe!=='string'||!isAbsolute(ffprobe))throw Error('presentation-worker-unavailable');
 if(!Array.isArray(scenes)||scenes.length<1||scenes.length>12)throw Error('invalid-presentation-input');
 let totalBytes=0,totalFrames=0,totalSlides=0,totalClips=0;const segments=scenes.map(s=>{
  if(!Buffer.isBuffer(s?.pcm)||s.pcm.length%2||s.pcm.length<12000||s.pcm.length>RATE*2*30||!audible(s.pcm))throw Error('invalid-presentation-input');
  const frames=Math.ceil(s.pcm.length/2/SAMPLES_PER_FRAME);
  if(s.slides!==undefined&&s.png!==undefined)throw Error('invalid-presentation-input');
  const slides=s.slides===undefined?[{png:s.png,frames}]:s.slides;
  if(!Array.isArray(slides)||!slides.length||slides.length>45||slides.some(v=>!(v?.mp4===undefined?pngAllowed(v?.png):v.png===undefined&&clipAllowed(v.mp4))||!Number.isSafeInteger(v.frames)||v.frames<1||v.frames>frames)||slides.reduce((n,v)=>n+v.frames,0)!==frames)throw Error('invalid-presentation-input');
  totalSlides+=slides.length;totalClips+=slides.filter(v=>v.mp4!==undefined).length;totalBytes+=s.pcm.length+slides.reduce((n,v)=>n+(v.mp4??v.png).length,0);totalFrames+=frames;
  return {slides,pcm:s.pcm,frames};
 });
 if(totalBytes>MAX_INPUT||totalFrames>180*FPS||totalSlides>45||totalClips>12)throw Error('invalid-presentation-input');
 // Copy the bounded approved inputs before the first await; callers may reuse their buffers.
 const snapshot=segments.map(s=>({frames:s.frames,pcm:Buffer.from(s.pcm),slides:s.slides.map(v=>v.mp4===undefined?{png:Buffer.from(v.png),frames:v.frames}:{mp4:Buffer.from(v.mp4),frames:v.frames})}));
 const [w,h]=formats[format],seconds=totalFrames/FPS,dir=await mkdtemp(join(tmpdir(),'hudhud-export-'));
 let result;
 try{
  check();
  const args=['-nostdin','-v','error','-xerror','-filter_complex_threads','1'],filters=[],links=[];
  let input=0;
  for(let i=0;i<snapshot.length;i++){
   const s=snapshot[i],audio=join(dir,`voice-${i}.pcm`),visuals=[];
   for(let j=0;j<s.slides.length;j++){
    const slide=s.slides[j],clip=slide.mp4!==undefined,image=join(dir,`slide-${i}-${j}.${clip?'mp4':'png'}`),label=s.slides.length===1?`v${i}`:`v${i}_${j}`;
    check();await writeFile(image,clip?slide.mp4:slide.png,{mode:0o600,flag:'wx'});
    if(clip){await verifyClip(image,slide.frames,ffprobe,exec);args.push(...movInput,'-threads','1','-i',image);}
    else args.push('-protocol_whitelist','file,pipe','-loop','1','-framerate',String(FPS),'-f','image2','-c:v','png','-threads','1','-i',image);
    filters.push(`[${input++}:v:0]scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p,trim=end_frame=${slide.frames},setpts=N/(${FPS}*TB)[${label}]`);visuals.push(`[${label}]`);
   }
   if(visuals.length>1)filters.push(`${visuals.join('')}concat=n=${visuals.length}:v=1:a=0,setpts=N/(${FPS}*TB)[v${i}]`);
   check();await writeFile(audio,s.pcm,{mode:0o600,flag:'wx'});
   args.push('-protocol_whitelist','file,pipe','-f','s16le','-ar',String(RATE),'-ac','1','-i',audio);
   filters.push(`[${input++}:a:0]apad=whole_len=${s.frames*SAMPLES_PER_FRAME},atrim=end_sample=${s.frames*SAMPLES_PER_FRAME},asetpts=N/SR/TB[a${i}]`);links.push(`[v${i}][a${i}]`);
  }
  filters.push(`${links.join('')}concat=n=${snapshot.length}:v=1:a=1[v][a]`);
  const out=join(dir,'presentation.mp4'),decoded=join(dir,'verify.pcm');
  await exec(ffmpeg,[...args,'-filter_complex',filters.join(';'),'-map','[v]','-map','[a]','-map_metadata','-1','-map_chapters','-1','-c:v','libx264','-pix_fmt','yuv420p','-r',String(FPS),'-fps_mode','cfr','-threads','2','-preset','fast','-crf','23','-c:a','aac','-b:a','96k','-ar',String(RATE),'-ac','1','-t',String(seconds),'-movflags','+faststart','-fs',String(MAX_OUTPUT),'-f','mp4','-n',out],options);
  const {stdout,stderr}=await exec(ffprobe,['-v','error','-count_frames','-protocol_whitelist','file,pipe','-f','mov','-show_entries','stream=codec_type,codec_name,width,height,nb_read_frames,duration:format=duration','-of','json',out],options);
  const info=JSON.parse(stdout),v=info.streams?.find(x=>x.codec_type==='video'),a=info.streams?.find(x=>x.codec_type==='audio'),size=(await stat(out)).size;
  if(stderr.trim()||info.streams?.length!==2||v?.codec_name!=='h264'||a?.codec_name!=='aac'||v.width!==w||v.height!==h||Number(v.nb_read_frames)!==totalFrames||!Number.isFinite(Number(info.format?.duration))||Math.abs(Number(info.format.duration)-seconds)>.12||size<16||size>=MAX_OUTPUT)throw Error('invalid-presentation-output');
  await exec(ffmpeg,['-nostdin','-v','error','-xerror','-protocol_whitelist','file,pipe','-f','mov','-i',out,'-map','0:a:0','-ac','1','-ar',String(RATE),'-f','s16le','-n',decoded],options);
  const actual=await readFile(decoded);if(actual.length/2<totalFrames*SAMPLES_PER_FRAME-2400)throw Error('missing-presentation-narration');
  let offset=0;for(const s of snapshot){
   if(!hudHudNarrationMatches(s.pcm,actual,offset))throw Error('missing-presentation-narration');
   const count=s.pcm.length/2;for(let i=0;i<count;i+=6000){const end=Math.min(count,i+6000);if(audible(s.pcm,i,end)&&!audible(actual,offset+i,offset+end))throw Error('missing-presentation-narration');}
   offset+=s.frames*SAMPLES_PER_FRAME;
  }
  check();result={bytes:await readFile(out,{signal}),mediaType:'video/mp4',width:w,height:h,seconds,frames:totalFrames};
 }catch{check();throw Error('presentation-composition-failed');}finally{await rm(dir,{recursive:true,force:true});}
 check();return result;
}
