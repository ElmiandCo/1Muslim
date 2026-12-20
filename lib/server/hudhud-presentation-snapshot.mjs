import {createHash} from 'node:crypto';
import {composeHudHudStillPresentation} from './hudhud-presentation-compose.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
const evidence=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const formats=new Set(['landscape','story','square']);
// Trusted server input only. Evidence IDs must be resolved and authorized before calling.
// Copy normalized bytes before hashing; never take a digest or evidence assertion from browser JSON.
function seal(format,scenes){
 if(!formats.has(format)||!Array.isArray(scenes)||scenes.length<1||scenes.length>12)throw Error('invalid-approved-snapshot');
 let bytes=0,frames=0,slides=0,clips=0;
 const entries=[];
 const normalized=scenes.map(s=>{
  if(!evidence(s?.narrationEvidenceId)||!Buffer.isBuffer(s.pcm)||s.pcm.length%2||s.pcm.length<12000||s.pcm.length>1440000||!Array.isArray(s.slides)||!s.slides.length||s.slides.length>45)throw Error('invalid-approved-snapshot');
  const count=Math.ceil(s.pcm.length/2000);bytes+=s.pcm.length;frames+=count;
  if(bytes>32*1024*1024||frames>4320)throw Error('invalid-approved-snapshot');
  const pcm=Buffer.from(s.pcm),entry={narrationEvidenceId:s.narrationEvidenceId,pcmSha256:digest(pcm),frames:count,slides:[]};
  let sum=0;
  const visual=s.slides.map(v=>{
   const clip=v?.mp4!==undefined,media=clip?v.mp4:v?.png;
   if(!evidence(v?.visualEvidenceId)||!Buffer.isBuffer(media)||media.length<16||media.length>8*1024*1024||(clip&&v.png!==undefined)||!Number.isSafeInteger(v.frames)||v.frames<1||v.frames>count)throw Error('invalid-approved-snapshot');
   bytes+=media.length;slides++;if(clip)clips++;sum+=v.frames;
   if(bytes>32*1024*1024||slides>45||clips>12||sum>count)throw Error('invalid-approved-snapshot');
   const copy=Buffer.from(media);
   entry.slides.push({visualEvidenceId:v.visualEvidenceId,kind:clip?'mp4':'png',frames:v.frames,sha256:digest(copy)});
   return clip?{mp4:copy,frames:v.frames}:{png:copy,frames:v.frames};
  });
  if(sum!==count)throw Error('invalid-approved-snapshot');
  entries.push(entry);return {pcm,slides:visual};
 });
 const snapshotSha256=digest(JSON.stringify({version:1,format,scenes:entries}));
 return {snapshotSha256,frames,normalized};
}
export function describeApprovedHudHudSnapshot(format,scenes){
 const {snapshotSha256,frames}=seal(format,scenes);return {snapshotSha256,frames};
}
// Call only for a trusted claimed job. This is a local composition adapter, not a durable worker.
// Never reports ready; private storage readback and authorization are separate required stages.
export async function composeApprovedHudHudSnapshot(job,scenes,options){
 if(job?.stage!=='rendering')throw Error('presentation-job-not-claimed');
 const {snapshotSha256,frames,normalized}=seal(job.format,scenes);
 if(job.snapshotSha256!==snapshotSha256||job.frames!==frames)throw Error('presentation-snapshot-mismatch');
 const result=await composeHudHudStillPresentation(normalized,{...options,format:job.format});
 if(result.frames!==frames)throw Error('presentation-snapshot-mismatch');
 return {...result,snapshotSha256,outputSha256:digest(result.bytes)};
}
