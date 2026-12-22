import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {inspectBestCutTake,scoreBestCutRange} from '../lib/server/stories-pilot-best-cut-quality.mjs';
const config={ffmpeg:process.env.STORIES_TEST_FFMPEG||'/usr/bin/ffmpeg',ffprobe:process.env.STORIES_TEST_FFPROBE||'/usr/bin/ffprobe'};
const binding={ownerId:'owner',jobId:'job',revision:7};
const digest=b=>createHash('sha256').update(b).digest('hex');
function take(id,filter,frames=48){
 const bytes=execFileSync(config.ffmpeg,['-v','error','-f','lavfi','-i',filter,'-frames:v',String(frames),'-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1']);
 return {...binding,id,bytes,sha256:digest(bytes),frames};
}
const range=t=>({takeId:t.id,sha256:t.sha256,beat:'action',start:0,end:48,quality:95,entry:'one',exit:'two'});
test('decoded black and frozen footage is rejected only under explicit scene expectations',async()=>{
 const black=take('black','color=black:s=320x240:r=24'),staticShot=take('static','color=white:s=320x240:r=24');
 const a=await inspectBestCutTake(black,binding,config),b=await inspectBestCutTake(staticShot,binding,config);
 assert.equal(a.frames,48);assert.equal(a.observations.length,48);
 assert.equal(scoreBestCutRange(a,range(black),{visible:true,motion:false}).metrics.darkFraction,1);
 assert.equal(scoreBestCutRange(a,range(black),{visible:true,motion:false}).rejected,true);
 assert.equal(scoreBestCutRange(a,range(black),{visible:false,motion:false}).rejected,false);
 assert.equal(scoreBestCutRange(b,range(staticShot),{visible:true,motion:true}).rejected,true);
 assert.equal(scoreBestCutRange(b,range(staticShot),{visible:true,motion:false}).rejected,false);
});
test('decoded moving footage remains eligible; ranges and original bytes stay bound',async()=>{
 const t=take('moving','nullsrc=s=320x240:r=24,geq=lum=128+100*sin(X/12+N/2):cb=128:cr=128');
 const e=await inspectBestCutTake(t,binding,config),s=scoreBestCutRange(e,range(t),{visible:true,motion:true});
 assert.equal(s.rejected,false);assert.ok(s.metrics.nearStaticFraction<0.5);assert.ok(s.candidate.quality>=80);assert.equal(digest(t.bytes),t.sha256);
 assert.throws(()=>scoreBestCutRange(e,{...range(t),end:49},{visible:true,motion:true}),/invalid-quality-range/);
 assert.throws(()=>scoreBestCutRange(e,{...range(t),sha256:'bad'},{visible:true,motion:true}),/invalid-quality-range/);
 assert.throws(()=>scoreBestCutRange(e,{...range(t),end:1},{visible:true,motion:true}),/insufficient-motion-evidence/);
 assert.throws(()=>scoreBestCutRange(e,range(t),{}),/invalid-quality-range/);
});
test('foreign, stale, changed, corrupt and falsely counted sources fail closed',async()=>{
 const t=take('a','color=red:s=320x240:r=24');
 for(const bad of [{...t,ownerId:'foreign'},{...t,revision:8},{...t,sha256:'bad'}])await assert.rejects(inspectBestCutTake(bad,binding,config),/invalid-quality-binding/);
 const bytes=Buffer.alloc(32);
 await assert.rejects(inspectBestCutTake({...t,bytes,sha256:digest(bytes)},binding,config),/quality-decode-failed/);
 await assert.rejects(inspectBestCutTake({...t,frames:47},binding,config),/quality-decode-failed/);
});
