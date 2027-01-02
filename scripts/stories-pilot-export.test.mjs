import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {exportStoriesPilot} from '../lib/server/stories-pilot-export.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
function fixture(){
 const clips=[Buffer.alloc(20,1),Buffer.alloc(20,2)],output=Buffer.alloc(20,3);
 const ctx={ownerId:'owner',jobId:'job',revision:8};
 const job={id:'job',ownerId:'owner',revision:8,cancelled:false,reference:{characterId:'character',version:'v1',sha256:'a'.repeat(64)},shots:clips.map((b,i)=>({assetId:String(i+1).repeat(64),assetSha256:digest(b),seconds:7+i,attempt:{phase:'completed'}}))};
 let reads=0,composes=0;
 const deps={verifiedOwnerId:'owner',store:{get:async()=>structuredClone(job)},authorize:async()=>true,readShot:async({shot})=>{reads++;const s=job.shots[shot];return {kind:'read',private:true,ownerId:'owner',jobId:'job',assetId:s.assetId,sha256:s.assetSha256,seconds:s.seconds,mediaType:'video/mp4',bytes:clips[shot]};},compose:async inputs=>{composes++;assert.deepEqual(inputs.map(x=>x.bytes),clips);return {mediaType:'video/mp4',seconds:15,width:1280,height:720,audio:false,bytes:output};}};
 return {ctx,job,deps,clips,output,counts:()=>[reads,composes],run:()=>exportStoriesPilot(deps,ctx)};
}
test('ordered private clips and failed replacement preserve prior verified assets',async()=>{const f=fixture();f.job.shots[1].attempt.phase='failed';const r=await f.run();assert.equal(r.kind,'composed');assert.equal(r.sha256,digest(f.output));assert.deepEqual(r.sourceAssets,f.job.shots.map(s=>s.assetId));assert.deepEqual(f.counts(),[2,1]);f.output.fill(0);assert.equal(r.sha256,digest(r.bytes));});
test('wrong owner, pending replacement and stale revision do no work',async()=>{for(const change of [f=>f.ctx.ownerId='other',f=>f.job.shots[1].attempt.phase='running',f=>f.job.revision++,f=>f.job.shots[1].assetId=f.job.shots[0].assetId]){const f=fixture();change(f);assert.deepEqual(await f.run(),{kind:'unresolved'});assert.deepEqual(f.counts(),[0,0]);}});
test('identical source bytes under different asset IDs never enter composition',async()=>{const f=fixture();f.clips[1]=Buffer.from(f.clips[0]);f.job.shots[1].assetSha256=f.job.shots[0].assetSha256;assert.deepEqual(await f.run(),{kind:'unresolved'});assert.deepEqual(f.counts(),[0,0]);});
test('substituted bytes or metadata block composition',async()=>{for(const change of [v=>v.bytes=Buffer.alloc(20,9),v=>v.private=false,v=>v.ownerId='other',v=>v.seconds=10]){const f=fixture(),read=f.deps.readShot;f.deps.readShot=async c=>{const v=await read(c);change(v);return v;};assert.deepEqual(await f.run(),{kind:'unresolved'});assert.deepEqual(f.counts(),[1,0]);}});
test('revocation after first read prevents second read and compose',async()=>{const f=fixture();f.deps.authorize=async()=>f.counts()[0]===0;assert.deepEqual(await f.run(),{kind:'unresolved'});assert.deepEqual(f.counts(),[1,0]);});
test('cancellation or replacement during composition never returns bytes',async()=>{for(const change of [f=>f.job.cancelled=true,f=>f.job.revision++,f=>f.job.reference.version='v2']){const f=fixture(),compose=f.deps.compose;f.deps.compose=async c=>{const v=await compose(c);change(f);return v;};assert.deepEqual(await f.run(),{kind:'unresolved'});assert.deepEqual(f.counts(),[2,1]);}});
test('invalid composition metadata or worker failure does not return bytes',async()=>{for(const change of [v=>v.seconds=14,v=>v.width=640,v=>v.audio=true,()=>{throw Error('private');}]){const f=fixture(),compose=f.deps.compose;f.deps.compose=async c=>{const v=await compose(c);change(v);return v;};assert.deepEqual(await f.run(),{kind:'unresolved'});}});
test('consent revoked during final snapshot cannot release composed bytes',async()=>{
 const f=fixture();let allowed=true;const get=f.deps.store.get;
 f.deps.store.get=async(...args)=>{const state=await get(...args);if(f.counts()[1]===1)allowed=false;return state;};
 f.deps.authorize=async()=>allowed;
 assert.deepEqual(await f.run(),{kind:'unresolved'});assert.deepEqual(f.counts(),[2,1]);
});
test('duplicate provider operation under distinct assets cannot enter composition',async()=>{
 const f=fixture();for(const shot of f.job.shots)shot.attempt.operation='same-operation';
 assert.deepEqual(await f.run(),{kind:'unresolved'});assert.deepEqual(f.counts(),[0,0]);
});
test('provider operation rebinding within a revision cannot release export bytes',async()=>{
 const f=fixture();f.job.shots[0].attempt.operation='one';f.job.shots[1].attempt.operation='two';
 const compose=f.deps.compose;f.deps.compose=async c=>{const v=await compose(c);f.job.shots[1].attempt.operation='three';return v;};
 assert.deepEqual(await f.run(),{kind:'unresolved'});assert.deepEqual(f.counts(),[2,1]);
});
test('distinct operations preserve normal export and failed replacement fallback',async()=>{
 const f=fixture();f.job.shots[0].attempt.operation='one';f.job.shots[1].attempt.operation='two';f.job.shots[1].attempt.phase='failed';
 assert.equal((await f.run()).kind,'composed');assert.deepEqual(f.counts(),[2,1]);
});
