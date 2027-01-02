import {test} from 'node:test';
import assert from 'node:assert/strict';
import {storiesPilotJournal} from '../lib/server/stories-pilot-journal.mjs';
import {recoverAtlasPilotReceipt} from '../lib/server/stories-pilot-recovery.mjs';
import {newPilotJob,advancePilotJob} from '../lib/server/stories-pilot-job.mjs';
async function run(assert,make,recover,newJob,advance){
 const owner='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222',attemptId='a1';
 const c={jobId:id,ownerId:owner,shot:0,attemptId};
 let state=newJob({id,ownerId:owner,reference:{characterId:'char1',version:'v1',sha256:'a'.repeat(64)},seconds:[7,8],capCents:500});
 const event=(kind,extra={})=>({kind,ownerId:owner,expectedRevision:state.revision,shot:0,attemptId,...extra});
 state=advance(state,event('claim')).job;
 let response={data:{phase:'accepted',operation:'op1'},error:null},reads=0,writes=0,race=false;
 const journal=make({async rpc(name,args){reads++;assert.equal(name,'stories_pilot_journal_read');assert.equal(args.p_owner,owner);return response;}},owner);
 const store={async get(){return JSON.parse(JSON.stringify(state))},async compareAndSwap(_id,_owner,revision,next){writes++;if(race){race=false;state=advance(state,{kind:'claim',ownerId:owner,expectedRevision:state.revision,shot:1,attemptId:'a2'}).job;return false;}if(revision!==state.revision)return false;state=next;return true;}};
 assert.equal((await journal.read({...c,ownerId:id})).kind,'unavailable');assert.equal(reads,0);
 for(const data of [null,{phase:'begun',operation:null},{phase:'uncertain',operation:null},{phase:'accepted',operation:'https://bad'},{phase:'accepted',operation:'op1',url:'leak'}]){
  response={data,error:null};assert.equal((await recover({store,journal},c)).kind,'unresolved');assert.equal(writes,0);
 }
 response={data:{phase:'accepted',operation:'op1'},error:{code:'42501'}};assert.equal((await recover({store,journal},c)).kind,'unresolved');
 state=advance(state,event('uncertain')).job;
 response={data:{phase:'accepted',operation:'op1'},error:null};race=true;
 assert.equal((await recover({store,journal},c)).kind,'recovered');assert.equal(state.shots[0].attempt.operation,'op1');assert.equal(state.shots[1].attempt.id,'a2');assert.equal(state.committedCents,150);assert.equal(writes,2);
 assert.equal((await recover({store,journal},c)).kind,'recovered');assert.equal(writes,2);
 response={data:{phase:'accepted',operation:'wrong'},error:null};assert.equal((await recover({store,journal},c)).kind,'conflict');
 assert.equal((await recover({store,journal},{...c,attemptId:'stale'})).kind,'stale');
 state=advance(state,event('cancel')).job;assert.equal((await recover({store,journal},c)).kind,'blocked');assert.equal(writes,2);
}
test('durable owner-scoped recovery never resubmits and preserves concurrent shots',()=>run(assert,storiesPilotJournal,recoverAtlasPilotReceipt,newPilotJob,advancePilotJob));

test('terminal receipt cannot report recovered after cancellation or replacement during journal I/O',async()=>{
 const ownerId='11111111-1111-4111-8111-111111111111',jobId='22222222-2222-4222-8222-222222222222',attemptId='a1';
 for(const phase of ['running','completed','failed']){
  for(const change of ['cancel','replace','revoke']){
   let state={id:jobId,ownerId,revision:1,cancelled:false,shots:[{attempt:{id:attemptId,phase,operation:'op1'}}]};
   let writes=0;
   const store={async get(){return JSON.parse(JSON.stringify(state))},async compareAndSwap(){writes++;return false}};
   const journal={async read(){if(change==='revoke')state=null;else {state.revision++;if(change==='cancel')state.cancelled=true;else state.shots[0].attempt.id='a2'}return {kind:'accepted',operation:'op1'}}};
   assert.equal((await recoverAtlasPilotReceipt({store,journal},{jobId,ownerId,shot:0,attemptId})).kind,change==='replace'?'stale':'blocked');
   assert.equal(writes,0);
  }
 }
});
test('unrelated revision change during journal I/O is reconciled without spending or writing',async()=>{
 const ownerId='11111111-1111-4111-8111-111111111111',jobId='22222222-2222-4222-8222-222222222222',attemptId='a1';
 let state={id:jobId,ownerId,revision:1,cancelled:false,shots:[{attempt:{id:attemptId,phase:'running',operation:'op1'}}]},reads=0,writes=0;
 const store={async get(){return JSON.parse(JSON.stringify(state))},async compareAndSwap(){writes++;return false}};
 const journal={async read(){if(++reads===1)state.revision++;return {kind:'accepted',operation:'op1'}}};
 assert.equal((await recoverAtlasPilotReceipt({store,journal},{jobId,ownerId,shot:0,attemptId})).kind,'recovered');
 assert.equal(reads,2);assert.equal(writes,0);
});
