import test from 'node:test';
import assert from 'node:assert/strict';
import {newPilotJob,advancePilotJob} from '../lib/server/stories-pilot-job.mjs';
import {ingestAtlasPilotShot} from '../lib/server/stories-pilot-ingest.mjs';

function fixture(){
 const context={ownerId:'owner',jobId:'job',shot:0,attemptId:'a',operation:'p'};
 let job=newPilotJob({id:'job',ownerId:'owner',reference:{characterId:'char',version:'version',sha256:'a'.repeat(64)},seconds:[7,8],capCents:500});
 const change=(kind,extra={})=>{const result=advancePilotJob(job,{...context,kind,expectedRevision:job.revision,...extra});assert.equal(result.ok,true);job=result.job;};
 change('claim');change('accepted');
 const calls=[];
 const deps={store:{get:async()=>structuredClone(job),compareAndSwap:async(id,owner,revision,next)=>{if(job.revision!==revision)return false;job=next;return true;}},poll:async()=>{calls.push('poll');return {kind:'ingest',video:{type:'url',url:'fixture'}};},download:async()=>{calls.push('download');return {kind:'downloaded',mediaType:'video/mp4',bytes:Buffer.alloc(32)};},verifyVideo:async({sha256})=>{calls.push('verify');return {kind:'verified',sha256};},putPrivate:async({ownerId,assetId,sha256})=>{calls.push('store');return {kind:'stored',private:true,ownerId,assetId,sha256};}};
 return {context,deps,change,calls,get job(){return job;},run:()=>ingestAtlasPilotShot(deps,context)};
}
test('only verified privately stored bytes complete a shot; replay is read-only',async()=>{const f=fixture();assert.deepEqual(await f.run(),{kind:'stored'});assert.equal(f.job.shots[0].attempt.phase,'completed');assert.match(f.job.shots[0].assetSha256,/^[a-f0-9]{64}$/);assert.equal(f.job.committedCents,70);assert.deepEqual(f.calls,['poll','download','verify','store']);assert.deepEqual(await f.run(),{kind:'stored'});assert.equal(f.calls.length,4);});
test('pending and unknown never download',async()=>{for(const kind of ['pending','unknown']){const f=fixture();f.deps.poll=async()=>({kind});assert.equal((await f.run()).kind,kind==='pending'?'pending':'unresolved');assert.equal(f.calls.length,0);}});
test('terminal provider failure preserves exposure',async()=>{const f=fixture();f.deps.poll=async()=>({kind:'failed'});assert.equal((await f.run()).kind,'failed');assert.equal(f.job.committedCents,70);assert.equal(f.job.shots[0].attempt.phase,'failed');});
test('cross-owner and stale attempt cannot poll',async()=>{for(const patch of [{ownerId:'other'},{attemptId:'old'},{operation:'other'}]){const f=fixture();Object.assign(f.context,patch);assert.equal((await f.run()).kind,'stale');assert.equal(f.calls.length,0);}});
test('decoder failure or changed bytes cannot be stored',async()=>{for(const mutate of [false,true]){const f=fixture();f.deps.verifyVideo=async({bytes,sha256})=>{if(mutate)bytes[0]=1;return {kind:mutate?'verified':'rejected',sha256};};assert.equal((await f.run()).kind,'unresolved');assert.equal(f.calls.includes('store'),false);assert.equal(f.job.shots[0].assetId,null);}});
test('untrusted storage receipt cannot complete',async()=>{const f=fixture();f.deps.putPrivate=async x=>({kind:'stored',private:false,ownerId:x.ownerId,assetId:x.assetId,sha256:x.sha256});assert.equal((await f.run()).kind,'unresolved');assert.equal(f.job.shots[0].assetId,null);});
test('cancellation during decode prevents private write',async()=>{const f=fixture();f.deps.verifyVideo=async({sha256})=>{f.change('cancel');return {kind:'verified',sha256};};assert.equal((await f.run()).kind,'stale');assert.equal(f.calls.includes('store'),false);});
test('CAS conflict preserves concurrent second shot without repeating download',async()=>{const f=fixture();const cas=f.deps.store.compareAndSwap;let once=true;f.deps.store.compareAndSwap=async(...args)=>{if(once){once=false;f.change('claim',{shot:1,attemptId:'b'});return false;}return cas(...args);};assert.equal((await f.run()).kind,'stored');assert.equal(f.job.shots[1].attempt.id,'b');assert.equal(f.job.committedCents,150);assert.equal(f.calls.filter(c=>c==='download').length,1);});
test('cancel after private write cannot mark completed; no paid retry',async()=>{const f=fixture();const put=f.deps.putPrivate;f.deps.putPrivate=async x=>{const receipt=await put(x);f.change('cancel');return receipt;};assert.equal((await f.run()).kind,'stale');assert.equal(f.job.shots[0].assetId,null);assert.equal(f.job.committedCents,70);});
