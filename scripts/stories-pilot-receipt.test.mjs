import {test} from 'node:test';
import assert from 'node:assert/strict';
import {settleAtlasSubmission} from '../lib/server/stories-pilot-receipt.mjs';
import {advancePilotJob,newPilotJob} from '../lib/server/stories-pilot-job.mjs';
const ref={characterId:'c',version:'v',sha256:'a'.repeat(64)};
const job=advancePilotJob(newPilotJob({id:'j',ownerId:'o',reference:ref,seconds:[7,8],capCents:500}),{kind:'claim',ownerId:'o',expectedRevision:0,shot:0,attemptId:'a'}).job;
const claim={job,shot:0,attemptId:'a'};
const accepted={kind:'accepted',operation:'prediction1'};
function fixture(){let current=structuredClone(job),writes=0;return {get state(){return current},get writes(){return writes},set state(v){current=v},async get(){return structuredClone(current)},async compareAndSwap(id,owner,revision,next){writes++;if(current.revision!==revision)return false;current=next;return true}}}
test('accepted receipt persists, repeated response is idempotent',async()=>{const s=fixture();assert.deepEqual(await settleAtlasSubmission(s,claim,accepted),{kind:'recorded'});assert.equal(s.state.shots[0].attempt.operation,'prediction1');assert.deepEqual(await settleAtlasSubmission(s,claim,accepted),{kind:'recorded'});assert.equal(s.writes,1)});
test('concurrent unrelated revision is reread, never overwrites other scene',async()=>{
 const s=fixture(),cas=s.compareAndSwap;
 // Submission claims are serialized; an already running other shot may still finish during receipt CAS.
 const advance=(state,event)=>{const result=advancePilotJob(state,{ownerId:'o',expectedRevision:state.revision,...event});assert.equal(result.ok,true,result.reason);return result.job};
 let start=newPilotJob({id:'j',ownerId:'o',reference:ref,seconds:[7,8],capCents:500});
 start=advance(start,{kind:'claim',shot:1,attemptId:'other'});
 start=advance(start,{kind:'accepted',shot:1,attemptId:'other',operation:'prediction2'});
 start=advance(start,{kind:'claim',shot:0,attemptId:'a'});
 s.state=start;
 let first=true;
 s.compareAndSwap=async(...args)=>{
  if(first){first=false;s.state=advance(s.state,{kind:'stored',shot:1,attemptId:'other',operation:'prediction2',assetId:'other-asset',sha256:'b'.repeat(64)});return false}
  return cas(...args)
 };
 assert.equal((await settleAtlasSubmission(s,{job:start,shot:0,attemptId:'a'},accepted)).kind,'recorded');
 assert.equal(s.state.revision,5);
 assert.deepEqual(s.state.shots[0].attempt,{id:'a',phase:'running',operation:'prediction1'});
 assert.deepEqual(s.state.shots[1].attempt,{id:'other',phase:'completed',operation:'prediction2'});
 assert.equal(s.state.shots[1].assetId,'other-asset');
 assert.equal(s.state.shots[1].assetSha256,'b'.repeat(64));
 assert.equal(s.state.committedCents,150)
});
test('uncertain or blocked result is recorded without refund or retry',async()=>{for(const kind of ['uncertain','blocked']){const s=fixture();assert.equal((await settleAtlasSubmission(s,claim,{kind})).kind,'recorded-uncertain');assert.equal(s.state.shots[0].attempt.phase,'unknown');assert.equal(s.state.committedCents,70);assert.equal(advancePilotJob(s.state,{kind:'claim',ownerId:'o',expectedRevision:s.state.revision,shot:0,attemptId:'retry'}).ok,false)}});
test('cancelled, changed reference, replaced attempt, wrong owner fail closed with recovery receipt',async()=>{for(const mutate of [x=>x.cancelled=true,x=>x.reference.version='different',x=>x.shots[0].attempt.id='different',x=>x.ownerId='other']){const s=fixture();mutate(s.state);const out=await settleAtlasSubmission(s,claim,accepted);assert.equal(out.kind,'reconcile-required');assert.equal(out.receipt.operation,'prediction1');assert.equal(s.writes,0)}});
test('persistent database outage has exactly three attempts and returns recovery receipt',async()=>{let reads=0;const s={get:async()=>{reads++;throw Error('offline')}};assert.equal((await settleAtlasSubmission(s,claim,accepted)).kind,'reconcile-required');assert.equal(reads,3)});
test('invalid claim cannot access store',async()=>{const s={get:()=>{throw Error('must not read')}};assert.equal((await settleAtlasSubmission(s,{...claim,attemptId:'wrong'},accepted)).kind,'invalid-claim')});
