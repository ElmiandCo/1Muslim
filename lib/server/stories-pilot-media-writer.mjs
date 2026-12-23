import {randomUUID} from 'node:crypto';
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
// Only the trusted worker can create this adapter. No expiry, client ticket, or
// automatic recovery of ambiguous network results. A new ticket is required per transport.
export function storiesPilotMediaWriter(db,verifiedOwnerId){
 if(!uuid(verifiedOwnerId)||typeof db?.rpc!=='function')throw Error('invalid-media-writer');
 return async ({ownerId,jobId,revision,reference,key,active,upload}={})=>{
  if(ownerId!==verifiedOwnerId||!uuid(jobId)||!Number.isSafeInteger(revision)||revision<0||revision>2147483647||
    !/^[A-Za-z0-9-]{1,80}$/.test(reference?.characterId??'')||reference.characterId==='self'||!uuid(reference.version)||!hex(reference.sha256)||
    typeof key!=='string'||!key.startsWith(ownerId+'/'+jobId+'/')||typeof active!=='function'||typeof upload!=='function')return false;
  const p_write=randomUUID(),args={p_owner:ownerId,p_job:jobId,p_revision:revision,p_write};
  const rpc=async(name,params)=>{try{const r=await db.rpc(name,params);return !r?.error&&r?.data===true}catch{return false}};
  if(!await rpc('stories_pilot_media_write_begin',{...args,p_reference:{characterId:reference.characterId,version:reference.version,sha256:reference.sha256}}))return false;
  let current=false;
  try{current=await active()===true}catch{}
  if(!current){await rpc('stories_pilot_media_write_settle',args);return false;}
  // A thrown error, SDK error response or malformed success may conceal a late
  // upload. Never settle it by timeout, conflict, or read-back. The ticket stays open.
  let result;try{result=await upload()}catch{return true}
  if(result?.error||result?.data?.path!==key)return true;
  return await rpc('stories_pilot_media_write_settle',args);
 };
}
