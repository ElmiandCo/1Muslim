import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {describeApprovedHudHudSnapshot,composeApprovedHudHudSnapshot,describeApprovedHudHudManifest,resolveApprovedHudHudScenes} from '../lib/server/hudhud-presentation-snapshot.mjs';
const pcm=()=>{const b=Buffer.alloc(48000);for(let i=0;i<24000;i++)b.writeInt16LE(Math.round(8000*Math.sin(2*Math.PI*440*i/24000)),i*2);return b;};
const mock=()=>[{pcm:pcm(),narrationEvidenceId:'voice_1',slides:[{png:Buffer.alloc(40,1),frames:12,visualEvidenceId:'visual_1'},{png:Buffer.alloc(40,2),frames:12,visualEvidenceId:'visual_2'}]}];
test('snapshot binds format, ordered bytes, narration, durations and evidence IDs',()=>{
 const f=mock(),base=describeApprovedHudHudSnapshot('story',f);assert.equal(base.frames,24);assert.match(base.snapshotSha256,/^[a-f0-9]{64}$/);assert.deepEqual(describeApprovedHudHudSnapshot('story',mock()),base);
 assert.notEqual(describeApprovedHudHudSnapshot('square',f).snapshotSha256,base.snapshotSha256);
 for(const mutate of [s=>s[0].pcm[0]=1,s=>s[0].slides[0].png[0]=3,s=>s[0].slides.reverse(),s=>{s[0].slides[0].frames=11;s[0].slides[1].frames=13;},s=>s[0].narrationEvidenceId='voice_2',s=>s[0].slides[0].visualEvidenceId='visual_3']){const s=mock();mutate(s);assert.notEqual(describeApprovedHudHudSnapshot('story',s).snapshotSha256,base.snapshotSha256);}
});
test('rejects missing evidence, conflicting media and invalid timeline before render',async()=>{
 for(const mutate of [s=>delete s[0].narrationEvidenceId,s=>delete s[0].slides[0].visualEvidenceId,s=>s[0].slides[0].mp4=Buffer.alloc(40),s=>s[0].slides[0].frames=11]){const s=mock();mutate(s);assert.throws(()=>describeApprovedHudHudSnapshot('story',s),/invalid-approved-snapshot/);}
 const scenes=mock(),approved=describeApprovedHudHudSnapshot('story',scenes);const job={...approved,format:'story',stage:'rendering'};scenes[0].pcm[0]=1;
 await assert.rejects(composeApprovedHudHudSnapshot(job,scenes,{}),/presentation-snapshot-mismatch/);
 await assert.rejects(composeApprovedHudHudSnapshot({...job,stage:'cancelled'},scenes,{}),/presentation-job-not-claimed/);
});
test('actual offline MP4 returns exact input and output digests without reporting ready',async()=>{
 const ffmpeg=process.env.HUDHUD_TEST_FFMPEG||'/usr/bin/ffmpeg',ffprobe=process.env.HUDHUD_TEST_FFPROBE||'/usr/bin/ffprobe';
 const png=color=>execFileSync(ffmpeg,['-v','error','-f','lavfi','-i',`color=${color}:s=320x240`,'-frames:v','1','-threads','1','-c:v','png','-f','image2pipe','pipe:1']);
 const scenes=mock();scenes[0].slides[0].png=png('red');scenes[0].slides[1].png=png('blue');
 for(const format of ['landscape','story','square']){
  const approved=describeApprovedHudHudSnapshot(format,scenes),job={...approved,format,stage:'rendering'};
  const result=await composeApprovedHudHudSnapshot(job,scenes,{ffmpeg,ffprobe,format:'invalid'});
  assert.equal(result.frames,24);assert.equal(result.snapshotSha256,approved.snapshotSha256);assert.equal(result.outputSha256,createHash('sha256').update(result.bytes).digest('hex'));assert.equal(result.mediaType,'video/mp4');assert.equal(result.stage,undefined);
 }
});

function durableFixture(){
 const scenes=mock(),{manifest,snapshotSha256,frames}=describeApprovedHudHudManifest('story',scenes);
 const ownerId='11111111-1111-4111-8111-111111111111',jobId='22222222-2222-4222-8222-222222222222';
 const attemptId='33333333-3333-4333-8333-333333333333';
 const signal=new AbortController().signal,context={ownerId,jobId,attemptId,snapshotSha256,frames,format:'story',signal};
 const data=new Map([['voice_1',scenes[0].pcm],...scenes[0].slides.map(s=>[s.visualEvidenceId,s.png])]);
 const calls=[];
 const deps={readManifest:async scope=>{assert.deepEqual(scope,{ownerId,jobId,attemptId,snapshotSha256,signal});return manifest;},
  readApprovedEvidence:async scope=>{calls.push(scope);assert.equal(scope.ownerId,ownerId);assert.equal(scope.jobId,jobId);
   assert.equal(scope.attemptId,attemptId);assert.equal(scope.snapshotSha256,snapshotSha256);assert.equal(scope.signal,signal);assert.ok(scope.maxBytes<=8*1024*1024);return data.get(scope.evidenceId);}};
 return {scenes,manifest,context,data,calls,deps};
}
test('durable resolver reauthorizes each exact owner/job evidence and restores canonical bytes',async()=>{
 const f=durableFixture(),resolved=await resolveApprovedHudHudScenes(f.context,f.deps);
 assert.deepEqual(resolved,f.scenes);assert.deepEqual(f.calls.map(c=>c.kind),['pcm','png','png']);
 assert.deepEqual(describeApprovedHudHudSnapshot('story',resolved),{snapshotSha256:f.context.snapshotSha256,frames:24});
 f.data.get('visual_1')[0]=8;assert.equal(resolved[0].slides[0].png[0],1);
});
test('durable resolver rejects changed manifests, foreign scope and paths before reading media',async()=>{
 for(const mutate of [m=>m.scenes[0].slides.reverse(),m=>m.scenes[0].slides[0].url='https://untrusted.test/a',m=>m.scenes[0].frames++,m=>m.scenes[0].narrationEvidenceId='other']){
  const f=durableFixture();mutate(f.manifest);
  await assert.rejects(resolveApprovedHudHudScenes(f.context,f.deps));assert.equal(f.calls.length,0);
 }
 const f=durableFixture();await assert.rejects(resolveApprovedHudHudScenes({...f.context,ownerId:'not-an-owner'},f.deps));assert.equal(f.calls.length,0);
});
test('durable resolver fails closed on revoked, substituted, oversized or cancelled evidence',async()=>{
 for(const value of [null,Buffer.alloc(40,9),Buffer.alloc(8*1024*1024+1)]){
  const f=durableFixture();f.data.set('visual_1',value);
  await assert.rejects(resolveApprovedHudHudScenes(f.context,f.deps),/approved-presentation-source-unavailable/);
  assert.equal(f.calls.length,2);
 }
 const f=durableFixture();const ctl=new AbortController();
 const deps={readManifest:async()=>f.manifest,readApprovedEvidence:async()=>{ctl.abort();return f.scenes[0].pcm;}};
 await assert.rejects(resolveApprovedHudHudScenes({...f.context,signal:ctl.signal},deps),/approved-presentation-source-unavailable/);
});

test('durable resolver requires a valid attempt before any source reads',async()=>{
 for(const attemptId of [undefined,null,'not-an-attempt']){
  const f=durableFixture();let manifestReads=0;
  await assert.rejects(resolveApprovedHudHudScenes({...f.context,attemptId},{...f.deps,readManifest:async()=>{manifestReads++;return f.manifest;}}),/approved-presentation-source-unavailable/);
  assert.equal(manifestReads,0);assert.equal(f.calls.length,0);
 }
});
