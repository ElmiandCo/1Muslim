// Private server-only reader. readReceipt must be a trusted owner/revision-bound
// durable index, never request data. No route, URL signing or publication.
export function makeExportReader({store,storage,readReceipt,authorize,verifiedOwnerId,hash}){
 const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
 const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 const bucket='stories-pilot-private',max=32*1024*1024,fail=()=>({kind:'unresolved'});
 if(!uuid(verifiedOwnerId)||![store?.get,storage?.getBucket,storage?.from,readReceipt,authorize,hash].every(f=>typeof f==='function'))throw Error('export-reader-not-authorized');
 const limit=async()=>{
  const {data,error}=await storage.getBucket(bucket);
  return !error&&data?.id===bucket&&data.public===false&&Number.isSafeInteger(data.file_size_limit)&&data.file_size_limit>=16&&data.file_size_limit<=max&&JSON.stringify(data.allowed_mime_types)==='["video/mp4"]'?data.file_size_limit:null;
 };
 return async context=>{
  const {ownerId,jobId,revision}=context??{};
  if(ownerId!==verifiedOwnerId||!uuid(jobId)||!Number.isSafeInteger(revision)||revision<0)return fail();
  const jobSnapshot=async()=>{
   const j=await store.get(jobId,ownerId),r=j?.reference;
   if(j?.id!==jobId||j.ownerId!==ownerId||j.revision!==revision||j.cancelled!==false||!r||typeof r.characterId!=='string'||!uuid(r.version)||!hex(r.sha256)||!Array.isArray(j.shots)||j.shots.length!==2||j.shots.some(s=>!hex(s?.assetId)||!hex(s?.assetSha256)||!['completed','failed'].includes(s.attempt?.phase))||j.shots[0].assetId===j.shots[1].assetId||j.shots[0].assetSha256===j.shots[1].assetSha256||(j.shots[0].attempt?.operation&&j.shots[0].attempt.operation===j.shots[1].attempt?.operation))return null;
   return {reference:{characterId:r.characterId,version:r.version,sha256:r.sha256},sourceAssets:j.shots.map(s=>s.assetId),sourceDigests:j.shots.map(s=>s.assetSha256),sourceOperations:j.shots.map(s=>s.attempt?.operation??null)};
  };
  const snapshot=async()=>{
   const job=await jobSnapshot();if(!job)return null;
   const receipt=await readReceipt({ownerId,jobId,revision});
   const sourceAssets=job.sourceAssets;
   if(receipt?.kind!=='stored-export'||receipt.private!==true||receipt.ownerId!==ownerId||receipt.jobId!==jobId||receipt.revision!==revision||receipt.mediaType!=='video/mp4'||!hex(receipt.sha256)||!Number.isFinite(receipt.seconds)||Math.abs(receipt.seconds-15)>0.12||JSON.stringify(receipt.sourceAssets)!==JSON.stringify(sourceAssets))return null;
   return {...job,sha256:receipt.sha256,seconds:receipt.seconds};
  };
  try{
   const initial=await snapshot();if(!initial)return fail();
   const binding=JSON.stringify(initial);
   const jobBinding=JSON.stringify({reference:initial.reference,sourceAssets:initial.sourceAssets,sourceDigests:initial.sourceDigests,sourceOperations:initial.sourceOperations});
   // Receipt lookup can outlive consent or the job revision. Recheck both after it.
   // This narrows the race window; the caller still needs atomic authorization.
   const active=async()=>JSON.stringify(await snapshot())===binding&&JSON.stringify(await jobSnapshot())===jobBinding&&await authorize({ownerId,jobId,revision,reference:JSON.parse(jobBinding).reference})===true;
   const cap=await limit();if(cap===null||!await active())return fail();
   const key=ownerId+'/'+jobId+'/exports/'+revision+'/'+initial.sha256+'.mp4';
   const {data,error}=await storage.from(bucket).download(key);
   if(error||data?.type!=='video/mp4'||!Number.isSafeInteger(data.size)||data.size<16||data.size>cap)return fail();
   const afterDownloadCap=await limit();
   if(afterDownloadCap===null||data.size>afterDownloadCap)return fail();
   const bytes=new Uint8Array(await data.arrayBuffer());
   if(bytes.length!==data.size||hash(bytes)!==initial.sha256||!await active())return fail();
   const finalCap=await limit();
   if(finalCap===null||bytes.length>finalCap||!await active())return fail();
   return {kind:'read-export',private:true,ownerId,jobId,revision,sha256:initial.sha256,mediaType:'video/mp4',seconds:initial.seconds,bytes};
  }catch{return fail();}
 };
}
