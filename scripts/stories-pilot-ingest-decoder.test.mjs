import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {newPilotJob,advancePilotJob,pilotExportAssets} from '../lib/server/stories-pilot-job.mjs';
import {ingestAtlasPilotShot} from '../lib/server/stories-pilot-ingest.mjs';
import {createStoriesPilotVideoVerifier} from '../lib/server/stories-pilot-verify.mjs';
const ffmpeg=process.env.STORIES_TEST_FFMPEG||'/usr/bin/ffmpeg',ffprobe=process.env.STORIES_TEST_FFPROBE||'/usr/bin/ffprobe';
const verify=createStoriesPilotVideoVerifier({ffprobe});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function clip(seconds,color,rate=24){
 return execFileSync(ffmpeg,['-v','error','-f','lavfi','-i',`color=${color}:s=320x240:r=${rate}:d=${seconds}`,'-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1']);
}
// Real decoder and job transitions; no external provider, database or storage access.
function fixture(){
 const ownerId='owner',jobId='job';
 let job=newPilotJob({id:jobId,ownerId,reference:{characterId:'char',version:'v1',sha256:'a'.repeat(64)},seconds:[7,8],capCents:500});
 const assets=new Map();let writes=0;
 const change=(kind,c)=>{const next=advancePilotJob(job,{...c,kind,ownerId,expectedRevision:job.revision});assert.equal(next.ok,true);job=next.job;};
 const start=(shot,attemptId,operation)=>{const c={ownerId,jobId,shot,attemptId,operation};change('claim',c);change('accepted',c);return c;};
 const deps={store:{get:async(id,owner)=>id===jobId&&owner===ownerId?structuredClone(job):null,compareAndSwap:async(id,owner,revision,next)=>{if(id!==jobId||owner!==ownerId||revision!==job.revision)return false;job=structuredClone(next);return true;}},poll:async()=>({kind:'ingest'}),verifyVideo:verify,putPrivate:async({ownerId,assetId,sha256,bytes})=>{assert.equal(hash(bytes),sha256);assets.set(assetId,Buffer.from(bytes));writes++;return {kind:'stored',private:true,ownerId,assetId,sha256};}};
 const run=(c,bytes,overrides={})=>ingestAtlasPilotShot({...deps,download:async()=>({kind:'downloaded',mediaType:'video/mp4',bytes}),...overrides},c);
 return {start,run,assets,change,get job(){return job;},get writes(){return writes;}};
}
test('real two-shot decode binds stored bytes and targeted replacement retains the first asset',async()=>{
 const f=fixture(),a=clip(7,'red'),b=clip(8,'blue'),replacement=clip(8,'green');
 const first=f.start(0,'a','op1'),second=f.start(1,'b','op2');
 assert.deepEqual(await f.run(first,a),{kind:'stored'});assert.equal(pilotExportAssets(f.job),null);
 assert.deepEqual(await f.run(second,b),{kind:'stored'});
 const original=pilotExportAssets(f.job);assert.equal(original.length,2);assert.deepEqual(f.assets.get(original[0]),a);assert.deepEqual(f.assets.get(original[1]),b);assert.equal(f.job.committedCents,150);
 assert.deepEqual(await f.run(second,b),{kind:'stored'});assert.equal(f.writes,2);
 const rerender=f.start(1,'c','op3');assert.equal(pilotExportAssets(f.job),null);
 assert.deepEqual(await f.run(rerender,replacement),{kind:'stored'});
 const revised=pilotExportAssets(f.job);assert.equal(revised[0],original[0]);assert.notEqual(revised[1],original[1]);assert.deepEqual(f.assets.get(revised[1]),replacement);assert.equal(f.job.committedCents,230);assert.equal(f.writes,3);
});
test('real sparse or wrong-duration shots cannot reach storage or become completed',async()=>{
 for(const bytes of [clip(7,'red',1),clip(8,'blue')]){
  const f=fixture(),c=f.start(0,'a','op1');assert.deepEqual(await f.run(c,bytes),{kind:'failed'});assert.equal(f.writes,0);assert.equal(f.job.shots[0].attempt.phase,'failed');assert.equal(f.job.committedCents,70);assert.equal(f.job.shots[0].assetId,null);assert.equal(pilotExportAssets(f.job),null);
 }
});
test('cancellation after real decode but before persistence blocks the write',async()=>{
 const f=fixture(),c=f.start(0,'a','op1');
 const result=await f.run(c,clip(7,'red'),{verifyVideo:async input=>{const receipt=await verify(input);assert.equal(receipt.kind,'verified');f.change('cancel',c);return receipt;}});
 assert.deepEqual(result,{kind:'stale'});assert.equal(f.writes,0);assert.equal(f.job.shots[0].assetId,null);
});
test('unavailable decoder and unbound invalid receipt do not settle or permit paid replacement',async()=>{
 for(const verifyVideo of [createStoriesPilotVideoVerifier({ffprobe:'/nonexistent/ffprobe'}),async()=>({kind:'invalid',sha256:'f'.repeat(64)}),async({bytes,sha256})=>{bytes[0]^=1;return {kind:'invalid',sha256};}]){
  const f=fixture(),c=f.start(0,'a','op1');assert.deepEqual(await f.run(c,clip(7,'red'),{verifyVideo}),{kind:'unresolved'});assert.equal(f.job.shots[0].attempt.phase,'running');assert.equal(f.writes,0);assert.equal(f.job.committedCents,70);
  assert.equal(advancePilotJob(f.job,{...c,kind:'claim',attemptId:'new',expectedRevision:f.job.revision}).ok,false);
 }
});
test('definitively invalid replacement preserves the previously approved export and bounded exposure',async()=>{
 const f=fixture(),a=f.start(0,'a','op1'),b=f.start(1,'b','op2');
 assert.deepEqual(await f.run(a,clip(7,'red')),{kind:'stored'});assert.deepEqual(await f.run(b,clip(8,'blue')),{kind:'stored'});
 const original=pilotExportAssets(f.job),c=f.start(1,'c','op3');assert.deepEqual(await f.run(c,clip(8,'green',1)),{kind:'failed'});
 assert.deepEqual(pilotExportAssets(f.job),original);assert.equal(f.writes,2);assert.equal(f.job.committedCents,230);
 assert.equal(advancePilotJob(f.job,{...c,kind:'claim',attemptId:'new',expectedRevision:f.job.revision}).ok,false);
});

test('real ingestion to playable 15-second export preserves first shot across replacement',async()=>{
 const {exportStoriesPilot}=await import('../lib/server/stories-pilot-export.mjs');
 const {composeStoriesPilot}=await import('../lib/server/stories-pilot-compose.mjs');
 const {mkdtemp,writeFile,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const f=fixture(),a=f.start(0,'a','op1'),b=f.start(1,'b','op2');
 assert.deepEqual(await f.run(a,clip(7,'red')),{kind:'stored'});
 assert.deepEqual(await f.run(b,clip(8,'blue')),{kind:'stored'});
 const {ownerId,id:jobId}=f.job;
 let consent=true;
 const run=()=>exportStoriesPilot({verifiedOwnerId:ownerId,store:{get:async(id,owner)=>id===jobId&&owner===ownerId?structuredClone(f.job):null},
  authorize:async()=>consent,readShot:async({ownerId,jobId,shot,assetId})=>{
   const s=f.job.shots[shot],bytes=f.assets.get(assetId);
   return s.assetId===assetId&&bytes?{kind:'read',private:true,ownerId,jobId,assetId,sha256:hash(bytes),seconds:s.seconds,mediaType:'video/mp4',bytes}:null;
  },compose:clips=>composeStoriesPilot(clips,{ffmpeg,ffprobe})},{ownerId,jobId,revision:f.job.revision});
 const dir=await mkdtemp(join(tmpdir(),'stories-ingest-export-'));
 try{
  const inspect=async(result,name)=>{
   assert.equal(result.kind,'composed');assert.equal(result.sha256,hash(result.bytes));assert.equal(result.seconds,15);
   const path=join(dir,`${name}.mp4`);await writeFile(path,result.bytes);
   const frame=t=>execFileSync(ffmpeg,['-v','error','-ss',String(t),'-i',path,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-vf','crop=2:2:640:360','-threads','1','pipe:1']);
   return [frame(2),frame(12)];
  };
  const initial=await run(),before=await inspect(initial,'before');
  assert.equal(f.job.committedCents,150);
  const rerender=f.start(1,'c','op3');assert.deepEqual(await run(),{kind:'unresolved'});
  assert.deepEqual(await f.run(rerender,clip(8,'green')),{kind:'stored'});
  const updated=await run(),after=await inspect(updated,'after');
  assert.equal(updated.sourceAssets[0],initial.sourceAssets[0]);assert.notEqual(updated.sourceAssets[1],initial.sourceAssets[1]);
  assert.deepEqual(after[0],before[0]);assert.notDeepEqual(after[1],before[1]);assert.equal(f.job.committedCents,230);
  consent=false;assert.deepEqual(await run(),{kind:'unresolved'});
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('real identical replacement is rejected without a second write of the same footage',async()=>{
 const f=fixture(),a=f.start(0,'a','op1'),b=f.start(1,'b','op2'),first=clip(7,'red'),second=clip(8,'blue');
 assert.deepEqual(await f.run(a,first),{kind:'stored'});assert.deepEqual(await f.run(b,second),{kind:'stored'});
 const original=pilotExportAssets(f.job),rerender=f.start(1,'c','op3');
 assert.deepEqual(await f.run(rerender,second),{kind:'failed'});
 assert.deepEqual(pilotExportAssets(f.job),original);assert.equal(f.writes,2);assert.equal(f.job.committedCents,230);
});
