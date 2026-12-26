import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advanceStoriesPilotWorker,createStoriesPilotWorker} from '../lib/server/stories-pilot-worker.mjs';
const owner='11111111-1111-1111-1111-111111111111',jobId='22222222-2222-2222-2222-222222222222';
const context={jobId,shot:0,attemptId:'attempt1'};
function fixture(phase='running'){
 let state={id:jobId,ownerId:owner,revision:1,cancelled:false,reference:{characterId:'c',version:'v',sha256:'a'.repeat(64)},shots:[{assetId:'b'.repeat(64),assetSha256:'c'.repeat(64),attempt:{id:'attempt1',phase,operation:'op1'}}]};
 let consent=true;const calls=[];
 const deps={verifiedOwnerId:owner,store:{async get(){return structuredClone(state)},async compareAndSwap(id,ownerId,revision,next){if(id!==jobId||ownerId!==owner||revision!==state.revision||next.revision!==revision+1)return false;state=structuredClone(next);return true}},journal:{async read(c){assert.deepEqual(c,{ownerId:owner,jobId,shot:0,attemptId:'attempt1'});return {kind:'accepted',operation:'op1'}}},authorize:async()=>consent,
  recover:async(_d,c)=>{calls.push('recover');assert.equal(c.ownerId,owner);state.shots[0].attempt.phase='running';state.revision++;return {kind:'recovered',operation:'private'}},
  ingest:async(d,c)=>{assert.equal(c.operation,'op1');for(const key of ['poll','download','verifyVideo','putPrivate']){const r=await d[key]();if(r.kind!=='ok')return {kind:'unresolved'}}const next=structuredClone(state);next.revision++;next.shots[0].attempt.phase='completed';if(!await d.store.compareAndSwap(jobId,owner,state.revision,next))return {kind:'unresolved'};return {kind:'stored',url:'private'}},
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
test('ingest success without durable terminal state is not reported as stored',async()=>{const f=fixture();f.deps.ingest=async()=>({kind:'stored'});assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:'unresolved'})});

test('recovery cannot report success without a durable accepted operation',async()=>{
 for(const phase of ['unknown','submitting']){
  const f=fixture(phase);f.deps.recover=async()=>({kind:'recovered'});
  assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:'unresolved'});
  assert.deepEqual(f.calls,[]);
 }
});

test('running operation requires its exact durable ownership receipt before any transport',async()=>{
 for(const receipt of [null,{kind:'missing'},{kind:'unavailable'},{kind:'begun'},{kind:'uncertain'},{kind:'accepted',operation:'other'},{kind:'accepted',operation:null}]){
  const f=fixture();f.deps.journal.read=async()=>receipt;
  assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:'unresolved'});
  assert.deepEqual(f.calls,[]);
 }
 const f=fixture();delete f.deps.journal.read;
 assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:'blocked'});
 assert.deepEqual(f.calls,[]);
});
test('journal lookup cannot outlive cancellation, consent or the exact shot binding',async()=>{
 for(const mode of ['cancel','revoke','replace','changeRef','foreign']){
  const f=fixture();f.deps.journal.read=async()=>{f[mode]();return {kind:'accepted',operation:'op1'}};
  assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:'unresolved'});
  assert.deepEqual(f.calls,[]);
 }
});


test('revocation during the post-authorization job read blocks terminal status and provider transport',async()=>{
 for(const phase of ['completed','failed','running']){
  const f=fixture(phase),get=f.deps.store.get;let reads=0;
  f.deps.store.get=async(...args)=>{const j=await get(...args);if(++reads===(phase==='running'?6:2))f.revoke();return j;};
  assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:phase==='running'?'unresolved':'blocked'});
  assert.deepEqual(f.calls,[]);
 }
});

test('pending provider status must not survive consent loss or replacement during polling',async()=>{
 for(const mode of [null,'revoke','cancel','replace','changeRef','foreign']){
  const f=fixture();
  f.deps.ingest=async d=>d.poll();
  f.deps.poll=async()=>{f.calls.push('poll');if(mode)f[mode]();return {kind:'pending'};};
  assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:mode?'unresolved':'pending'});
  assert.deepEqual(f.calls,['poll']);
 }
});
