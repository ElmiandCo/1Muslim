import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newPilotJob,advancePilotJob} from '../lib/server/stories-pilot-job.mjs';
import {submitAtlasPilotShot} from '../lib/server/stories-pilot-submit.mjs';
const policy={provider:'atlascloud',providerApproved:true,enabled:true,syntheticOnly:true,referenceConsent:true,temporaryProviderMediaConsent:true,pilotSpendApproved:true,tariffCentsPerSecond:10,maxAuthorizedCents:500};
const event={kind:'claim',jobId:'j',ownerId:'o',shot:0,attemptId:'a',expectedRevision:0};
function fixture(){
 let state=newPilotJob({id:'j',ownerId:'o',reference:{characterId:'c',version:'v',sha256:'a'.repeat(64)},seconds:[7,8],capCents:500});
 const calls=[],entries=new Map();
 const deps={store:{async get(){return structuredClone(state)},async compareAndSwap(id,owner,rev,next){if(state.revision!==rev)return false;state=structuredClone(next);return true}},journal:{async begin(c){calls.push('begin');if(entries.has(c.attemptId))return false;entries.set(c.attemptId,null);return true},async record(c,out){calls.push('record');entries.set(c.attemptId,out);return true}},preflight:()=>true,probe:async()=>{calls.push('probe');return {kind:'authenticated'}},authorize:async()=>true,submit:async(j,shot,prepared,policy,{authorize})=>{calls.push('submit');const c={jobId:j.id,ownerId:j.ownerId,shot,attemptId:j.shots[shot].attempt.id,reference:j.reference,committedCents:j.committedCents};return await authorize(c)?{kind:'accepted',operation:'pred1'}:{kind:'blocked'}}};
 return {deps,calls,entries,get state(){return state},cancel(){state=advancePilotJob(state,{kind:'cancel',ownerId:'o',expectedRevision:state.revision}).job}};
}
test('journal before submit; receipt before return; same attempt cannot replay',async()=>{const f=fixture();assert.deepEqual(await submitAtlasPilotShot(f.deps,event,{},policy),{kind:'recorded'});assert.deepEqual(f.calls,['probe','begin','submit','record']);assert.equal(f.state.shots[0].attempt.operation,'pred1');assert.deepEqual(f.entries.get('a'),{kind:'accepted',operation:'pred1'});assert.equal((await submitAtlasPilotShot(f.deps,event,{},policy)).kind,'blocked');assert.equal(f.calls.filter(c=>c==='submit').length,1)});
test('missing consent, preflight or authentication prevents claim and upload',async()=>{for(const mode of ['consent','preflight','auth']){const f=fixture();if(mode==='preflight')f.deps.preflight=()=>false;if(mode==='auth')f.deps.probe=async()=>({kind:'unauthorized'});assert.equal((await submitAtlasPilotShot(f.deps,event,{},mode==='consent'?{...policy,pilotSpendApproved:false}:policy)).kind,'blocked');assert.equal(f.state.revision,0);assert.ok(!f.calls.includes('submit'))}});
test('concurrent claim produces one provider request',async()=>{const f=fixture();const r=await Promise.all([submitAtlasPilotShot(f.deps,event,{},policy),submitAtlasPilotShot(f.deps,event,{},policy)]);assert.equal(r.filter(x=>x.kind==='recorded').length,1);assert.equal(f.calls.filter(c=>c==='submit').length,1)});
test('journal failure before submit blocks spend and records conservative unknown',async()=>{const f=fixture();f.deps.journal.begin=async()=>false;assert.equal((await submitAtlasPilotShot(f.deps,event,{},policy)).kind,'reconcile-required');assert.ok(!f.calls.includes('submit'));assert.equal(f.state.shots[0].attempt.phase,'unknown');assert.equal(f.state.committedCents,70)});
test('cancel between journal and submission prevents upload',async()=>{const f=fixture();const begin=f.deps.journal.begin;f.deps.journal.begin=async(c)=>{const r=await begin(c);f.cancel();return r};assert.equal((await submitAtlasPilotShot(f.deps,event,{},policy)).kind,'reconcile-required');assert.ok(!f.calls.includes('submit'));assert.equal(f.state.cancelled,true)});
test('unconfirmed receipt journal writes never attach an operation or replay the request',async()=>{
 for(const mode of ['duplicate-operation','outage','lost-ack']){
  const f=fixture();
  f.deps.journal.record=async(c,out)=>{
   if(mode==='outage')throw Error('offline');
   if(mode==='lost-ack')f.entries.set(c.attemptId,out);
   return false;
  };
  assert.deepEqual(await submitAtlasPilotShot(f.deps,event,{},policy),{kind:'reconcile-required'});
  assert.equal(f.state.shots[0].attempt.phase,'unknown');
  assert.equal(f.state.shots[0].attempt.operation,null);
  assert.equal(f.state.committedCents,70);
  assert.equal((await submitAtlasPilotShot(f.deps,{...event,attemptId:'a2',expectedRevision:f.state.revision},{},policy)).kind,'blocked');
  assert.equal(f.calls.filter(c=>c==='submit').length,1);
 }
});

test('missing durable authorizer blocks before authentication or claim',async()=>{
 const f=fixture();delete f.deps.authorize;
 assert.deepEqual(await submitAtlasPilotShot(f.deps,event,{},policy),{kind:'blocked'});
 assert.equal(f.state.revision,0);assert.deepEqual(f.calls,[]);
});
test('durable consent/budget denial or error stops before transport',async()=>{
 for(const authorize of [async()=>false,async()=>1,async()=>{throw Error('offline')}]) {
  const f=fixture();f.deps.authorize=authorize;
  assert.equal((await submitAtlasPilotShot(f.deps,event,{},policy)).kind,'recorded-uncertain');
  assert.ok(!f.calls.includes('submit'));assert.equal(f.state.committedCents,70);
 }
});
test('transport guard binds exact owner, reference, shot, attempt and exposure',async()=>{
 const f=fixture();let checks=0;f.deps.authorize=async c=>{checks++;assert.equal(c.ownerId,'o');assert.equal(c.committedCents,70);return true};
 f.deps.submit=async(j,shot,p,policy,{authorize})=>{
  const c={jobId:j.id,ownerId:j.ownerId,shot,attemptId:j.shots[shot].attempt.id,reference:j.reference,committedCents:j.committedCents};
  for(const bad of [{...c,ownerId:'other'},{...c,shot:1},{...c,jobId:'other'},{...c,attemptId:'other'},{...c,committedCents:0},{...c,reference:{...c.reference,version:'other'}}])assert.equal(await authorize(bad),false);
  assert.equal(await authorize(c),true);return {kind:'accepted',operation:'pred1'};
 };
 assert.equal((await submitAtlasPilotShot(f.deps,event,{},policy)).kind,'recorded');assert.equal(checks,4);
});
test('cancellation during durable authorization is detected before transport',async()=>{
 const f=fixture();f.deps.authorize=async()=>{f.cancel();return true};
 assert.equal((await submitAtlasPilotShot(f.deps,event,{},policy)).kind,'reconcile-required');
 assert.ok(!f.calls.includes('submit'));assert.equal(f.state.cancelled,true);
});
test('revocation between transport boundaries prevents accepted receipt',async()=>{
 const f=fixture();let checks=0;f.deps.authorize=async()=>++checks<5;
 f.deps.submit=async(j,shot,p,policy,{authorize})=>{
  const c={jobId:j.id,ownerId:j.ownerId,shot,attemptId:j.shots[shot].attempt.id,reference:j.reference,committedCents:j.committedCents};
  assert.equal(await authorize(c),true);assert.equal(await authorize(c),false);return {kind:'blocked'};
 };
 assert.equal((await submitAtlasPilotShot(f.deps,event,{},policy)).kind,'recorded-uncertain');assert.equal(f.state.shots[0].attempt.phase,'unknown');assert.equal(f.state.committedCents,70);
});
test('revocation during post-authorization snapshot stops transport',async()=>{
 const f=fixture();let checked=false,revoked=false;
 const read=f.deps.store.get;
 f.deps.authorize=async()=>{checked=true;return !revoked};
 f.deps.store.get=async(...args)=>{const state=await read(...args);if(checked)revoked=true;return state};
 assert.equal((await submitAtlasPilotShot(f.deps,event,{},policy)).kind,'recorded-uncertain');
 assert.ok(!f.calls.includes('submit'));assert.equal(f.state.shots[0].attempt.phase,'unknown');assert.equal(f.state.committedCents,70);
});

test('first paid shot requires funds for both originals; later shots check only outstanding exposure',async()=>{
 const f=fixture(),minimums=[];
 f.deps.probe=async cents=>{minimums.push(cents);return {kind:cents>100?'insufficient-balance':'authenticated'}};
 assert.deepEqual(await submitAtlasPilotShot(f.deps,event,{},policy),{kind:'blocked'});
 assert.deepEqual(minimums,[150]);assert.equal(f.state.revision,0);assert.equal(f.entries.size,0);assert.ok(!f.calls.includes('submit'));
 f.deps.probe=async cents=>{minimums.push(cents);return {kind:'authenticated'}};
 assert.equal((await submitAtlasPilotShot(f.deps,event,{},policy)).kind,'recorded');
 const next={...event,shot:1,attemptId:'b',expectedRevision:f.state.revision};
 f.deps.submit=async()=>({kind:'accepted',operation:'pred2'});
 assert.equal((await submitAtlasPilotShot(f.deps,next,{},policy)).kind,'recorded');
 const completed=advancePilotJob(f.state,{kind:'stored',ownerId:'o',expectedRevision:f.state.revision,shot:1,attemptId:'b',operation:'pred2',assetId:'second',sha256:'b'.repeat(64)});
 assert.equal(completed.ok,true);
 assert.equal(await f.deps.store.compareAndSwap('j','o',f.state.revision,completed.job),true);
 f.deps.submit=async()=>({kind:'accepted',operation:'pred3'});
 assert.equal((await submitAtlasPilotShot(f.deps,{...next,attemptId:'c',expectedRevision:f.state.revision},{},policy)).kind,'recorded');
 assert.deepEqual(minimums,[150,150,80,80]);assert.equal(f.state.committedCents,230);
});

test('an invalid unstarted second original blocks either first shot before any probe or claim',async()=>{
 for(const shot of [0,1]){
  const f=fixture(),seen=[];
  f.deps.preflight=(job,i)=>{seen.push(i);assert.equal(job.shots[i].attempt.phase,'submitting');return i===shot;};
  assert.deepEqual(await submitAtlasPilotShot(f.deps,{...event,shot},{},policy),{kind:'blocked'});
  assert.deepEqual(seen,[shot,1-shot]);assert.deepEqual(f.calls,[]);
  assert.equal(f.state.revision,0);assert.equal(f.state.committedCents,0);assert.equal(f.entries.size,0);
 }
});

test('a revised prepared prompt or claim cannot inherit an earlier funding check',async()=>{
 for(const change of ['selected-prompt','other-shot-prompt','attempt','owner','shot']){
  const f=fixture(),request={...event},prepared={shots:[{prompt:'original first'},{prompt:'original second'}]};
  f.deps.probe=async()=>{
   if(change==='selected-prompt')prepared.shots[0].prompt='changed';
   if(change==='other-shot-prompt')prepared.shots[1].prompt='changed';
   if(change==='attempt')request.attemptId='changed';
   if(change==='owner')request.ownerId='other';
   if(change==='shot')request.shot=1;
   return {kind:'authenticated'};
  };
  assert.deepEqual(await submitAtlasPilotShot(f.deps,request,prepared,policy),{kind:'blocked'});
  assert.equal(f.state.revision,0);assert.equal(f.state.committedCents,0);
  assert.equal(f.entries.size,0);assert.ok(!f.calls.includes('submit'));
 }
});
test('a changed prompt during journaling or authorization cannot cross the paid transport boundary',async()=>{
 for(const phase of ['journal','final-authorization','between-transport-boundaries']){
  const f=fixture(),prepared={shots:[{prompt:'original first'},{prompt:'original second'}]};
  if(phase==='journal'){
   const begin=f.deps.journal.begin;
   f.deps.journal.begin=async c=>{const result=await begin(c);prepared.shots[0].prompt='changed';return result};
  }
  if(phase==='final-authorization'){
   let count=0;f.deps.authorize=async()=>{if(++count===2)prepared.shots[0].prompt='changed';return true};
  }
  if(phase==='between-transport-boundaries'){
   f.deps.submit=async(j,shot,p,policy,{authorize})=>{
    f.calls.push('submit');
    const c={jobId:j.id,ownerId:j.ownerId,shot,attemptId:j.shots[shot].attempt.id,reference:j.reference,committedCents:j.committedCents};
    assert.equal(await authorize(c),true);
    prepared.shots[0].prompt='changed';
    assert.equal(await authorize(c),false);
    return {kind:'blocked'};
   };
  }
  assert.equal((await submitAtlasPilotShot(f.deps,{...event},prepared,policy)).kind,'recorded-uncertain');
  if(phase!=='between-transport-boundaries')assert.ok(!f.calls.includes('submit'));
  assert.equal(f.state.shots[0].attempt.phase,'unknown');
  assert.equal(f.state.shots[0].attempt.operation,null);
  assert.equal(f.state.committedCents,70);
 }
});
