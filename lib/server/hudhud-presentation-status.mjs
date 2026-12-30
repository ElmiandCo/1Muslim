// Server-only status projection. Never accepts owner or stage from client input.
// 100 is reserved for a verified durable job with an active private collection item.
// Do not expose source hashes, object paths, owner IDs, or worker lease internals.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const hash=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const dimensions={landscape:[1280,720],story:[720,1280],square:[720,720]};
export async function readHudHudPresentationStatus({accessToken,jobId},deps){
 if(typeof accessToken!=='string'||!accessToken)return {kind:'unauthorized'};
 if(!uuid(jobId))return {kind:'not-found'};
 const actor=await deps.verifyUser(accessToken);
 if(!uuid(actor?.id)||actor.is_anonymous===true)return {kind:'unauthorized'};
 const job=await deps.readJob(actor.id,jobId);
 if(!job||job.id!==jobId||job.ownerId!==actor.id)return {kind:'not-found'};
 if(!Object.hasOwn(dimensions,job.format)||!Number.isSafeInteger(job.revision)||job.revision<0||
  !Number.isSafeInteger(job.frames)||job.frames<6||job.frames>4320||
  !['queued','rendering','verifying','ready','failed','cancelled'].includes(job.stage))throw Error('invalid-job-status');
 const status={id:jobId,stage:job.stage,format:job.format,revision:job.revision,percent:null};
 if(job.stage!=='ready')return {kind:'status',status};
 const a=job.artifact,[width,height]=dimensions[job.format];
 if(!uuid(job.itemId)||job.itemId!==job.attemptId||!a||!hash(a.sha256)||a.sha256!==job.outputSha256||
  a.mediaType!=='video/mp4'||a.width!==width||a.height!==height||a.frames!==job.frames||
  !Number.isSafeInteger(a.bytes)||a.bytes<16||a.bytes>=64*1024*1024)throw Error('invalid-ready-artifact');
 const item=await deps.findActiveItem(actor.id,job.itemId);
 if(!item||item.id!==job.itemId||item.owner_id!==actor.id||item.deleted_at!==null||
  item.media_type!=='video/mp4'||item.object_path!==actor.id+'/'+job.itemId+'.mp4'||item.byte_count!==a.bytes)
  return {kind:'status',status:{...status,stage:'unavailable'}};
 return {kind:'status',status:{...status,percent:100,itemId:job.itemId}};
}

// Cookie-authenticated mutations must originate on the same origin. No wildcard,
// forwarded-host trust, missing Origin fallback, or client-supplied owner.
export function isHudHudPresentationSameOrigin(origin,requestUrl){
 try{return typeof origin==='string'&&origin===new URL(requestUrl).origin&&new URL(origin).origin===origin&&['https:','http:'].includes(new URL(origin).protocol);}catch{return false;}
}

// Cancel only the caller's job, using the database's revision CAS. Never deletes
// a completed artifact; a publish that wins the race stays ready. Heartbeats
// can change revision, so retry only a stale CAS, with a strict attempt bound.
export async function cancelHudHudPresentation({accessToken,jobId},deps){
 if(typeof accessToken!=='string'||!accessToken)return {kind:'unauthorized'};
 if(!uuid(jobId))return {kind:'not-found'};
 const actor=await deps.verifyUser(accessToken);
 if(!uuid(actor?.id)||actor.is_anonymous===true)return {kind:'unauthorized'};
 const project=row=>{
  if(!row||row.id!==jobId||row.ownerId!==actor.id)return {kind:'not-found'};
  if(!Object.hasOwn(dimensions,row.format)||!Number.isSafeInteger(row.revision)||row.revision<0||
   !['queued','rendering','verifying','ready','failed','cancelled'].includes(row.stage))throw Error('invalid-job-status');
  if(row.stage==='cancelled')return {kind:'status',status:{id:jobId,stage:'cancelled',format:row.format,revision:row.revision,percent:null}};
  if(['ready','failed'].includes(row.stage))return {kind:'conflict'};
  return null;
 };
 for(let i=0;i<3;i++){
  const row=await deps.readJob(actor.id,jobId);
  const terminal=project(row);if(terminal)return terminal;
  const result=await deps.cancelJob(actor.id,jobId,row.revision);
  if(result?.ok===true){
   const next=result.job;
   if(next?.revision!==row.revision+1||next.format!==row.format||next.stage!=='cancelled')throw Error('invalid-cancel-result');
   const answer=project(next);if(answer?.kind!=='status')throw Error('invalid-cancel-result');
   return answer;
  }
  if(result?.ok!==false||!['stale-or-unauthorized','terminal-job'].includes(result.reason))throw Error('cancel-unavailable');
 }
 const latest=project(await deps.readJob(actor.id,jobId));
 return latest??{kind:'conflict'};
}

 // Bounded discovery after navigation/reload; never trusts a client owner.
export async function listHudHudPresentationStatuses({accessToken},deps){
 if(typeof accessToken!=='string'||!accessToken)return {kind:'unauthorized'};
 const actor=await deps.verifyUser(accessToken);
 if(!uuid(actor?.id)||actor.is_anonymous===true)return {kind:'unauthorized'};
 const ids=await deps.listJobIds(actor.id);
 if(!Array.isArray(ids)||ids.length>20||ids.some(id=>!uuid(id))||new Set(ids).size!==ids.length)throw Error('invalid-job-list');
 const jobs=[];
 for(const jobId of ids){
  const result=await readHudHudPresentationStatus({accessToken,jobId},{...deps,verifyUser:async()=>actor});
  if(result.kind!=='status')throw Error('inconsistent-job-list');
  jobs.push(result.status);
 }
 return {kind:'list',jobs};
}
