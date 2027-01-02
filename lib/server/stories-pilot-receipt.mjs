import {advancePilotJob} from './stories-pilot-job.mjs';

// Server-only receipt persistence after a durable claim. Never submit or poll a provider here.
// Retrying a CAS is safe; replaying a paid request is not. A receipt is private recovery data.
export async function settleAtlasSubmission(store, claim, result) {
 const token=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s);
 const {job,shot,attemptId}=claim??{};
 if(!job||job.cancelled||!token(job.id)||!token(job.ownerId)||!Number.isInteger(shot)||shot<0||shot>1||!token(attemptId)||job.shots?.[shot]?.attempt?.id!==attemptId||job.shots[shot].attempt.phase!=='submitting')return {kind:'invalid-claim'};
 const operation=result?.kind==='accepted'&&token(result.operation)?result.operation:null;
 const receipt={jobId:job.id,ownerId:job.ownerId,shot,attemptId,operation};
 // A blocked/ambiguous transport result conservatively retains the reserved exposure.
 // No automatic refund, retry or assumption that the provider did not accept a request.
 for(let i=0;i<3;i++){
  try{
   const current=await store.get(job.id,job.ownerId);
   if(!current||current.id!==job.id||current.ownerId!==job.ownerId||current.cancelled||['characterId','version','sha256'].some(k=>current.reference?.[k]!==job.reference?.[k]))break;
   const a=current.shots?.[shot]?.attempt;
   if(a?.id!==attemptId)break;
   if(operation&&a.operation===operation&&['running','completed','failed'].includes(a.phase))return {kind:'recorded'};
   if(!operation&&a.phase==='unknown')return {kind:'recorded-uncertain'};
   if(a.phase!=='submitting')break;
   const next=advancePilotJob(current,{kind:operation?'accepted':'uncertain',ownerId:job.ownerId,expectedRevision:current.revision,shot,attemptId,...(operation?{operation}:{})});
   if(!next.ok)break;
   if(await store.compareAndSwap(job.id,job.ownerId,current.revision,next.job))return {kind:operation?'recorded':'recorded-uncertain'};
  }catch{ /* bounded persistence-only retry; never contact provider */ }
 }
 // Caller must retain this receipt in a private recovery journal; never return to browser.
 // Cancellation, store failure or a replaced attempt cannot be treated as successful persistence.
 return {kind:'reconcile-required',receipt};
}
