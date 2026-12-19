import {createHash} from 'node:crypto';
const BUCKET='stories-pilot-private';
const MAX=32*1024*1024;
const token=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const digest=b=>createHash('sha256').update(b).digest('hex');
const validBytes=b=>Buffer.isBuffer(b)&&b.length>=16&&b.length<=MAX;
const fail=()=>({kind:'unresolved'});

// Service-role only; provision and review the dedicated bucket before enabling the worker.
// Never sign, list or expose object paths. Upload is insert-only; read-back proves the bytes.
export function storiesPilotPrivateMedia({storage,store,verifiedOwnerId}){
 if(!token(verifiedOwnerId))throw Error('invalid-owner');
 const bucket=async()=>{
  const {data,error}=await storage.getBucket(BUCKET);
  if(error||data?.id!==BUCKET||data.public!==false||!Number.isSafeInteger(data.file_size_limit)||data.file_size_limit<16||data.file_size_limit>MAX||JSON.stringify(data.allowed_mime_types)!=='["video/mp4"]')return null;
  return {api:storage.from(BUCKET),limit:data.file_size_limit};
 };
 const path=(jobId,assetId)=>`${verifiedOwnerId}/${jobId}/${assetId}.mp4`;
 const read=async({api,limit},key)=>{
  const {data,error}=await api.download(key);
  if(error||!data||data.type!=='video/mp4'||!Number.isSafeInteger(data.size)||data.size<16||data.size>limit)return null;
  const bytes=Buffer.from(await data.arrayBuffer());
  return validBytes(bytes)&&bytes.length===data.size?bytes:null;
 };
 const job=async id=>{
  const j=await store.get(id,verifiedOwnerId);
  return j?.id===id&&j.ownerId===verifiedOwnerId&&!j.cancelled?j:null;
 };
 return {
  async putPrivate(input){
   const {ownerId,jobId,shot,attemptId,operation,assetId,sha256,bytes,seconds,mediaType}=input??{};
   if(ownerId!==verifiedOwnerId||![jobId,attemptId,operation].every(token)||![0,1].includes(shot)||!hex(assetId)||!hex(sha256)||mediaType!=='video/mp4'||!validBytes(bytes)||digest(bytes)!==sha256||assetId!==digest(JSON.stringify([ownerId,jobId,shot,attemptId,operation])))return fail();
   const immutable=Buffer.from(bytes);
   const active=async()=>{
    const j=await job(jobId),s=j?.shots?.[shot],a=s?.attempt;
    return s?.seconds===seconds&&a?.id===attemptId&&a.operation===operation&&(a.phase==='running'||(a.phase==='completed'&&s.assetId===assetId&&s.assetSha256===sha256));
   };
   try{
    if(!await active())return fail();
    const initial=await bucket();if(!initial||immutable.length>initial.limit||!await active())return fail();
    const key=path(jobId,assetId);
    // A timeout or conflict may mean the upload already succeeded. Never overwrite.
    try{await initial.api.upload(key,immutable,{contentType:'video/mp4',cacheControl:'0',upsert:false});}catch{}
    const checked=await bucket();if(!checked||immutable.length>checked.limit||!await active())return fail();
    const saved=await read(checked,key);
    const final=await bucket();
    if(!saved||!final||saved.length>final.limit||digest(saved)!==sha256||!await active())return fail();
    return {kind:'stored',private:true,ownerId,assetId,sha256};
   }catch{return fail();}
  },
  async readShot({ownerId,jobId,shot,assetId}={}){
   if(ownerId!==verifiedOwnerId||!token(jobId)||![0,1].includes(shot)||!hex(assetId))return fail();
   const active=async()=>{
    const s=(await job(jobId))?.shots?.[shot];
    return s?.assetId===assetId&&['completed','failed'].includes(s.attempt?.phase)&&hex(s.assetSha256)&&Number.isInteger(s.seconds)&&s.seconds>=2&&s.seconds<=10?`${s.seconds}:${s.assetSha256}`:null;
   };
   try{
    const snapshot=await active();if(snapshot===null)return fail();
    const [duration,expectedSha]=snapshot.split(':');const seconds=Number(duration);
    const api=await bucket();if(!api||await active()!==snapshot)return fail();
    const bytes=await read(api,path(jobId,assetId));
    const final=await bucket();
    if(!bytes||!final||bytes.length>final.limit||digest(bytes)!==expectedSha||await active()!==snapshot)return fail();
    return {kind:'read',private:true,ownerId,jobId,assetId,sha256:digest(bytes),seconds,mediaType:'video/mp4',bytes};
   }catch{return fail();}
  }
 };
}
