import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readHudHudPresentationStatus} from '../lib/server/hudhud-presentation-status.mjs';
const owner='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const id='00000000-0000-4000-8000-000000000003',itemId='00000000-0000-4000-8000-000000000004',sha='a'.repeat(64);
const row={id,ownerId:owner,stage:'ready',format:'story',revision:3,frames:24,itemId,attemptId:itemId,outputSha256:sha,artifact:{sha256:sha,mediaType:'video/mp4',width:720,height:1280,frames:24,bytes:200}};
const item={id:itemId,owner_id:owner,media_type:'video/mp4',deleted_at:null,object_path:owner+'/'+itemId+'.mp4',byte_count:200};
const deps=(job=row,media=item)=>({verifyUser:async token=>token==='owner'?{id:owner}:token==='other'?{id:other}:token==='anonymous'?{id:owner,is_anonymous:true}:null,readJob:async()=>job,findActiveItem:async()=>media});
const read=(d=deps(),token='owner',jobId=id)=>readHudHudPresentationStatus({accessToken:token,jobId},d);
test('status never leaks cross-owner jobs or accepts anonymous identity',async()=>{
 assert.deepEqual(await read(deps(),'other'),{kind:'not-found'});
 assert.deepEqual(await read(deps(),'anonymous'),{kind:'unauthorized'});
 assert.deepEqual(await read(deps(),''),{kind:'unauthorized'});
 assert.deepEqual(await read(deps(),'owner','bad'),{kind:'not-found'});
});
test('pending and failed stages remain indeterminate, never invent progress',async()=>{
 for(const stage of ['queued','rendering','verifying','failed','cancelled']){
  const result=await read(deps({...row,stage}));
  assert.deepEqual(result,{kind:'status',status:{id,stage,format:'story',revision:3,percent:null}});
 }
});
test('only verified active private item yields 100 and no internal metadata',async()=>{
 assert.deepEqual(await read(),{kind:'status',status:{id,stage:'ready',format:'story',revision:3,percent:100,itemId}});
 for(const invalid of [null,{...item,deleted_at:'now'},{...item,owner_id:other},{...item,object_path:'public/file.mp4'},{...item,byte_count:201}]){
  assert.deepEqual(await read(deps(row,invalid)),{kind:'status',status:{id,stage:'unavailable',format:'story',revision:3,percent:null}});
 }
});
test('forged ready metadata and unavailable storage lookups fail closed',async()=>{
 await assert.rejects(read(deps({...row,outputSha256:'b'.repeat(64)})));
 await assert.rejects(read(deps({...row,itemId:other})));
 await assert.rejects(read({...deps(),findActiveItem:async()=>{throw Error('offline')}}));
});
