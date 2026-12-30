import {randomUUID} from 'node:crypto';
import {renderAndStageHudHudPresentation} from './hudhud-presentation-private-stage.mjs';

// One bounded attempt in a trusted worker process, NOT a public API or cron.
// store is owner-bound, resolveApprovedScenes must reauthorize durable evidence
// and return normalized local bytes for this exact snapshot (no browser URLs).
// No scheduler, admission, or remote provider is configured by this adapter.
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const validId=x=>typeof x==='string'&&UUID.test(x);
const unresolved=()=>({kind:'unresolved'});
const heartbeatMs=20000, deadlineMs=300000;
export async function runHudHudPresentationAttempt({store,verifiedOwnerId,jobId,resolveApprovedScenes,storage,ffmpeg,ffprobe,signal}={}){
 if(!validId(verifiedOwnerId)||!validId(jobId)||typeof store?.read!=='function'||typeof store?.transition!=='function'||typeof resolveApprovedScenes!=='function'||signal?.aborted)return unresolved();
 const controller=new AbortController();
 const abort=()=>controller.abort();
 signal?.addEventListener('abort',abort,{once:true});
 if(signal?.aborted)abort();
 const deadline=setTimeout(abort,deadlineMs);
 let attemptId,claimed,heartbeat,stopped=false;
 // Serialize heartbeat and state writes, including the read used to choose
 // a revision. External cancellation/lease takeover still wins via DB CAS.
 let tail=Promise.resolve();
 const serial=fn=>{const work=tail.then(fn);tail=work.catch(()=>{});return work;};
 const active=async()=>{
  if(controller.signal.aborted||!claimed)return null;
  const row=await store.read(jobId,true);
  if(controller.signal.aborted||!row||row.id!==jobId||row.ownerId!==verifiedOwnerId||row.attemptId!==attemptId||
    row.snapshotSha256!==claimed.snapshotSha256||row.format!==claimed.format||row.frames!==claimed.frames||
    !['rendering','verifying'].includes(row.stage))return null;
  return row;
 };
 const change=async(kind,extra={},expectedStage)=>{
  const row=await active();
  if(!row||(expectedStage&&row.stage!==expectedStage))return {ok:false};
  return store.transition({jobId,ownerId:verifiedOwnerId,attemptId,expectedRevision:row.revision,kind,...extra});
 };
 const beat=()=>{
  if(stopped||controller.signal.aborted)return;
  heartbeat=setTimeout(async()=>{
   try{if(!stopped&&!controller.signal.aborted){
    const result=await serial(()=>change('renew'));
    if(!result?.ok)abort();
   }}catch{abort();}
   beat();
  },heartbeatMs);
 };
 const stop=async()=>{stopped=true;clearTimeout(heartbeat);await tail;};
 try{
  const row=await store.read(jobId);
  if(controller.signal.aborted||!row||row.id!==jobId||row.ownerId!==verifiedOwnerId||!['queued','rendering','verifying'].includes(row.stage))return unresolved();
  // Claim also handles an expired lease; the DB rejects active leases and
  // duplicate claimants. Never infer expiry from worker wall-clock time.
  attemptId=randomUUID();
  const claim=await store.transition({jobId,ownerId:verifiedOwnerId,attemptId,expectedRevision:row.revision,kind:'claim'});
  if(!claim?.ok||claim.job?.id!==jobId||claim.job.ownerId!==verifiedOwnerId||claim.job.attemptId!==attemptId||claim.job.stage!=='rendering')return unresolved();
  claimed=claim.job;
  beat();
  const scenes=await resolveApprovedScenes({ownerId:verifiedOwnerId,jobId,attemptId,snapshotSha256:claimed.snapshotSha256,format:claimed.format,frames:claimed.frames,signal:controller.signal});
  if(controller.signal.aborted||!Array.isArray(scenes))return unresolved();
  const staged=await renderAndStageHudHudPresentation({job:claimed,scenes,storage,ffmpeg,ffprobe,signal:controller.signal,
   readCurrent:()=>serial(active),
   markRendered:event=>serial(async()=>{
    if(event.jobId!==jobId||event.ownerId!==verifiedOwnerId||event.attemptId!==attemptId||event.snapshotSha256!==claimed.snapshotSha256)return {ok:false};
    return change('rendered',{snapshotSha256:event.snapshotSha256,outputSha256:event.outputSha256},'rendering');
   })
  });
  await stop();
  if(controller.signal.aborted||staged.kind!=='verified-unlinked')return unresolved();
  // The readback receipt is minted exclusively by the actual compositor and
  // private stage. Re-read the same live attempt after the last heartbeat.
  const published=await serial(async()=>{
   const current=await active();
   if(!current||current.stage!=='verifying'||current.outputSha256!==staged.receipt.sha256||current.revision<staged.revision)return {ok:false};
   return change('verified-storage',{receipt:staged.receipt},'verifying');
  });
  if(!published?.ok||published.job?.stage!=='ready'||published.job.itemId!==attemptId||published.job.artifact?.sha256!==staged.receipt.sha256)return unresolved();
  return {kind:'ready',jobId,revision:published.job.revision};
 }catch{return unresolved();}
 finally{
  await stop();clearTimeout(deadline);signal?.removeEventListener('abort',abort);
  // On ambiguous I/O, cancellation or worker death, stop renewing and let
  // the durable lease expire; never overwrite a successor or claim success.
 }
}
