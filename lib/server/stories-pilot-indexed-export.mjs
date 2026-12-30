import {createHash} from 'node:crypto';
import {createStoriesPilotStoredExporter} from './stories-pilot-stored-export.mjs';
import {makeExportReader} from './stories-pilot-export-reader.mjs';
import {storiesPilotStore} from './stories-pilot-store.mjs';
import {storiesPilotMediaAuthorizer} from './stories-pilot-media-authorizer.mjs';
import {storiesPilotExportIndex} from './stories-pilot-export-index.mjs';

// Server-only orchestration. No public route, provider spend or receipt supplied by a client.
export function makeIndexedExportService({storeExport,index,readExport,verifiedOwnerId}){
 const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
 const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 const fail=()=>({kind:'unresolved'});
 if(!uuid(verifiedOwnerId)||![storeExport,index?.read,index?.record,readExport].every(f=>typeof f==='function'))throw Error('indexed-export-not-authorized');
 const context=c=>c?.ownerId===verifiedOwnerId&&uuid(c.jobId)&&Number.isSafeInteger(c.revision)&&c.revision>=0&&c.revision<=2147483647?{ownerId:c.ownerId,jobId:c.jobId,revision:c.revision}:null;
 const matches=(r,c)=>r?.ownerId===c.ownerId&&r.jobId===c.jobId&&r.revision===c.revision&&r.private===true&&r.mediaType==='video/mp4'&&hex(r.sha256)&&Number.isFinite(r.seconds)&&Math.abs(r.seconds-15)<=0.12;
 const canonical=(r,c)=>matches(r,c)&&r.kind==='stored-export'&&Array.isArray(r.sourceAssets)&&r.sourceAssets.length===2&&r.sourceAssets.every(hex)&&r.sourceAssets[0]!==r.sourceAssets[1]?{kind:'stored-export',private:true,...c,sha256:r.sha256,mediaType:'video/mp4',seconds:r.seconds,sourceAssets:[...r.sourceAssets]}:null;
 const verifiedRead=async c=>{
  const v=await readExport(c);
  if(!matches(v,c)||v.kind!=='read-export'||!(v.bytes instanceof Uint8Array)||v.bytes.length<16||v.bytes.length>32*1024*1024)return null;
  const bytes=new Uint8Array(v.bytes);
  if(createHash('sha256').update(bytes).digest('hex')!==v.sha256)return null;
  return {kind:'read-export',private:true,...c,sha256:v.sha256,mediaType:'video/mp4',seconds:v.seconds,bytes};
 };
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const confirm=async(r,c)=>{
  const v=await verifiedRead(c);
  return v&&v.sha256===r.sha256&&v.seconds===r.seconds&&same(canonical(await index.read(c),c),r)?r:fail();
 };
 return {
  async export(input){
   const c=context(input);if(!c)return fail();
   try{
    const existing=await index.read(c);
    if(existing!==null){const r=canonical(existing,c);return r?await confirm(r,c):fail();}
    const r=canonical(await storeExport(c),c);
    if(!r||await index.record(r)!==true)return fail();
    return await confirm(r,c);
   }catch{return fail();}
  },
  async download(input){
   const c=context(input);if(!c)return fail();
   try{
    const r=canonical(await index.read(c),c);if(!r)return fail();
    const v=await verifiedRead(c);
    return v&&v.sha256===r.sha256&&v.seconds===r.seconds&&same(canonical(await index.read(c),c),r)?v:fail();
   }catch{return fail();}
  }
 };
}

// Only an authenticated trusted caller may supply verifiedOwnerId. The compositor
// must run in an isolated worker. All schema-review RPCs must be approved first.
export async function createStoriesPilotIndexedExportService({db,verifiedOwnerId,compose}={}){
 const storeExport=await createStoriesPilotStoredExporter({db,verifiedOwnerId,compose});
 const index=storiesPilotExportIndex(db,verifiedOwnerId);
 const readExport=makeExportReader({store:storiesPilotStore(db,verifiedOwnerId),storage:db.storage,readReceipt:index.read,authorize:storiesPilotMediaAuthorizer(db,verifiedOwnerId),verifiedOwnerId,hash:bytes=>createHash('sha256').update(bytes).digest('hex')});
 return makeIndexedExportService({storeExport,index,readExport,verifiedOwnerId});
}
