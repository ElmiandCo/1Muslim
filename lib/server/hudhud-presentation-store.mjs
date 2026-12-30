// Internal review adapter. Supply the verified owner and trusted service-role
// client from a reviewed worker/gateway. Never forward client events or receipts.
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const formats=['landscape','story','square'],stages=['queued','rendering','verifying','ready','failed','cancelled'];
const failure=reason=>({ok:false,reason});
export function hudHudPresentationStore({db,verifiedOwnerId}={}){
 if(!uuid(verifiedOwnerId)||typeof db?.rpc!=='function')throw Error('presentation-store-not-authorized');
 const valid=(row,id)=>row&&row.id===id&&row.ownerId===verifiedOwnerId&&hex(row.snapshotSha256)&&formats.includes(row.format)
  &&Number.isSafeInteger(row.frames)&&row.frames>=6&&row.frames<=4320&&Number.isSafeInteger(row.revision)&&row.revision>=0&&stages.includes(row.stage);
 const call=async(name,args)=>{try{const r=await db.rpc(name,args);return r?.error?undefined:r?.data;}catch{return undefined;}};
 const args=id=>({p_owner:verifiedOwnerId,p_job:id});
 return {
  async create(job){
   if(!valid(job,job?.id)||!uuid(job.id)||job.stage!=='queued'||job.revision!==0)return null;
   const row=await call('hudhud_presentation_create',{...args(job.id),p_snapshot:job.snapshotSha256,p_format:job.format,p_frames:job.frames});
   return valid(row,job.id)&&row.snapshotSha256===job.snapshotSha256&&row.format===job.format&&row.frames===job.frames?row:null;
  },
  async read(id,active=false){
   if(!uuid(id)||typeof active!=='boolean')return null;
   const row=await call('hudhud_presentation_read',{...args(id),p_active:active});
   return valid(row,id)&&(!active||['rendering','verifying'].includes(row.stage))?row:null;
  },
  async transition(event){
   if(event?.ownerId!==verifiedOwnerId||!uuid(event.jobId)||!Number.isSafeInteger(event.expectedRevision)||event.expectedRevision<0||
      !['claim','renew','rendered','verified-storage','failed','cancel','expire','settle-revoked'].includes(event.kind)||
      (event.attemptId!=null&&!uuid(event.attemptId)))return failure('invalid-event');
   const result=await call('hudhud_presentation_transition',{...args(event.jobId),p_revision:event.expectedRevision,p_kind:event.kind,
    p_attempt:event.attemptId??null,p_snapshot:event.snapshotSha256??null,p_output:event.outputSha256??null,p_receipt:event.receipt??null});
   if(result?.ok===false&&typeof result.reason==='string')return failure(result.reason);
   return result?.ok===true&&valid(result.job,event.jobId)&&result.job.revision===event.expectedRevision+1?result:failure('store-unavailable');
  }
 };
}
