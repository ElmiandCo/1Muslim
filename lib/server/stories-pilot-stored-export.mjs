import {createHash} from 'node:crypto';
import {createStoriesPilotExporter} from './stories-pilot-export.mjs';
import {storiesPilotStore} from './stories-pilot-store.mjs';
import {storiesPilotMediaAuthorizer} from './stories-pilot-media-authorizer.mjs';
import {storiesPilotMediaWriter} from './stories-pilot-media-writer.mjs';

// Owner-bound private storage; no route, publication, durable receipt index or paid call.
export function makeStoredExport({store,storage,composeExport,authorize,verifiedOwnerId,hash,writeMedia}){
 const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
 const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 const bucket='stories-pilot-private',max=32*1024*1024;
 const fail=()=>({kind:'unresolved'});
 if(!uuid(verifiedOwnerId)||![store?.get,storage?.getBucket,storage?.from,composeExport,authorize,hash,writeMedia].every(f=>typeof f==='function'))throw Error('stored-export-not-authorized');
 const privateBucket=async()=>{
  const {data,error}=await storage.getBucket(bucket);
  return !error&&data?.id===bucket&&data.public===false&&Number.isSafeInteger(data.file_size_limit)&&data.file_size_limit>=16&&data.file_size_limit<=max&&JSON.stringify(data.allowed_mime_types)==='["video/mp4"]'?data.file_size_limit:null;
 };
 return async context=>{
  const {ownerId,jobId,revision}=context??{};
  if(ownerId!==verifiedOwnerId||!uuid(jobId)||!Number.isSafeInteger(revision)||revision<0)return fail();
  const snapshot=async()=>{
   const j=await store.get(jobId,ownerId),r=j?.reference;
   if(j?.id!==jobId||j.ownerId!==ownerId||j.revision!==revision||j.cancelled!==false||!r||typeof r.characterId!=='string'||!uuid(r.version)||!hex(r.sha256)||!Array.isArray(j.shots)||j.shots.length!==2||j.shots.some(s=>!hex(s?.assetId)||!hex(s?.assetSha256)||!['completed','failed'].includes(s.attempt?.phase))||j.shots[0].assetId===j.shots[1].assetId||j.shots[0].assetSha256===j.shots[1].assetSha256||(j.shots[0].attempt?.operation&&j.shots[0].attempt.operation===j.shots[1].attempt?.operation))return null;
   return {reference:{characterId:r.characterId,version:r.version,sha256:r.sha256},shots:j.shots.map(s=>({assetId:s.assetId,sha256:s.assetSha256,operation:s.attempt?.operation??null}))};
  };
  try{
   const first=await snapshot();if(!first)return fail();
   const binding=JSON.stringify(first);
   const active=async()=>await authorize({ownerId,jobId,revision,reference:JSON.parse(binding).reference})===true&&JSON.stringify(await snapshot())===binding&&await authorize({ownerId,jobId,revision,reference:JSON.parse(binding).reference})===true;
   if(!await active())return fail();
   const result=await composeExport({ownerId,jobId,revision});
   if(result?.kind!=='composed'||result.private!==true||result.ownerId!==ownerId||result.jobId!==jobId||result.revision!==revision||result.mediaType!=='video/mp4'||!Number.isFinite(result.seconds)||Math.abs(result.seconds-15)>0.12||JSON.stringify(result.sourceAssets)!==JSON.stringify(first.shots.map(s=>s.assetId))||!hex(result.sha256)||!(result.bytes instanceof Uint8Array)||result.bytes.length<16||result.bytes.length>max)return fail();
   const bytes=new Uint8Array(result.bytes),sha=hash(bytes);
   if(sha!==result.sha256)return fail();
   const limit=await privateBucket();
   if(limit===null||bytes.length>limit||!await active())return fail();
   const key=ownerId+'/'+jobId+'/exports/'+revision+'/'+sha+'.mp4';
   const api=storage.from(bucket);
   // A registered ambiguous transport may be read back, but remains open for erasure.
   if(await writeMedia({ownerId,jobId,revision,reference:first.reference,key,active,upload:()=>api.upload(key,bytes,{contentType:'video/mp4',cacheControl:'0',upsert:false})})!==true)return fail();
   const readLimit=await privateBucket();
   if(readLimit===null||bytes.length>readLimit||!await active())return fail();
   const {data,error}=await storage.from(bucket).download(key);
   if(error||data?.type!=='video/mp4'||data.size!==bytes.length)return fail();
   const saved=new Uint8Array(await data.arrayBuffer());
   const finalLimit=await privateBucket();
   if(saved.length!==bytes.length||hash(saved)!==sha||finalLimit===null||saved.length>finalLimit||!await active())return fail();
   // No public/signed URL or byte payload. This is storage verification, not a published export.
   return {kind:'stored-export',private:true,ownerId,jobId,revision,sha256:sha,sourceAssets:first.shots.map(s=>s.assetId),seconds:result.seconds,mediaType:'video/mp4'};
  }catch{return fail();}
 };
}

export async function createStoriesPilotStoredExporter({db,verifiedOwnerId,compose}={}){
 const composeExport=await createStoriesPilotExporter({db,verifiedOwnerId,compose});
 return makeStoredExport({store:storiesPilotStore(db,verifiedOwnerId),storage:db.storage,composeExport,authorize:storiesPilotMediaAuthorizer(db,verifiedOwnerId),verifiedOwnerId,writeMedia:storiesPilotMediaWriter(db,verifiedOwnerId),hash:bytes=>createHash('sha256').update(bytes).digest('hex')});
}
