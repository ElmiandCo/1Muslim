import {advancePilotJob,claimPilotShot} from './stories-pilot-job.mjs';
import {settleAtlasSubmission} from './stories-pilot-receipt.mjs';

// Trusted server worker boundary. Wire preflight to gatewayPilotStartOptions, probe to
// probeAtlas, submit to startAtlasPilot. Journal must be a durable private insert-once
// store, not memory. No route is enabled by this module.
export async function submitAtlasPilotShot({store,journal,preflight,probe,submit},event,prepared,policy){
 const blocked={kind:'blocked'};
 if(event?.kind!=='claim'||!policy||policy.provider!=='atlascloud'||policy.providerApproved!==true||policy.enabled!==true||policy.syntheticOnly!==true||policy.referenceConsent!==true||policy.temporaryProviderMediaConsent!==true||policy.pilotSpendApproved!==true||policy.tariffCentsPerSecond!==10||!Number.isSafeInteger(policy.maxAuthorizedCents)||policy.maxAuthorizedCents>500||!journal||typeof journal.begin!=='function'||typeof journal.record!=='function')return blocked;
 let claim;
 try{
  const current=await store.get(event.jobId,event.ownerId);
  if(!current||current.id!==event.jobId||current.ownerId!==event.ownerId)return blocked;
  const prospective=advancePilotJob(current,event);
  if(!prospective.ok||!preflight(prospective.job,event.shot,prepared,policy))return blocked;
  if((await probe()).kind!=='authenticated')return blocked;
  claim=await claimPilotShot(store,event);
 }catch{return blocked;}
 if(!claim.ok)return blocked;
 const {job}=claim;
 const context={jobId:job.id,ownerId:job.ownerId,shot:event.shot,attemptId:event.attemptId};
 let outcome={kind:'uncertain'},journaled=false;
 try{
  // Insert must be unique per attempt and durable before any upload or paid submission.
  if(await journal.begin(context)===true){
   const latest=await store.get(job.id,job.ownerId);
   const a=latest?.shots?.[event.shot]?.attempt;
   if(latest?.id===job.id&&latest.ownerId===job.ownerId&&!latest.cancelled&&a?.id===event.attemptId&&a.phase==='submitting'&&preflight(latest,event.shot,prepared,policy)){
    outcome=await submit(latest,event.shot,prepared,policy);
   }
   // Only opaque receipt data; never journal portraits, prompts, URLs or credentials.
   const operation=outcome?.kind==='accepted'&&typeof outcome.operation==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(outcome.operation)?outcome.operation:null;
   outcome=operation?{kind:'accepted',operation}:{kind:'uncertain'};
   journaled=await journal.record(context,outcome)===true;
  }
 }catch{ /* retain exposure; never replay a potentially paid request */ }
 const settled=await settleAtlasSubmission(store,{job,shot:event.shot,attemptId:event.attemptId},outcome);
 if(!journaled||settled.kind==='reconcile-required'||settled.kind==='invalid-claim')return {kind:'reconcile-required'};
 return {kind:settled.kind};
}
