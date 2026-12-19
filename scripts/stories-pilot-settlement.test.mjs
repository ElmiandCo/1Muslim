import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advanceStoriesPilotWorker} from '../lib/server/stories-pilot-worker.mjs';
const owner='11111111-1111-1111-1111-111111111111',jobId='22222222-2222-2222-2222-222222222222';
const context={jobId,shot:0,attemptId:'attempt1'};
function fixture(mode){
 let consent=true,writes=0;
 const state={id:jobId,ownerId:owner,revision:1,cancelled:false,reference:{characterId:'c',version:'v',sha256:'a'.repeat(64)},shots:[{attempt:{id:'attempt1',phase:'running',operation:'op1'}}]};
 const deps={verifiedOwnerId:owner,store:{get:async()=>structuredClone(state),compareAndSwap:async()=>{writes++;state.revision++;state.shots[0].attempt.phase='completed';state.shots[0].assetId='b'.repeat(64);state.shots[0].assetSha256='c'.repeat(64);if(mode==='after-write')consent=false;if(mode==='operation-after')state.shots[0].attempt.operation='op2';if(mode==='missing-asset')delete state.shots[0].assetSha256;return true}},journal:{read:async c=>{assert.deepEqual(c,{ownerId:owner,...context});return {kind:"accepted",operation:"op1"}}},authorize:async()=>consent,recover:async()=>{},poll:async()=>{},download:async()=>{},verifyVideo:async()=>{},putPrivate:async()=>{},
 ingest:async(d)=>{if(mode==='revoked')consent=false;if(mode==='revision')state.revision++;if(mode==='operation')state.shots[0].attempt.operation='op2';const ok=await d.store.compareAndSwap(jobId,mode==='foreign'?'other':owner,1,{});return {kind:ok?'stored':'unresolved'}}};
 return {deps,writes:()=>writes};
}
test('settlement checks current consent, owner, revision and operation',async()=>{for(const mode of ['revoked','revision','operation','foreign','valid','after-write','operation-after','missing-asset']){const f=fixture(mode);assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:mode==='valid'?'stored':'unresolved'});assert.equal(f.writes(),['valid','after-write','operation-after','missing-asset'].includes(mode)?1:0)}});

test('receipt recovery checks consent and revision again before CAS and before reporting success',async()=>{
 for(const phase of ['submitting','unknown'])for(const mode of ['valid','revoked','revision','foreign','after-write']){
  let consent=true,writes=0;
  const state={id:jobId,ownerId:owner,revision:1,cancelled:false,reference:{characterId:'c',version:'v',sha256:'a'.repeat(64)},shots:[{attempt:{id:'attempt1',phase,operation:null}}]};
  const deps={verifiedOwnerId:owner,store:{get:async()=>structuredClone(state),compareAndSwap:async()=>{writes++;state.revision++;state.shots[0].attempt={id:'attempt1',phase:'running',operation:'op1'};if(mode==='after-write')consent=false;return true}},journal:{},authorize:async()=>consent,ingest:async()=>{throw Error('unexpected ingest')},poll:async()=>{},download:async()=>{},verifyVideo:async()=>{},putPrivate:async()=>{},
   recover:async({store})=>{const snapshot=await store.get(jobId,owner);if(mode==='revoked')consent=false;if(mode==='revision')state.revision++;const ok=await store.compareAndSwap(jobId,mode==='foreign'?'other':owner,snapshot.revision,{});return {kind:ok?'recovered':'unresolved'}}};
  assert.deepEqual(await advanceStoriesPilotWorker(deps,context),{kind:mode==='valid'?'recovered':'unresolved'});
  assert.equal(writes,['valid','after-write'].includes(mode)?1:0);
 }
});

test('settlement never reaches ingest without a matching receipt and current consent',async()=>{
 for(const mode of ['missing-reader','missing-receipt','foreign-operation','revoked-during-read']){
  const f=fixture(mode);let allowed=true,ingests=0;
  f.deps.authorize=async()=>allowed;
  f.deps.ingest=async()=>{ingests++;return {kind:'stored'}};
  f.deps.journal=mode==='missing-reader'?{}:{read:async()=>{
   if(mode==='missing-receipt')return null;
   if(mode==='revoked-during-read')allowed=false;
   return {kind:'accepted',operation:mode==='foreign-operation'?'op2':'op1'};
  }};
  assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:mode==='missing-reader'?'blocked':'unresolved'},mode);
  assert.equal(ingests,0,mode);
  assert.equal(f.writes(),0,mode);
 }
});
