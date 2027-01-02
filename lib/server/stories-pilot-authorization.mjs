// Server-only, owner-bound reader of the reviewed, not-yet-applied authorization RPC.
// No grant creation, caching, provider invocation or client access.
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const token=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s);
export function storiesPilotSubmissionAuthorizer(db,verifiedOwnerId){
 if(!uuid(verifiedOwnerId)||typeof db?.rpc!=='function')throw Error('invalid-owner-or-db');
 return async context=>{
  const {ownerId,jobId,shot,attemptId,reference,committedCents}=context??{};
  if(ownerId!==verifiedOwnerId||!uuid(jobId)||![0,1].includes(shot)||!token(attemptId)||
   typeof reference?.characterId!=='string'||!/^[A-Za-z0-9-]{1,80}$/.test(reference.characterId)||reference.characterId==='self'||
   !uuid(reference.version)||typeof reference.sha256!=='string'||!/^[a-f0-9]{64}$/.test(reference.sha256)||
   !Number.isSafeInteger(committedCents)||committedCents<20||committedCents>250)return false;
  try{
   const {data,error}=await db.rpc('stories_pilot_authorize_submission',{
    p_owner:verifiedOwnerId,p_id:jobId,p_shot:shot,p_attempt:attemptId,
    p_reference:{characterId:reference.characterId,version:reference.version,sha256:reference.sha256},
    p_committed:committedCents
   });
   return !error&&data===true;
  }catch{return false;}
 };
}
