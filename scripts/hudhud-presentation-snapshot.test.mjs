import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {describeApprovedHudHudSnapshot,composeApprovedHudHudSnapshot} from '../lib/server/hudhud-presentation-snapshot.mjs';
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
