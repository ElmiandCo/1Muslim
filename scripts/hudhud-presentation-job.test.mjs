import test from "node:test";
import assert from "node:assert/strict";
import {newHudHudPresentationJob,cancelHudHudPresentationJob,advanceHudHudPresentationJob,applyHudHudPresentationEvent,hudHudPresentationJobStatus} from "../lib/server/hudhud-presentation-job.mjs";
const id="11111111-1111-4111-8111-111111111111",ownerId="22222222-2222-4222-8222-222222222222",other="33333333-3333-4333-8333-333333333333",attemptId="44444444-4444-4444-8444-444444444444",snapshotSha256="a".repeat(64),outputSha256="b".repeat(64);
function fixture(format='story'){
 const q=newHudHudPresentationJob({id,ownerId,snapshotSha256,format,frames:24});
 const ev=(j,kind,extra={})=>({jobId:id,ownerId,expectedRevision:j.revision,attemptId,kind,...extra});
 const claimed=advanceHudHudPresentationJob(q,ev(q,'claim')).job;
 const rendered=advanceHudHudPresentationJob(claimed,ev(claimed,'rendered',{snapshotSha256,outputSha256})).job;
 const [width,height]=({story:[720,1280],landscape:[1280,720],square:[720,720]})[format];
 const receipt={kind:'verified-private-presentation',ownerId,jobId:id,attemptId,snapshotSha256,sha256:outputSha256,private:true,mediaType:'video/mp4',width,height,frames:24,bytes:1024,narrationVerified:true,framesVerified:true,readbackVerified:true};
 return {q,ev,claimed,rendered,receipt};
}
test("queued and rendering status is indeterminate",()=>{const {q,claimed,rendered}=fixture();assert.equal(hudHudPresentationJobStatus(q,ownerId).percent,null);assert.equal(hudHudPresentationJobStatus(claimed,ownerId).percent,null);assert.equal(hudHudPresentationJobStatus(rendered,ownerId).percent,null);assert.equal(hudHudPresentationJobStatus(q,other),null);assert.equal(hudHudPresentationJobStatus(q,null),null)});
test("valid private readback is the only ready transition in all formats",()=>{for(const f of ['story','landscape','square']){const {ev,rendered,receipt,claimed}=fixture(f);assert.equal(advanceHudHudPresentationJob(claimed,ev(claimed,'verified-storage',{receipt})).ok,false);const r=advanceHudHudPresentationJob(rendered,ev(rendered,'verified-storage',{receipt}));assert.equal(r.ok,true);assert.equal(hudHudPresentationJobStatus(r.job,ownerId).percent,100);assert.equal(r.job.artifact.sha256,outputSha256);assert.equal('url' in r.job.artifact,false)}});
test("wrong owner, attempt, snapshot, bytes and format fail closed",()=>{const {ev,rendered,receipt}=fixture();for(const bad of [{ownerId:other},{attemptId:other},{snapshotSha256:outputSha256},{sha256:snapshotSha256},{private:false},{width:1280},{frames:25},{bytes:0},{readbackVerified:false},{framesVerified:false},{narrationVerified:false}])assert.equal(advanceHudHudPresentationJob(rendered,ev(rendered,'verified-storage',{receipt:{...receipt,...bad}})).ok,false)});
test("stale worker and cancelled job cannot become ready",()=>{const {ev,rendered,receipt}=fixture();const cancelled=cancelHudHudPresentationJob(rendered,ev(rendered,'cancel')).job;assert.equal(advanceHudHudPresentationJob(cancelled,ev(cancelled,'verified-storage',{receipt})).ok,false);assert.equal(advanceHudHudPresentationJob(rendered,ev(rendered,'verified-storage',{receipt,expectedRevision:0})).ok,false);assert.equal(advanceHudHudPresentationJob(rendered,ev(rendered,'verified-storage',{receipt,attemptId:other})).ok,false);assert.equal(cancelHudHudPresentationJob(rendered,ev(rendered,'cancel',{ownerId:other})).ok,false)});
test("owner cannot claim worker transitions and CAS fences racing claims",async()=>{const {q,ev}=fixture();let row=q;const store={get:async(i,o)=>i===row.id&&o===row.ownerId?JSON.parse(JSON.stringify(row)):null,compareAndSwap:async(i,o,v,next)=>{if(i!==row.id||o!==row.ownerId||v!==row.revision)return false;row=next;return true}};assert.equal((await applyHudHudPresentationEvent(store,ev(q,'claim'),'owner')).reason,'forbidden');const results=await Promise.all([applyHudHudPresentationEvent(store,ev(q,'claim'),'worker'),applyHudHudPresentationEvent(store,ev(q,'claim',{attemptId:other}),'worker')]);assert.equal(results.filter(r=>r.ok).length,1);assert.equal(row.revision,1)});
test("invalid manifest limits and format are rejected",()=>{for(const bad of [{frames:4321},{frames:0},{format:'__proto__'},{snapshotSha256:'bad'},{ownerId:'bad'}])assert.throws(()=>newHudHudPresentationJob({id,ownerId,snapshotSha256,format:'story',frames:24,...bad}))});

import {transitionHudHudPresentationLease} from '../lib/server/hudhud-presentation-lease.mjs';
const ids=["11111111-1111-4111-8111-111111111111","22222222-2222-4222-8222-222222222222","33333333-3333-4333-8333-333333333333","44444444-4444-4444-8444-444444444444","55555555-5555-4555-8555-555555555555"];
function leaseFixture(){
 const [id,ownerId,a,b,c]=ids;
 const q=newHudHudPresentationJob({id,ownerId,snapshotSha256:"a".repeat(64),format:"story",frames:24});
 const go=(job,kind,at,attemptId=a,extra={},actor="worker")=>transitionHudHudPresentationLease(job,{jobId:id,ownerId,expectedRevision:job.revision,kind,attemptId,...extra},actor,at);
 const first=go(q,"claim",1000).job;
 return {q,a,b,c,first,go};
}
test("lease expires at exact boundary; renewal fences revisions and rejects regressed clock",()=>{
 const {first,go,a}=leaseFixture();assert.equal(first.leaseExpiresAtMs,91000);assert.equal(go(first,"renew",999).ok,false);assert.equal(go(first,"renew",91000).ok,false);
 const renewed=go(first,"renew",50000).job;assert.equal(renewed.leaseExpiresAtMs,140000);assert.equal(renewed.revision,2);
 assert.equal(go(renewed,"rendered",51000,a,{expectedRevision:first.revision,snapshotSha256:"a".repeat(64),outputSha256:"b".repeat(64)}).ok,false);
});
test("expired verifying work is restarted from immutable snapshot with fresh attempt",()=>{
 const {first,go,a,b}=leaseFixture();
 const verifying=go(first,"rendered",2000,a,{snapshotSha256:"a".repeat(64),outputSha256:"b".repeat(64)}).job;
 assert.equal(verifying.stage,"verifying");assert.equal(go(verifying,"claim",90999,b).ok,false);assert.equal(go(verifying,"claim",91000,a).ok,false);
 const next=go(verifying,"claim",91000,b).job;assert.equal(next.stage,"rendering");assert.equal(next.attemptId,b);assert.equal(next.outputSha256,undefined);assert.equal(next.snapshotSha256,verifying.snapshotSha256);
 assert.equal(go(next,"rendered",92000,a,{snapshotSha256:"a".repeat(64),outputSha256:"b".repeat(64)}).ok,false);
});
test("three attempts exhaust retry budget and cancellation remains final",()=>{
 const {first,go,a,b,c}=leaseFixture();const second=go(first,"claim",91000,b).job;const third=go(second,"claim",181000,c).job;
 assert.equal(go(third,"expire",270999,c).ok,false);assert.equal(go(third,"claim",271000,a).reason,"attempt-limit");const failed=go(third,"expire",271000,c).job;assert.equal(failed.stage,"failed");assert.equal(failed.leaseExpiresAtMs,null);assert.equal(go(failed,"claim",272000,a).ok,false);
 const cancelled=go(second,"cancel",100000,b,{},"owner").job;assert.equal(cancelled.stage,"cancelled");assert.equal(cancelled.leaseExpiresAtMs,null);assert.equal(go(cancelled,"claim",181000,c).ok,false);
});
test("untrusted actor, corrupt lease and stale or wrong owner fail closed",()=>{
 const {q,first,go,a}=leaseFixture();assert.equal(go(q,"claim",1000,a,{},"owner").ok,false);
 assert.equal(go(first,"renew",2000,a,{ownerId:"33333333-3333-4333-8333-333333333333"}).ok,false);
 assert.equal(go({...first,leaseExpiresAtMs:999999},"renew",2000).ok,false);assert.equal(go({...first,attemptHistory:[]},"renew",2000).ok,false);
 assert.equal(go(first,"renew",2000,a,{expectedRevision:0}).ok,false);
});
test("ready requires full existing storage receipt before lease expiry",()=>{
 const {first,go,a}=leaseFixture();
 const verifying=go(first,"rendered",2000,a,{snapshotSha256:"a".repeat(64),outputSha256:"b".repeat(64)}).job;
 const receipt={kind:"verified-private-presentation",ownerId:verifying.ownerId,jobId:verifying.id,attemptId:a,snapshotSha256:verifying.snapshotSha256,sha256:verifying.outputSha256,private:true,mediaType:"video/mp4",width:720,height:1280,frames:24,bytes:1024,narrationVerified:true,framesVerified:true,readbackVerified:true};
 assert.equal(go(verifying,"verified-storage",91000,a,{receipt}).ok,false);assert.equal(go(verifying,"verified-storage",90000,a,{receipt:{...receipt,private:false}}).ok,false);
 const ready=go(verifying,"verified-storage",90000,a,{receipt}).job;assert.equal(ready.stage,"ready");assert.equal(ready.leaseExpiresAtMs,null);assert.equal(go(ready,"renew",90001,a).ok,false);
});

import {tickHudHudPresentationQueue} from '../lib/server/hudhud-presentation-queue.mjs';
test('queue tick idle on empty and fails closed on malformed candidates',async()=>{
 let selected=0,opened=0;
 const transportForOwner=()=>{opened++;throw Error('unexpected transport');};
 const resolveApprovedScenes=()=>{throw Error('unexpected scene access');};
 for(const data of [null,undefined,[],{}, {id,ownerId,action:'bad'}, {id:'bad',ownerId,action:'render'}]){
  const selectCandidate=async()=>{selected++;return data;};
  assert.deepEqual(await tickHudHudPresentationQueue({selectCandidate,transportForOwner,resolveApprovedScenes}),{kind:data===null?'idle':'unresolved'});
 }
 assert.equal(selected,6);assert.equal(opened,0);
 const selectCandidate=async()=>{throw Error('unavailable');};
 assert.deepEqual(await tickHudHudPresentationQueue({selectCandidate,transportForOwner,resolveApprovedScenes}),{kind:'unresolved'});
 assert.deepEqual(await tickHudHudPresentationQueue({selectCandidate,transportForOwner,resolveApprovedScenes,signal:AbortSignal.abort()}),{kind:'unresolved'});
});
