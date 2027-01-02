// Server-only adapter. No direct table grants or client-supplied receipt authority.
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export function storiesPilotExportIndex(db,verifiedOwnerId){
 if(!uuid(verifiedOwnerId)||typeof db?.rpc!=='function')throw Error('invalid-owner-or-db');
 const context=c=>c?.ownerId===verifiedOwnerId&&uuid(c.jobId)&&Number.isSafeInteger(c.revision)&&c.revision>=0&&c.revision<=2147483647;
 const valid=(r,c)=>r?.kind==='stored-export'&&r.private===true&&r.ownerId===c.ownerId&&r.jobId===c.jobId&&r.revision===c.revision&&r.mediaType==='video/mp4'&&hex(r.sha256)&&Number.isFinite(r.seconds)&&Math.abs(r.seconds-15)<=0.12&&Array.isArray(r.sourceAssets)&&r.sourceAssets.length===2&&r.sourceAssets.every(hex)&&r.sourceAssets[0]!==r.sourceAssets[1];
 const args=c=>({p_owner:verifiedOwnerId,p_job:c.jobId,p_revision:c.revision});
 const canonical=r=>({kind:r.kind,private:r.private,ownerId:r.ownerId,jobId:r.jobId,revision:r.revision,sha256:r.sha256,mediaType:r.mediaType,seconds:r.seconds,sourceAssets:[...r.sourceAssets]});
 return {
  async record(r){
   if(!context(r)||!valid(r,r))return false;
   try{const snapshot=canonical(r);const expected=JSON.stringify(snapshot);const {data,error}=await db.rpc('stories_pilot_export_record',{...args(snapshot),p_receipt:snapshot});return !error&&data===true&&JSON.stringify(canonical(r))===expected;}catch{return false;}
  },
  async read(c){
   if(!context(c))return undefined;
   const snapshot={ownerId:c.ownerId,jobId:c.jobId,revision:c.revision};
   // Only a successful RPC with a null result may indicate no current receipt.
   // Unavailable or malformed reads must not trigger composition or storage writes.
   try{const {data,error}=await db.rpc('stories_pilot_export_read',args(snapshot));if(error||c.ownerId!==snapshot.ownerId||c.jobId!==snapshot.jobId||c.revision!==snapshot.revision)return undefined;if(data===null)return null;return valid(data,snapshot)?canonical(data):undefined;}catch{return undefined;}
  }
 };
}
