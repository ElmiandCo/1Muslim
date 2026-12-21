import {hudHudPresentationStore} from './hudhud-presentation-store.mjs';
import {runHudHudPresentationAttempt} from './hudhud-presentation-worker.mjs';
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const unresolved=()=>({kind:'unresolved'});

// Trusted single-consumer worker entry point, one candidate per tick.
// selectCandidate is service-only DB discovery; transportForOwner must
// construct existing owner-bound worker transport, never take browser inputs.
// No cron, provider, durable source resolver or host configured here.
export async function tickHudHudPresentationQueue({selectCandidate,transportForOwner,resolveApprovedScenes,ffmpeg,ffprobe,signal}={}){
 if(typeof selectCandidate!=='function'||typeof transportForOwner!=='function'||typeof resolveApprovedScenes!=='function'||signal?.aborted)return unresolved();
 try{
  const row=await selectCandidate();
  if(signal?.aborted)return unresolved();
  if(row===null)return {kind:'idle'};
  if(!uuid(row?.id)||!uuid(row.ownerId)||!['render','expire','settle-revoked'].includes(row.action))return unresolved();
  const transport=await transportForOwner(row.ownerId,signal);
  if(signal?.aborted)return unresolved();
  const store=hudHudPresentationStore({db:transport?.db,verifiedOwnerId:row.ownerId});
  if(row.action==='expire'||row.action==='settle-revoked'){
   const job=await store.read(row.id);
   if(signal?.aborted||!job||!['queued','rendering','verifying'].includes(job.stage))return unresolved();
   const expired=await store.transition({jobId:row.id,ownerId:row.ownerId,expectedRevision:job.revision,kind:row.action});
   return expired?.ok&&expired.job?.stage==='failed'?{kind:row.action==='expire'?'expired':'revoked',jobId:row.id}:unresolved();
  }
  return await runHudHudPresentationAttempt({store,verifiedOwnerId:row.ownerId,jobId:row.id,storage:transport?.storage,resolveApprovedScenes,ffmpeg,ffprobe,signal});
 }catch{return unresolved();}
}
