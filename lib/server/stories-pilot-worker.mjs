// One owner-bound, non-spending reconciliation tick. Never starts or retries a paid job.
// The caller must supply live consent authorization and an isolated video verifier.
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const token=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const blocked=()=>({kind:'blocked'});
export async function advanceStoriesPilotWorker({store,journal,recover,ingest,poll,download,verifyVideo,putPrivate,authorize,verifiedOwnerId},context){
 const {jobId,shot,attemptId}=context??{};
 if(!uuid(verifiedOwnerId)||!uuid(jobId)||![0,1].includes(shot)||!token(attemptId)||![recover,ingest,poll,download,verifyVideo,putPrivate,authorize].every(f=>typeof f==='function'))return blocked();
 let binding;
 const current=async()=>{
  const j=await store.get(jobId,verifiedOwnerId),r=j?.reference,a=j?.shots?.[shot]?.attempt;
  if(j?.id!==jobId||j.ownerId!==verifiedOwnerId||j.cancelled||!token(r?.characterId)||!token(r?.version)||!hex(r?.sha256)||a?.id!==attemptId)return null;
  const reference={characterId:r.characterId,version:r.version,sha256:r.sha256};
  if(binding!==undefined&&JSON.stringify(reference)!==binding)return null;
  if(await authorize({ownerId:verifiedOwnerId,jobId,revision:j.revision,reference})!==true)return null;
  // Authorization can be asynchronous: re-read the exact attempt before using it.
  const latest=await store.get(jobId,verifiedOwnerId),b=latest?.shots?.[shot]?.attempt;
  if(latest?.id!==jobId||latest.ownerId!==verifiedOwnerId||latest.cancelled||latest.revision!==j.revision||b?.id!==attemptId||JSON.stringify(latest.reference)!==JSON.stringify(j.reference))return null;
  // Consent may be revoked during the second asynchronous job read.
  // Bind the last authorization to the exact durable revision before transport or status.
  if(await authorize({ownerId:verifiedOwnerId,jobId,revision:latest.revision,reference})!==true)return null;
  return latest;
 };
 try{
  const j=await current();if(!j)return blocked();
  binding=JSON.stringify({characterId:j.reference.characterId,version:j.reference.version,sha256:j.reference.sha256});
  const a=j.shots[shot].attempt,c={ownerId:verifiedOwnerId,jobId,shot,attemptId};
  if(['submitting','unknown'].includes(a.phase)){
   // Receipt reads may outlive consent or the reference. Recheck before recovery CAS.
   const recoveryStore={
    get:async(id,owner)=>id===jobId&&owner===verifiedOwnerId?current():null,
    compareAndSwap:async(id,owner,revision,next)=>{
     if(id!==jobId||owner!==verifiedOwnerId)return false;
     const latest=await current(),b=latest?.shots?.[shot]?.attempt;
     if(latest?.revision!==revision||!['submitting','unknown'].includes(b?.phase))return false;
     return store.compareAndSwap(id,owner,revision,next);
    }
   };
   const result=await recover({store:recoveryStore,journal},c);
   if(result?.kind==='recovered'){
    const latest=await current(),b=latest?.shots?.[shot]?.attempt;
    if(!['running','completed','failed'].includes(b?.phase)||!token(b.operation))return {kind:'unresolved'};
   }
   return {kind:['recovered','unresolved','conflict','stale','blocked'].includes(result?.kind)?result.kind:'unresolved'};
  }
  if(a.phase==='completed')return {kind:hex(j.shots[shot].assetId)&&hex(j.shots[shot].assetSha256)?'stored':'unresolved'};
  if(a.phase==='failed')return {kind:'failed'};
  if(a.phase!=='running'||!token(a.operation))return blocked();
  // A job-state operation is not itself proof of ownership. Verify its unique
  // durable journal binding before any remote poll, even for older job records.
  if(typeof journal?.read!=='function')return blocked();
  const receipt=await journal.read(c);
  if(receipt?.kind!=='accepted'||receipt.operation!==a.operation)return {kind:'unresolved'};
  const confirmed=await current(),confirmedAttempt=confirmed?.shots?.[shot]?.attempt;
  if(confirmed?.revision!==j.revision||confirmedAttempt?.phase!=='running'||confirmedAttempt.operation!==a.operation)return {kind:'unresolved'};
  const stillActive=async()=>{const latest=await current();const b=latest?.shots?.[shot]?.attempt;return b?.phase==='running'&&b.operation===a.operation;};
  // Recheck consent and exact revision at settlement, not only at media upload.
  // The database CAS still owns concurrency; this is not atomic with consent revocation.
  const guardedStore={get:(...args)=>store.get(...args),compareAndSwap:async(id,owner,revision,next)=>{
   if(id!==jobId||owner!==verifiedOwnerId)return false;
   const latest=await current(),b=latest?.shots?.[shot]?.attempt;
   if(latest?.revision!==revision||b?.phase!=='running'||b.operation!==a.operation)return false;
   return store.compareAndSwap(id,owner,revision,next);
  }};
  const result=await ingest({store:guardedStore,
   poll:async(...args)=>await stillActive()?poll(...args):{kind:'unknown'},
   download:async(...args)=>await stillActive()?download(...args):{kind:'blocked'},
   verifyVideo:async(...args)=>await stillActive()?verifyVideo(...args):{kind:'blocked'},
   putPrivate:async(...args)=>{if(!await stillActive())return {kind:'unresolved'};const receipt=await putPrivate(...args);return await stillActive()?receipt:{kind:'unresolved'};}
  },{...c,operation:a.operation});
  // A pending provider response may arrive after revocation or replacement.
  // Recheck the same running operation before reporting progress.
  if(result?.kind==='pending'&&!await stillActive())return {kind:'unresolved'};
  // Do not reveal a terminal result after consent or the exact operation was lost.
  if(['stored','failed'].includes(result?.kind)){
   const latest=await current(),b=latest?.shots?.[shot]?.attempt;
   if(!latest||b?.operation!==a.operation||b.phase!==(result.kind==='stored'?'completed':'failed'))return {kind:'unresolved'};
   if(result.kind==='stored'&&(!hex(latest.shots[shot].assetId)||!hex(latest.shots[shot].assetSha256)))return {kind:'unresolved'};
  }
  return {kind:['stored','failed','pending','unresolved','stale','blocked'].includes(result?.kind)?result.kind:'unresolved'};
 }catch{return {kind:'unresolved'};}
}

// Concrete service-role composition, intentionally not exposed through any route or cron.
// No secret lookup here; Atlas poll uses its existing server-side environment credential.
export async function createStoriesPilotWorker({db,verifiedOwnerId,verifyVideo,fetchImpl=fetch}={}){
 if(!db||!uuid(verifiedOwnerId)||typeof db.rpc!=='function'||typeof verifyVideo!=='function')throw Error('worker-not-authorized');
 const [{storiesPilotStore},{storiesPilotJournal},{storiesPilotPrivateMedia},{recoverAtlasPilotReceipt},{ingestAtlasPilotShot},{pollAtlasPilot},{downloadAtlasPilot},{storiesPilotMediaAuthorizer},{storiesPilotMediaWriter}]=await Promise.all([
  import('./stories-pilot-store.mjs'),import('./stories-pilot-journal.mjs'),import('./stories-pilot-private-media.mjs'),import('./stories-pilot-recovery.mjs'),import('./stories-pilot-ingest.mjs'),import('./stories-pilot-atlas.mjs'),import('./stories-pilot-download.mjs'),import('./stories-pilot-media-authorizer.mjs'),import('./stories-pilot-media-writer.mjs')
 ]);
 const store=storiesPilotStore(db,verifiedOwnerId),journal=storiesPilotJournal(db,verifiedOwnerId),media=storiesPilotPrivateMedia({storage:db.storage,store,verifiedOwnerId,writeMedia:storiesPilotMediaWriter(db,verifiedOwnerId)});
 const authorize=storiesPilotMediaAuthorizer(db,verifiedOwnerId);
 return context=>advanceStoriesPilotWorker({store,journal,recover:recoverAtlasPilotReceipt,ingest:ingestAtlasPilotShot,
  poll:(job,c)=>pollAtlasPilot(job,c,{fetchImpl}),download:status=>downloadAtlasPilot(status,{fetchImpl}),verifyVideo,putPrivate:media.putPrivate,authorize,verifiedOwnerId},context);
}
