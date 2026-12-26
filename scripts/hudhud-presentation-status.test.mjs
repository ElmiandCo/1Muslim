import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readHudHudPresentationStatus,cancelHudHudPresentation,isHudHudPresentationSameOrigin,listHudHudPresentationStatuses} from '../lib/server/hudhud-presentation-status.mjs';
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

test('cancellation enforces a strict same-origin request',()=>{
 const url='https://1muslim.live/api/drive/presentations/'+id;
 assert.equal(isHudHudPresentationSameOrigin('https://1muslim.live',url),true);
 for(const origin of [null,'null','https://other.test','http://1muslim.live','https://1muslim.live.evil.test','https://1muslim.live/','https://1muslim.live, https://other.test'])assert.equal(isHudHudPresentationSameOrigin(origin,url),false);
});
test('cancellation is owner scoped, anonymous denied, and terminal states never mutated',async()=>{
 let calls=0;
 const d={...deps(),cancelJob:async()=>{calls++;throw Error('unexpected mutation')}};
 const cancel=(token='owner',rowOverride=row)=>cancelHudHudPresentation({accessToken:token,jobId:id},{...d,readJob:async()=>rowOverride});
 assert.equal((await cancel('other')).kind,'not-found');
 assert.equal((await cancel('anonymous')).kind,'unauthorized');
 assert.equal((await cancel()).kind,'conflict');
 assert.equal((await cancel('owner',{...row,stage:'failed'})).kind,'conflict');
 assert.deepEqual(await cancel('owner',{...row,stage:'cancelled'}),{kind:'status',status:{id,stage:'cancelled',format:'story',revision:3,percent:null}});
 assert.equal(calls,0);
});
test('cancellation retries a heartbeat race and returns only durable cancelled state',async()=>{
 let current={...row,stage:'rendering'},calls=0;
 const result=await cancelHudHudPresentation({accessToken:'owner',jobId:id},{...deps(),readJob:async()=>current,cancelJob:async(o,j,r)=>{
  assert.equal(o,owner);assert.equal(j,id);assert.equal(r,current.revision);
  calls++;current={...current,revision:r+1};
  if(calls===1)return {ok:false,reason:'stale-or-unauthorized'};
  current={...current,stage:'cancelled'};return {ok:true,job:current};
 }});
 assert.equal(calls,2);assert.deepEqual(result,{kind:'status',status:{id,stage:'cancelled',format:'story',revision:5,percent:null}});
});
test('completed publication wins race; repeated contention stays bounded and never fabricates cancellation',async()=>{
 let current={...row,stage:'verifying'},calls=0;
 const invoke=cancelJob=>cancelHudHudPresentation({accessToken:'owner',jobId:id},{...deps(),readJob:async()=>current,cancelJob});
 assert.equal((await invoke(async()=>{current={...current,stage:'ready',revision:4};return {ok:false,reason:'terminal-job'}})).kind,'conflict');
 current={...row,stage:'rendering'};
 assert.equal((await invoke(async()=>{calls++;return {ok:false,reason:'stale-or-unauthorized'}})).kind,'conflict');assert.equal(calls,3);
 await assert.rejects(invoke(async()=>({ok:true,job:{...current,stage:'ready',revision:4}})));
});

test('job discovery authenticates once and returns only durable projected status',async()=>{
 let auth=0,listed=0;
 const d={...deps(),verifyUser:async token=>{auth++;return token==='owner'?{id:owner}:null},listJobIds:async o=>{listed++;assert.equal(o,owner);return [id]}};
 assert.deepEqual(await listHudHudPresentationStatuses({accessToken:'owner'},d),{kind:'list',jobs:[{id,stage:'ready',format:'story',revision:3,percent:100,itemId}]});
 assert.equal(auth,1);assert.equal(listed,1);
 assert.deepEqual(await listHudHudPresentationStatuses({accessToken:'anon'},d),{kind:'unauthorized'});assert.equal(listed,1);
 assert.deepEqual(await listHudHudPresentationStatuses({accessToken:'owner'},{...d,listJobIds:async()=>[]}),{kind:'list',jobs:[]});
});
test('discovery fails closed for invalid, excessive, duplicate or cross-owner results',async()=>{
 const invoke=(ids,job=row)=>listHudHudPresentationStatuses({accessToken:'owner'},{...deps(job),listJobIds:async()=>ids});
 for(const ids of [null,['bad'],[id,id],Array(21).fill(id)])await assert.rejects(invoke(ids));
 await assert.rejects(invoke([id],{...row,ownerId:other}));
 const deleted=await listHudHudPresentationStatuses({accessToken:'owner'},{...deps(row,null),listJobIds:async()=>[id]});
 assert.equal(deleted.jobs[0].stage,'unavailable');assert.equal(deleted.jobs[0].percent,null);
});

import {listPrivateMedia} from '../lib/server/hudhud-private-media-sign.mjs';
const mediaRow={...item,created_at:'2026-12-21T00:00:00.000Z'};
test('private media listing uses verified identity and strips owner paths and bearer links',async()=>{
 let queries=0;
 const d={verifyUser:async t=>t==='owner'?{id:owner}:t==='anon-user'?{id:owner,is_anonymous:true}:null,
  listActiveItems:async(o,n)=>{queries++;assert.equal(o,owner);assert.equal(n,51);return [{...mediaRow,signedUrl:'not returned'}]}};
 assert.deepEqual(await listPrivateMedia({accessToken:'owner'},d),{kind:'list',items:[{id:itemId,mediaType:'video/mp4',bytes:200,createdAt:mediaRow.created_at}],hasMore:false});
 for(const token of ['', 'anon-user','other'])assert.deepEqual(await listPrivateMedia({accessToken:token},d),{kind:'unauthorized'});
 assert.equal(queries,1);
});
test('private media recent list fails closed on malformed, deleted or foreign records',async()=>{
 const invoke=rows=>listPrivateMedia({accessToken:'owner'},{verifyUser:async()=>({id:owner}),listActiveItems:async()=>rows});
 for(const bad of [null,[{...mediaRow,owner_id:other}],[{...mediaRow,deleted_at:'now'}],[{...mediaRow,object_path:'public/video.mp4'}],[{...mediaRow,byte_count:-1}],[mediaRow,mediaRow],Array(52).fill(mediaRow)])await assert.rejects(invoke(bad));
 const rows=Array.from({length:51},(_,i)=>{const id='00000000-0000-4000-8000-'+String(i+100).padStart(12,'0');return {...mediaRow,id,object_path:owner+'/'+id+'.mp4'}});
 const result=await invoke(rows);assert.equal(result.items.length,50);assert.equal(result.hasMore,true);
 assert.deepEqual(await invoke([]),{kind:'list',items:[],hasMore:false});
});
