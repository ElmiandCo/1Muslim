// Service-role only; bind to a verified owner, never a client-supplied owner.
// Requires independently reviewed schema; no fallback to an in-memory journal.
export function storiesPilotJournal(db,verifiedOwnerId){
 const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
 const token=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s);
 if(!uuid(verifiedOwnerId))throw Error('invalid-owner');
 function args(c){
  if(!c||c.ownerId!==verifiedOwnerId||!uuid(c.jobId)||!token(c.attemptId)||![0,1].includes(c.shot))return null;
  return {p_job:c.jobId,p_owner:verifiedOwnerId,p_shot:c.shot,p_attempt:c.attemptId};
 }
 async function call(name,p){
  if(!p)return false;
  try{const {data,error}=await db.rpc(name,p);return !error&&data===true;}catch{return false;}
 }
 return {
  async read(c){
   const p=args(c);if(!p)return {kind:'unavailable'};
   try{
    const {data,error}=await db.rpc('stories_pilot_journal_read',p);
    if(error)return {kind:'unavailable'};
    if(data===null)return {kind:'missing'};
    if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).length!==2)return {kind:'unavailable'};
    if(data.phase==='accepted'&&token(data.operation))return {kind:'accepted',operation:data.operation};
    if(['begun','uncertain'].includes(data.phase)&&data.operation===null)return {kind:data.phase};
   }catch{}
   return {kind:'unavailable'};
  },
  begin(c){return call('stories_pilot_journal_begin',args(c));},
  beginUpload(c){return call('stories_pilot_upload_begin',args(c));},
  recordUpload(c,result){
   const p=args(c);
   if(!p||!result||!['uploaded','uncertain'].includes(result.kind))return Promise.resolve(false);
   if(result.kind==='uploaded'&&(typeof result.digest!=='string'||!(/^[a-f0-9]{64}$/).test(result.digest)))return Promise.resolve(false);
   if(result.kind==='uncertain'&&result.digest!=null)return Promise.resolve(false);
   return call('stories_pilot_upload_record',{...p,p_digest:result.kind==='uploaded'?result.digest:null});
  },
  record(c,result){
   const p=args(c);
   if(!p||!result||!['accepted','uncertain'].includes(result.kind))return Promise.resolve(false);
   if(result.kind==='accepted'&&!token(result.operation))return Promise.resolve(false);
   if(result.kind==='uncertain'&&result.operation!=null)return Promise.resolve(false);
   return call('stories_pilot_journal_record',{...p,p_operation:result.kind==='accepted'?result.operation:null});
  }
 };
}
