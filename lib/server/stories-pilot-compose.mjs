import {validateBestCut} from './stories-pilot-best-cut.mjs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,readFile,stat,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,isAbsolute} from 'node:path';
const exec=promisify(execFile);
const MAX_BYTES=32*1024*1024;
const options={timeout:90000,maxBuffer:128*1024,windowsHide:true};

// Offline worker only. Executable paths must come from trusted worker configuration.
// No caller-supplied paths, URLs, filter graphs, or shell. Silent pilot, not voice/lip-sync.
export async function composeStoriesPilot(clips,{ffmpeg,ffprobe}={}){
 if(typeof ffmpeg!=='string'||!isAbsolute(ffmpeg)||typeof ffprobe!=='string'||!isAbsolute(ffprobe))throw new Error('composition-worker-unavailable');
 if(!Array.isArray(clips)||clips.length!==2||clips.some(c=>!Number.isInteger(c?.seconds)||c.seconds<2||c.seconds>10||!Buffer.isBuffer(c.bytes)||c.bytes.length<16||c.bytes.length>MAX_BYTES)||clips.reduce((n,c)=>n+c.seconds,0)!==15)throw new Error('invalid-pilot-clips');
 const dir=await mkdtemp(join(tmpdir(),'stories-pilot-'));
 try{
  const paths=clips.map((_,i)=>join(dir,`shot-${i}.mp4`));
  const output=join(dir,'export.mp4');
  const probe=async (path,count=false)=>{
   const {stdout,stderr}=await exec(ffprobe,['-v','error',...(count?['-count_frames']:[]),'-protocol_whitelist','file,pipe','-f','mov','-show_entries','stream=codec_type,codec_name,width,height,duration,nb_read_frames:format=duration','-of','json',path],options);
   if(stderr.trim())throw new Error('invalid-video-decode');
   return JSON.parse(stdout);
  };
  for(let i=0;i<clips.length;i++){
   await writeFile(paths[i],clips[i].bytes,{mode:0o600,flag:'wx'});
   const validateShot=info=>{
    const video=info.streams?.filter(s=>s.codec_type==='video');
    const duration=Number(video?.[0]?.duration);
    if(video?.length!==1||!Number.isFinite(duration)||Math.abs(duration-clips[i].seconds)>0.12||!Number.isInteger(video[0].width)||!Number.isInteger(video[0].height)||video[0].width<240||video[0].height<240||video[0].width>1920||video[0].height>1920)throw new Error('invalid-shot-media');
    return video[0];
   };
   // Reject unsupported metadata before deliberately decoding every frame; still validate the decoded result.
   validateShot(await probe(paths[i]));
   const video=validateShot(await probe(paths[i],true));
   // Pilot quality floor: at least 12 decoded frames per requested second before 24fps normalization.
   const frames=Number(video.nb_read_frames);
   if(!Number.isSafeInteger(frames)||frames<clips[i].seconds*12)throw new Error('invalid-shot-frame-count');
  }
  const normalize=seconds=>`scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=24,format=yuv420p,tpad=stop_mode=clone:stop_duration=0.15,trim=end_frame=${seconds*24},setpts=N/(24*TB)`;
  await exec(ffmpeg,['-nostdin','-v','error','-xerror','-filter_complex_threads','1','-protocol_whitelist','file,pipe','-f','mov','-i',paths[0],'-protocol_whitelist','file,pipe','-f','mov','-i',paths[1],'-filter_complex',`[0:v:0]${normalize(clips[0].seconds)}[a];[1:v:0]${normalize(clips[1].seconds)}[b];[a][b]concat=n=2:v=1:a=0,fps=24,tpad=stop_mode=clone:stop_duration=0.15,trim=end_frame=360,setpts=N/(24*TB)[out]`,'-map','[out]','-an','-map_metadata','-1','-map_chapters','-1','-c:v','libx264','-r','24','-fps_mode','cfr','-threads','2','-preset','fast','-crf','23','-movflags','+faststart','-fs',String(MAX_BYTES),'-f','mp4','-n',output],options);
  const info=await probe(output,true),video=info.streams?.[0],duration=Number(info.format?.duration),size=(await stat(output)).size;
  if(info.streams?.length!==1||video?.codec_name!=='h264'||video.nb_read_frames!=='360'||video.width!==1280||video.height!==720||!Number.isFinite(duration)||Math.abs(duration-15)>0.12||size<16||size>=MAX_BYTES)throw new Error('invalid-pilot-export');
  return {bytes:await readFile(output),mediaType:'video/mp4',seconds:duration,width:1280,height:720,audio:false};
 }catch{
  // Do not expose executable paths, private media, or decoder stderr to users.
  throw new Error('pilot-composition-failed');
 }finally{await rm(dir,{recursive:true,force:true})}
}


// Offline only; never expose this worker to public callers or accept arbitrary
// EDLs from clients. Original fixed 15-second export remains unchanged.
export async function composeStoriesBestCut(takes,binding,decision,{ffmpeg,ffprobe,branded=false}={}){
 if(typeof branded!=='boolean')throw new Error('invalid-best-cut-branding');
 if(typeof ffmpeg!=='string'||!isAbsolute(ffmpeg)||typeof ffprobe!=='string'||!isAbsolute(ffprobe))throw new Error('composition-worker-unavailable');
 // Snapshot private bytes before asynchronous work and recheck their digests.
 if(!Array.isArray(takes)||takes.length<2||takes.length>3||takes.some(t=>!Buffer.isBuffer(t?.bytes)||t.bytes.length>MAX_BYTES))throw new Error('invalid-best-cut-binding');
 const sources=takes.map(t=>({...t,bytes:Buffer.from(t.bytes)}));
 const edl=validateBestCut(sources,binding,decision);
 // Delivery-only bookends: 12 frames each at 24fps, never shorten the story.
 // Keep the existing raw EDL and original 15-second pilot unmodified.
 const brandFrames=branded?12:0,outputFrames=edl.frames+2*brandFrames;
 if(outputFrames>720)throw new Error('best-cut-delivery-duration-limit');
 const dir=await mkdtemp(join(tmpdir(),'stories-best-cut-'));
 try{
  const paths=sources.map((_,i)=>join(dir,'take-'+i+'.mp4')),output=join(dir,'export.mp4');
  const probe=async(path,entries,extra=[])=>{
   const {stdout,stderr}=await exec(ffprobe,['-v','error','-protocol_whitelist','file,pipe','-f','mov',...extra,'-show_entries',entries,'-of','json',path],options);
   if(stderr.trim())throw new Error('invalid-video-decode');
   return JSON.parse(stdout);
  };
  for(let i=0;i<sources.length;i++){
   await writeFile(paths[i],sources[i].bytes,{mode:0o600,flag:'wx'});
   const meta=await probe(paths[i],'stream=codec_type,width,height,duration,r_frame_rate');
   const video=meta.streams?.filter(s=>s.codec_type==='video');
   const v=video?.[0];
   if(video?.length!==1||meta.streams.length!==1||!Number.isInteger(v.width)||!Number.isInteger(v.height)||v.width<240||v.height<240||v.width>1920||v.height>1920||v.r_frame_rate!=='24/1'||!Number.isFinite(Number(v.duration))||Math.abs(Number(v.duration)-sources[i].frames/24)>0.05)throw new Error('invalid-best-cut-source');
   const decoded=await probe(paths[i],'frame=best_effort_timestamp_time',['-select_streams','v:0','-show_frames']);
   if(decoded.frames?.length!==sources[i].frames||decoded.frames.some((f,j)=>!Number.isFinite(Number(f.best_effort_timestamp_time))||Math.abs(Number(f.best_effort_timestamp_time)-Number(decoded.frames[0].best_effort_timestamp_time)-j/24)>0.001))throw new Error('invalid-best-cut-frames');
  }
  const graph=[],args=[];
  for(let i=0;i<paths.length;i++){
   args.push('-protocol_whitelist','file,pipe','-f','mov','-i',paths[i]);
   const indices=edl.segments.flatMap((s,j)=>s.takeId===sources[i].id?[j]:[]);
   if(indices.length>1)graph.push('['+i+':v:0]split='+indices.length+indices.map(j=>'[in'+j+']').join(''));
   for(const j of indices){
    const s=edl.segments[j],input=indices.length===1?'['+i+':v:0]':'[in'+j+']';
    graph.push(input+'trim=start_frame='+s.start+':end_frame='+s.end+',setpts=N/(24*TB),scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[s'+j+']');
   }
  }
  let sequence=edl.segments.map((_,j)=>'[s'+j+']').join('');
  if(branded){
   // First-party fixed wordmark; no external media, user text, arbitrary filter
   // parameters or provider requests. Requires a trusted drawtext-enabled worker.
   const card='color=c=black:s=1280x720:r=24:d=0.5,setsar=1,format=yuv420p,drawtext=font=sans:text=1Muslim.Live:fontsize=80:fontcolor=white:x=(w-tw)/2:y=(h-th)/2';
   graph.push(card+',fade=t=in:s=0:n=11,setpts=N/(24*TB)[brandIntro]');
   graph.push(card+',fade=t=out:s=0:n=11,setpts=N/(24*TB)[brandOutro]');
   sequence='[brandIntro]'+sequence+'[brandOutro]';
  }
  graph.push(sequence+'concat=n='+(edl.segments.length+(branded?2:0))+':v=1:a=0,setpts=N/(24*TB)[out]');
  await exec(ffmpeg,['-nostdin','-v','error','-xerror','-filter_complex_threads','1',...args,'-filter_complex',graph.join(';'),'-map','[out]','-an','-map_metadata','-1','-map_chapters','-1','-c:v','libx264','-r','24','-fps_mode','cfr','-threads','2','-preset','fast','-crf','23','-movflags','+faststart','-fs',String(MAX_BYTES),'-f','mp4','-n',output],options);
  const info=await probe(output,'stream=codec_name,width,height,nb_read_frames:format=duration',['-count_frames']),v=info.streams?.[0],duration=Number(info.format?.duration),size=(await stat(output)).size;
  if(info.streams?.length!==1||v.codec_name!=='h264'||Number(v.nb_read_frames)!==outputFrames||v.width!==1280||v.height!==720||!Number.isFinite(duration)||Math.abs(duration-outputFrames/24)>0.05||size<16||size>=MAX_BYTES)throw new Error('invalid-best-cut-export');
  return {bytes:await readFile(output),mediaType:'video/mp4',seconds:duration,width:1280,height:720,audio:false,decisionHash:edl.decisionHash,...(branded?{branding:Object.freeze({version:'1muslim-live-fade-v1',introFrames:brandFrames,outroFrames:brandFrames,contentStartFrame:brandFrames,contentEndFrame:brandFrames+edl.frames,frames:outputFrames})}:{})};
 }catch{throw new Error('best-cut-composition-failed')}
 finally{await rm(dir,{recursive:true,force:true})}
}
