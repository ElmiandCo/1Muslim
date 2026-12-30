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
 const manifest={version:1,format,scenes:entries};
 const snapshotSha256=digest(JSON.stringify(manifest));
 return {snapshotSha256,frames,normalized,manifest};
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

// Trusted admission uses this canonical metadata only after authorizing every
// evidence item. Persist it in an owner/job-scoped store before queueing.
// The digest remains exactly the same as the existing renderer contract.
export function describeApprovedHudHudManifest(format,scenes){
 const {manifest,snapshotSha256,frames}=seal(format,scenes);
 return {manifest,snapshotSha256,frames};
}
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const frameCount=v=>Number.isSafeInteger(v)&&v>0&&v<=4320;
const unavailable=()=>Error('approved-presentation-source-unavailable');
const exactKeys=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
// Resolver for the existing worker callback. Both adapters must be trusted,
// owner/job/attempt-scoped and enforce the current active lease and evidence
// consent/rights before and after reading bytes. They must bound their own IO and honor signal. No URL or object path
// is accepted from a manifest; no host/storage implementation is implied.
export async function resolveApprovedHudHudScenes(context,deps){
 const {ownerId,jobId,attemptId,snapshotSha256,format,frames,signal}=context??{};
 if(!uuid(ownerId)||!uuid(jobId)||!uuid(attemptId)||!sha(snapshotSha256)||!formats.has(format)||!frameCount(frames)||
    typeof deps?.readManifest!=='function'||typeof deps?.readApprovedEvidence!=='function'||signal?.aborted)throw unavailable();
 const scope={ownerId,jobId,attemptId,snapshotSha256,signal};
 const input=await deps.readManifest(scope);
 if(signal?.aborted||!exactKeys(input,['version','format','scenes'])||input.version!==1||input.format!==format||
    !Array.isArray(input.scenes)||input.scenes.length<1||input.scenes.length>12)throw unavailable();
 let totalFrames=0,slides=0,clips=0;
 // Copy and validate the full canonical structure before any byte lookup.
 const entries=input.scenes.map(s=>{
  if(!exactKeys(s,['narrationEvidenceId','pcmSha256','frames','slides'])||!evidence(s.narrationEvidenceId)||!sha(s.pcmSha256)||
     !frameCount(s.frames)||s.frames<6||s.frames>720||!Array.isArray(s.slides)||!s.slides.length||s.slides.length>45)throw unavailable();
  totalFrames+=s.frames;
  let sum=0;
  const visual=s.slides.map(v=>{
   if(!exactKeys(v,['visualEvidenceId','kind','frames','sha256'])||!evidence(v.visualEvidenceId)||!['png','mp4'].includes(v.kind)||
      !frameCount(v.frames)||v.frames>s.frames||!sha(v.sha256))throw unavailable();
   sum+=v.frames;slides++;if(v.kind==='mp4')clips++;
   if(slides>45||clips>12||sum>s.frames)throw unavailable();
   return {visualEvidenceId:v.visualEvidenceId,kind:v.kind,frames:v.frames,sha256:v.sha256};
  });
  if(sum!==s.frames||totalFrames>4320)throw unavailable();
  return {narrationEvidenceId:s.narrationEvidenceId,pcmSha256:s.pcmSha256,frames:s.frames,slides:visual};
 });
 const canonical={version:1,format,scenes:entries};
 if(totalFrames!==frames||digest(JSON.stringify(canonical))!==snapshotSha256)throw unavailable();
 let bytes=0;
 const read=async(evidenceId,kind,expectedSha,maxBytes,minBytes)=>{
  if(signal?.aborted)throw unavailable();
  const limit=Math.min(maxBytes,32*1024*1024-bytes);
  if(limit<minBytes)throw unavailable();
  // Adapter must reauthorize each evidence ID for this exact owner/job/attempt.
  const value=await deps.readApprovedEvidence({...scope,evidenceId,kind,sha256:expectedSha,maxBytes:limit});
  if(signal?.aborted||!Buffer.isBuffer(value)||value.length<minBytes||value.length>limit)throw unavailable();
  const copy=Buffer.from(value);
  if(digest(copy)!==expectedSha)throw unavailable();
  bytes+=copy.length;
  return copy;
 };
 const scenes=[];
 for(const entry of entries){
  const pcm=await read(entry.narrationEvidenceId,'pcm',entry.pcmSha256,Math.min(1440000,entry.frames*2000),12000);
  if(pcm.length%2||Math.ceil(pcm.length/2000)!==entry.frames)throw unavailable();
  const visual=[];
  for(const v of entry.slides){
   const media=await read(v.visualEvidenceId,v.kind,v.sha256,8*1024*1024,16);
   visual.push({visualEvidenceId:v.visualEvidenceId,frames:v.frames,[v.kind]:media});
  }
  scenes.push({narrationEvidenceId:entry.narrationEvidenceId,pcm,slides:visual});
 }
 const verified=describeApprovedHudHudSnapshot(format,scenes);
 if(signal?.aborted||verified.snapshotSha256!==snapshotSha256||verified.frames!==frames)throw unavailable();
 return scenes;
}
