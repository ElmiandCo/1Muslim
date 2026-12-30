import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makeExportReader} from '../lib/server/stories-pilot-export-reader.mjs';

async function exercise(make,hash,assert){
 const ownerId='11111111-1111-1111-1111-111111111111',jobId='22222222-2222-2222-2222-222222222222',version='33333333-3333-3333-3333-333333333333';
 const ctx={ownerId,jobId,revision:5},bytes=new Uint8Array(20).fill(3),sha256=hash(bytes);
 const reference={characterId:'synthetic-hero',version,sha256:'a'.repeat(64)},shots=[1,2].map(i=>({assetId:String(i).repeat(64),assetSha256:String(i+2).repeat(64),attempt:{phase:'completed',operation:'operation-'+i}}));
 function fixture(mode){
  const currentShots=shots.map(s=>({...s,attempt:{...s.attempt,operation:mode==='duplicate-operation'?shots[0].attempt.operation:s.attempt.operation},assetSha256:mode==='duplicate-digest'?shots[0].assetSha256:s.assetSha256}));
  let allowed=true,revision=5,publicBucket=false,bucketLimit=32*1024*1024,reads=0,receiptChanged=false,materializations=0,authCalls=0,bucketChecks=0,receiptReads=0;
  const receipt={kind:'stored-export',private:true,...ctx,sha256,mediaType:'video/mp4',seconds:15,sourceAssets:shots.map(s=>s.assetId)};
  const storage={async getBucket(id){bucketChecks++;if(bucketChecks===3){if(mode==='revoke-final-cap')allowed=false;if(mode==='revision-final-cap')revision++;}return {data:{id,public:publicBucket||mode==='public',file_size_limit:bucketLimit,allowed_mime_types:['video/mp4']}}},from(){return {async download(key){reads++;assert(key===ownerId+'/'+jobId+'/exports/5/'+sha256+'.mp4');if(mode==='revoke')allowed=false;if(mode==='revision')revision++;if(mode==='operation-after')currentShots[1].attempt.operation='changed-operation';if(mode==='public-after')publicBucket=true;if(mode==='receipt-after')receiptChanged=true;if(mode==='limit-download')bucketLimit=16;const b=mode==='tamper'?new Uint8Array(20).fill(9):bytes;return {data:{type:'video/mp4',size:mode==='oversize'?33*1024*1024:b.length,async arrayBuffer(){materializations++;if(mode==='oversize'||mode==='limit-download')throw Error('must not read');if(mode==='limit-buffer')bucketLimit=16;return b.buffer}}}}}}};
  const store={async get(){return {id:jobId,ownerId,revision,cancelled:false,reference,shots:currentShots}}};
  const readReceipt=async()=>{if(++receiptReads===4){if(mode==='revoke-final-receipt')allowed=false;if(mode==='revision-final-receipt')revision++;}return mode==='missing'?null:{...receipt,ownerId:mode==='wrong-receipt-owner'?jobId:ownerId,sha256:receiptChanged?'f'.repeat(64):sha256,sourceAssets:mode==='wrong-source'?['f'.repeat(64),shots[1].assetId]:receipt.sourceAssets};};
  return {run:make({store,storage,readReceipt,authorize:async(c)=>{assert(c.revision===ctx.revision);authCalls++;if(mode==='limit-auth'&&authCalls===2)bucketLimit=16;return allowed},verifiedOwnerId:ownerId,hash}),reads:()=>reads,materializations:()=>materializations};
 }
 const f=fixture('success'),out=await f.run({...ctx,sha256:'f'.repeat(64)});
 assert(out.kind==='read-export');assert(hash(out.bytes)===sha256);assert(!('url'in out)&&!('key'in out));assert(f.reads()===1);
 for(const mode of ['duplicate-operation','duplicate-digest','missing','wrong-receipt-owner','wrong-source','public','tamper','oversize','revoke','revision','public-after','operation-after','receipt-after','limit-download','limit-buffer','limit-auth','revoke-final-cap','revision-final-cap','revoke-final-receipt','revision-final-receipt']){
  const x=fixture(mode);assert((await x.run(ctx)).kind==='unresolved',mode);
  if(['duplicate-operation','duplicate-digest','missing','wrong-receipt-owner','wrong-source','public'].includes(mode))assert(x.reads()===0);
  if(mode==='limit-download')assert(x.materializations()===0);
 }
 const x=fixture('success');assert((await x.run({...ctx,ownerId:jobId})).kind==='unresolved');assert((await x.run({...ctx,revision:6})).kind==='unresolved');assert(x.reads()===0);
}

test('private export reader rejects stale receipts, revocation and substitution',async()=>exercise(makeExportReader,b=>createHash('sha256').update(b).digest('hex'),assert.ok));
