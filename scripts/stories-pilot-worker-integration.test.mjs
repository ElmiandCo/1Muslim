import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {newPilotJob,advancePilotJob,pilotExportAssets} from '../lib/server/stories-pilot-job.mjs';
import {recoverAtlasPilotReceipt} from '../lib/server/stories-pilot-recovery.mjs';
import {ingestAtlasPilotShot} from '../lib/server/stories-pilot-ingest.mjs';
import {advanceStoriesPilotWorker} from '../lib/server/stories-pilot-worker.mjs';
import {createStoriesPilotVideoVerifier} from '../lib/server/stories-pilot-verify.mjs';
const ownerId='11111111-1111-1111-1111-111111111111',jobId='22222222-2222-2222-2222-222222222222';
const reference={characterId:'character',version:'v1',sha256:'a'.repeat(64)};
const hash=b=>createHash('sha256').update(b).digest('hex');
const ffmpeg=process.env.STORIES_TEST_FFMPEG||'/usr/bin/ffmpeg',ffprobe=process.env.STORIES_TEST_FFPROBE||'/usr/bin/ffprobe';
function clip(color,seconds){return execFileSync(ffmpeg,['-nostdin','-v','error','-f','lavfi','-i',`color=c=${color}:s=320x240:r=24:d=${seconds}`,'-an','-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1']);}
// Real job/recovery/ingestion/worker and native FFprobe; mock provider, DB, storage and consent.
function fixture(){
 let job=newPilotJob({id:jobId,ownerId,reference,seconds:[7,8],capCents:500}),consent=true,reads=0,polls=0,writes=0;
 const receipts=new Map(),objects=new Map(),outputs=new Map();
 const transition=e=>{const r=advancePilotJob(job,{ownerId,expectedRevision:job.revision,...e});assert.equal(r.ok,true,r.reason);job=r.job;};
 const deps={verifiedOwnerId:ownerId,recover:recoverAtlasPilotReceipt,ingest:ingestAtlasPilotShot,verifyVideo:createStoriesPilotVideoVerifier({ffprobe}),
  store:{get:async(id,owner)=>id===jobId&&owner===ownerId?structuredClone(job):null,compareAndSwap:async(id,owner,revision,next)=>{if(id!==jobId||owner!==ownerId||revision!==job.revision||next.revision!==revision+1)return false;job=structuredClone(next);return true;}},
  journal:{read:async c=>{reads++;assert.equal(c.ownerId,ownerId);assert.equal(c.jobId,jobId);return receipts.get(c.attemptId)||{kind:'missing'};}},
  authorize:async c=>consent&&c.ownerId===ownerId&&c.jobId===jobId&&JSON.stringify(c.reference)===JSON.stringify(reference),
  poll:async(j,c)=>{polls++;assert.deepEqual(j.reference,reference);return outputs.has(c.operation)?{kind:'ingest',operation:c.operation}:{kind:'pending'};},
  download:async status=>({kind:'downloaded',mediaType:'video/mp4',bytes:Buffer.from(outputs.get(status.operation))}),
  putPrivate:async input=>{writes++;assert.equal(input.ownerId,ownerId);assert.equal(input.sha256,hash(input.bytes));objects.set(input.assetId,Buffer.from(input.bytes));return {kind:'stored',private:true,ownerId,assetId:input.assetId,sha256:input.sha256};}};
 const prepare=(shot,attemptId,bytes)=>{transition({kind:'claim',shot,attemptId});transition({kind:'uncertain',shot,attemptId});const operation='op-'+attemptId;receipts.set(attemptId,{kind:'accepted',operation});if(bytes)outputs.set(operation,bytes);};
 const tick=(shot,attemptId)=>advanceStoriesPilotWorker(deps,{jobId,shot,attemptId});
 return {deps,prepare,tick,receipts,objects,outputs,revoke:()=>{consent=false},state:()=>structuredClone(job),counts:()=>({reads,polls,writes})};
}
test('durable recovery, two real decoded shots, one targeted replacement and bounded exposure',async()=>{
 const f=fixture();f.prepare(0,'a',clip('red',7));assert.deepEqual(await f.tick(0,'a'),{kind:'recovered'});assert.equal(f.counts().polls,0);assert.deepEqual(await f.tick(0,'a'),{kind:'stored'});
 f.prepare(1,'b',clip('blue',8));assert.deepEqual(await f.tick(1,'b'),{kind:'recovered'});assert.deepEqual(await f.tick(1,'b'),{kind:'stored'});
 const before=pilotExportAssets(f.state());assert.equal(before.length,2);assert.equal(f.state().committedCents,150);
 f.prepare(1,'c',clip('green',8));assert.deepEqual(await f.tick(1,'c'),{kind:'recovered'});assert.deepEqual(await f.tick(1,'c'),{kind:'stored'});
 const after=pilotExportAssets(f.state());assert.equal(after[0],before[0]);assert.notEqual(after[1],before[1]);assert.equal(f.state().committedCents,230);assert.equal(f.counts().writes,3);assert.equal(advancePilotJob(f.state(),{kind:'claim',ownerId,expectedRevision:f.state().revision,shot:0,attemptId:'d'}).ok,false);
});
test('missing journal cannot trigger a poll or release reserved exposure',async()=>{
 const f=fixture();f.prepare(0,'a');f.receipts.delete('a');assert.deepEqual(await f.tick(0,'a'),{kind:'unresolved'});assert.equal(f.counts().polls,0);assert.equal(f.state().committedCents,70);assert.equal(f.state().shots[0].attempt.phase,'unknown');
});
test('revocation while downloading prevents actual verifier and storage',async()=>{
 const f=fixture();f.prepare(0,'a',clip('red',7));assert.deepEqual(await f.tick(0,'a'),{kind:'recovered'});const download=f.deps.download;f.deps.download=async s=>{const m=await download(s);f.revoke();return m;};let verified=0;const verify=f.deps.verifyVideo;f.deps.verifyVideo=async m=>{verified++;return verify(m);};assert.deepEqual(await f.tick(0,'a'),{kind:'unresolved'});assert.equal(verified,0);assert.equal(f.counts().writes,0);assert.equal(f.state().shots[0].attempt.phase,'running');
});
