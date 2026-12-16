import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advanceStoriesPilotWorker,createStoriesPilotWorker} from '../lib/server/stories-pilot-worker.mjs';
const owner='11111111-1111-1111-1111-111111111111',jobId='22222222-2222-2222-2222-222222222222';
const context={jobId,shot:0,attemptId:'attempt1'};
function fixture(phase='running'){
 let state={id:jobId,ownerId:owner,revision:1,cancelled:false,reference:{characterId:'c',version:'v',sha256:'a'.repeat(64)},shots:[{assetId:'b'.repeat(64),assetSha256:'c'.repeat(64),attempt:{id:'attempt1',phase,operation:'op1'}}]};
 let consent=true;const calls=[];
 const deps={verifiedOwnerId:owner,store:{async get(){return structuredClone(state)}},journal:{},authorize:async()=>consent,
  recover:async(_d,c)=>{calls.push('recover');assert.equal(c.ownerId,owner);return {kind:'recovered',operation:'private'}},
  ingest:async(d,c)=>{assert.equal(c.operation,'op1');for(const key of ['poll','download','verifyVideo','putPrivate']){const r=await d[key]();if(r.kind!=='ok')return {kind:'unresolved'}}return {kind:'stored',url:'private'}},
  poll:async()=>{calls.push('poll');return {kind:'ok'}},download:async()=>{calls.push('download');return {kind:'ok'}},verifyVideo:async()=>{calls.push('verify');return {kind:'ok'}},putPrivate:async()=>{calls.push('put');return {kind:'ok'}}};
 return {deps,calls,revoke(){consent=false},cancel(){state.cancelled=true;state.revision++},replace(){state.shots[0].attempt.id='new';state.revision++},changeRef(){state.reference.version='new';state.revision++},foreign(){state.ownerId='other'}};
}
test('running tick uses the exact owner and returns only sanitized status',async()=>{const f=fixture();assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:'stored'});assert.deepEqual(f.calls,['poll','download','verify','put'])});
test('unknown/submitting recover only; never invoke transport',async()=>{for(const phase of ['unknown','submitting']){const f=fixture(phase);assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:'recovered'});assert.deepEqual(f.calls,['recover'])}});
test('wrong owner, stale attempt, revoked consent and cancelled jobs fail closed',async()=>{for(const mode of ['foreign','replace','revoke','cancel']){const f=fixture();f[mode]();assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:'blocked'});assert.deepEqual(f.calls,[])}});
test('consent revocation during poll blocks all downstream media processing',async()=>{const f=fixture();f.deps.poll=async()=>{f.calls.push('poll');f.revoke();return {kind:'ok'}};assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:'unresolved'});assert.deepEqual(f.calls,['poll'])});
test('attempt or reference replacement while downloading blocks decoder and storage',async()=>{for(const mode of ['replace','changeRef']){const f=fixture();f.deps.download=async()=>{f.calls.push('download');f[mode]();return {kind:'ok'}};assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:'unresolved'});assert.deepEqual(f.calls,['poll','download'])}});
test('cancellation while consent check is pending prevents transport',async()=>{const f=fixture();f.deps.authorize=async()=>{f.cancel();return true};assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:'blocked'});assert.deepEqual(f.calls,[])});
test('terminal state does not poll or recover; missing trusted callbacks fail closed',async()=>{for(const phase of ['completed','failed']){const f=fixture(phase);assert.equal((await advanceStoriesPilotWorker(f.deps,context)).kind,phase==='completed'?'stored':'failed');assert.deepEqual(f.calls,[])}const f=fixture();delete f.deps.verifyVideo;assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:'blocked'});await assert.rejects(createStoriesPilotWorker({db:{},verifiedOwnerId:owner}),/worker-not-authorized/)});
test('revocation during private upload prevents returning a completion receipt',async()=>{const f=fixture();f.deps.putPrivate=async()=>{f.calls.push('put');f.revoke();return {kind:'ok'}};assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:'unresolved'});assert.deepEqual(f.calls,['poll','download','verify','put'])});
