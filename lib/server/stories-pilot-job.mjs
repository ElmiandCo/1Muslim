// Server-only pilot job transitions. No provider calls or database writes here.
// committedCents is conservative maximum exposure, not actual invoiced spend.
// A failed/ambiguous submit must be reconciled, never refunded or automatically retried.
export function newPilotJob({id,ownerId,reference,seconds,capCents}) {
 const key=s=>typeof s==="string"&&/^[a-zA-Z0-9_-]{1,100}$/.test(s);
 if(!key(id)||!key(ownerId)||!reference||!key(reference.characterId)||!key(reference.version)||!(/^[a-f0-9]{64}$/.test(reference.sha256??""))||!Array.isArray(seconds)||seconds.length!==2||seconds.some(s=>!Number.isInteger(s)||s<2||s>10)||seconds[0]+seconds[1]!==15)throw Error("invalid-job");
 const reservedCents=(15+Math.max(...seconds))*10;
 if(!Number.isSafeInteger(capCents)||capCents<reservedCents)throw Error("budget");
 return {id,ownerId,reference:{characterId:reference.characterId,version:reference.version,sha256:reference.sha256},revision:0,reservedCents,committedCents:0,cancelled:false,replacementUsed:false,shots:seconds.map(seconds=>({seconds,assetId:null,assetSha256:null,attempt:null}))};
}

export function advancePilotJob(job,event) {
 const fail=reason=>({ok:false,reason});
 const key=s=>typeof s==="string"&&/^[a-zA-Z0-9_-]{1,160}$/.test(s);
 if(!event||event.ownerId!==job.ownerId||event.expectedRevision!==job.revision)return fail("stale-or-unauthorized");
 if(job.cancelled)return fail("cancelled");
 const next=JSON.parse(JSON.stringify(job));
 if(event.kind==="cancel"){next.cancelled=true;next.revision++;return {ok:true,job:next};}
 if(!Number.isInteger(event.shot)||event.shot<0||event.shot>1)return fail("invalid-shot");
 const shot=next.shots[event.shot],a=shot.attempt;
 if(event.kind==="claim"){
  if(!key(event.attemptId)||next.shots.some(s=>s.attempt?.id===event.attemptId))return fail("invalid-attempt");
  // A concurrent claim changes committedCents and invalidates the live authorization
  // of an in-progress submission. Serialize submission, not subsequent polling.
  if(next.shots.some((s,i)=>i!==event.shot&&s.attempt?.phase==="submitting"))return fail("submission-in-progress");
  if(a&&["submitting","running","unknown"].includes(a.phase))return fail("in-flight-or-uncertain");
  const replacement=Boolean(a);
  if(replacement&&(next.replacementUsed||!["completed","failed"].includes(a.phase)))return fail("retry-limit");
  if(next.committedCents+shot.seconds*10>next.reservedCents)return fail("budget");
  if(replacement)next.replacementUsed=true;
  next.committedCents+=shot.seconds*10;
  shot.attempt={id:event.attemptId,phase:"submitting",operation:null};
 }else{
  if(!a||a.id!==event.attemptId)return fail("stale-attempt");
  if(["accepted","reconciled"].includes(event.kind)&&next.shots.some((s,i)=>i!==event.shot&&s.attempt?.operation===event.operation))return fail("duplicate-operation");
  if(event.kind==="stored"&&next.shots.some(s=>s.assetId===event.assetId||s.assetSha256===event.sha256))return fail("duplicate-asset");
  if(event.kind==="accepted"&&a.phase==="submitting"&&key(event.operation)){a.phase="running";a.operation=event.operation;}
  else if(event.kind==="uncertain"&&a.phase==="submitting"){a.phase="unknown";}
  else if(event.kind==="reconciled"&&a.phase==="unknown"&&key(event.operation)){a.phase="running";a.operation=event.operation;}
  else if((event.kind==="provider-failed"||event.kind==="media-rejected")&&a.phase==="running"&&event.operation===a.operation){a.phase="failed";}
  else if(event.kind==="stored"&&a.phase==="running"&&event.operation===a.operation&&key(event.assetId)&&/^[a-f0-9]{64}$/.test(event.sha256??"")){a.phase="completed";shot.assetId=event.assetId;shot.assetSha256=event.sha256;}
  else return fail("invalid-transition");
 }
 next.revision++;
 return {ok:true,job:next};
}

export function pilotExportAssets(job){
 if(!job||job.cancelled!==false||!Array.isArray(job.shots)||job.shots.length!==2||job.shots.some(s=>!s?.assetId||!/^[a-f0-9]{64}$/.test(s.assetSha256??"")||!["completed","failed"].includes(s.attempt?.phase)||!Number.isInteger(s.seconds)||s.seconds<2||s.seconds>10)||job.shots[0].seconds+job.shots[1].seconds!==15)return null;
 const [first,second]=job.shots;
 if(first.assetId===second.assetId||first.assetSha256===second.assetSha256||(first.attempt?.operation&&first.attempt.operation===second.attempt?.operation))return null;
 return job.shots.map(s=>s.assetId);
}

export async function claimPilotShot(store,event){
 // Store must enforce owner, authorization, reserved global budget and revision atomically.
 // Do NOT invoke provider until CAS returns true; never automatically replay a claim.
 const current=await store.get(event.jobId,event.ownerId);
 if(!current||event.kind!=="claim")return {ok:false,reason:"not-found"};
 const result=advancePilotJob(current,event);
 if(!result.ok)return result;
 if(!(await store.compareAndSwap(current.id,current.ownerId,current.revision,result.job)))return {ok:false,reason:"concurrent-update"};
 return result;
}
