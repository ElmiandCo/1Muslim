import {createHash} from 'node:crypto';
import {advancePilotJob} from './stories-pilot-job.mjs';

// Trusted server worker only. Dependencies must be the owner-bound store, Atlas poll/download,
// isolated decoder and private immutable storage. No default decoder, public URL or paid retry.
const token=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s);
const digest=b=>createHash('sha256').update(b).digest('hex');
export async function ingestAtlasPilotShot({store,poll,download,verifyVideo,putPrivate},context){
 const {ownerId,jobId,shot,attemptId,operation}=context??{};
 if(![ownerId,jobId,attemptId,operation].every(token)||![0,1].includes(shot)||
    ![poll,download,verifyVideo,putPrivate].every(f=>typeof f==='function'))return {kind:'blocked'};
 const read=async()=>{
  const j=await store.get(jobId,ownerId);
  const s=j?.shots?.[shot],a=s?.attempt;
  return j?.id===jobId&&j.ownerId===ownerId&&!j.cancelled&&a?.id===attemptId&&a.operation===operation&&Number.isInteger(s.seconds)&&s.seconds>=2&&s.seconds<=10?j:null;
 };
 const assetId=digest(JSON.stringify([ownerId,jobId,shot,attemptId,operation]));
 let binding;
 const same=j=>j&&JSON.stringify([j.reference,j.shots[shot].seconds])===binding;
 const settle=async(kind,sha256)=>{
  for(let i=0;i<3;i++){
   const j=await read();if(!same(j))return {kind:'stale'};
   const s=j.shots[shot];
   if(s.attempt.phase==='completed')return {kind:s.assetId===assetId&&s.assetSha256===sha256?'stored':'stale'};
   if(s.attempt.phase==='failed')return {kind:'failed'};
   if(s.attempt.phase!=='running')return {kind:'stale'};
   // A concurrent shot may have settled with identical bytes; retain spend and the old approved asset.
   const effectiveKind=kind==='stored'&&j.shots.some((other,i)=>i!==shot&&other.assetSha256===sha256)?'media-rejected':kind;
   const next=advancePilotJob(j,{kind:effectiveKind,ownerId,expectedRevision:j.revision,shot,attemptId,operation,assetId,sha256});
   if(!next.ok)return {kind:'blocked'};
   if(await store.compareAndSwap(jobId,ownerId,j.revision,next.job))return {kind:effectiveKind==='stored'?'stored':'failed'};
  }
  return {kind:'unresolved'};
 };
 try{
  const j=await read();if(!j)return {kind:'stale'};
  binding=JSON.stringify([j.reference,j.shots[shot].seconds]);
  const s=j.shots[shot];
  if(s.attempt.phase==='completed')return {kind:s.assetId===assetId&&/^[a-f0-9]{64}$/.test(s.assetSha256??'')?'stored':'stale'};
  if(s.attempt.phase!=='running')return {kind:'stale'};
  const status=await poll(j,{ownerId,jobId,shot,attemptId,operation,revision:j.revision});
  if(status?.kind==='failed')return await settle('provider-failed');
  if(status?.kind!=='ingest')return {kind:status?.kind==='pending'?'pending':'unresolved'};
  const active=async()=>{const k=await read();return same(k)&&k.shots[shot].attempt.phase==='running';};
  if(!await active())return {kind:'stale'};
  const media=await download(status);
  if(media?.kind!=='downloaded'||media.mediaType!=='video/mp4'||!Buffer.isBuffer(media.bytes)||media.bytes.length<16||media.bytes.length>32*1024*1024)return {kind:'unresolved'};
  const sha256=digest(media.bytes);
  if(!await active())return {kind:'stale'};
  const verified=await verifyVideo({bytes:media.bytes,seconds:s.seconds,sha256});
  // A deterministic, digest-bound decoder rejection can settle without storing bytes.
  // Ambiguous decoder failures remain unresolved and cannot trigger a paid replacement.
  if(verified?.kind==='invalid'&&verified.sha256===sha256&&digest(media.bytes)===sha256)return await settle('media-rejected',sha256);
  if(verified?.kind!=='verified'||verified.sha256!==sha256||digest(media.bytes)!==sha256)return {kind:'unresolved'};
  const latest=await read();if(!same(latest)||latest.shots[shot].attempt.phase!=='running')return {kind:'stale'};
  if(latest.shots.some((other,i)=>i!==shot&&other.assetSha256===sha256))return await settle('media-rejected',sha256);
  // putPrivate must be idempotent, reject changed bytes at an existing ID, and never expose a URL.
  // Failed CAS can leave an unattached private asset; do not delete on an ambiguous CAS response.
  const receipt=await putPrivate({ownerId,jobId,shot,attemptId,operation,assetId,sha256,bytes:media.bytes,seconds:s.seconds,mediaType:'video/mp4'});
  if(receipt?.kind!=='stored'||receipt.private!==true||receipt.ownerId!==ownerId||receipt.assetId!==assetId||receipt.sha256!==sha256)return {kind:'unresolved'};
  return await settle('stored',sha256);
 }catch{return {kind:'unresolved'};}
}
