import {advancePilotJob} from './stories-pilot-job.mjs';
// Trusted server recovery only; no provider transport or spend.
function makeRecovery(advancePilotJob){
 return async function recoverAtlasPilotReceipt({store,journal},context){
  const token=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s);
  const {jobId,ownerId,shot,attemptId}=context??{};
  if(!token(jobId)||!token(ownerId)||![0,1].includes(shot)||!token(attemptId))return {kind:'blocked'};
  // Read only a durable receipt from the owner-bound service-role journal. Never resubmit.
  for(let i=0;i<3;i++){
   try{
    const current=await store.get(jobId,ownerId);
    if(!current||current.id!==jobId||current.ownerId!==ownerId||current.cancelled)return {kind:'blocked'};
    const a=current.shots?.[shot]?.attempt;
    if(a?.id!==attemptId)return {kind:'stale'};
    const receipt=await journal.read({jobId,ownerId,shot,attemptId});
    if(receipt?.kind!=='accepted'||!token(receipt.operation))return {kind:'unresolved'};
    if(['running','completed','failed'].includes(a.phase))return {kind:a.operation===receipt.operation?'recovered':'conflict'};
    if(!['submitting','unknown'].includes(a.phase))return {kind:'stale'};
    const next=advancePilotJob(current,{kind:a.phase==='unknown'?'reconciled':'accepted',ownerId,expectedRevision:current.revision,shot,attemptId,operation:receipt.operation});
    if(!next.ok)return {kind:'blocked'};
    if(await store.compareAndSwap(jobId,ownerId,current.revision,next.job))return {kind:'recovered'};
   }catch{}
  }
  return {kind:'unresolved'};
 }
}
export const recoverAtlasPilotReceipt=makeRecovery(advancePilotJob);
