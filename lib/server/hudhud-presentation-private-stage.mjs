import {createHash} from 'node:crypto';
import {composeApprovedHudHudSnapshot} from './hudhud-presentation-snapshot.mjs';

const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const digest=b=>createHash('sha256').update(b).digest('hex');
const MAX_BYTES=64*1024*1024;
const bucket='hudhud-private-collections';
const dimensions={landscape:[1280,720],story:[720,1280],square:[720,720]};
const unresolved=()=>({kind:'unresolved'});

// Trusted worker-only adapter. The transition callback MUST implement the
// existing DB-time lease/CAS protocol and readCurrent must return the current
// unexpired lease row (or null) using DB time. A renewal may advance revision
// while leaving the same stage and immutable attempt binding intact. Neither callback
// may be driven by client assertions. The worker scheduler renews leases while
// rendering. This function never publishes a metadata row or a signed URL.
// The caller must atomically attach the verified collection item and ready job,
// under the same lease/revision, in a separately reviewed transaction.
export async function renderAndStageHudHudPresentation({job,scenes,storage,markRendered,readCurrent,ffmpeg,ffprobe,signal}={}){
 if(!job||!uuid(job.id)||!uuid(job.ownerId)||!uuid(job.attemptId)||job.stage!=='rendering'||!hex(job.snapshotSha256)||!Object.hasOwn(dimensions,job.format)||!Number.isSafeInteger(job.revision)||job.revision<0||typeof markRendered!=='function'||typeof readCurrent!=='function'||typeof storage?.getBucket!=='function'||typeof storage?.from!=='function')return unresolved();
 const binding={id:job.id,ownerId:job.ownerId,attemptId:job.attemptId,snapshotSha256:job.snapshotSha256,format:job.format,frames:job.frames};
 const [width,height]=dimensions[job.format];
 let revision=job.revision;
 const active=async(stage,outputSha256)=>{
  if(signal?.aborted)return null;
  const row=await readCurrent({...binding});
  if(signal?.aborted||!row||Object.keys(binding).some(key=>row[key]!==binding[key])||row.stage!==stage||!Number.isSafeInteger(row.revision)||row.revision<revision||(stage==='verifying'&&row.outputSha256!==outputSha256))return null;
  revision=row.revision;return row;
 };
 try{
  if(!await active('rendering'))return unresolved();
  const output=await composeApprovedHudHudSnapshot(job,scenes,{ffmpeg,ffprobe,signal});
  if(!Buffer.isBuffer(output.bytes)||output.bytes.length<16||output.bytes.length>=MAX_BYTES||output.mediaType!=='video/mp4'||output.width!==width||output.height!==height||output.frames!==binding.frames||output.snapshotSha256!==binding.snapshotSha256||digest(output.bytes)!==output.outputSha256)return unresolved();
  const rendering=await active('rendering');if(!rendering)return unresolved();
  const event={jobId:binding.id,ownerId:binding.ownerId,attemptId:binding.attemptId,expectedRevision:rendering.revision,kind:'rendered',snapshotSha256:binding.snapshotSha256,outputSha256:output.outputSha256};
  const next=await markRendered(event);
  const verifying=next?.job;
  if(next?.ok!==true||!verifying||Object.keys(binding).some(key=>verifying[key]!==binding[key])||verifying.stage!=='verifying'||verifying.revision!==rendering.revision+1||verifying.outputSha256!==output.outputSha256||!await active('verifying',output.outputSha256))return unresolved();
  const check=await storage.getBucket(bucket);
  if(check?.error||check?.data?.id!==bucket||check.data.public!==false||!await active('verifying',output.outputSha256))return unresolved();
  // An attempt ID is the future collection item ID. No overwrite, public URL,
  // arbitrary bucket/path or publication before the atomic attach transaction.
  const path=binding.ownerId+'/'+binding.attemptId+'.mp4',media=storage.from(bucket);
  const uploaded=await media.upload(path,Buffer.from(output.bytes),{contentType:'video/mp4',upsert:false});
  if(uploaded?.error||uploaded?.data?.path!==path||!await active('verifying',output.outputSha256))return unresolved();
  const read=await media.download(path);
  if(read?.error||!read?.data||read.data.size!==output.bytes.length||read.data.size>=MAX_BYTES||!await active('verifying',output.outputSha256))return unresolved();
  const bytes=Buffer.from(await read.data.arrayBuffer());
  if(bytes.length!==output.bytes.length||digest(bytes)!==output.outputSha256||!await active('verifying',output.outputSha256))return unresolved();
  // No signed URL, raw file, or private path is returned to the client.
  // This is a server-internal receipt, not a ready result.
  return {kind:'verified-unlinked',revision,receipt:{
   kind:'verified-private-presentation',ownerId:binding.ownerId,jobId:binding.id,attemptId:binding.attemptId,
   snapshotSha256:binding.snapshotSha256,sha256:output.outputSha256,private:true,mediaType:'video/mp4',
   width,height,frames:binding.frames,bytes:bytes.length,narrationVerified:true,framesVerified:true,readbackVerified:true
  },item:{id:binding.attemptId,owner_id:binding.ownerId,media_type:'video/mp4',object_path:path,byte_count:bytes.length}};
 }catch{return unresolved();}
}
