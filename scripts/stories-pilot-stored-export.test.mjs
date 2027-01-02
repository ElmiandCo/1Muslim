import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makeStoredExport} from '../lib/server/stories-pilot-stored-export.mjs';

async function exercise(make,hash,assert){
 const ownerId='11111111-1111-1111-1111-111111111111',jobId='22222222-2222-2222-2222-222222222222',version='33333333-3333-3333-3333-333333333333';
 const ctx={ownerId,jobId,revision:5},bytes=new Uint8Array(20).fill(3);
 const reference={characterId:'synthetic-hero',version,sha256:'a'.repeat(64)},shots=[1,2].map(i=>({assetId:String(i).repeat(64),assetSha256:String(i+2).repeat(64),attempt:{phase:'completed',operation:'op-'+i}}));
 function fixture(mode){
  const currentShots=shots.map(s=>({...s,attempt:{...s.attempt,operation:mode==='duplicate-operation'?shots[0].attempt.operation:s.attempt.operation},assetSha256:mode==='duplicate-digest'?shots[0].assetSha256:s.assetSha256}));
  let allowed=true,revision=5,publicBucket=false,bucketLimit=32*1024*1024,uploads=0,reads=0,composes=0,saved;
  const storage={async getBucket(id){return {data:{id,public:publicBucket||mode==='public',file_size_limit:bucketLimit,allowed_mime_types:['video/mp4']}}},from(){return {async upload(key,data,options){assert(key===ownerId+'/'+jobId+'/exports/5/'+hash(bytes)+'.mp4');assert(options.upsert===false);uploads++;saved=new Uint8Array(data);if(mode==='operation-upload')currentShots[1].attempt.operation='changed';if(mode==='revoke-upload')allowed=false;if(mode==='public-upload')publicBucket=true;if(mode==='limit-upload')bucketLimit=16;if(mode==='revision-upload')revision++;if(mode==='lost-response')throw Error('timeout')},async download(){reads++;if(mode==='operation-read')currentShots[1].attempt.operation='changed';if(mode==='revoke-read')allowed=false;if(mode==='limit-read')bucketLimit=16;const b=mode==='tamper'?new Uint8Array(20).fill(9):saved;return {data:{type:'video/mp4',size:b.length,async arrayBuffer(){if(mode==='limit-buffer')bucketLimit=16;return b.buffer}}}}}}};
  const store={async get(){if(mode==='revoke-pre-upload-snapshot'&&composes===1&&uploads===0||mode==='revoke-final-snapshot'&&reads===1)allowed=false;return {id:jobId,ownerId,revision,cancelled:false,reference,shots:currentShots}}};
  const composeExport=async()=>{composes++;if(mode==='operation-compose')currentShots[1].attempt.operation='changed';return {kind:'composed',private:true,ownerId,jobId,revision:5,mediaType:'video/mp4',seconds:15,sourceAssets:shots.map(s=>s.assetId),sha256:mode==='bad-hash'?'f'.repeat(64):hash(bytes),bytes}};
  const run=make({store,storage,composeExport,authorize:async()=>{if(mode==='revision-auth')revision++;return allowed;},verifiedOwnerId:ownerId,hash,writeMedia:async ({active,upload})=>{if(!await active())return false;try{await upload()}catch{}return true;}});
  return {run,counts:()=>[uploads,reads,composes]};
 }
 for(const mode of ['success','lost-response']){
  const f=fixture(mode),r=await f.run(ctx);assert(r.kind==='stored-export');assert(r.sha256===hash(bytes));assert(!('bytes'in r)&&!('url'in r)&&!('key'in r));assert(f.counts().join(',')==='1,1,1');
 }
 for(const mode of ['public','bad-hash','tamper','revoke-upload','public-upload','revision-upload','revoke-read','limit-upload','limit-read','limit-buffer','revoke-pre-upload-snapshot','revoke-final-snapshot']){
  const f=fixture(mode),r=await f.run(ctx);assert(r.kind==='unresolved');if(['public','bad-hash','revoke-pre-upload-snapshot'].includes(mode))assert(f.counts()[0]===0);if(['revoke-upload','public-upload','revision-upload','limit-upload'].includes(mode))assert(f.counts()[1]===0);
 }
 for(const mode of ['duplicate-digest','revision-auth']){const f=fixture(mode);assert((await f.run(ctx)).kind==='unresolved');assert(f.counts().join(',')==='0,0,0');}
 for(const [mode,counts] of [['duplicate-operation','0,0,0'],['operation-compose','0,0,1'],['operation-upload','1,0,1'],['operation-read','1,1,1']]){const f=fixture(mode);assert((await f.run(ctx)).kind==='unresolved',mode);assert(f.counts().join(',')===counts,mode);}
 const f=fixture('success');assert((await f.run({...ctx,ownerId:jobId})).kind==='unresolved');assert((await f.run({...ctx,revision:6})).kind==='unresolved');assert(f.counts().join(',')==='0,0,0');
}

test('private export storage read-back, isolation, revision, consent and retry',async()=>exercise(makeStoredExport,b=>createHash('sha256').update(b).digest('hex'),assert.ok));
