import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advanceStoriesPilotWorker} from '../lib/server/stories-pilot-worker.mjs';
const owner='11111111-1111-1111-1111-111111111111',jobId='22222222-2222-2222-2222-222222222222';
const context={jobId,shot:0,attemptId:'attempt1'};
function fixture(mode){
 let consent=true,writes=0;
 const state={id:jobId,ownerId:owner,revision:1,cancelled:false,reference:{characterId:'c',version:'v',sha256:'a'.repeat(64)},shots:[{attempt:{id:'attempt1',phase:'running',operation:'op1'}}]};
 const deps={verifiedOwnerId:owner,store:{get:async()=>structuredClone(state),compareAndSwap:async()=>{writes++;return true}},journal:{},authorize:async()=>consent,recover:async()=>{},poll:async()=>{},download:async()=>{},verifyVideo:async()=>{},putPrivate:async()=>{},
 ingest:async(d)=>{if(mode==='revoked')consent=false;if(mode==='revision')state.revision++;if(mode==='operation')state.shots[0].attempt.operation='op2';const ok=await d.store.compareAndSwap(jobId,mode==='foreign'?'other':owner,1,{});return {kind:ok?'stored':'unresolved'}}};
 return {deps,writes:()=>writes};
}
test('settlement checks current consent, owner, revision and operation',async()=>{for(const mode of ['revoked','revision','operation','foreign','valid']){const f=fixture(mode);assert.deepEqual(await advanceStoriesPilotWorker(f.deps,context),{kind:mode==='valid'?'stored':'unresolved'});assert.equal(f.writes(),mode==='valid'?1:0)}});
