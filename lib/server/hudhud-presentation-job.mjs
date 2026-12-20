// Server-only presentation job protocol; no database, network, provider calls or client entry points.
// This is a contract for an eventual reviewed worker, not a live durable job implementation.
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const terminal=s=>['ready','failed','cancelled'].includes(s);
const fail=reason=>({ok:false,reason});
const formats=Object.freeze({"landscape":[1280,720],"story":[720,1280],"square":[720,720]});
export function newHudHudPresentationJob({id,ownerId,snapshotSha256,format,frames}){
 if(!uuid(id)||!uuid(ownerId)||!digest(snapshotSha256)||!Object.hasOwn(formats,format)||!Number.isSafeInteger(frames)||frames<6||frames>4320)throw Error('invalid-presentation-job');
 return {id,ownerId,snapshotSha256,format,frames,revision:0,stage:'queued',attemptId:null,artifact:null};
}

function matchingJob(job,event){
 return job&&event&&uuid(job.id)&&uuid(job.ownerId)&&job.id===event.jobId&&job.ownerId===event.ownerId&&Number.isSafeInteger(job.revision)&&job.revision>=0&&job.revision<Number.MAX_SAFE_INTEGER&&job.revision===event.expectedRevision;
}

export function cancelHudHudPresentationJob(job,event){
 if(!matchingJob(job,event))return fail('stale-or-unauthorized');
 if(terminal(job.stage))return fail('terminal-job');
 return {ok:true,job:{...job,revision:job.revision+1,stage:'cancelled',artifact:null}};
}

export function advanceHudHudPresentationJob(job,event){
 if(!matchingJob(job,event))return fail('stale-or-unauthorized');
 if(terminal(job.stage))return fail('terminal-job');
 const next={...job,revision:job.revision+1};
 if(event.kind==='claim'&&job.stage==='queued'&&job.attemptId===null&&uuid(event.attemptId)){
  next.stage='rendering';next.attemptId=event.attemptId;
 }else{
  if(!uuid(job.attemptId)||event.attemptId!==job.attemptId)return fail('stale-attempt');
  if(event.kind==='rendered'&&job.stage==='rendering'&&event.snapshotSha256===job.snapshotSha256&&digest(event.outputSha256)){
   next.stage='verifying';next.outputSha256=event.outputSha256;
  }else if(event.kind==='verified-storage'&&job.stage==='verifying'){
   // Receipt must originate from a trusted private-store readback verifier, never client JSON.
   const r=event.receipt,[width,height]=formats[job.format]??[];
   if(!Object.hasOwn(formats,job.format)||!r||r.kind!=='verified-private-presentation'||r.ownerId!==job.ownerId||r.jobId!==job.id||r.attemptId!==job.attemptId||r.snapshotSha256!==job.snapshotSha256||r.sha256!==job.outputSha256||!digest(r.sha256)||r.private!==true||r.mediaType!=='video/mp4'||r.width!==width||r.height!==height||r.frames!==job.frames||!Number.isSafeInteger(r.bytes)||r.bytes<16||r.bytes>=64*1024*1024||r.narrationVerified!==true||r.framesVerified!==true||r.readbackVerified!==true)return fail('invalid-storage-receipt');
   next.stage='ready';next.artifact={sha256:r.sha256,bytes:r.bytes,mediaType:r.mediaType,width,height,frames:r.frames};
  }else if(event.kind==='failed'&&['rendering','verifying'].includes(job.stage)){
   next.stage='failed';next.artifact=null;
  }else return fail('invalid-transition');
 }
 return {ok:true,job:next};
}

export async function applyHudHudPresentationEvent(store,event,actor){
 if(!event||!uuid(event.jobId)||!uuid(event.ownerId)||!['owner','worker'].includes(actor))return fail('invalid-event');
 const current=await store.get(event.jobId,event.ownerId);
 if(!current)return fail('not-found');
 const next=actor==='owner'?(event.kind==='cancel'?cancelHudHudPresentationJob(current,event):fail('forbidden')):advanceHudHudPresentationJob(current,event);
 if(!next.ok)return next;
 if(await store.compareAndSwap(current.id,current.ownerId,current.revision,next.job)!==true)return fail('concurrent-update');
 return next;
}

export function hudHudPresentationJobStatus(job,verifiedOwnerId){
 if(!job||job.ownerId!==verifiedOwnerId||!uuid(verifiedOwnerId)||!Object.hasOwn(formats,job.format))return null;
 const stage=job.stage;
 if(!['queued','rendering','verifying','ready','failed','cancelled'].includes(stage))return null;
 const ready=stage==='ready'&&digest(job.artifact?.sha256)&&job.artifact.sha256===job.outputSha256;
 if(stage==='ready'&&!ready)return null;
 return {id:job.id,stage,percent:ready?100:null,format:job.format,revision:job.revision};
}
