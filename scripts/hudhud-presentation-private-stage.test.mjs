import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {describeApprovedHudHudSnapshot} from '../lib/server/hudhud-presentation-snapshot.mjs';
import {newHudHudPresentationJob} from '../lib/server/hudhud-presentation-job.mjs';
import {transitionHudHudPresentationLease} from '../lib/server/hudhud-presentation-lease.mjs';
import {renderAndStageHudHudPresentation} from '../lib/server/hudhud-presentation-private-stage.mjs';
const ffmpeg=process.env.HUDHUD_TEST_FFMPEG||'/usr/bin/ffmpeg',ffprobe=process.env.HUDHUD_TEST_FFPROBE||'/usr/bin/ffprobe';
const id='11111111-1111-4111-8111-111111111111',ownerId='22222222-2222-4222-8222-222222222222',attemptId='33333333-3333-4333-8333-333333333333';
const bucket='hudhud-private-collections';
function fixture({publicBucket=false,corrupt=false,cancelAfterUpload=false,wrongUpload=false,conflict=false,renew=false}={}){
 const png=execFileSync(ffmpeg,['-v','error','-f','lavfi','-i','color=blue:s=320x240','-frames:v','1','-threads','1','-c:v','png','-f','image2pipe','pipe:1']);
 const pcm=Buffer.alloc(48000);for(let i=0;i<24000;i++)pcm.writeInt16LE(Math.round(8000*Math.sin(2*Math.PI*440*i/24000)),i*2);
 const scenes=[{narrationEvidenceId:'approved_voice',pcm,slides:[{png,frames:24,visualEvidenceId:'approved_visual'}]}];
 const q=newHudHudPresentationJob({id,ownerId,format:'story',...describeApprovedHudHudSnapshot('story',scenes)});
 const event=(j,kind,extra={})=>({jobId:id,ownerId,attemptId,expectedRevision:j.revision,kind,...extra});
 let row=transitionHudHudPresentationLease(q,event(q,'claim'),'worker',1000).job;
 let bytes=null,uploads=0,downloads=0,reads=0;
 const storage={getBucket:async b=>({data:{id:b,public:publicBucket}}),from:b=>{
  assert.equal(b,bucket);
  return {upload:async(path,data,options)=>{
   uploads++;assert.equal(path,ownerId+'/'+attemptId+'.mp4');assert.deepEqual(options,{contentType:'video/mp4',upsert:false});bytes=Buffer.from(data);
   if(cancelAfterUpload)row=transitionHudHudPresentationLease(row,event(row,'cancel'),'owner',3000).job;
   return {data:{path:wrongUpload?'wrong':path}};
  },download:async path=>{downloads++;assert.equal(path,ownerId+'/'+attemptId+'.mp4');const data=Buffer.from(bytes);if(corrupt)data[20]^=1;return {data:new Blob([data])};}};
 }};
 const options={job:row,scenes,storage,ffmpeg,ffprobe,
  readCurrent:async b=>{
   reads++;
   if(renew&&(reads===2||reads===5))row=transitionHudHudPresentationLease(row,event(row,'renew'),'worker',reads===2?1500:2500).job;
   return row.id===b.id&&row.ownerId===b.ownerId&&row.attemptId===b.attemptId&&['rendering','verifying'].includes(row.stage)?row:null;
  },
  markRendered:async e=>{if(conflict)return {ok:false};const next=transitionHudHudPresentationLease(row,e,'worker',2000);if(next.ok)row=next.job;return next;}
 };
 return {options,row:()=>row,counts:()=>[uploads,downloads],event};
}
test('real narrated MP4 is privately staged, hash-read back and never published by staging',async()=>{
 const f=fixture(),result=await renderAndStageHudHudPresentation(f.options);
 assert.equal(result.kind,'verified-unlinked');assert.deepEqual(f.counts(),[1,1]);assert.equal(f.row().stage,'verifying');
 assert.equal(result.item.id,attemptId);assert.equal(result.item.owner_id,ownerId);assert.equal(result.item.object_path,ownerId+'/'+attemptId+'.mp4');
 assert.equal(result.item.byte_count,result.receipt.bytes);assert.equal(result.receipt.sha256,f.row().outputSha256);
 assert.equal(result.revision,f.row().revision);assert.equal('url' in result,false);
 const next=transitionHudHudPresentationLease(f.row(),f.event(f.row(),'verified-storage',{receipt:result.receipt}),'worker',3000);
 assert.equal(next.ok,true);assert.equal(next.job.stage,'ready');
});
test('public bucket and lost transition cannot upload',async()=>{
 for(const change of [{publicBucket:true},{conflict:true}]){
  const f=fixture(change);assert.equal((await renderAndStageHudHudPresentation(f.options)).kind,'unresolved');assert.deepEqual(f.counts(),[0,0]);
 }
});
test('corrupt readback, mismatched path and cancellation cannot produce a ready receipt',async()=>{
 for(const [change,counts] of [[{corrupt:true},[1,1]],[{wrongUpload:true},[1,0]],[{cancelAfterUpload:true},[1,0]]]){
  const f=fixture(change);assert.equal((await renderAndStageHudHudPresentation(f.options)).kind,'unresolved');assert.deepEqual(f.counts(),counts);assert.notEqual(f.row().stage,'ready');
 }
});
test('stale worker fails before rendering or storage',async()=>{
 const f=fixture();f.options.readCurrent=async()=>null;assert.equal((await renderAndStageHudHudPresentation(f.options)).kind,'unresolved');assert.deepEqual(f.counts(),[0,0]);
});

test('same-attempt lease renewals during render and upload preserve fencing',async()=>{
 const f=fixture({renew:true}),result=await renderAndStageHudHudPresentation(f.options);
 assert.equal(result.kind,'verified-unlinked');assert.equal(result.revision,4);assert.equal(result.revision,f.row().revision);assert.deepEqual(f.counts(),[1,1]);
 const next=transitionHudHudPresentationLease(f.row(),f.event(f.row(),'verified-storage',{receipt:result.receipt}),'worker',3000);
 assert.equal(next.ok,true);
});
