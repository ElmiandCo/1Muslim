import {advancePilotJob,claimPilotShot} from './stories-pilot-job.mjs';
import {settleAtlasSubmission} from './stories-pilot-receipt.mjs';

// Trusted server worker boundary. Wire preflight to gatewayPilotStartOptions, probe to
// probeAtlas, submit to startAtlasPilot. Journal must be a durable private insert-once
// store, not memory. No route is enabled by this module.
export async function submitAtlasPilotShot({store,journal,preflight,probe,submit,authorize},event,prepared,policy){
 const blocked={kind:'blocked'};
 if(event?.kind!=='claim'||!policy||policy.provider!=='atlascloud'||policy.providerApproved!==true||policy.enabled!==true||policy.syntheticOnly!==true||policy.referenceConsent!==true||policy.temporaryProviderMediaConsent!==true||policy.pilotSpendApproved!==true||policy.tariffCentsPerSecond!==10||!Number.isSafeInteger(policy.maxAuthorizedCents)||policy.maxAuthorizedCents>500||typeof authorize!=='function'||!journal||typeof journal.begin!=='function'||typeof journal.record!=='function')return blocked;
 // Bind the original caller's request before any asynchronous preflight. A
 // revised prompt/scene/attempt must be explicitly submitted again, not ride
 // an earlier funding or consent check into a paid provider request.
 const requestedEvent=event;
 event=Object.freeze({...event});
 let claim,preparedBinding;
 const sameRequest=()=>{
  try{return ['kind','jobId','ownerId','shot','attemptId','expectedRevision'].every(k=>requestedEvent[k]===event[k])&&JSON.stringify(prepared)===preparedBinding;}catch{return false;}
 };
 try{
  preparedBinding=JSON.stringify(prepared);
  if(typeof preparedBinding!=='string')return blocked;
  const current=await store.get(event.jobId,event.ownerId);
  if(!sameRequest()||!current||current.id!==event.jobId||current.ownerId!==event.ownerId)return blocked;
  const prospective=advancePilotJob(current,event);
  if(!prospective.ok||!preflight(prospective.job,event.shot,prepared,policy))return blocked;
  // Verify every still-unstarted original locally before committing to a paid shot.
  // Use a hypothetical independent claim from the same snapshot: no journal, CAS or provider call.
  const other=1-event.shot;
  if(!current.shots[other].attempt){
   const alternate=advancePilotJob(current,{...event,shot:other});
   if(!alternate.ok||!preflight(alternate.job,other,prepared,policy))return blocked;
  }
  // Before the first paid shot, require funds for both original clips. A later
  // replacement only requires funds for itself and any still-unstarted original.
  // This is a read-only balance snapshot, not a provider-side reservation.
  const requiredCents=current.shots.reduce((sum,s,i)=>sum+(i===event.shot||!s.attempt?s.seconds*policy.tariffCentsPerSecond:0),0);
  if(!Number.isSafeInteger(requiredCents)||requiredCents<20||requiredCents>policy.maxAuthorizedCents||(await probe(requiredCents)).kind!=='authenticated'||!sameRequest())return blocked;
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
   if(sameRequest()&&latest?.id===job.id&&latest.ownerId===job.ownerId&&!latest.cancelled&&a?.id===event.attemptId&&a.phase==='submitting'&&preflight(latest,event.shot,prepared,policy)){
    // The transport must recheck this guard before each external boundary.
    // authorize is a trusted durable consent + budget reader, not the request policy snapshot.
    const bound=Object.freeze({...context,reference:Object.freeze({...latest.reference}),committedCents:latest.committedCents});
    const sameReference=(a,b)=>['characterId','version','sha256'].every(k=>typeof a?.[k]==='string'&&a[k]===b?.[k]);
    const currentMatches=async()=>{
     const current=await store.get(bound.jobId,bound.ownerId);
     const attempt=current?.shots?.[bound.shot]?.attempt;
     return sameRequest()&&current?.id===bound.jobId&&current.ownerId===bound.ownerId&&!current.cancelled&&
      attempt?.id===bound.attemptId&&attempt.phase==='submitting'&&
      current.committedCents===bound.committedCents&&sameReference(current.reference,bound.reference)&&
      Boolean(preflight(current,bound.shot,prepared,policy));
    };
    const liveAuthorize=async candidate=>{
     try{
      if(!candidate||['jobId','ownerId','shot','attemptId','committedCents'].some(k=>candidate[k]!==bound[k])||
       !sameReference(candidate.reference,bound.reference)||!await currentMatches())return false;
      if(await authorize(bound)!==true)return false;
      if(!await currentMatches())return false;
      // The durable grant can be revoked during the second snapshot read.
      // Make the combined consent/budget/attempt RPC the final asynchronous gate.
      return (await authorize(bound))===true&&sameRequest();
     }catch{return false;}
    };
    // Also guard before invoking the transport; never assume its first callback ran.
    if(await liveAuthorize(bound))outcome=await submit(latest,event.shot,prepared,policy,{authorize:liveAuthorize});
   }
   // Only opaque receipt data; never journal portraits, prompts, URLs or credentials.
   const operation=outcome?.kind==='accepted'&&typeof outcome.operation==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(outcome.operation)?outcome.operation:null;
   outcome=operation?{kind:'accepted',operation}:{kind:'uncertain'};
   journaled=await journal.record(context,outcome)===true;
  }
 }catch{ /* retain exposure; never replay a potentially paid request */ }
 // The durable journal is the globally unique operation-to-attempt binding.
 // A rejected or ambiguous write may mean the prediction belongs to a different job.
 // Never attach its operation until the journal confirms ownership; retain exposure
 // and allow recovery only from the exact durable receipt.
 const settled=await settleAtlasSubmission(store,{job,shot:event.shot,attemptId:event.attemptId},journaled?outcome:{kind:'uncertain'});
 if(!journaled||settled.kind==='reconcile-required'||settled.kind==='invalid-claim')return {kind:'reconcile-required'};
 return {kind:settled.kind};
}
