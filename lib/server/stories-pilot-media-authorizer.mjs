// Server-only media consent reader. No budget reservation, provider or storage access.
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
export function storiesPilotMediaAuthorizer(db,verifiedOwnerId){
 if(!uuid(verifiedOwnerId)||typeof db?.rpc!=='function')throw Error('invalid-owner-or-db');
 return async context=>{
  const {ownerId,jobId,revision,reference}=context??{};
  if(ownerId!==verifiedOwnerId||!uuid(jobId)||!Number.isSafeInteger(revision)||revision<0||revision>2147483647||typeof reference?.characterId!=='string'||
   !/^[A-Za-z0-9-]{1,80}$/.test(reference.characterId)||reference.characterId==='self'||
   !uuid(reference.version)||typeof reference.sha256!=='string'||!/^[a-f0-9]{64}$/.test(reference.sha256))return false;
  try{
   const {data,error}=await db.rpc('stories_pilot_authorize_media',{
    p_owner:verifiedOwnerId,p_id:jobId,p_revision:revision,p_reference:{characterId:reference.characterId,version:reference.version,sha256:reference.sha256}
   });
   return !error&&data===true;
  }catch{return false;}
 };
}
